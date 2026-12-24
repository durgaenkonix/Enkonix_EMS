import React, { useEffect, useState, useRef } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  getDoc,
  doc,
  getDocs,
  collection,
  setDoc,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import EmployeeSearch from "../components/ui/EmployeeSearch";
import toast from "react-hot-toast";
import { Pencil, Save, X, Download } from "lucide-react";

// Type definitions
interface Employee {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  title: string;
  joiningDate: string;
  location: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
  panNumber?: string;
  uan?: string;
  esicNumber?: string;
}

interface Salary {
  lpa: number;
  basicSalary: number;
  houseRentAllowance: number;
  dearnessAllowance: number;
  conveyanceAllowance: number;
  medicalAllowance: number;
  specialAllowance: number;
  overtimePay: number;
  incentives: number;
  otherAllowances: number;
  providentFund: number;
  professionalTax: number;
  incomeTax: number;
  extraDeductions?: number;
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
  panNumber: string;
  esicNumber: string;
  uan: string;
}

interface Summary {
  totalmonthHours: string;
  extraWorkLog?: Record<string, string>;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leavesTaken: number;
  updatedAt?: string;
}

interface PayslipData {
  gross: number;
  adjusted: number;
  extraPay: number;
  pf: number;
  proTax: number;
  incomeTax: number;
  penalty: number;
  deductions: number;
  net: number;
  stdHrs: number;
  totalHrs: number;
  extraHrs: number;
  presentDays: number;
  absentDays: number;
  leavesTaken: number;
  totalWorkingDays: number;
  totalWorkedHours: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  month: string;
  notes: string;
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
  panNumber: string;
  esicNumber: string;
  uan: string;
  createdAt: string;
}

const PayslipGenerator = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(
    null
  );
  const [selectedId, setSelectedId] = useState("");
  const [month, setMonth] = useState("");
  const [penaltyPerDay, setPenaltyPerDay] = useState(1449.26);
  const [notes, setNotes] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [salary, setSalary] = useState<Salary | null>(null);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [payslipData, setPayslipData] = useState<PayslipData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<Partial<PayslipData>>({});
  const [editAttendance, setEditAttendance] = useState({
    absentDays: 0,
    totalWorkingDays: 0,
    presentDays: 0,
  });
  const [isLoading, setIsLoading] = useState(false);
  const payslipRef = useRef<HTMLDivElement>(null);

  // Recompute payslip when inputs change and all data is available
  useEffect(() => {
    if (!employee || !salary || !summary || !month) return;
    // Mirror the computation used in handlePreview (per-day, joining-aware)
    const stdDays = summary.totalWorkingDays || 22;
    const workedDays = summary.presentDays || 0;

    // Joining-aware effective scheduled days
    let effectiveStdDays = stdDays;
    try {
      if (employee.joiningDate && month) {
        const join = new Date(employee.joiningDate);
        const [yrStr, moStr] = month.split("-");
        const yr = parseInt(yrStr, 10);
        const mo = parseInt(moStr, 10) - 1;
        const monthStart = new Date(yr, mo, 1);
        const monthEnd = new Date(yr, mo + 1, 0);
        const totalDaysInMonth = monthEnd.getDate();
        if (
          !isNaN(join.getTime()) &&
          !isNaN(monthStart.getTime()) &&
          !isNaN(monthEnd.getTime())
        ) {
          if (join <= monthStart) {
            effectiveStdDays = stdDays;
          } else if (join > monthEnd) {
            effectiveStdDays = 0;
          } else {
            const daysFromJoining = Math.max(
              0,
              totalDaysInMonth - join.getDate() + 1
            );
            const proportion =
              totalDaysInMonth > 0 ? daysFromJoining / totalDaysInMonth : 0;
            effectiveStdDays = Math.max(0, Math.round(stdDays * proportion));
          }
        }
      }
    } catch {}

    const periodAbsent = Math.max(0, effectiveStdDays - workedDays);
    const paidDays = workedDays + Math.min(1, periodAbsent);

    const monthlySalary = (Number(salary.lpa || 0) * 100000) / 12;
    const salaryPerWorkingDay =
      effectiveStdDays > 0 ? monthlySalary / effectiveStdDays : 0;
    const earnedSalary = salaryPerWorkingDay * paidDays;

    // Deductions
    const pf = Math.round(Number(salary.providentFund || 0));
    const proTax = Math.round(Number(salary.professionalTax || 0));
    const incomeTax = Math.round(Number(salary.incomeTax || 0));
    const extraDeductions = Math.round(
      Number((salary as any).extraDeductions || 0)
    );
    const grossDeductions = pf + proTax + incomeTax + extraDeductions;
    const netPay = Math.max(0, Math.round(earnedSalary) - grossDeductions);

    const paidProportion =
      effectiveStdDays > 0 ? paidDays / effectiveStdDays : 0;
    const basic = Math.round(Number(salary.basicSalary || 0) * paidProportion);
    const hra = Math.round(
      Number(salary.houseRentAllowance || 0) * paidProportion
    );
    const special = Math.round(
      Number(salary.specialAllowance || 0) * paidProportion
    );
    const hotSkill = Math.round(
      Number(salary.otherAllowances || 0) * paidProportion
    );
    const gross = basic + hra + special + hotSkill;

    const finalData: PayslipData = {
      gross,
      adjusted: gross,
      extraPay: 0,
      pf,
      proTax,
      incomeTax,
      penalty: 0,
      deductions: grossDeductions,
      net: netPay,
      stdHrs: effectiveStdDays * 9,
      totalHrs: workedDays * 9,
      extraHrs: 0,
      presentDays: summary.presentDays || 0,
      absentDays: summary.absentDays || 0,
      leavesTaken: summary.leavesTaken || 0,
      totalWorkingDays: effectiveStdDays,
      totalWorkedHours: (workedDays * 9).toFixed(2),
      employeeId: employee.employeeId || selectedId,
      name: employee.name,
      email: employee.email,
      phone: employee.phone || "",
      department: employee.department || "",
      month,
      notes,
      accountHolderName:
        employee.accountHolderName || (salary as any).accountHolderName || "",
      accountNumber:
        employee.accountNumber || (salary as any).accountNumber || "",
      bankName: employee.bankName || (salary as any).bankName || "",
      ifscCode: employee.ifscCode || (salary as any).ifscCode || "",
      panNumber: employee.panNumber || (salary as any).panNumber || "",
      esicNumber: employee.esicNumber || (salary as any).esicNumber || "",
      uan: employee.uan || (salary as any).uan || "",
      createdAt: new Date().toISOString(),
    };

    setPayslipData(finalData);
    setEditData(finalData);
  }, [employee, salary, summary, month, notes]);

  // Live update salary and summary when Firestore data changes
  useEffect(() => {
    if (!selectedId || !month) return;
    const unsubs: Array<() => void> = [];
    try {
      // Prefer month-specific salary doc
      const monthSalaryRef = doc(db, "salary", `${selectedId}_${month}`);
      const unsubMonthSalary = onSnapshot(monthSalaryRef, (snap) => {
        if (snap.exists()) setSalary(snap.data() as any);
      });
      unsubs.push(unsubMonthSalary);

      // Fallback base salary
      const baseSalaryRef = doc(db, "salary", selectedId);
      const unsubBaseSalary = onSnapshot(baseSalaryRef, (snap) => {
        if (!snap.exists()) return;
        // Only set if month-specific hasn't set yet
        setSalary((prev) => prev || (snap.data() as any));
      });
      unsubs.push(unsubBaseSalary);

      // Attendance summary
      const summaryRef = doc(db, "attendanceSummary", `${selectedId}_${month}`);
      const unsubSummary = onSnapshot(summaryRef, (snap) => {
        if (snap.exists()) setSummary(snap.data() as any);
      });
      unsubs.push(unsubSummary);

      // Payroll overrides
      const overrideRef = doc(
        db,
        "payrollAttendanceOverrides",
        `${selectedId}_${month}`
      );
      const unsubOverride = onSnapshot(overrideRef, (snap) => {
        if (snap.exists()) {
          const o = snap.data() as any;
          setSummary((prev) =>
            prev
              ? {
                  ...prev,
                  absentDays: o.overrideAbsentDays,
                  totalWorkingDays: o.overrideTotalWorkingDays,
                  presentDays: o.overridePresentDays,
                }
              : prev
          );
        }
      });
      unsubs.push(unsubOverride);
    } catch {}
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [selectedId, month]);

  const handleEmployeeSelect = (employee: Employee | null) => {
    setSelectedEmployee(employee);
    setSelectedId(employee?.id || "");
  };

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const snap = await getDocs(collection(db, "employees"));
        setEmployees(
          snap.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Employee))
        );
      } catch (error) {
        console.error("Error fetching employees:", error);
        toast.error("Failed to fetch employees");
      }
    };
    fetchEmployees();
  }, []);

  // Fetch salary data using the same logic as SalaryForm
  useEffect(() => {
    const fetchSalary = async () => {
      if (!selectedId) return;

      try {
        // Prefer month-specific salary, then fallback to base salary
        if (month) {
          const monthSalaryRef = doc(db, "salary", `${selectedId}_${month}`);
          const monthSalarySnap = await getDoc(monthSalaryRef);
          if (monthSalarySnap.exists()) {
            setSalary(monthSalarySnap.data() as Salary);
            toast.success("Salary data loaded successfully");
            return;
          }
        }

        const salaryRef = doc(db, "salary", selectedId);
        const salarySnap = await getDoc(salaryRef);
        if (salarySnap.exists()) {
          setSalary(salarySnap.data() as Salary);
          toast.success("Salary data loaded successfully");
        } else {
          setSalary(null);
          toast.error("No salary data found for this employee");
        }
      } catch (error) {
        console.error("Error fetching salary:", error);
        toast.error("Failed to fetch salary data");
      }
    };
    fetchSalary();
  }, [selectedId, month]);

  const convertToHoursDecimal = (timeStr: string): number => {
    if (!timeStr) return 0;
    const [h, m, s] = timeStr.split(/[hms]+/).map((v) => parseInt(v) || 0);
    return h + m / 60 + s / 3600;
  };

  const handlePreview = async () => {
    if (!selectedId || !month) {
      toast.error("Please select an employee and month");
      return;
    }

    setIsLoading(true);
    try {
      // Fetch employee data
      const empSnap = await getDoc(doc(db, "employees", selectedId));
      if (!empSnap.exists()) {
        toast.error("Employee not found");
        return;
      }
      const emp = empSnap.data() as Employee;

      // Fetch salary data - prefer month-specific, then fallback
      let salaryData: Salary | null = null;

      if (month) {
        const monthSalaryRef = doc(db, "salary", `${selectedId}_${month}`);
        const monthSalarySnap = await getDoc(monthSalaryRef);
        if (monthSalarySnap.exists()) {
          salaryData = monthSalarySnap.data() as Salary;
        }
      }

      if (!salaryData) {
        const salaryRef = doc(db, "salary", selectedId);
        const salarySnap = await getDoc(salaryRef);
        if (salarySnap.exists()) {
          salaryData = salarySnap.data() as Salary;
        }
      }

      if (!salaryData) {
        toast.error(
          "Salary data not found for this employee. Please add salary details first."
        );
        return;
      }

      // Fetch attendance summary - first get automatic calculations
      const summaryRef = doc(db, "attendanceSummary", `${selectedId}_${month}`);
      const summarySnap = await getDoc(summaryRef);
      let summaryData: Summary | null = null;

      if (summarySnap.exists()) {
        summaryData = summarySnap.data() as Summary;
      } else {
        // Create default summary data if not found
        summaryData = {
          totalmonthHours: "0h0m0s",
          totalWorkingDays: 23, // Default working days
          presentDays: 23, // Default present days
          absentDays: 0, // Default absent days
          leavesTaken: 0,
          extraWorkLog: {},
          updatedAt: new Date().toISOString(),
        };
      }

      // Check for payroll overrides for this employee and month
      // These overrides are ONLY used for payslip generation, not for dashboard/attendance history
      const overrideId = `${selectedId}_${month}`;
      try {
        const overrideDoc = await getDoc(
          doc(db, "payrollAttendanceOverrides", overrideId)
        );

        if (overrideDoc.exists()) {
          const overrideData = overrideDoc.data();
          // Use override values for payslip calculations
          summaryData = {
            ...summaryData,
            absentDays: overrideData.overrideAbsentDays,
            totalWorkingDays: overrideData.overrideTotalWorkingDays,
            presentDays: overrideData.overridePresentDays,
          };
          console.log(
            "Using payroll attendance overrides for payslip generation:",
            overrideData
          );
        } else {
          console.log(
            "No payroll overrides found, using automatic attendance calculations"
          );
        }
      } catch (overrideError) {
        console.log(
          "Error fetching payroll overrides, using automatic calculations:",
          overrideError
        );
      }

      setEmployee(emp);
      setSalary(salaryData);
      setSummary(summaryData);

      // Initialize edit attendance with current values
      setEditAttendance({
        absentDays: summaryData.absentDays || 0,
        totalWorkingDays: summaryData.totalWorkingDays ?? 23,
        presentDays: summaryData.presentDays ?? 0,
      });

      // Per-day method aligned with SalaryForm
      // Joining-aware effective scheduled days
      const stdDays = summaryData.totalWorkingDays || 23;
      const workedDays = summaryData.presentDays || 0;
      let effectiveStdDays = stdDays;
      try {
        if (emp.joiningDate && month) {
          const join = new Date(emp.joiningDate);
          const [yrStr, moStr] = month.split("-");
          const yr = parseInt(yrStr, 10);
          const mo = parseInt(moStr, 10) - 1;
          const monthStart = new Date(yr, mo, 1);
          const monthEnd = new Date(yr, mo + 1, 0);
          const totalDaysInMonth = monthEnd.getDate();
          if (
            !isNaN(join.getTime()) &&
            !isNaN(monthStart.getTime()) &&
            !isNaN(monthEnd.getTime())
          ) {
            if (join <= monthStart) {
              effectiveStdDays = stdDays;
            } else if (join > monthEnd) {
              effectiveStdDays = 0;
            } else {
              const daysFromJoining = Math.max(
                0,
                totalDaysInMonth - join.getDate() + 1
              );
              const proportion =
                totalDaysInMonth > 0 ? daysFromJoining / totalDaysInMonth : 0;
              effectiveStdDays = Math.max(0, Math.round(stdDays * proportion));
            }
          }
        }
      } catch {}
      const periodAbsent = Math.max(0, effectiveStdDays - workedDays);
      const paidDays = workedDays + Math.min(1, periodAbsent);

      const monthlySalary = (Number(salaryData.lpa || 0) * 100000) / 12;
      const salaryPerWorkingDay =
        effectiveStdDays > 0 ? monthlySalary / effectiveStdDays : 0;
      const earnedSalary = salaryPerWorkingDay * paidDays;

      // Deductions
      const pf = Math.round(Number(salaryData.providentFund || 0));
      const proTax = Math.round(Number(salaryData.professionalTax || 0));
      const incomeTax = Math.round(Number(salaryData.incomeTax || 0));
      const extraDeductions = Math.round(
        Number(salaryData.extraDeductions || 0)
      );
      const grossDeductions = pf + proTax + incomeTax + extraDeductions;
      const netPay = Math.max(0, Math.round(earnedSalary) - grossDeductions);

      // For display, keep component-wise proportional amounts
      const paidProportion = stdDays > 0 ? paidDays / stdDays : 0;
      const basic = Math.round(
        Number(salaryData.basicSalary || 0) * paidProportion
      );
      const hra = Math.round(
        Number(salaryData.houseRentAllowance || 0) * paidProportion
      );
      const special = Math.round(
        Number(salaryData.specialAllowance || 0) * paidProportion
      );
      const hotSkill = Math.round(
        Number(salaryData.otherAllowances || 0) * paidProportion
      );
      const gross = basic + hra + special + hotSkill;

      const finalData: PayslipData = {
        gross,
        adjusted: gross,
        extraPay: 0,
        pf,
        proTax,
        incomeTax,
        penalty: 0,
        deductions: grossDeductions,
        net: netPay,
        stdHrs: stdDays * 9,
        totalHrs: workedDays * 9,
        extraHrs: 0,
        presentDays: summaryData.presentDays || 0,
        absentDays: summaryData.absentDays || 0,
        leavesTaken: summaryData.leavesTaken || 0,
        totalWorkingDays: summaryData.totalWorkingDays || 23,
        totalWorkedHours: (workedDays * 9).toFixed(2),
        employeeId: emp.employeeId || selectedId,
        name: emp.name,
        email: emp.email,
        phone: emp.phone || "",
        department: emp.department || "",
        month,
        notes,
        accountHolderName:
          emp.accountHolderName || salaryData.accountHolderName || "",
        accountNumber: emp.accountNumber || salaryData.accountNumber || "",
        bankName: emp.bankName || salaryData.bankName || "",
        ifscCode: emp.ifscCode || salaryData.ifscCode || "",
        panNumber: emp.panNumber || salaryData.panNumber || "",
        esicNumber: emp.esicNumber || salaryData.esicNumber || "",
        uan: emp.uan || salaryData.uan || "",
        createdAt: new Date().toISOString(),
      };

      setPayslipData(finalData);
      setEditData(finalData);
      toast.success("Payslip preview generated successfully!");
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Error generating payslip preview. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const recalculatePayslip = (updatedAttendance: any) => {
    if (!salary || !payslipData) return;

    // Use LPA-based calculation if available, otherwise use individual components
    let gross;
    if (salary.lpa && salary.lpa > 0) {
      // Calculate from LPA (in Lakhs Per Annum -> INR/month)
      const monthlyCTC = (salary.lpa * 100000) / 12;
      gross = Math.round(monthlyCTC);
    } else {
      // Use individual components
      const base = parseFloat(salary.basicSalary?.toString() || "0");
      const hra = parseFloat(salary.houseRentAllowance?.toString() || "0");
      const da = parseFloat(salary.dearnessAllowance?.toString() || "0");
      const convey = parseFloat(salary.conveyanceAllowance?.toString() || "0");
      const med = parseFloat(salary.medicalAllowance?.toString() || "0");
      const spec = parseFloat(salary.specialAllowance?.toString() || "0");
      const overtime = parseFloat(salary.overtimePay?.toString() || "0");
      const incent = parseFloat(salary.incentives?.toString() || "0");
      const other = parseFloat(salary.otherAllowances?.toString() || "0");

      gross = Math.round(
        base + hra + da + convey + med + spec + overtime + incent + other
      );
    }

    // Use updated attendance data
    const absentDays = updatedAttendance.absentDays;
    const totalWorkingDays = updatedAttendance.totalWorkingDays;
    const presentDays = updatedAttendance.presentDays;

    // Calculate hours based on present days (assuming 9 hours per day)
    const totalHrs = presentDays * 9;
    const stdHrs = totalWorkingDays * 9;
    const hourRatio = Math.min(totalHrs / stdHrs, 1);

    const adjusted = Math.round(gross * hourRatio);
    const extraPay = Math.round(0); // Simplified calculation
    const pf = parseFloat(salary.providentFund?.toString() || "0");
    const proTax = parseFloat(salary.professionalTax?.toString() || "0");
    const incomeTax = parseFloat(salary.incomeTax?.toString() || "0");
    const penalty = absentDays * penaltyPerDay;

    const deductions = Math.round(pf + proTax + incomeTax + penalty);
    const net = Math.round(adjusted + extraPay - deductions);

    const updatedPayslipData: PayslipData = {
      ...payslipData,
      adjusted,
      extraPay,
      penalty,
      deductions,
      net,
      stdHrs,
      totalHrs,
      extraHrs: 0,
      presentDays,
      absentDays,
      totalWorkingDays,
      totalWorkedHours: totalHrs.toFixed(2),
    };

    setPayslipData(updatedPayslipData);
    setEditData(updatedPayslipData);
  };

  const handleAttendanceChange = (field: string, value: number) => {
    const updatedAttendance = { ...editAttendance, [field]: value };
    setEditAttendance(updatedAttendance);
    recalculatePayslip(updatedAttendance);
  };

  // Explicit save only via handleSave() (removed implicit auto-save useEffect that caused duplicate toasts)

  const downloadPDF = async () => {
    if (!payslipRef.current) {
      toast.error("No payslip to download");
      return;
    }

    try {
      const canvas = await html2canvas(payslipRef.current);
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF();
      pdf.addImage(imgData, "PNG", 10, 10, 190, 0);
      pdf.save("payslip.pdf");
      toast.success("PDF downloaded successfully!");
    } catch (error) {
      console.error("Error downloading PDF:", error);
      toast.error("Failed to download PDF");
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
    toast.success("Edit mode enabled");
  };

  const handleSave = async () => {
    if (!payslipData) {
      toast.error("No payslip data to save");
      return;
    }

    try {
      // Save edited attendance data to database
      if (
        isEditing &&
        (editAttendance.absentDays !== summary?.absentDays ||
          editAttendance.totalWorkingDays !== summary?.totalWorkingDays ||
          editAttendance.presentDays !== summary?.presentDays)
      ) {
        try {
          // Update attendance summary in database
          const updatedSummary: Summary = {
            ...summary!,
            absentDays: editAttendance.absentDays,
            totalWorkingDays: editAttendance.totalWorkingDays,
            presentDays: editAttendance.presentDays,
            // Recalculate total hours based on present days
            totalmonthHours: `${editAttendance.presentDays * 9}h0m0s`,
            extraWorkLog: summary?.extraWorkLog || {},
            leavesTaken: summary?.leavesTaken || 0,
          };

          await setDoc(
            doc(
              db,
              "attendanceSummary",
              `${selectedId || payslipData.employeeId}_${payslipData.month}`
            ),
            updatedSummary
          );

          // Update local summary state
          setSummary(updatedSummary);
          toast.success("Attendance data updated successfully!");
        } catch (error) {
          console.error("Error saving attendance data:", error);
          toast.error("Error saving attendance data. Please try again.");
          return;
        }
      }

      // Update payslip data with edited values
      const updatedPayslipData = { ...payslipData, ...editData };
      setPayslipData(updatedPayslipData);
      setIsEditing(false);

      // Save updated payslip to database
      try {
        const payslipHTML = payslipRef.current?.outerHTML || "";
        const finalPayslip = { ...updatedPayslipData, payslipHTML };
        await setDoc(
          doc(
            db,
            "salaryDetails",
            `${updatedPayslipData.employeeId}_${updatedPayslipData.month}`
          ),
          finalPayslip
        );
        toast.success("Payslip updated successfully!");
      } catch (error) {
        console.error("Error saving payslip:", error);
        toast.error("Error saving payslip. Please try again.");
      }
    } catch (error) {
      console.error("Error in save operation:", error);
      toast.error("Error saving data. Please try again.");
    }
  };

  const handleCancel = () => {
    // Reset edit data to original values
    setEditData(payslipData || {});
    setEditAttendance({
      absentDays: summary?.absentDays || 0,
      totalWorkingDays: summary?.totalWorkingDays || 0,
      presentDays: summary?.presentDays || 0,
    });
    setIsEditing(false);
    toast.success("Changes cancelled");
  };

  // Calculate attendance-adjusted earnings using the same logic as SalaryForm
  const calculateAttendanceAdjustedEarnings = (
    salary: Salary,
    summary: Summary
  ) => {
    const stdDays = summary.totalWorkingDays || 22;
    const workedDays = summary.presentDays || 22;
    const absentDays = summary.absentDays || 0;

    // Calculate paid days (max 1 day absent allowed without deduction)
    const paidDays = Math.min(stdDays, workedDays + Math.min(1, absentDays));
    const paidProportion = paidDays / stdDays;

    // Calculate attendance-adjusted earnings using the same logic as SalaryForm
    const basic = Math.round(Number(salary.basicSalary || 0) * paidProportion);
    const hra = Math.round(
      Number(salary.houseRentAllowance || 0) * paidProportion
    );
    const dearness = Math.round(
      Number(salary.dearnessAllowance || 0) * paidProportion
    );
    const conveyance = Math.round(
      Number(salary.conveyanceAllowance || 0) * paidProportion
    );
    const medical = Math.round(
      Number(salary.medicalAllowance || 0) * paidProportion
    );
    const special = Math.round(
      Number(salary.specialAllowance || 0) * paidProportion
    );
    const incentives = Math.round(
      Number(salary.incentives || 0) * paidProportion
    );
    const overtime = Math.round(
      Number(salary.overtimePay || 0) * paidProportion
    );
    const otherAllowances = Math.round(
      Number(salary.otherAllowances || 0) * paidProportion
    );

    const gross =
      basic +
      hra +
      dearness +
      conveyance +
      medical +
      special +
      incentives +
      overtime +
      otherAllowances;

    // Deductions (not attendance-adjusted)
    const pf = Math.round(Number(salary.providentFund || 0));
    const proTax = Math.round(Number(salary.professionalTax || 0));
    const incomeTax = Math.round(Number(salary.incomeTax || 0));
    const extraDeductions = Math.round(Number(salary.extraDeductions || 0));
    const grossDeductions = pf + proTax + incomeTax + extraDeductions;

    const netPay = Math.max(0, gross - grossDeductions);

    return {
      basic,
      hra,
      dearness,
      conveyance,
      medical,
      special,
      incentives,
      overtime,
      otherAllowances,
      gross,
      pf,
      proTax,
      incomeTax,
      extraDeductions,
      grossDeductions,
      netPay,
      paidDays,
      paidProportion,
    };
  };

  return (
    <div className="max-w-6xl mx-auto p-4 transition-colors duration-500 dark:bg-slate-900 dark:text-white bg-white dark:bg-dark-surface text-black min-h-screen">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xs p-6 mb-6">
        <h2 className="text-center text-2xl font-bold mb-6 text-brand-700 dark:text-brand-300 transition-all duration-300">
          Auto Payslip Generator
        </h2>

        <div className="flex items-center justify-between mb-6 p-4 bg-brand-600 rounded-lg text-white">
          <img src="/logo.jpg" alt="Company Logo" className="h-16 rounded-lg" />
          <div className="text-right">
            <p className="text-lg font-semibold">
              Enkonix Software Services Pvt Ltd
            </p>
            <p className="text-sm opacity-90">Bangalore, Novel Office</p>
            <p className="text-sm opacity-90">hr@enkonix.in</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Employee
            </label>
            <EmployeeSearch
              employees={employees}
              selectedEmployee={selectedEmployee}
              onEmployeeSelect={handleEmployeeSelect}
              placeholder="Search employees by name, email, ID, or department..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Month
            </label>
            <input
              type="month"
              className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-3 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all duration-200"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"></label>
          </div>

          <div className="flex items-end">
            <button
              className={`w-full transition-all duration-300 text-white px-6 py-3 rounded-lg font-semibold shadow-sm hover:shadow-xs transform  ${
                isLoading
                  ? "bg-slate-500 cursor-not-allowed"
                  : "bg-brand-600 hover:bg-brand-700"
              }`}
              onClick={handlePreview}
              disabled={isLoading}
            >
              {isLoading ? "Loading..." : "Preview Payslip"}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Notes
          </label>
          <textarea
            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-3 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all duration-200"
            placeholder="Add any additional notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
          />
        </div>
      </div>

      {employee && salary && summary && payslipData && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xs p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white">
              Payslip Preview
            </h3>
            <div className="flex gap-2">
              {!isEditing ? (
                <button
                  className="bg-brand-600 hover:bg-brand-700 transition-all duration-300 text-white px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-2"
                  onClick={handleEdit}
                >
                  <Pencil className="w-4 h-4" /> Edit
                </button>
              ) : (
                <>
                  <button
                    className="bg-green-600 hover:bg-green-700 transition-all duration-300 text-white px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-2"
                    onClick={handleSave}
                  >
                    <Save className="w-4 h-4" /> Save
                  </button>
                  <button
                    className="bg-slate-600 hover:bg-slate-700 transition-all duration-300 text-white px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-2"
                    onClick={handleCancel}
                  >
                    <X className="w-4 h-4" /> Cancel
                  </button>
                </>
              )}

              <button
                className="bg-green-600 hover:bg-green-700 transition-all duration-300 text-white px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-2"
                onClick={downloadPDF}
              >
                <Download className="w-4 h-4" /> Download PDF
              </button>
            </div>
          </div>

          <div
            ref={payslipRef}
            className="relative bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 rounded-lg shadow-sm overflow-hidden"
          >
            {/* Background watermark */}
            <div
              className="absolute inset-0 z-0 pointer-events-none opacity-5"
              style={{
                backgroundImage: 'url("/logo.jpg")',
                backgroundRepeat: "repeat",
                backgroundSize: "100px",
                transform: "rotate(-45deg)",
                transformOrigin: "center",
              }}
            ></div>

            {/* Payslip content */}
            <div className="relative z-10">
              {/* Header */}
              <div className="bg-brand-600 text-white p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <img
                      src="/logo.jpg"
                      alt="Enkonix Logo"
                      className="h-12 w-auto rounded"
                    />
                    <div>
                      <h1 className="text-xl font-bold">
                        ENKONIX SOFTWARE SERVICES PVT LTD
                      </h1>
                      <p className="text-sm opacity-90">
                        Bangalore, Novel Office
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm opacity-90">hr@enkonix.in</p>
                  </div>
                </div>
              </div>

              {/* Payslip Title */}
              <div className="bg-slate-100 dark:bg-slate-700 border-b-2 border-slate-300 dark:border-slate-600 text-center py-3">
                <h2 className="text-lg font-bold text-slate-800 dark:text-white">
                  Payslip For{" "}
                  {new Date(month + "-01")
                    .toLocaleString("default", {
                      month: "long",
                      year: "numeric",
                    })
                    .toUpperCase()}
                </h2>
              </div>

              {/* Employee Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 border-b-2 border-slate-300 dark:border-slate-600">
                <div className="border-r-2 border-slate-300 dark:border-slate-600">
                  {[
                    ["Personnel No.", employee.employeeId],
                    ["Bank", salary.bankName],
                    ["DOJ", employee.joiningDate],
                    ["PF No.", salary.uan || "-"],
                    ["Location", employee.location || "-"],
                    ["Department", employee.department || "-"],
                  ].map(([label, value]) => (
                    <div
                      className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-600"
                      key={label}
                    >
                      <div className="bg-brand-50 dark:bg-brand-900 font-semibold p-3 border-r border-slate-200 dark:border-slate-600 text-slate-800 dark:text-white">
                        {label}
                      </div>
                      <div className="p-3 text-slate-800 dark:text-white">
                        {isEditing && label === "Bank" ? (
                          <input
                            type="text"
                            value={editData.bankName || value}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                bankName: e.target.value,
                              })
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : (
                          value || "-"
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  {[
                    ["Name", employee.name],
                    ["Bank A/c No.", salary.accountNumber],
                    [
                      "LOP Days",
                      isEditing
                        ? editAttendance.absentDays
                        : summary.absentDays || 0,
                    ],
                    [
                      "Scheduled Work Days",
                      isEditing
                        ? editAttendance.totalWorkingDays
                        : summary.totalWorkingDays || 0,
                    ],
                    [
                      "Worked Days",
                      isEditing
                        ? editAttendance.presentDays
                        : summary.presentDays || 0,
                    ],
                    ["Designation", employee.title || "-"],
                  ].map(([label, value]) => (
                    <div
                      className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-600"
                      key={label}
                    >
                      <div className="bg-brand-50 dark:bg-brand-900 font-semibold p-3 border-r border-slate-200 dark:border-slate-600 text-slate-800 dark:text-white">
                        {label}
                      </div>
                      <div className="p-3 text-slate-800 dark:text-white">
                        {isEditing && label === "Name" ? (
                          <input
                            type="text"
                            value={editData.name || value}
                            onChange={(e) =>
                              setEditData({ ...editData, name: e.target.value })
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : isEditing && label === "Bank A/c No." ? (
                          <input
                            type="text"
                            value={editData.accountNumber || value}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                accountNumber: e.target.value,
                              })
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : isEditing && label === "Designation" ? (
                          <input
                            type="text"
                            value={editData.department || value}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                department: e.target.value,
                              })
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : isEditing && label === "LOP Days" ? (
                          <input
                            type="number"
                            value={editAttendance.absentDays}
                            onChange={(e) =>
                              handleAttendanceChange(
                                "absentDays",
                                Number(e.target.value)
                              )
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : isEditing && label === "Scheduled Work Days" ? (
                          <input
                            type="number"
                            value={editAttendance.totalWorkingDays}
                            onChange={(e) =>
                              handleAttendanceChange(
                                "totalWorkingDays",
                                Number(e.target.value)
                              )
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : isEditing && label === "Worked Days" ? (
                          <input
                            type="number"
                            value={editAttendance.presentDays}
                            onChange={(e) =>
                              handleAttendanceChange(
                                "presentDays",
                                Number(e.target.value)
                              )
                            }
                            className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-1 rounded"
                          />
                        ) : (
                          value
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Earnings & Deductions */}
              <div className="grid grid-cols-1 md:grid-cols-2">
                {/* Earnings */}
                <div className="border-r-2 border-slate-300 dark:border-slate-600">
                  <div className="bg-green-100 dark:bg-green-900 border-b-2 border-slate-300 dark:border-slate-600 p-3">
                    <h3 className="font-bold text-green-800 dark:text-green-200 text-center">
                      Earnings
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-600">
                    {salary &&
                      summary &&
                      (() => {
                        const stdDays = summary.totalWorkingDays ?? 23;
                        const workedDays = summary.presentDays ?? 0;
                        const absentDays = summary.absentDays || 0;
                        const paidDays = Math.min(
                          stdDays,
                          workedDays + Math.min(1, absentDays)
                        );
                        const paidProportion = paidDays / stdDays;

                        const basic = Math.round(
                          Number(salary.basicSalary || 0) * paidProportion
                        );
                        const hra = Math.round(
                          Number(salary.houseRentAllowance || 0) *
                            paidProportion
                        );
                        const special = Math.round(
                          Number(salary.specialAllowance || 0) * paidProportion
                        );
                        const hotSkill = Math.round(
                          Number(salary.otherAllowances || 0) * paidProportion
                        );
                        const gross = basic + hra + special + hotSkill;

                        return (
                          <>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">BASIC</div>
                              <div className="text-right font-semibold">
                                ₹
                                {basic.toLocaleString("en-IN", {
                                  maximumFractionDigits: 0,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">
                                HOUSE RENT ALLOWANCE
                              </div>
                              <div className="text-right font-semibold">
                                ₹
                                {hra.toLocaleString("en-IN", {
                                  maximumFractionDigits: 0,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">
                                SPECIAL ALLOWANCE
                              </div>
                              <div className="text-right font-semibold">
                                ₹
                                {special.toLocaleString("en-IN", {
                                  maximumFractionDigits: 0,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">HOT SKILL BONUS</div>
                              <div className="text-right font-semibold">
                                ₹
                                {hotSkill.toLocaleString("en-IN", {
                                  maximumFractionDigits: 0,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 bg-green-50 dark:bg-green-900 font-bold text-slate-800 dark:text-white">
                              <div>GROSS EARNING</div>
                              <div className="text-right text-green-700 dark:text-green-300">
                                ₹
                                {gross.toLocaleString("en-IN", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                  </div>
                </div>

                {/* Deductions */}
                <div>
                  <div className="bg-red-100 dark:bg-red-900 border-b-2 border-slate-300 dark:border-slate-600 p-3">
                    <h3 className="font-bold text-red-800 dark:text-red-200 text-center">
                      Deductions
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-600">
                    {salary &&
                      (() => {
                        const pf = salary.providentFund || 0;
                        const proTax = salary.professionalTax || 0;
                        const incomeTax = salary.incomeTax || 0;

                        const grossDeductions = pf + proTax + incomeTax;

                        return (
                          <>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">PROVIDENT FUND</div>
                              <div className="text-right font-semibold">
                                ₹
                                {pf.toLocaleString("en-IN", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">
                                PROFESSIONAL TAX
                              </div>
                              <div className="text-right font-semibold">
                                ₹
                                {proTax.toLocaleString("en-IN", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                              <div className="font-medium">INCOME TAX</div>
                              <div className="text-right font-semibold">
                                ₹
                                {incomeTax.toLocaleString("en-IN", {
                                  maximumFractionDigits: 0,
                                })}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 p-3 bg-red-50 dark:bg-red-900 font-bold text-slate-800 dark:text-white">
                              <div>GROSS DEDUCTIONS</div>
                              <div className="text-right text-red-700 dark:text-red-300">
                                ₹
                                {grossDeductions.toLocaleString("en-IN", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                  </div>
                </div>
              </div>

              {/* Net Pay */}
              <div className="bg-brand-600 text-white p-4 text-center">
                <div className="text-2xl font-bold">
                  {salary &&
                    summary &&
                    (() => {
                      const stdDays = summary.totalWorkingDays || 23;
                      const workedDays = summary.presentDays || 23;
                      const absentDays = summary.absentDays || 0;
                      const paidDays = Math.min(
                        stdDays,
                        workedDays + Math.min(1, absentDays)
                      );
                      const paidProportion = paidDays / stdDays;

                      const basic = Math.round(
                        Number(salary.basicSalary || 0) * paidProportion
                      );
                      const hra = Math.round(
                        Number(salary.houseRentAllowance || 0) * paidProportion
                      );
                      const special = Math.round(
                        Number(salary.specialAllowance || 0) * paidProportion
                      );
                      const hotSkill = Math.round(
                        Number(salary.otherAllowances || 0) * paidProportion
                      );
                      const gross = basic + hra + special + hotSkill;

                      const pf = Number(salary.providentFund || 0);
                      const proTax = Number(salary.professionalTax || 0);
                      const incomeTax = Number(salary.incomeTax || 0);

                      const grossDeductions = pf + proTax + incomeTax;
                      const netPay = Math.max(
                        0,
                        (gross || 0) - grossDeductions
                      );

                      return `NET PAY ₹${netPay.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`;
                    })()}
                </div>
              </div>

              {/* Footer */}
              <div className="bg-slate-50 dark:bg-slate-700 p-4 text-center">
                <p className="text-sm italic text-slate-600 dark:text-slate-300">
                  ** This is a computer generated payslip and does not require
                  signature and stamp.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayslipGenerator;
