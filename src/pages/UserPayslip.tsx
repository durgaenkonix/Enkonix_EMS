import React, { useEffect, useState, useRef } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { getDoc, doc, getDocs, collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuthStore } from "../store/authStore";
import toast from "react-hot-toast";
import { Download } from "lucide-react";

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

const UserPayslip = () => {
  const { user } = useAuthStore();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [salary, setSalary] = useState<Salary | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [payslipData, setPayslipData] = useState<PayslipData | null>(null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const payslipRef = useRef<HTMLDivElement>(null);

  // Live subscribe to generated payslip for the selected month
  useEffect(() => {
    if (!employee || !selectedMonth) return;
    const payslipDocRef = doc(db, "salaryDetails", `${employee.employeeId || employee.id}_${selectedMonth}`);
    const unsub = onSnapshot(payslipDocRef, (snap) => {
      if (snap.exists()) setPayslipData(snap.data() as any);
    });
    return () => unsub();
  }, [employee, selectedMonth]);

  // Find employee by email
  useEffect(() => {
    const findEmployee = async () => {
      if (!user?.email) return;
      
      try {
        const employeesRef = collection(db, "employees");
        const q = query(employeesRef, where("email", "==", user.email));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          const empData = querySnapshot.docs[0].data() as Employee;
          setEmployee({ id: querySnapshot.docs[0].id, ...empData });
        } else {
          setEmployee(null);
        }
      } catch (error) {
        console.error("Error finding employee:", error);
        toast.error("Failed to find employee record");
      }
    };
    
    findEmployee();
  }, [user?.email]);

  // Fetch available payslip months
  useEffect(() => {
    const fetchAvailableMonths = async () => {
      if (!employee) return;
      
      try {
        const salaryDetailsRef = collection(db, "salaryDetails");
        const q = query(salaryDetailsRef, where("employeeId", "==", employee.employeeId || employee.id));
        const querySnapshot = await getDocs(q);
        
        const months = querySnapshot.docs.map(doc => {
          const data = doc.data();
          return data.month || "";
        }).filter(month => month);
        
        setAvailableMonths(months);
        
        // Set the most recent month as default
        if (months.length > 0) {
          setSelectedMonth(months[months.length - 1]);
        }
      } catch (error) {
        console.error("Error fetching available months:", error);
      }
    };
    
    fetchAvailableMonths();
  }, [employee]);

  // Fetch payslip data when month is selected
  useEffect(() => {
    const fetchPayslipData = async () => {
      if (!employee || !selectedMonth) return;
      
      setIsLoading(true);
      try {
        // Try to fetch existing payslip data first
        const payslipRef = doc(db, "salaryDetails", `${employee.employeeId || employee.id}_${selectedMonth}`);
        const payslipSnap = await getDoc(payslipRef);
        
        if (payslipSnap.exists()) {
          const data = payslipSnap.data() as PayslipData;
          setPayslipData(data);
          // Load salary breakdown for component display
          const monthSalarySnap = await getDoc(doc(db, "salary", `${employee.id}_${selectedMonth}`));
          const fallbackSalarySnap = monthSalarySnap.exists()
            ? monthSalarySnap
            : await getDoc(doc(db, "salary", employee.id));
          if (fallbackSalarySnap.exists()) {
            setSalary(fallbackSalarySnap.data() as Salary);
          }
          return;
        }

        // If no existing payslip, generate one from salary and attendance data
        await generatePayslipFromData();
        
      } catch (error) {
        console.error("Error fetching payslip data:", error);
        toast.error("Failed to fetch payslip data");
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchPayslipData();
  }, [employee, selectedMonth]);

  const generatePayslipFromData = async () => {
    if (!employee || !selectedMonth) return;
    
    try {
      // Fetch salary data
      const salaryRef = doc(db, "salary", employee.id);
      const salarySnap = await getDoc(salaryRef);
      
      if (!salarySnap.exists()) {
        toast.error("Salary data not found");
        return;
      }
      
      const salaryData = salarySnap.data() as Salary;
      setSalary(salaryData);

      // Fetch attendance summary
      const summaryRef = doc(db, "attendanceSummary", `${employee.id}_${selectedMonth}`);
      const summarySnap = await getDoc(summaryRef);
      
      let summaryData: Summary;
      if (summarySnap.exists()) {
        summaryData = summarySnap.data() as Summary;
      } else {
        // Create default summary data
        summaryData = {
          totalmonthHours: "0h0m0s",
          totalWorkingDays: 23,
          presentDays: 23,
          absentDays: 0,
          leavesTaken: 0,
          extraWorkLog: {},
          updatedAt: new Date().toISOString()
        };
      }
      setSummary(summaryData);

      // Per-day method aligned with SalaryForm
      // Joining-aware effective scheduled days
      const stdDays = summaryData.totalWorkingDays || 23;
      const workedDays = summaryData.presentDays || 0;
      let effectiveStdDays = stdDays;
      try {
        if (employee.joiningDate && selectedMonth) {
          const join = new Date(employee.joiningDate);
          const [yrStr, moStr] = selectedMonth.split('-');
          const yr = parseInt(yrStr, 10);
          const mo = parseInt(moStr, 10) - 1;
          const monthStart = new Date(yr, mo, 1);
          const monthEnd = new Date(yr, mo + 1, 0);
          const totalDaysInMonth = monthEnd.getDate();
          if (!isNaN(join.getTime()) && !isNaN(monthStart.getTime()) && !isNaN(monthEnd.getTime())) {
            if (join <= monthStart) {
              effectiveStdDays = stdDays;
            } else if (join > monthEnd) {
              effectiveStdDays = 0;
            } else {
              const daysFromJoining = Math.max(0, totalDaysInMonth - join.getDate() + 1);
              const proportion = totalDaysInMonth > 0 ? daysFromJoining / totalDaysInMonth : 0;
              effectiveStdDays = Math.max(0, Math.round(stdDays * proportion));
            }
          }
        }
      } catch {}
      const periodAbsent = Math.max(0, effectiveStdDays - workedDays);
      const paidDays = workedDays + Math.min(1, periodAbsent);

      const monthlySalary = (Number(salaryData.lpa || 0) * 100000) / 12;
      const salaryPerWorkingDay = effectiveStdDays > 0 ? monthlySalary / effectiveStdDays : 0;
      const earnedSalary = salaryPerWorkingDay * paidDays;

      // Deductions
      const pf = Math.round(Number(salaryData.providentFund || 0));
      const proTax = Math.round(Number(salaryData.professionalTax || 0));
      const incomeTax = Math.round(Number(salaryData.incomeTax || 0));
      const extraDeductions = Math.round(Number(salaryData.extraDeductions || 0));
      const grossDeductions = pf + proTax + incomeTax + extraDeductions;
      const netPay = Math.max(0, Math.round(earnedSalary) - grossDeductions);

      // For display, keep component-wise proportional amounts
      const paidProportion = stdDays > 0 ? paidDays / stdDays : 0;
      const basic = Math.round(Number(salaryData.basicSalary || 0) * paidProportion);
      const hra = Math.round(Number(salaryData.houseRentAllowance || 0) * paidProportion);
      const special = Math.round(Number(salaryData.specialAllowance || 0) * paidProportion);
      const hotSkill = Math.round(Number(salaryData.otherAllowances || 0) * paidProportion);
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
        employeeId: employee.employeeId || employee.id,
        name: employee.name,
        email: employee.email,
        phone: employee.phone || "",
        department: employee.department || "",
        month: selectedMonth,
        notes: "",
        accountHolderName: employee.accountHolderName || salaryData.accountHolderName || "",
        accountNumber: employee.accountNumber || salaryData.accountNumber || "",
        bankName: employee.bankName || salaryData.bankName || "",
        ifscCode: employee.ifscCode || salaryData.ifscCode || "",
        panNumber: employee.panNumber || salaryData.panNumber || "",
        esicNumber: employee.esicNumber || salaryData.esicNumber || "",
        uan: employee.uan || salaryData.uan || "",
        createdAt: new Date().toISOString(),
      };

      setPayslipData(finalData);

    } catch (error) {
      console.error("Error generating payslip:", error);
      toast.error("Failed to generate payslip");
    }
  };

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
      pdf.save(`payslip_${selectedMonth}.pdf`);
      toast.success("PDF downloaded successfully!");
    } catch (error) {
      console.error("Error downloading PDF:", error);
      toast.error("Failed to download PDF");
    }
  };

  if (!employee) {
    return (
      <div className="max-w-6xl mx-auto p-4 transition-colors duration-500 dark:bg-slate-900 dark:text-white bg-white dark:bg-dark-surface text-black min-h-screen">
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xs p-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4 text-brand-700 dark:text-brand-300">
              Employee Record Not Found
            </h2>
            <p className="text-slate-600 dark:text-slate-400">
              Please contact HR to set up your employee record.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 transition-colors duration-500 dark:bg-slate-900 dark:text-white bg-white dark:bg-dark-surface text-black min-h-screen">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xs p-6 mb-6">
        <h2 className="text-center text-2xl font-bold mb-6 text-brand-700 dark:text-brand-300 transition-all duration-300">
          My Payslip
        </h2>
        
        <div className="flex items-center justify-between mb-6 p-4 bg-brand-600 rounded-lg text-white">
          <img src="/logo.jpg" alt="Company Logo" className="h-16 rounded-lg" />
          <div className="text-right">
            <p className="text-lg font-semibold">Enkonix Software Services Pvt Ltd</p>
            <p className="text-sm opacity-90">Bangalore, Novel Office</p>
            <p className="text-sm opacity-90">hr@enkonix.in</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Select Month</label>
            <select
              className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white p-3 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all duration-200"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="">Select a month</option>
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {new Date(month + "-01").toLocaleString("default", { month: "long", year: "numeric" })}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              className={`w-full transition-all duration-300 text-white px-6 py-3 rounded-lg font-semibold shadow-sm hover:shadow-xs transform  ${
                isLoading 
                  ? 'bg-slate-500 cursor-not-allowed' 
                  : 'bg-brand-600 hover:bg-brand-700'
              }`}
              onClick={async () => {
                // Force refetch of payslip from saved salaryDetails only
                if (employee && selectedMonth) {
                  setIsLoading(true);
                  try {
                    const payslipRef = doc(db, 'salaryDetails', `${employee.employeeId || employee.id}_${selectedMonth}`);
                    const payslipSnap = await getDoc(payslipRef);
                    if (payslipSnap.exists()) {
                      setPayslipData(payslipSnap.data() as any);
                    } else {
                      setPayslipData(null);
                      toast.error('Payslip not generated yet. Please contact HR.');
                    }
                  } finally {
                    setIsLoading(false);
                  }
                }
              }}
              disabled={isLoading || !selectedMonth}
            >
              {isLoading ? 'Loading...' : 'Generate Payslip'}
            </button>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-slate-800 dark:text-white mb-2">Employee Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-slate-600 dark:text-slate-400">Name:</span>
              <span className="ml-2 font-medium text-slate-800 dark:text-white">{employee.name}</span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400">Employee ID:</span>
              <span className="ml-2 font-medium text-slate-800 dark:text-white">{employee.employeeId}</span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400">Department:</span>
              <span className="ml-2 font-medium text-slate-800 dark:text-white">{employee.department}</span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400">Designation:</span>
              <span className="ml-2 font-medium text-slate-800 dark:text-white">{employee.title}</span>
            </div>
          </div>
        </div>
      </div>

      {payslipData && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xs p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white">Payslip</h3>
            <button
              className="bg-green-600 hover:bg-green-700 transition-all duration-300 text-white px-4 py-2 rounded-lg font-semibold inline-flex items-center gap-2"
              onClick={downloadPDF}
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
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
                      <h1 className="text-xl font-bold">ENKONIX SOFTWARE SERVICES PVT LTD</h1>
                      <p className="text-sm opacity-90">Bangalore, Novel Office</p>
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
                  Payslip For {new Date(selectedMonth + "-01")
                    .toLocaleString("default", { month: "long", year: "numeric" })
                    .toUpperCase()}
                </h2>
              </div>

              {/* Employee Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 border-b-2 border-slate-300 dark:border-slate-600">
                <div className="border-r-2 border-slate-300 dark:border-slate-600">
                  {[
                    ["Personnel No.", employee.employeeId || employee.id],
                    ["Bank", payslipData.bankName],
                    ["DOJ", employee.joiningDate],
                    ["PF No.", payslipData.uan || "-"],
                    ["Location", employee.location || "-"],
                    ["Department", employee.department || "-"],
                  ].map(([label, value]) => (
                    <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-600" key={label}>
                      <div className="bg-brand-50 dark:bg-brand-900 font-semibold p-3 border-r border-slate-200 dark:border-slate-600 text-slate-800 dark:text-white">
                        {label}
                      </div>
                      <div className="p-3 text-slate-800 dark:text-white">
                        {value || "-"}
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  {[
                    ["Name", employee.name],
                    ["Bank A/c No.", payslipData.accountNumber],
                    ["LOP Days", payslipData.absentDays],
                    ["STD Days", payslipData.totalWorkingDays],
                    ["Worked Days", payslipData.presentDays],
                    ["Designation", employee.title || "-"],
                  ].map(([label, value]) => (
                    <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-600" key={label}>
                      <div className="bg-brand-50 dark:bg-brand-900 font-semibold p-3 border-r border-slate-200 dark:border-slate-600 text-slate-800 dark:text-white">
                        {label}
                      </div>
                      <div className="p-3 text-slate-800 dark:text-white">
                        {value}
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
                    <h3 className="font-bold text-green-800 dark:text-green-200 text-center">Earnings</h3>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-600">
                    {(() => {
                      const stdDays = payslipData.totalWorkingDays || 23;
                      const workedDays = payslipData.presentDays ?? 0;
                      const absentDays = payslipData.absentDays || 0;
                      const paidDays = Math.min(stdDays, workedDays + Math.min(1, absentDays));
                      const paidProportion = paidDays / stdDays;

                      const basic = Math.round(Number(salary?.basicSalary || 0) * paidProportion);
                      const hra = Math.round(Number(salary?.houseRentAllowance || 0) * paidProportion);
                      const special = Math.round(Number(salary?.specialAllowance || 0) * paidProportion);
                      const hotSkill = Math.round(Number(salary?.otherAllowances || 0) * paidProportion);
                      const gross = salary ? (basic + hra + special + hotSkill) : Number(payslipData.gross || 0);

                      return (
                        <>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">BASIC</div>
                            <div className="text-right font-semibold">
                              ₹{basic.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">HOUSE RENT ALLOWANCE</div>
                            <div className="text-right font-semibold">
                              ₹{hra.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">SPECIAL ALLOWANCE</div>
                            <div className="text-right font-semibold">
                              ₹{special.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">HOT SKILL BONUS</div>
                            <div className="text-right font-semibold">
                              ₹{hotSkill.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 bg-green-50 dark:bg-green-900 font-bold text-slate-800 dark:text-white">
                            <div>GROSS EARNING</div>
                            <div className="text-right text-green-700 dark:text-green-300">
                              ₹{gross.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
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
                    <h3 className="font-bold text-red-800 dark:text-red-200 text-center">Deductions</h3>
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-600">
                    {(() => {
                      const pf = Math.round(Number(salary?.providentFund || 0));
                      const proTax = Math.round(Number(salary?.professionalTax || 0));
                      const incomeTax = Math.round(Number(salary?.incomeTax || 0));
                      const grossDeductions = salary ? (pf + proTax + incomeTax) : Number(payslipData.deductions || 0);

                      return (
                        <>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">PROVIDENT FUND</div>
                            <div className="text-right font-semibold">
                              ₹{pf.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">PROFESSIONAL TAX</div>
                            <div className="text-right font-semibold">
                              ₹{proTax.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 text-slate-800 dark:text-white">
                            <div className="font-medium">INCOME TAX</div>
                            <div className="text-right font-semibold">
                              ₹{incomeTax.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 p-3 bg-red-50 dark:bg-red-900 font-bold text-slate-800 dark:text-white">
                            <div>GROSS DEDUCTIONS</div>
                            <div className="text-right text-red-700 dark:text-red-300">
                              ₹{grossDeductions.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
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
                  {(() => {
                    const stdDays = payslipData.totalWorkingDays || 23;
                    const workedDays = payslipData.presentDays ?? 0;
                    const absentDays = payslipData.absentDays || 0;
                    const paidDays = Math.min(stdDays, workedDays + Math.min(1, absentDays));
                    const paidProportion = paidDays / stdDays;

                    const basic = Math.round(Number(salary?.basicSalary || 0) * paidProportion);
                    const hra = Math.round(Number(salary?.houseRentAllowance || 0) * paidProportion);
                    const special = Math.round(Number(salary?.specialAllowance || 0) * paidProportion);
                    const hotSkill = Math.round(Number(salary?.otherAllowances || 0) * paidProportion);
                    const gross = salary ? (basic + hra + special + hotSkill) : Number(payslipData.gross || 0);

                    const pf = Math.round(Number(salary?.providentFund || 0));
                    const proTax = Math.round(Number(salary?.professionalTax || 0));
                    const incomeTax = Math.round(Number(salary?.incomeTax || 0));
                    const grossDeductions = salary ? (pf + proTax + incomeTax) : Number(payslipData.deductions || 0);
                    const netPay = salary ? Math.max(0, gross - grossDeductions) : Number(payslipData.net ?? (payslipData as any).netPay ?? Math.max(0, gross - grossDeductions));

                    return `NET PAY ₹${netPay.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
                  })()}
                </div>
              </div>

              {/* Footer */}
              <div className="bg-slate-50 dark:bg-slate-700 p-4 text-center">
                <p className="text-sm italic text-slate-600 dark:text-slate-300">
                  ** This is a computer generated payslip and does not require signature and stamp.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserPayslip; 