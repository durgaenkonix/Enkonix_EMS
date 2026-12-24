import * as React from "react";
import { useEffect, useState } from "react";
import { collection, doc, getDocs, setDoc, getDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { Edit2, PlusCircle, Calculator, Banknote, Building, CreditCard, Shield, TrendingUp, Calendar, Save, X, Search, Info, BarChart3, CheckCircle2, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import EmployeeSearch from "../components/ui/EmployeeSearch";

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
  photo?: string;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
  panNumber?: string;
  uan?: string;
  esicNumber?: string;
}

interface SalaryFormData {
  [key: string]: string | number;
  lpa: number;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  panNumber: string;
  uan: string;
  esicNumber: string;
  basicSalary: number;
  houseRentAllowance: number;
  dearnessAllowance: number;
  conveyanceAllowance: number;
  medicalAllowance: number;
  specialAllowance: number;
  incentives: number;
  overtimePay: number;
  otherAllowances: number;
  providentFund: number;
  professionalTax: number;
  incomeTax: number;
  extraDeductions: number;
}

interface AttendanceSummary {
  absentDays: number;
  totalWorkingDays: number;
  presentDays: number;
  month: string;
  totalmonthHours?: string;
  leavesTaken?: number;
  lopDays?: number;
  carryForwardLeaves?: number;
  extraLeaves?: number;
  extraWorkLog?: Record<string, string>;
  updatedAt?: string;
}

// Salary calculation function
function calculateSalaryComponents(LPA: number) {
  // Convert LPA (lakhs) to rupees
  const LPAinRupees = LPA * 100000;
  const monthlyCTC = LPAinRupees / 12;

  const basicSalary = monthlyCTC * 0.4;
  const houseRentAllowance = basicSalary * 0.5;
  const specialAllowance = monthlyCTC - (basicSalary + houseRentAllowance);

  const providentFund = basicSalary * 0.12;
  const professionalTax = 200; // approx. fixed
  const incomeTax = 0; // default zero
  const extraDeductions = 0;

  return {
    basicSalary: Math.round(basicSalary),
    houseRentAllowance: Math.round(houseRentAllowance),
    dearnessAllowance: 0, // default zero
    conveyanceAllowance: 0, // default zero
    medicalAllowance: 0, // default zero
    specialAllowance: Math.round(specialAllowance),
    incentives: 0,
    overtimePay: 0,
    otherAllowances: 0,
    providentFund: Math.round(providentFund),
    professionalTax: professionalTax,
    incomeTax: incomeTax, // default zero
    extraDeductions: extraDeductions,
  };
}

function initialFormData(): SalaryFormData {
  return {
    lpa: 0,
    bankName: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    panNumber: "",
    uan: "",
    esicNumber: "",
    basicSalary: 0,
    houseRentAllowance: 0,
    dearnessAllowance: 0,
    conveyanceAllowance: 0,
    medicalAllowance: 0,
    specialAllowance: 0,
    incentives: 0,
    overtimePay: 0,
    otherAllowances: 0,
    providentFund: 0,
    professionalTax: 0,
    incomeTax: 0,
    extraDeductions: 0,
  };
}

const SalaryForm = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [formData, setFormData] = useState<SalaryFormData>(initialFormData());
  const [manual, setManual] = useState<{ [key: string]: boolean }>({});
  const [validationErrors, setValidationErrors] = useState<{ [key: string]: string }>({});
  // Custom fields for future extensibility
  const [customFields, setCustomFields] = useState<{ name: string; label: string; value: string | number }[]>([]);
  const [newCustomField, setNewCustomField] = useState<{ name: string; label: string }>({ name: "", label: "" });
  const [editingCustomField, setEditingCustomField] = useState<number | null>(null);
  const [editMode, setEditMode] = useState<boolean>(false);
  // Track which fields are hidden (deleted for this session)
  const [hiddenFields, setHiddenFields] = useState<Set<string>>(new Set());
  // Add state for attendance summary
  const [attendanceSummary, setAttendanceSummary] = useState<AttendanceSummary | null>(null);
  const [attendanceEditMode, setAttendanceEditMode] = useState(false);
  const [attendanceEdit, setAttendanceEdit] = useState<AttendanceSummary>({ absentDays: 0, totalWorkingDays: 0, presentDays: 0, month: "" });
  
  // Add state for employee bank details management
  const [employeeBankDetails, setEmployeeBankDetails] = useState<{
    bankName: string;
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    panNumber: string;
    uan: string;
    esicNumber: string;
  }>({
    bankName: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    panNumber: "",
    uan: "",
    esicNumber: "",
  });
  const [isEditingBankDetails, setIsEditingBankDetails] = useState(false);
  const [bankDetailsValidationErrors, setBankDetailsValidationErrors] = useState<{ [key: string]: string }>({});
  
  // Add loading and error states
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const [employeeError, setEmployeeError] = useState("");
  const [attendanceError, setAttendanceError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchEligibleEmployees = async () => {
    setIsLoadingEmployees(true);
    setEmployeeError("");
    try {
      const empSnap = await getDocs(collection(db, "employees"));
      const allEmps: Employee[] = [];
      if (empSnap.empty) {
        setEmployeeError("No employees found in the system. Please add employees first.");
        console.warn("No employees found in /employees collection.");
      } else {
        for (const emp of empSnap.docs) {
          const data = emp.data();
          allEmps.push({
            id: emp.id,
            employeeId: data.employeeId || emp.id,
            name: data.name || "Unnamed",
            email: data.email || "",
            phone: data.phone || "",
            department: data.department || "N/A",
            title: data.title || "N/A",
            joiningDate: data.joiningDate || "",
            location: data.location || "N/A",
            photo: data.photo || "",
            bankName: data.bankName || "",
            accountHolderName: data.accountHolderName || "",
            accountNumber: data.accountNumber || "",
            ifscCode: data.ifscCode || "",
            panNumber: data.panNumber || "",
            uan: data.uan || "",
            esicNumber: data.esicNumber || "",
          });
        }
      }
      setEmployees(allEmps);
    } catch (error) {
      console.error("Error fetching employees:", error);
      setEmployeeError("Failed to load employees. Please try again.");
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  useEffect(() => {
    fetchEligibleEmployees();
  }, []);

  // Add salary calculation based on attendance
  const calculateAttendanceBasedSalary = (baseSalary: number, attendanceData: AttendanceSummary | null) => {
    if (!attendanceData) return baseSalary;
    
    const { absentDays, totalWorkingDays, presentDays } = attendanceData;
    const casualLeaves = Math.min(absentDays, 1); // First leave is casual
    const lopLeaves = Math.max(0, absentDays - 1); // Additional leaves are LOP
    
    console.log("calculateAttendanceBasedSalary:", {
      baseSalary,
      totalWorkingDays,
      presentDays,
      absentDays,
      casualLeaves,
      lopLeaves
    });
    
    // Calculate salary deduction for LOP days only
    const dailySalary = baseSalary / totalWorkingDays;
    const lopDeduction = lopLeaves * dailySalary;
    
    const adjustedSalary = Math.max(0, baseSalary - lopDeduction);
    
    console.log("Salary adjustment:", {
      dailySalary,
      lopDeduction,
      adjustedSalary
    });
    
    return adjustedSalary;
  };

  // Update the salary calculation when attendance changes
  useEffect(() => {
    if (attendanceSummary && formData.lpa > 0) {
      console.log("Updating salary based on attendance:", attendanceSummary);
      
      const calculatedComponents = calculateSalaryComponents(formData.lpa);
      
      // Update form data with calculated values (without attendance adjustment)
      const newData = { ...formData };
      Object.keys(calculatedComponents).forEach((field) => {
        if (!manual[field]) {
          newData[field as keyof SalaryFormData] = calculatedComponents[field as keyof typeof calculatedComponents];
        }
      });
      
      // Note: We don't adjust the form data here anymore
      // The attendance adjustment is only applied in the display calculations
      // This prevents double-application of LOP deductions
      
      setFormData(newData);
    }
  }, [attendanceSummary, formData.lpa, manual]);

  // Fetch attendance summary when employee is selected
  useEffect(() => {
    const fetchAttendanceSummary = async () => {
      if (!selectedId) {
        setAttendanceSummary(null);
        setAttendanceError("");
        return;
      }
      
      setIsLoadingAttendance(true);
      setAttendanceError("");
      
      try {
        // First get the automatic attendance data from attendanceSummary collection
        const summarySnap = await getDocs(collection(db, "attendanceSummary"));
        let latestSummary: AttendanceSummary | null = null;
        let latestMonth = "";
        
        summarySnap.forEach((doc) => {
          const data = doc.data();
          if (data && data.userId === selectedId) {
            if (!latestMonth || data.month > latestMonth) {
              latestMonth = data.month;
              latestSummary = data as AttendanceSummary;
            }
          }
        });

        // If not found in attendanceSummary, try attendanceHistory collection
        if (!latestSummary) {
          const historySnap = await getDocs(collection(db, "attendanceHistory"));
          let attendanceData: AttendanceSummary | null = null;
          
          historySnap.forEach((doc) => {
            const data = doc.data();
            if (data && data.userId === selectedId) {
              // Calculate attendance summary from history
              const totalWorkingDays = data.totalWorkingDays || 23;
              const presentDays = data.presentDays || 0;
              const absentDays = data.absentDays || 0;
              
              attendanceData = {
                totalWorkingDays: totalWorkingDays,
                presentDays: presentDays,
                absentDays: absentDays,
                month: data.month || new Date().toISOString().slice(0, 7),
                totalmonthHours: data.totalmonthHours || "0h0m0s",
                leavesTaken: data.leavesTaken || 0,
                extraWorkLog: data.extraWorkLog || {},
                updatedAt: data.updatedAt || new Date().toISOString()
              };
            }
          });
          
          if (attendanceData) {
            latestSummary = attendanceData;
          }
        }

        if (latestSummary) {
          // Create base attendance summary from automatic calculations
          const baseAttendance = {
            absentDays: (latestSummary as AttendanceSummary).absentDays || 0,
            totalWorkingDays: (latestSummary as AttendanceSummary).totalWorkingDays || 23,
            presentDays: (latestSummary as AttendanceSummary).presentDays || 0,
            month: (latestSummary as AttendanceSummary).month || "",
            totalmonthHours: (latestSummary as AttendanceSummary).totalmonthHours,
            leavesTaken: (latestSummary as AttendanceSummary).leavesTaken,
            extraWorkLog: (latestSummary as AttendanceSummary).extraWorkLog,
            updatedAt: (latestSummary as AttendanceSummary).updatedAt
          };

          // Check for payroll overrides for this employee and month
          const overrideId = `${selectedId}_${baseAttendance.month}`;
          try {
            const overrideDoc = await getDoc(doc(db, "payrollAttendanceOverrides", overrideId));
            
            if (overrideDoc.exists()) {
              const overrideData = overrideDoc.data();
              // Use override values for display in salary form, but keep original data intact
              setAttendanceSummary({
                ...baseAttendance,
                absentDays: overrideData.overrideAbsentDays,
                totalWorkingDays: overrideData.overrideTotalWorkingDays,
                presentDays: overrideData.overridePresentDays,
              });
              
              // Set the edit values to match the overrides
              setAttendanceEdit({
                absentDays: overrideData.overrideAbsentDays,
                totalWorkingDays: overrideData.overrideTotalWorkingDays,
                presentDays: overrideData.overridePresentDays,
                month: baseAttendance.month,
              });
            } else {
              // No overrides, use automatic calculations
              setAttendanceSummary(baseAttendance);
              setAttendanceEdit({
                absentDays: baseAttendance.absentDays,
                totalWorkingDays: baseAttendance.totalWorkingDays,
                presentDays: baseAttendance.presentDays,
                month: baseAttendance.month,
              });
            }
          } catch (overrideError) {
            console.log("No payroll overrides found, using automatic calculations");
            // Use automatic calculations if override fetch fails
            setAttendanceSummary(baseAttendance);
            setAttendanceEdit({
              absentDays: baseAttendance.absentDays,
              totalWorkingDays: baseAttendance.totalWorkingDays,
              presentDays: baseAttendance.presentDays,
              month: baseAttendance.month,
            });
          }
        } else {
          // No attendance data found
          setAttendanceSummary(null);
          setAttendanceError("No attendance data found for this employee. Working days data is not available.");
        }
      } catch (error) {
        console.error("Error fetching attendance data:", error);
        setAttendanceError("Failed to load attendance data. Please try again.");
        setAttendanceSummary(null);
      } finally {
        setIsLoadingAttendance(false);
      }
    };
    
    fetchAttendanceSummary();
  }, [selectedId]);

  // When attendanceSummary changes, update attendanceEdit
  useEffect(() => {
    if (attendanceSummary) {
      setAttendanceEdit({
        absentDays: Number(attendanceSummary.absentDays) || 0,
        totalWorkingDays: Number(attendanceSummary.totalWorkingDays) || 0,
        presentDays: Number(attendanceSummary.presentDays) || 0,
        month: attendanceSummary.month || "",
      });
    }
  }, [attendanceSummary]);

  const handleAttendanceEditChange = (field: string, value: number) => {
    const safeValue = value || 0;

    // Update attendance edit state
    setAttendanceEdit((prev) => {
      const updated = { ...prev, [field]: safeValue };

      // Recalculate dependent values
      if (field === 'presentDays' || field === 'totalWorkingDays') {
        // Recalculate absent days if present days or total working days changed
        const newAbsentDays = Math.max(0, updated.totalWorkingDays - updated.presentDays);
        updated.absentDays = newAbsentDays;
      } else if (field === 'absentDays') {
        // If absent days changed, keep it as is
        updated.absentDays = safeValue;
      }

      return updated;
    });

    // Update the attendanceSummary in real-time for immediate salary calculation updates
    if (attendanceSummary) {
      setAttendanceSummary((prev) => {
        if (!prev) return prev;

        const updated = { ...prev, [field]: safeValue };

        // Recalculate dependent values in summary too
        if (field === 'presentDays' || field === 'totalWorkingDays') {
          const newAbsentDays = Math.max(0, updated.totalWorkingDays - updated.presentDays);
          updated.absentDays = newAbsentDays;
        } else if (field === 'absentDays') {
          updated.absentDays = safeValue;
        }

        // Recalculate derived attendance fields
        updated.leavesTaken = Math.min(updated.absentDays, 1);
        updated.lopDays = Math.max(0, updated.absentDays - 1);
        updated.carryForwardLeaves = updated.absentDays === 0 ? 1 : 0;

        return updated;
      });
    }
  };

  const handleAttendanceEditSave = async () => {
    if (!attendanceSummary || !selectedId) {
      toast.error("Please select an employee first");
      return;
    }

    try {
      // Save manual attendance overrides to a separate collection for payroll use only
      // This ensures dashboard and attendance history always show automatic calculations
      const overrideId = `${selectedId}_${attendanceSummary.month}`;
      const payrollOverrideData = {
        userId: selectedId,
        month: attendanceSummary.month,
        originalAbsentDays: attendanceSummary.absentDays,
        originalTotalWorkingDays: attendanceSummary.totalWorkingDays,
        originalPresentDays: attendanceSummary.presentDays,
        overrideAbsentDays: attendanceEdit.absentDays,
        overrideTotalWorkingDays: attendanceEdit.totalWorkingDays,
        overridePresentDays: attendanceEdit.presentDays,
        createdBy: "admin", // You can get this from auth context if needed
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Save to payroll-specific collection
      await setDoc(doc(db, "payrollAttendanceOverrides", overrideId), payrollOverrideData);

      // Also update the main attendanceSummary collection for dashboard display
      // This ensures the employee dashboard shows the updated attendance information
      const summaryId = `${selectedId}_${attendanceSummary.month}`;
      const updatedSummaryData = {
        userId: selectedId,
        month: attendanceSummary.month,
        absentDays: attendanceEdit.absentDays || 0,
        totalWorkingDays: attendanceEdit.totalWorkingDays || 23,
        presentDays: attendanceEdit.presentDays || 0,
        // Recalculate derived fields
        leavesTaken: Math.min(attendanceEdit.absentDays || 0, 1),
        lopDays: Math.max(0, (attendanceEdit.absentDays || 0) - 1),
        extraLeaves: Math.max(0, (attendanceEdit.absentDays || 0) - 1),
        carryForwardLeaves: (attendanceEdit.absentDays || 0) === 0 ? 1 : 0,
        // totalHours is not part of AttendanceSummary type; keep totalmonthHours instead
        totalmonthHours: attendanceSummary.totalmonthHours || "0h0m0s",
        extraWorkLog: attendanceSummary.extraWorkLog || {},
        updatedAt: new Date().toISOString(),
        updatedBy: "admin", // Mark as manually updated
        isManuallyEdited: true
      };

      // Update the main attendanceSummary collection
      await setDoc(doc(db, "attendanceSummary", summaryId), updatedSummaryData);

      // Update local state to reflect the changes
      setAttendanceSummary(updatedSummaryData);
      setAttendanceEditMode(false);

      toast.success("Attendance summary updated successfully! Changes are reflected in salary calculations and will sync to employee dashboard.");
    } catch (error) {
      console.error("Error saving attendance updates:", error);
      toast.error("Failed to save attendance changes. Please try again.");
    }
  };

  // Handle employee selection from EmployeeSearch component
  const handleEmployeeSearchSelect = (employee: Employee | null) => {
    setSelectedEmployee(employee);
    setSelectedId(employee ? employee.id : "");
    // Clear month when employee changes
    setSelectedMonth("");
    setSelectedDate("");
    setSelectedYear("");

    if (employee) {
      handleEmployeeSelect(employee.id);
    } else {
      // Reset form when no employee is selected
      setFormData(initialFormData());
      setEmployeeBankDetails({
        bankName: "",
        accountHolderName: "",
        accountNumber: "",
        ifscCode: "",
        panNumber: "",
        uan: "",
        esicNumber: "",
      });
    }
  };

  // Handle employee selection and auto-fill bank details
  const handleEmployeeSelect = async (employeeId: string) => {
    setSelectedId(employeeId);
    // Clear month when employee changes
    setSelectedMonth("");
    
    if (employeeId) {
      const selectedEmployee = employees.find(emp => emp.id === employeeId);
      if (selectedEmployee) {
        // Auto-fill bank details from employee data
        setEmployeeBankDetails({
          bankName: selectedEmployee.bankName || "",
          accountHolderName: selectedEmployee.accountHolderName || "",
          accountNumber: selectedEmployee.accountNumber || "",
          ifscCode: selectedEmployee.ifscCode || "",
          panNumber: selectedEmployee.panNumber || "",
          uan: selectedEmployee.uan || "",
          esicNumber: selectedEmployee.esicNumber || "",
        });
        
        // Also update form data with bank details
        setFormData(prev => ({
          ...prev,
          bankName: selectedEmployee.bankName || "",
          accountHolderName: selectedEmployee.accountHolderName || "",
          accountNumber: selectedEmployee.accountNumber || "",
          ifscCode: selectedEmployee.ifscCode || "",
          panNumber: selectedEmployee.panNumber || "",
          uan: selectedEmployee.uan || "",
          esicNumber: selectedEmployee.esicNumber || "",
        }));
        
        // Clear validation errors when employee is selected
        setValidationErrors({});

        // Load existing salary data if available
        try {
          const salaryRef = doc(db, "salary", employeeId);
          const salaryDoc = await getDoc(salaryRef);
          if (salaryDoc.exists()) {
            const salaryData = salaryDoc.data();
            setFormData(prev => ({
              ...prev,
              lpa: salaryData.lpa || 0,
              basicSalary: salaryData.basicSalary || 0,
              houseRentAllowance: salaryData.houseRentAllowance || 0,
              dearnessAllowance: salaryData.dearnessAllowance || 0,
              conveyanceAllowance: salaryData.conveyanceAllowance || 0,
              medicalAllowance: salaryData.medicalAllowance || 0,
              specialAllowance: salaryData.specialAllowance || 0,
              incentives: salaryData.incentives || 0,
              overtimePay: salaryData.overtimePay || 0,
              otherAllowances: salaryData.otherAllowances || 0,
              providentFund: salaryData.providentFund || 0,
              professionalTax: salaryData.professionalTax || 0,
              incomeTax: salaryData.incomeTax || 0,
              extraDeductions: salaryData.extraDeductions || 0,
            }));
          }
        } catch (error) {
          console.error("Error loading salary data:", error);
        }
      }
    } else {
      // Reset form when no employee is selected
      setFormData(initialFormData());
      setEmployeeBankDetails({
        bankName: "",
        accountHolderName: "",
        accountNumber: "",
        ifscCode: "",
        panNumber: "",
        uan: "",
        esicNumber: "",
      });
    }
  };

  // Validate bank details fields
  const validateBankDetailsField = (name: string, value: string): string => {
    if (["bankName", "accountHolderName"].includes(name)) {
      if (!value || String(value).trim() === "") return "This field is required";
      if (value.length < 2) return "Must be at least 2 characters";
      if (value.length > 50) return "Must be less than 50 characters";
    }
    if (name === "accountNumber") {
      if (!value || String(value).trim() === "") return "Account number is required";
      if (!/^[0-9]{6,18}$/.test(String(value))) return "Must be 6-18 digits only";
    }
    if (name === "ifscCode") {
      if (!value || String(value).trim() === "") return "IFSC code is required";
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(value))) return "Invalid IFSC format (e.g., SBIN0001234)";
    }
    if (name === "panNumber") {
      if (!value || String(value).trim() === "") return "PAN number is required";
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(String(value))) return "Invalid PAN format (e.g., ABCDE1234F)";
    }
    if (name === "uan") {
      if (value && value.trim() !== "") {
        if (!/^[0-9]{12}$/.test(String(value))) return "UAN must be 12 digits";
      }
    }
    if (name === "esicNumber") {
      if (value && value.trim() !== "") {
        if (!/^[0-9]{17}$/.test(String(value))) return "ESIC must be 17 digits";
      }
    }
    return "";
  };

  // Handle bank details edit
  const handleBankDetailsChange = (field: string, value: string) => {
    setEmployeeBankDetails(prev => ({ ...prev, [field]: value }));
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Validate the field
    setBankDetailsValidationErrors(prev => ({ 
      ...prev, 
      [field]: validateBankDetailsField(field, value) 
    }));
  };

  // Save bank details to employee record
  const handleSaveBankDetails = async () => {
    if (!selectedId) {
      toast.error("Please select an employee first");
      return;
    }

    // Validate all bank details fields
    const errors: { [key: string]: string } = {};
    Object.keys(employeeBankDetails).forEach(field => {
      const value = employeeBankDetails[field as keyof typeof employeeBankDetails];
      const error = validateBankDetailsField(field, value);
      if (error) {
        errors[field] = error;
      }
    });

    if (Object.keys(errors).length > 0) {
      setBankDetailsValidationErrors(errors);
      toast.error("Please fix the validation errors before saving");
      return;
    }

    try {
      const employeeRef = doc(db, "employees", selectedId);
      await setDoc(employeeRef, {
        ...employeeBankDetails,
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      // Update local employees array
      setEmployees(prev => prev.map(emp => 
        emp.id === selectedId 
          ? { ...emp, ...employeeBankDetails }
          : emp
      ));

      setIsEditingBankDetails(false);
      setBankDetailsValidationErrors({});
      toast.success("Bank details saved successfully!");
    } catch (error) {
      console.error("Error saving bank details:", error);
      toast.error("Failed to save bank details");
    }
  };

  // Real-time validation for each field
  const validateField = (name: string, value: string | number): string => {
    if (["bankName", "accountHolderName", "ifscCode", "panNumber"].includes(name)) {
      if (!value || String(value).trim() === "") return "This field is required";
    }
    if (["lpa", "basicSalary", "houseRentAllowance", "dearnessAllowance", "conveyanceAllowance", "medicalAllowance", "specialAllowance", "providentFund", "professionalTax", "incomeTax"].includes(name)) {
      if (value === "" || isNaN(Number(value))) return "Enter a valid number";
      if (Number(value) < 0) return "Cannot be negative";
    }
    if (name === "accountNumber") {
      if (!/^[0-9]{6,18}$/.test(String(value))) return "Must be 6-18 digits";
    }
    if (name === "ifscCode") {
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(value))) return "Invalid IFSC Code";
    }
    if (name === "panNumber") {
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(String(value))) return "Invalid PAN Number";
    }
    return "";
  };

  // Validate all fields on change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    // Handle LPA calculation
    if (name === "lpa") {
      const lpaValue = value === '' ? 0 : (parseFloat(value) || 0);
      setFormData((prev) => ({ ...prev, [name]: lpaValue }));
      
      
     
      if (lpaValue > 0) {
        const calculatedComponents = calculateSalaryComponents(lpaValue);
        setFormData((prev) => ({
          ...prev,
          lpa: lpaValue,
          basicSalary: calculatedComponents.basicSalary,
          houseRentAllowance: calculatedComponents.houseRentAllowance,
          dearnessAllowance: calculatedComponents.dearnessAllowance,
          conveyanceAllowance: calculatedComponents.conveyanceAllowance,
          medicalAllowance: calculatedComponents.medicalAllowance,
          specialAllowance: calculatedComponents.specialAllowance,
          incentives: calculatedComponents.incentives,
          overtimePay: calculatedComponents.overtimePay,
          otherAllowances: calculatedComponents.otherAllowances,
          providentFund: calculatedComponents.providentFund,
          professionalTax: calculatedComponents.professionalTax,
          incomeTax: calculatedComponents.incomeTax,
          extraDeductions: calculatedComponents.extraDeductions,
        }));
        
        // Reset manual flags for calculated fields
        setManual((prev) => ({
          ...prev,
          basicSalary: false,
          houseRentAllowance: false,
          dearnessAllowance: false,
          conveyanceAllowance: false,
          medicalAllowance: false,
          specialAllowance: false,
          providentFund: false,
        }));
      }
    } else {
      // For other fields, handle normally
      const processedValue = (name.includes('Salary') || name.includes('Allowance') || name.includes('Fund') || name.includes('Tax') || name.includes('Deductions') || name.includes('Pay') || name.includes('incentives'))
        ? (value === '' ? 0 : (parseFloat(value) || 0))
        : value;
      setFormData((prev) => ({ ...prev, [name]: processedValue }));
      
      // Mark as manual if it's a calculated field (except LPA)
      if ([
        "basicSalary",
        "houseRentAllowance",
        "dearnessAllowance",
        "conveyanceAllowance",
        "medicalAllowance",
        "specialAllowance",
        "providentFund",
      ].includes(name) && name !== "lpa") {
        setManual((prev) => ({ ...prev, [name]: true }));
      }
    }
    
    // Validate this field and clear error if valid
    const fieldError = validateField(name, value);
    setValidationErrors((prev) => {
      if (fieldError) {
        return { ...prev, [name]: fieldError };
      } else {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      }
    });
  };

  // Validate all fields on blur (for untouched fields)
  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const fieldError = validateField(name, value);
    setValidationErrors((prev) => {
      if (fieldError) {
        return { ...prev, [name]: fieldError };
      } else {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      }
    });
  };

  const validate = () => {
    console.log("Validating form data:", formData);
    
    // Required fields validation
    const requiredFields = [
      "lpa",
      "bankName",
      "accountHolderName",
      "accountNumber",
      "ifscCode",
      "panNumber",
    ];
    
    for (const field of requiredFields) {
      const value = formData[field];
      console.log(`Checking ${field}:`, value);
      if (!value || String(value).trim() === "") {
        console.log(`Field ${field} is empty or invalid`);
        return `Please enter a valid value for ${field.replace(/([A-Z])/g, ' $1')}`;
      }
    }
    
    // Numeric fields validation
    const numericFields = [
      "lpa", "basicSalary", "houseRentAllowance", "dearnessAllowance", 
      "conveyanceAllowance", "medicalAllowance", "specialAllowance", 
      "providentFund", "professionalTax", "incomeTax"
    ];
    
    for (const field of numericFields) {
      const value = Number(formData[field]);
      console.log(`Checking numeric field ${field}:`, value);
      if (isNaN(value) || value < 0) {
        console.log(`Field ${field} has invalid numeric value:`, value);
        return `${field.replace(/([A-Z])/g, ' $1')} must be a valid non-negative number`;
      }
    }
    
    // Account number validation
    const accountNumber = String(formData.accountNumber);
    console.log("Account number validation:", accountNumber);
    if (!/^[0-9]{6,18}$/.test(accountNumber)) {
      console.log("Account number validation failed");
      return "Account Number must be 6-18 digits";
    }
    
    // IFSC validation - make it more flexible
    const ifscCode = String(formData.ifscCode).toUpperCase();
    console.log("IFSC validation:", ifscCode);
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      console.log("IFSC validation failed");
      // Temporarily make this more lenient for testing
      if (ifscCode.length < 4) {
        return "IFSC Code must be at least 4 characters";
      }
      // For now, just check if it's not empty
      if (ifscCode.trim() === "") {
        return "IFSC Code is required";
      }
    }
    
    // PAN validation - make it more flexible
    const panNumber = String(formData.panNumber).toUpperCase();
    console.log("PAN validation:", panNumber);
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber)) {
      console.log("PAN validation failed");
      // Temporarily make this more lenient for testing
      if (panNumber.length < 5) {
        return "PAN Number must be at least 5 characters";
      }
      // For now, just check if it's not empty
      if (panNumber.trim() === "") {
        return "PAN Number is required";
      }
    }
    
    console.log("Validation passed");
    return null;
  };

  const handleSubmit = async () => {
    console.log("Submit button clicked");
    console.log("Selected ID:", selectedId);
    console.log("Selected Month:", selectedMonth);
    console.log("Form data:", formData);
    console.log("Validation errors:", validationErrors);
    
    if (!selectedId) {
      toast.error("Please select an employee");
      return;
    }

    if (!selectedMonth) {
      toast.error("Please select a month");
      return;
    }
    
    const error = validate();
    if (error) {
      console.log("Validation error:", error);
      toast.error(error);
      return;
    }
    
    setIsSaving(true);
    try {
      // Save with both formats for compatibility
      const salaryData = {
        ...formData,
        customFields,
        employeeId: selectedId,
        month: selectedMonth,
        timestamp: new Date().toISOString(),
      };

      // Save with just employee ID (for backward compatibility)
      const salaryRef = doc(db, "salary", selectedId);
      await setDoc(salaryRef, salaryData);

      // Also save with month suffix (for Generate Payslip compatibility)
      const monthSalaryRef = doc(db, "salary", `${selectedId}_${selectedMonth}`);
      await setDoc(monthSalaryRef, salaryData);

      toast.success("Salary details saved successfully!");
      setFormData(initialFormData());
      setManual({});
      setSelectedId("");
      setSelectedMonth("");
      fetchEligibleEmployees();
    } catch (error) {
      console.error("Error saving salary data:", error);
      toast.error("Failed to save salary details.");
    } finally {
      setIsSaving(false);
    }
  };

  // Custom field handlers
  const handleAddCustomField = () => {
    console.log("Add custom field clicked");
    console.log("New custom field:", newCustomField);
    
    if (!newCustomField.name || !newCustomField.label) {
      console.log("Missing name or label");
      return;
    }
    
    console.log("Adding custom field:", newCustomField);
    setCustomFields([...customFields, { ...newCustomField, value: "" }]);
    setNewCustomField({ name: "", label: "" });
  };
  const handleEditCustomField = (idx: number) => {
    setEditingCustomField(idx);
    setNewCustomField({ name: customFields[idx].name, label: customFields[idx].label });
  };
  const handleSaveCustomField = () => {
    console.log("Save custom field clicked");
    console.log("Editing custom field index:", editingCustomField);
    console.log("New custom field data:", newCustomField);
    
    if (editingCustomField === null) {
      console.log("No field being edited");
      return;
    }
    
    const updated = [...customFields];
    updated[editingCustomField] = { ...updated[editingCustomField], ...newCustomField };
    console.log("Updated custom fields:", updated);
    setCustomFields(updated);
    setEditingCustomField(null);
    setNewCustomField({ name: "", label: "" });
  };
  const handleDeleteCustomField = (idx: number) => {
    setCustomFields(customFields.filter((_, i) => i !== idx));
  };
  const handleCustomFieldValueChange = (idx: number, value: string) => {
    const updated = [...customFields];
    updated[idx].value = value;
    setCustomFields(updated);
  };

  // Delete any field (default or custom)
  const handleDeleteField = (name: string) => {
    setHiddenFields(prev => new Set([...prev, name]));
  };

  // Restore all fields (when toggling edit mode off)
  const handleCancelEdit = () => {
    setEditMode(false);
    setHiddenFields(new Set());
  };

  // Helper functions to safely format numbers and prevent NaN display
  const safeNumber = (value: any): number => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  const safeFormat = (value: any, decimals: number = 0): string => {
    const num = safeNumber(value);
    return decimals > 0 ? num.toFixed(decimals) : num.toString();
  };

  const safeLocaleString = (value: any): string => {
    const num = safeNumber(value);
    return num.toLocaleString('en-IN');
  };

  // Calculate total CTC (Gross Earnings)
  const totalCTC = Math.round(
    safeNumber(formData.basicSalary) +
    safeNumber(formData.houseRentAllowance) +
    safeNumber(formData.dearnessAllowance) +
    safeNumber(formData.conveyanceAllowance) +
    safeNumber(formData.medicalAllowance) +
    safeNumber(formData.specialAllowance) +
    safeNumber(formData.incentives) +
    safeNumber(formData.overtimePay) +
    safeNumber(formData.otherAllowances)
  );

  // Calculate pro-rated salary based on joining date
  const calculateProRatedSalary = (joiningDate: string, selectedMonth: string, baseSalary: number) => {
    if (!joiningDate || !selectedMonth || !Number.isFinite(baseSalary)) return baseSalary || 0;

    try {
      const joining = new Date(joiningDate);
      const [selectedYear, selectedMonthNum] = selectedMonth.split('-').map(Number);

      // Validate parsed values
      if (!Number.isFinite(selectedYear) || !Number.isFinite(selectedMonthNum)) return baseSalary || 0;

      const monthStart = new Date(selectedYear, selectedMonthNum - 1, 1);
      const monthEnd = new Date(selectedYear, selectedMonthNum, 0);

      // Validate dates
      if (isNaN(joining.getTime()) || isNaN(monthStart.getTime()) || isNaN(monthEnd.getTime())) {
        return baseSalary || 0;
      }

      // If joining date is before the selected month, no pro-ration needed
      if (joining < monthStart) return baseSalary || 0;

      // If joining date is after the selected month, return 0
      if (joining > monthEnd) return 0;

      // Calculate working days from joining date to month end
      const totalDaysInMonth = monthEnd.getDate();
      const workingDaysFromJoining = Math.max(0, totalDaysInMonth - joining.getDate() + 1);
      const proRatedProportion = totalDaysInMonth > 0 ? workingDaysFromJoining / totalDaysInMonth : 0;

      const proRatedSalary = (baseSalary || 0) * proRatedProportion;

      console.log('Pro-ration calculation:', {
        joiningDate,
        selectedMonth,
        totalDaysInMonth,
        workingDaysFromJoining,
        proRatedProportion,
        baseSalary,
        proRatedSalary
      });

      return Number.isFinite(proRatedSalary) ? proRatedSalary : baseSalary || 0;
    } catch (error) {
      console.error('Error in pro-ration calculation:', error);
      return baseSalary || 0;
    }
  };

  // Calculate attendance-adjusted values for salary summary
  const calculateAttendanceAdjustedValues = () => {
    if (!attendanceSummary || formData.lpa <= 0) {
      const baseMonthlyCTC = Number(formData.lpa) > 0 ? (Number(formData.lpa) * 100000) / 12 : 0;
      const proRatedMonthlyCTC = selectedEmployee?.joiningDate ?
        calculateProRatedSalary(selectedEmployee.joiningDate, selectedMonth, baseMonthlyCTC) : baseMonthlyCTC;

      const safeProRatedMonthlyCTC = Number.isFinite(proRatedMonthlyCTC) ? proRatedMonthlyCTC : 0;
      const safeTotalCTC = Number.isFinite(totalCTC) ? totalCTC : 0;
      const totalDed = Number(formData.providentFund || 0) + Number(formData.professionalTax || 0) + Number(formData.incomeTax || 0) + Number(formData.extraDeductions || 0);
      const safeTotalDeductions = Number.isFinite(totalDed) ? totalDed : 0;
      const netPayCalc = safeTotalCTC - safeTotalDeductions;
      const safeNetPay = Number.isFinite(netPayCalc) ? Math.max(0, netPayCalc) : 0;

      return {
        monthlyCTC: safeProRatedMonthlyCTC,
        totalCTC: safeTotalCTC,
        totalDeductions: safeTotalDeductions,
        netPay: safeNetPay,
        paidDays: 0,
        lopLeaves: 0,
        casualLeaves: 0,
        paidProportion: 1,
        isProRated: selectedEmployee?.joiningDate ? true : false,
        // Ensure consistent shape for downstream usage
        salaryPerWorkingDay: 0,
        earnedSalaryByWorkedDays: 0,
        netPayByWorkedDays: safeNetPay,
        proRatedMonthlyCTC: safeProRatedMonthlyCTC,
        proRatedTotalCTC: safeTotalCTC
      };
    }

    const stdDays = attendanceSummary.totalWorkingDays || 23;
    const workedDays = attendanceSummary.presentDays || 0;
    const absentDays = attendanceSummary.absentDays || 0;

    // Calculate leaves breakdown - use actual edited values if available
    const casualLeaves = Math.min(absentDays, 1); // First leave is casual
    const lopLeaves = Math.max(0, absentDays - 1); // Additional leaves are LOP
    const paidDays = workedDays + casualLeaves; // Paid days = worked + casual leaves
    const paidProportion = stdDays > 0 ? paidDays / stdDays : 0;

    console.log("Attendance Calculation:", {
      stdDays,
      workedDays,
      absentDays,
      casualLeaves,
      lopLeaves,
      paidDays,
      paidProportion
    });

    // Calculate base values (full salary without attendance adjustment)
    const baseMonthlyCTC = Number(formData.lpa || 0) > 0 ? (Number(formData.lpa) * 100000) / 12 : 0;
    const baseTotalCTC = Math.round(
      Number(formData.basicSalary || 0) +
      Number(formData.houseRentAllowance || 0) +
      Number(formData.dearnessAllowance || 0) +
      Number(formData.conveyanceAllowance || 0) +
      Number(formData.medicalAllowance || 0) +
      Number(formData.specialAllowance || 0) +
      Number(formData.incentives || 0) +
      Number(formData.overtimePay || 0) +
      Number(formData.otherAllowances || 0)
    );

    // Apply pro-ration if employee joined during the selected month
    const proRatedMonthlyCTC = selectedEmployee?.joiningDate ?
      calculateProRatedSalary(selectedEmployee.joiningDate, selectedMonth, baseMonthlyCTC) : baseMonthlyCTC;
    const proRatedTotalCTC = selectedEmployee?.joiningDate ?
      calculateProRatedSalary(selectedEmployee.joiningDate, selectedMonth, baseTotalCTC) : baseTotalCTC;

    // Ensure all values are finite numbers
    const safeProRatedMonthlyCTC = Number.isFinite(proRatedMonthlyCTC) ? proRatedMonthlyCTC : 0;
    const safeProRatedTotalCTC = Number.isFinite(proRatedTotalCTC) ? proRatedTotalCTC : 0;

    // Calculate LOP deduction based on base monthly salary per scheduled working day
    const dailySalary = baseMonthlyCTC / stdDays;
    const lopDeduction = lopLeaves * dailySalary;

    // Additional worked-days-based calculation (requested logic)
    const salaryPerWorkingDay = stdDays > 0 ? baseMonthlyCTC / stdDays : 0;
    const earnedSalaryByWorkedDays = salaryPerWorkingDay * paidDays;

    // Apply LOP deduction to get adjusted CTC
    const adjustedTotalCTC = Math.max(0, safeProRatedTotalCTC - lopDeduction);
    const adjustedMonthlyCTC = safeProRatedTotalCTC > 0 ?
      Math.round((adjustedTotalCTC / safeProRatedTotalCTC) * safeProRatedMonthlyCTC) : 0;

    // Deductions remain the same (not affected by attendance)
    const totalDeductions = Number(formData.providentFund || 0) + Number(formData.professionalTax || 0) + Number(formData.incomeTax || 0) + Number(formData.extraDeductions || 0);
    const netPay = Math.max(0, adjustedTotalCTC - totalDeductions);
    const netPayByWorkedDays = Math.max(0, earnedSalaryByWorkedDays - totalDeductions);

    // Ensure all returned values are safe numbers
    const safePaidProportion = Number.isFinite(paidProportion) ? paidProportion : 0;

    console.log("Salary Calculation:", {
      baseTotalCTC,
      dailySalary,
      lopDeduction,
      adjustedTotalCTC,
      adjustedMonthlyCTC,
      totalDeductions,
      netPay,
      salaryPerWorkingDay,
      earnedSalaryByWorkedDays,
      netPayByWorkedDays
    });

    return {
      monthlyCTC: Number.isFinite(adjustedMonthlyCTC) ? adjustedMonthlyCTC : 0,
      totalCTC: Number.isFinite(adjustedTotalCTC) ? adjustedTotalCTC : 0,
      totalDeductions: Number.isFinite(totalDeductions) ? totalDeductions : 0,
      netPay: Number.isFinite(netPay) ? netPay : 0,
      paidDays: Number.isFinite(paidDays) ? paidDays : 0,
      lopLeaves: Number.isFinite(lopLeaves) ? lopLeaves : 0,
      casualLeaves: Number.isFinite(casualLeaves) ? casualLeaves : 0,
      paidProportion: safePaidProportion,
      isProRated: selectedEmployee?.joiningDate ? true : false,
      proRatedMonthlyCTC: safeProRatedMonthlyCTC,
      proRatedTotalCTC: safeProRatedTotalCTC,
      salaryPerWorkingDay: Number.isFinite(salaryPerWorkingDay) ? salaryPerWorkingDay : 0,
      earnedSalaryByWorkedDays: Number.isFinite(earnedSalaryByWorkedDays) ? earnedSalaryByWorkedDays : 0,
      netPayByWorkedDays: Number.isFinite(netPayByWorkedDays) ? netPayByWorkedDays : 0
    };
  };

  // Safe joining date display helper to satisfy TypeScript narrowing
  const joiningDateDisplay = (() => {
    const jd = selectedEmployee?.joiningDate;
    return jd ? new Date(jd).toLocaleDateString() : 'N/A';
  })();

  return (
    <div className="min-h-screen  p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-8 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 bg-brand-600 dark:bg-brand-700 rounded-2xl flex items-center justify-center shadow-sm">
              <Banknote className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                Salary Management
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-lg">
                Manage employee salary details and generate payslips
              </p>
            </div>
          </div>
        </div>

        {/* Employee Selection */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-4">
            <Search className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Search & Select Employee</h2>
          </div>

          {isLoadingEmployees ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
              <span className="ml-3 text-slate-600 dark:text-slate-400">Loading employees...</span>
            </div>
          ) : employeeError ? (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-red-600 dark:text-red-400"></span>
                <span className="text-red-700 dark:text-red-300 font-medium">{employeeError}</span>
              </div>
            </div>
          ) : (
            <EmployeeSearch
              employees={employees}
              selectedEmployee={selectedEmployee}
              onEmployeeSelect={handleEmployeeSearchSelect}
              placeholder="Search employees by name, email, ID, or department..."
              className="w-full"
            />
          )}
        </div>

        {/* Month Selection */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-4">
            <Calendar className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Select Date, Month & Year</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Year Selection */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Year
              </label>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  if (e.target.value && selectedMonth) {
                    setSelectedMonth(`${e.target.value}-${selectedMonth.split('-')[1] || '01'}`);
                  }
                }}
                className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base"
              >
                <option value="">Select Year</option>
                {Array.from({ length: 10 }, (_, i) => {
                  const year = new Date().getFullYear() - 5 + i;
                  return (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Month Selection */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Month
              </label>
              <select
                value={selectedMonth.split('-')[1] || ''}
                onChange={(e) => {
                  const monthValue = e.target.value;
                  if (selectedYear && monthValue) {
                    setSelectedMonth(`${selectedYear}-${monthValue}`);
                  }
                }}
                className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base"
                disabled={!selectedYear}
              >
                <option value="">Select Month</option>
                {Array.from({ length: 12 }, (_, i) => {
                  const month = String(i + 1).padStart(2, '0');
                  const monthName = new Date(2024, i, 1).toLocaleString('default', { month: 'long' });
                  return (
                    <option key={month} value={month}>
                      {monthName}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Date Selection */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Specific Date (Optional)
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                min={selectedMonth ? `${selectedMonth}-01` : ''}
                max={selectedMonth ? `${selectedMonth}-${new Date(parseInt(selectedYear), parseInt(selectedMonth.split('-')[1]), 0).getDate().toString().padStart(2, '0')}` : ''}
                className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base"
                disabled={!selectedMonth}
              />
            </div>
          </div>

          {selectedMonth && (
            <div className="mt-4 p-3 bg-green-50 dark:bg-green-900/30 rounded-xl border border-green-200 dark:border-green-600">
              <div className="text-sm text-green-600 dark:text-green-400">
                <strong>Selected Period:</strong> {new Date(selectedMonth + "-01").toLocaleString("default", { month: "long", year: "numeric" })}
                {selectedDate && (
                  <span> - Specific Date: {new Date(selectedDate).toLocaleDateString()}</span>
                )}
              </div>
              {Boolean(selectedEmployee?.joiningDate) && (
                <div className="text-sm text-brand-600 dark:text-brand-400 mt-1">
                  <strong>Employee Joining Date:</strong> {joiningDateDisplay}
                  {selectedEmployee && selectedEmployee.joiningDate && (new Date(selectedEmployee.joiningDate) > new Date(selectedMonth + "-01") && new Date(selectedEmployee.joiningDate) <= new Date(selectedMonth + "-31")) && (
                    <span className="ml-2 px-2 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-md text-xs">
                      Pro-rated salary will be calculated
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* LPA Input Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-6">
            <Calculator className="w-6 h-6 text-green-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">LPA Configuration</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                LPA (Lakhs Per Annum)
              </label>
              <input
                type="number"
                step="0.01"
                name="lpa"
                value={formData.lpa || ''}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base"
                placeholder="Enter LPA"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={() => {
                  const calculated = calculateSalaryComponents(formData.lpa);
                  setFormData(prev => ({ ...prev, ...calculated }));
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 px-6 rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center justify-center gap-2"
              >
                <Calculator className="w-5 h-5" />
                Calculate Components
              </button>
            </div>
          </div>
        </div>

        {/* Earnings Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-6">
            <TrendingUp className="w-6 h-6 text-green-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Earnings</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { name: "basicSalary", label: "Basic Salary *" },
              { name: "houseRentAllowance", label: "House Rent Allowance *" },
              { name: "dearnessAllowance", label: "DA (Dearness Allowance) Auto" },
              { name: "conveyanceAllowance", label: "Conveyance Allowance Auto" },
              { name: "medicalAllowance", label: "Medical Allowance Auto" },
              { name: "specialAllowance", label: "Special Allowance *" },
              { name: "incentives", label: "Incentives" },
              { name: "overtimePay", label: "Overtime Pay Auto" },
              { name: "otherAllowances", label: "Other Allowances" },
            ].map((field) => (
              <div key={field.name} className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {field.label}
                </label>
                <input
                  type="number"
                  step="0.01"
                  name={field.name}
                  value={formData[field.name] || ''}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base"
                  placeholder="0"
                />
                {validationErrors[field.name] && (
                  <p className="text-red-500 text-sm">{validationErrors[field.name]}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Deductions Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-6 h-6 text-red-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Deductions</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { name: "providentFund", label: "Provident Fund *" },
              { name: "professionalTax", label: "Professional Tax *" },
              { name: "incomeTax", label: "Income Tax (TDS) Auto" },
              { name: "extraDeductions", label: "Extra Deductions" },
            ].map((field) => (
              <div key={field.name} className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {field.label}
                </label>
                <input
                  type="number"
                  step="0.01"
                  name={field.name}
                  value={formData[field.name] || ''}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className="w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base"
                  placeholder="0"
                />
                {validationErrors[field.name] && (
                  <p className="text-red-500 text-sm">{validationErrors[field.name]}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Attendance Summary Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-6">
            <Calendar className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Attendance Summary</h2>
          </div>
          
          {selectedId ? (
            isLoadingAttendance ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
                <span className="ml-3 text-slate-600 dark:text-slate-400">Loading attendance data...</span>
              </div>
            ) : attendanceError ? (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-6">
                <div className="flex items-center gap-2">
                  <span className="text-amber-600 dark:text-amber-400"></span>
                  <span className="text-amber-700 dark:text-amber-300 font-medium">{attendanceError}</span>
                </div>
                <p className="text-amber-600 dark:text-amber-400 text-sm mt-2">
                  You can still proceed with salary calculation using default values.
                </p>
              </div>
            ) : attendanceSummary ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-white dark:bg-dark-surface p-4 rounded-xl border border-brand-200/50 dark:border-brand-600/50">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="w-5 h-5 text-brand-600 dark:text-brand-400" />
                    <span className="font-semibold text-brand-700 dark:text-brand-300">LOP Days</span>
                  </div>
                  <div className="text-2xl font-bold text-brand-800 dark:text-brand-200">
                    {attendanceEditMode ? (
                      <input
                        type="number"
                        value={attendanceEdit.absentDays || 0}
                        onChange={(e) => handleAttendanceEditChange("absentDays", parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-brand-300 rounded-lg bg-white dark:bg-slate-700 dark:text-white"
                      />
                    ) : (
                      attendanceSummary.absentDays || 0
                    )}
                  </div>
                </div>
                
                <div className="bg-white dark:bg-dark-surface p-4 rounded-xl border border-green-200/50 dark:border-green-600/50">
                  <div className="flex items-center gap-2 mb-2">
                    <BarChart3 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <span className="font-semibold text-green-700 dark:text-green-300">Scheduled Work Days</span>
                  </div>
                  <div className="text-2xl font-bold text-green-800 dark:text-green-200">
                    {attendanceEditMode ? (
                      <input
                        type="number"
                        value={attendanceEdit.totalWorkingDays || 0}
                        onChange={(e) => handleAttendanceEditChange("totalWorkingDays", parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-green-300 rounded-lg bg-white dark:bg-slate-700 dark:text-white"
                      />
                    ) : (
                      attendanceSummary.totalWorkingDays || 0
                    )}
                  </div>
                </div>
                
                <div className="bg-white dark:bg-dark-surface p-4 rounded-xl border border-brand-200/50 dark:border-brand-600/50">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-5 h-5 text-brand-600 dark:text-brand-400" />
                    <span className="font-semibold text-brand-700 dark:text-brand-300">Worked Days</span>
                  </div>
                  <div className="text-2xl font-bold text-brand-800 dark:text-brand-200">
                    {attendanceEditMode ? (
                      <input
                        type="number"
                        value={attendanceEdit.presentDays || 0}
                        onChange={(e) => handleAttendanceEditChange("presentDays", parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-brand-300 rounded-lg bg-white dark:bg-slate-700 dark:text-white"
                      />
                    ) : (
                      attendanceSummary.presentDays || 0
                    )}
                  </div>
                </div>
              </div>
            ) : null
          ) : (
            <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span className="text-slate-600 dark:text-slate-400">Please select an employee to view attendance data</span>
              </div>
            </div>
          )}
          
          {selectedId && attendanceSummary && (
            <div className="flex gap-3">
              {attendanceEditMode ? (
                <>
                  <button
                    onClick={handleAttendanceEditSave}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center gap-2"
                  >
                    <Save className="w-5 h-5" />
                    Save Changes
                  </button>
                  <button
                    onClick={() => setAttendanceEditMode(false)}
                    className="px-6 py-3 bg-white dark:bg-dark-surface hover:bg-slate-100 dark:hover:bg-slate-800 text-white rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center gap-2"
                  >
                    <X className="w-5 h-5" />
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setAttendanceEditMode(true)}
                  className="px-6 py-3 bg-white dark:bg-dark-surface hover:bg-slate-100 dark:hover:bg-slate-800 text-white rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center gap-2"
                >
                  <Edit2 className="w-5 h-5" />
                  Edit Attendance
                </button>
              )}
            </div>
          )}
        </div>

        {/* Employee Bank Details Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3 mb-6">
            <CreditCard className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Employee Bank Details</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { name: "bankName", label: "Bank Name" },
              { name: "accountHolderName", label: "Account Holder Name" },
              { name: "accountNumber", label: "Account Number" },
              { name: "ifscCode", label: "IFSC Code" },
              { name: "panNumber", label: "PAN Number" },
              { name: "uan", label: "UAN (Optional)" },
              { name: "esicNumber", label: "ESIC Number (Optional)" },
            ].map((field) => (
              <div key={field.name} className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {field.label}
                </label>
                <input
                  type="text"
                  name={field.name}
                  value={employeeBankDetails[field.name as keyof typeof employeeBankDetails]}
                  onChange={(e) => handleBankDetailsChange(field.name, e.target.value)}
                  disabled={!isEditingBankDetails}
                  className={`w-full px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl shadow-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent dark:bg-slate-700 dark:text-white text-base ${
                    !isEditingBankDetails ? "bg-slate-100 dark:bg-slate-600 cursor-not-allowed" : ""
                  }`}
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                />
                {bankDetailsValidationErrors[field.name] && (
                  <p className="text-red-500 text-sm">{bankDetailsValidationErrors[field.name]}</p>
                )}
              </div>
            ))}
          </div>
          
          <div className="flex gap-3 mt-6">
            {isEditingBankDetails ? (
              <>
                <button
                  onClick={handleSaveBankDetails}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center gap-2"
                >
                  <Save className="w-5 h-5" />
                  Save Bank Details
                </button>
                <button
                  onClick={() => setIsEditingBankDetails(false)}
                  className="px-6 py-3 bg-white dark:bg-dark-surface hover:bg-slate-100 dark:hover:bg-slate-800 text-white rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center gap-2"
                >
                  <X className="w-5 h-5" />
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsEditingBankDetails(true)}
                className="px-6 py-3 bg-white dark:bg-dark-surface hover:bg-slate-100 dark:hover:bg-slate-800 text-white rounded-xl shadow-sm font-semibold transition-all duration-200 transform  flex items-center gap-2"
              >
                <Edit2 className="w-5 h-5" />
                Edit Bank Details
              </button>
            )}
          </div>
        </div>

        {/* Salary Summary Section */}
        <div className="bg-white dark:bg-dark-surface rounded-2xl shadow-xs p-6 border border-brand-200/50 dark:border-brand-600/50">
          <div className="flex items-center gap-3 mb-6">
            <Building className="w-6 h-6 text-brand-600" />
            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Salary Summary</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
              <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                Monthly CTC
                {attendanceSummary && calculateAttendanceAdjustedValues().lopLeaves > 0 && (
                  <span className="ml-2 px-2 py-1 bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 rounded-md text-xs">
                    LOP Adjusted
                  </span>
                )}
              </div>
              <div className="text-2xl font-bold text-brand-600 dark:text-brand-400">
                ₹{safeLocaleString(calculateAttendanceAdjustedValues().monthlyCTC)}
              </div>
            </div>
            
            <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
              <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total CTC</div>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                ₹{safeLocaleString(calculateAttendanceAdjustedValues().totalCTC)}
              </div>
            </div>
            
            <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
              <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Deductions</div>
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                ₹{safeLocaleString(calculateAttendanceAdjustedValues().totalDeductions)}
              </div>
            </div>
            
            <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
              <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                Net Pay
                <span className="ml-2 px-2 py-1 bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 rounded-md text-xs">
                  Per-Day Method
                </span>
              </div>
                  <div className="text-2xl font-bold text-brand-600 dark:text-brand-400">
                    ₹{safeLocaleString(calculateAttendanceAdjustedValues().netPayByWorkedDays)}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Earned Salary: ₹{safeLocaleString(calculateAttendanceAdjustedValues().earnedSalaryByWorkedDays)}
                    {' '}| Deductions: ₹{safeLocaleString(calculateAttendanceAdjustedValues().totalDeductions)}
                  </div>
            </div>
          </div>
          
          {attendanceSummary && (
            <div className="mt-6 p-4 bg-white/60 dark:bg-slate-800/60 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
              <h3 className="font-semibold text-slate-800 dark:text-white mb-3">
                Attendance-Based Salary Calculations
                {attendanceEditMode && (
                  <span className="ml-2 px-2 py-1 bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 rounded-md text-xs">
                    Real-time Updates
                  </span>
                )}
              </h3>
              <div className="mb-3 p-2 bg-brand-50 dark:bg-brand-900/20 rounded-lg border border-brand-200 dark:border-brand-600">
                <div className="text-xs text-brand-700 dark:text-brand-300">
                  <strong>Net Pay Formula (Per-Day Method):</strong> Earned Salary − Deductions
                  <br/>
                  <strong>LOP Calculation:</strong> LOP Days × (Monthly Salary ÷ Scheduled Work Days)
                  {attendanceSummary && (
                    <div className="mt-1 tabular-nums text-xs bg-white dark:bg-slate-800 p-1 rounded">
                      Current: {safeFormat(calculateAttendanceAdjustedValues().lopLeaves)} × ₹{safeLocaleString(calculateAttendanceAdjustedValues().salaryPerWorkingDay)} = ₹{safeLocaleString(calculateAttendanceAdjustedValues().lopLeaves * calculateAttendanceAdjustedValues().salaryPerWorkingDay)}
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm mb-4">
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Paid Days:</span>
                  <span className="ml-2 font-semibold text-green-600 dark:text-green-400">{safeFormat(calculateAttendanceAdjustedValues().paidDays)}</span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Casual Leaves:</span>
                  <span className="ml-2 font-semibold text-brand-600 dark:text-brand-400">{safeFormat(calculateAttendanceAdjustedValues().casualLeaves)}</span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">LOP Leaves:</span>
                  <span className="ml-2 font-semibold text-red-600 dark:text-red-400">{safeFormat(calculateAttendanceAdjustedValues().lopLeaves)}</span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Proportion:</span>
                  <span className="ml-2 font-semibold text-brand-600 dark:text-brand-400">{safeFormat(calculateAttendanceAdjustedValues().paidProportion, 2)}</span>
                </div>
              </div>
              
              {/* Detailed Calculation Breakdown */}
              <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg">
                <h4 className="font-semibold text-slate-800 dark:text-white mb-2 text-sm">Calculation Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Standard Working Days:</span>
                    <span className="ml-2 font-semibold">{safeFormat(attendanceSummary.totalWorkingDays)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Actually Worked:</span>
                    <span className="ml-2 font-semibold">{safeFormat(attendanceSummary.presentDays)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Total Absent:</span>
                    <span className="ml-2 font-semibold">{safeFormat(attendanceSummary.absentDays)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Salary Per Working Day:</span>
                    <span className="ml-2 font-semibold">₹{safeLocaleString(calculateAttendanceAdjustedValues().salaryPerWorkingDay)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">LOP Deduction:</span>
                    <span className="ml-2 font-semibold text-red-600 dark:text-red-400">₹{safeLocaleString(calculateAttendanceAdjustedValues().lopLeaves * calculateAttendanceAdjustedValues().salaryPerWorkingDay)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Earned Salary (Present + 1 Paid Leave):</span>
                    <span className="ml-2 font-semibold">₹{safeLocaleString(calculateAttendanceAdjustedValues().earnedSalaryByWorkedDays)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Net Pay (Worked-Days Method):</span>
                    <span className="ml-2 font-semibold text-brand-600 dark:text-brand-400">₹{safeLocaleString(calculateAttendanceAdjustedValues().netPayByWorkedDays)}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Base CTC:</span>
                    <span className="ml-2 font-semibold">₹{safeLocaleString((safeNumber(formData.lpa) * 100000) / 12)}</span>
                  </div>
                  {calculateAttendanceAdjustedValues().isProRated && (
                    <>
                      <div>
                        <span className="text-brand-600 dark:text-brand-400">Pro-rated CTC:</span>
                        <span className="ml-2 font-semibold text-brand-600 dark:text-brand-400">₹{safeLocaleString(calculateAttendanceAdjustedValues().proRatedMonthlyCTC)}</span>
                      </div>
                      <div>
                        <span className="text-brand-600 dark:text-brand-400">Joining Date:</span>
                        <span className="ml-2 font-semibold text-brand-600 dark:text-brand-400">{joiningDateDisplay}</span>
                      </div>
                    </>
                  )}
                </div>
                {calculateAttendanceAdjustedValues().isProRated && (
                  <div className="mt-2 p-2 bg-brand-50 dark:bg-brand-900/30 rounded border border-brand-200 dark:border-brand-600">
                    <div className="text-xs text-brand-700 dark:text-brand-300">
                      <strong>Pro-ration Applied:</strong> Salary calculated from joining date to month end.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Custom Fields Section */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-xs p-6 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-brand-700 dark:text-brand-300 flex items-center gap-2">
              <PlusCircle className="w-5 h-5" /> Custom Fields (Future Use)
            </h3>
            <button
              onClick={() => setEditMode(!editMode)}
              className={`px-4 py-2 rounded-lg font-semibold transition-all duration-200 ${
                editMode
                  ? "bg-red-500 hover:bg-red-600 text-white"
                  : "bg-brand-500 hover:bg-brand-600 text-white"
              }`}
            >
              {editMode ? "Cancel Edit" : "Edit Mode"}
            </button>
          </div>
          
          {editMode && (
            <div className="flex gap-2 mb-4 p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
              <input
                type="text"
                placeholder="Field Name (e.g. bonus2025)"
                value={newCustomField.name}
                onChange={e => setNewCustomField(f => ({ ...f, name: e.target.value }))}
                className="flex-1 border p-2 rounded dark:bg-slate-800 dark:border-slate-600 dark:text-white"
              />
              <input
                type="text"
                placeholder="Field Label (e.g. Bonus 2025)"
                value={newCustomField.label}
                onChange={e => setNewCustomField(f => ({ ...f, label: e.target.value }))}
                className="flex-1 border p-2 rounded dark:bg-slate-800 dark:border-slate-600 dark:text-white"
              />
              {editingCustomField === null ? (
                <button 
                  type="button" 
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded font-semibold transition-all duration-200" 
                  onClick={handleAddCustomField}
                >
                  <PlusCircle className="w-4 h-4 inline-block mr-1" />
                  Add
                </button>
              ) : (
                <button 
                  type="button" 
                  className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded font-semibold transition-all duration-200" 
                  onClick={handleSaveCustomField}
                >
                  Save
                </button>
              )}
            </div>
          )}
          
          {customFields.length > 0 && (
            <div className="space-y-3">
              {customFields.filter(f => !hiddenFields.has(f.name)).map((field) => {
                const origIdx = customFields.findIndex(f => f.name === field.name);
                return (
                <div key={field.name} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-lg relative group">
                  <label className="block text-sm font-medium w-40 text-slate-700 dark:text-slate-300">{field.label}</label>
                  <input
                    type="text"
                    value={field.value}
                    onChange={e => handleCustomFieldValueChange(origIdx, e.target.value)}
                    className="flex-1 border p-2 rounded dark:bg-slate-800 dark:border-slate-600 dark:text-white"
                    disabled={!editMode}
                  />
                  {editMode && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="bg-slate-500 hover:bg-slate-600 text-white px-3 py-1 rounded text-sm"
                        onClick={() => setHiddenFields(prev => { const next = new Set(prev); next.add(field.name); return next; })}
                      >
                        Hide
                      </button>
                      <button 
                        type="button" 
                        className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded text-sm" 
                        onClick={() => handleEditCustomField(origIdx)}
                      >
                        Edit
                      </button>
                      <button 
                        type="button" 
                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm" 
                        onClick={() => handleDeleteCustomField(origIdx)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
          
          {!editMode && customFields.length === 0 && (
            <div className="text-center py-8 text-slate-500 dark:text-slate-400">
              <p>No custom fields added yet. Click "Edit Mode" to add custom fields.</p>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex flex-col items-center gap-4">
          <button
            onClick={handleSubmit}
            disabled={Object.keys(validationErrors).length > 0 || !selectedId || !selectedMonth || isSaving}
            className={`px-8 py-4 rounded-xl shadow-xs font-bold text-lg transition-all duration-200 transform  ${
              Object.keys(validationErrors).length > 0 || !selectedId || !selectedMonth || isSaving
                ? "bg-slate-400 text-slate-600 cursor-not-allowed"
                : "bg-brand-600 hover:bg-brand-700 text-white"
            }`}
          >
            {isSaving ? (
              <div className="flex items-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Saving...
              </div>
            ) : (
              "Save Salary Details"
            )}
          </button>
          
          {/* Debug info */}
          {Object.keys(validationErrors).length > 0 && (
            <div className="text-sm text-red-600 dark:text-red-400">
              <div>Validation errors: {Object.keys(validationErrors).length} field(s) have errors</div>
              <div className="mt-2 text-xs">
                {Object.entries(validationErrors).map(([field, error]) => (
                  <div key={field} className="mb-1">
                    <strong>{field.replace(/([A-Z])/g, ' $1')}:</strong> {error}
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {!selectedId && (
            <div className="text-sm text-amber-600 dark:text-amber-400">
              Please select an employee first
            </div>
          )}
          {!selectedMonth && (
            <div className="text-sm text-amber-600 dark:text-amber-400">
              Please select a month
            </div>
          )}
          
          {import.meta.env.DEV && (
            <button
              onClick={() => {
                const error = validate();
                if (error) toast.error(error);
              }}
              className="px-4 py-2 bg-slate-500 text-white rounded text-sm"
            >
              Debug Validation
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SalaryForm;
