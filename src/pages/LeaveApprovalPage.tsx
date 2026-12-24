import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import Modal from "react-modal";
import { Bell } from "lucide-react";
import { calculateWorkingDays, isWorkingDay } from "../utils/attendanceUtils";

interface LeaveRequest {
  id: string;
  userId: string;
  date: string;
  reason: string;
  status: string;
  leaveType?: string;
  isExtra?: boolean;
  timestamp?: any;
  hrComment?: string;
  department?: string; // Added for AI recommendation
  viewed?: boolean; // Added for notification and viewed status
  carryForwardUsed?: boolean; // Added for carry forward tracking
}

interface Employee {
  id: string;
  name: string;
  phone: string;
  email?: string;
}

// AI Recommendation logic for leave approval
async function getAILeaveRecommendation(req: LeaveRequest & Employee): Promise<{ recommendation: string; reason: string }> {
  // Check if it's a working day
  if (!isWorkingDay(req.date)) {
    return { 
      recommendation: "Deny", 
      reason: "Leave requested for a non-working day (weekend)." 
    };
  }

  // Fetch attendance summary for last 2 months
  const now = new Date(req.date);
  const months = [
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
    `${now.getFullYear()}-${String(now.getMonth()).padStart(2, "0")}`,
  ];
  let absences = 0, presents = 0, leaves = 0, lopDays = 0;
  for (const m of months) {
    const summaryRef = doc(db, "attendanceSummary", `${req.userId}_${m}`);
    const snap = await getDoc(summaryRef);
    if (snap.exists()) {
      const data = snap.data();
      absences += data.absentDays || 0;
      presents += data.presentDays || 0;
      leaves += data.leavesTaken || 0;
      lopDays += data.lopDays || 0;
    }
  }
  
  // Fetch team status: how many team members are on leave for this date
  let teamOnLeave = 0;
  if (req.department) {
    const allLeaves = await getDocs(collection(db, "leaveManage"));
    for (const docSnap of allLeaves.docs) {
      const data = docSnap.data();
      if (data.date === req.date && data.status === "accepted" && data.department === req.department) {
        teamOnLeave++;
      }
    }
  }
  
  // Rule-based logic
  let recommendation = "Needs Review";
  let reason = "";
  
  // Check current month's leave status and carry forward
  const currentMonth = req.date.slice(0, 7);
  const currentMonthSummary = await getDoc(doc(db, "attendanceSummary", `${req.userId}_${currentMonth}`));
  const hasUsedPaidLeave = currentMonthSummary.exists() && currentMonthSummary.data().leavesTaken >= 1;
  const carryForwardLeaves = currentMonthSummary.exists() ? currentMonthSummary.data().carryForwardLeaves || 0 : 0;
  
  if (carryForwardLeaves > 0) {
    recommendation = "Approve (Paid - CF)";
    reason = `Employee has ${carryForwardLeaves} carry forward leave(s) available. This will be marked as paid leave from carry forward.`;
  } else if (!hasUsedPaidLeave) {
    recommendation = "Approve (Paid)";
    reason = "Employee hasn't used their monthly paid leave yet. This will be marked as paid leave.";
  } else if (absences <= 1 && presents >= 15 && teamOnLeave < 2) {
    recommendation = "Approve (LOP)";
    reason = "Good attendance, but monthly paid leave already used. This will be marked as Loss of Pay.";
  } else if (absences > 3 || teamOnLeave >= 2) {
    recommendation = "Deny";
    reason = absences > 3 ? "Too many recent absences." : "Team is short-staffed on requested date.";
  } else {
    reason = `Attendance: ${presents} present, ${absences} absent, ${leaves} paid leaves, ${lopDays} LOP days in last 2 months. Team on leave: ${teamOnLeave}.`;
  }
  
  return { recommendation, reason };
}

// --- AI Leave Approval Panel ---
function AILeaveApprovalPanel({ leaveRequests, aiRecs }: { leaveRequests: (LeaveRequest & Employee)[]; aiRecs: { [id: string]: { recommendation: string; reason: string } } }) {
  // Summary: how many approve/deny/needs review
  const summary = React.useMemo(() => {
    let paidCount = 0, lopCount = 0, denyCount = 0, reviewCount = 0, carryForwardCount = 0;
    Object.values(aiRecs).forEach(r => {
      if (r.recommendation === 'Approve (Paid)') paidCount++;
      else if (r.recommendation === 'Approve (Paid - CF)') carryForwardCount++;
      else if (r.recommendation === 'Approve (LOP)') lopCount++;
      else if (r.recommendation === 'Deny') denyCount++;
      else reviewCount++;
    });
    return { 
      approve: paidCount, 
      approveLop: lopCount, 
      approveCF: carryForwardCount,
      deny: denyCount, 
      review: reviewCount 
    };
  }, [aiRecs]);

  // Conflict highlighting: overlapping leaves (same date, same department)
  const conflicts = React.useMemo(() => {
    const byDeptDate: Record<string, (LeaveRequest & Employee)[]> = {};
    leaveRequests.forEach(req => {
      const key = (req.department || 'General') + '_' + req.date;
      if (!byDeptDate[key]) byDeptDate[key] = [];
      byDeptDate[key].push(req);
    });
    return Object.entries(byDeptDate).filter(([_, arr]) => arr.length > 1);
  }, [leaveRequests]);

  // Team coverage: departments with 2+ pending leaves on same day
  const lowCoverage = conflicts.filter(([_, arr]) => arr.length >= 2).map(([key, arr]) => {
    const [dept, date] = key.split('_');
    return { dept, date, count: arr.length };
  });

  // Working days calculation for current month
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [year, month] = currentMonth.split('-').map(Number);
  const workingDays = calculateWorkingDays(year, month);

  return (
    <div className="mb-6 bg-white dark:bg-dark-surface rounded-xl shadow p-4">
      <h3 className="font-bold text-green-700 dark:text-green-300 mb-2 flex items-center gap-2"><span></span>AI Leave Approval Insights</h3>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <h4 className="font-semibold text-brand-700 dark:text-brand-300 mb-1 text-xs flex items-center gap-1">Recommendation Summary</h4>
          <div className="text-xs text-slate-700 dark:text-slate-200">
            Paid: {summary.approve}, CF: {summary.approveCF}, LOP: {summary.approveLop}, Deny: {summary.deny}, Review: {summary.review}
          </div>
        </div>
        <div>
          <h4 className="font-semibold text-brand-700 dark:text-brand-300 mb-1 text-xs flex items-center gap-1">Working Days</h4>
          <div className="text-xs text-slate-700 dark:text-slate-200">
            {workingDays} working days this month (excluding weekends)
          </div>
        </div>
        <div>
          <h4 className="font-semibold text-red-700 dark:text-red-300 mb-1 text-xs flex items-center gap-1">Conflicts</h4>
          {conflicts.length === 0 ? <div className="text-xs text-slate-400">No conflicts</div> : (
            <ul className="text-xs text-slate-700 dark:text-slate-200 space-y-1">
              {conflicts.slice(0, 3).map(([key, arr], i) => <li key={i}>{arr.length} requests for {arr[0].department || 'General'} on {arr[0].date}</li>)}
            </ul>
          )}
        </div>
        <div>
          <h4 className="font-semibold text-amber-700 dark:text-amber-300 mb-1 text-xs flex items-center gap-1">Team Coverage</h4>
          {lowCoverage.length === 0 ? <div className="text-xs text-slate-400">All teams covered</div> : (
            <ul className="text-xs text-slate-700 dark:text-slate-200 space-y-1">
              {lowCoverage.slice(0, 3).map((c, i) => <li key={i}>{c.dept} at risk on {c.date} ({c.count} pending leaves)</li>)}
            </ul>
          )}
        </div>
      </div>
      <div className="mt-3 p-2 bg-brand-50 dark:bg-brand-900/30 rounded text-xs text-brand-800 dark:text-brand-200">
        <strong>Leave Policy:</strong> 1 paid leave per month. Unused paid leaves carry forward to next month. 
        Additional leaves are marked as Loss of Pay (LOP). Rejected leaves are considered as working days.
      </div>
    </div>
  );
}

export default function LeaveApprovalsPage() {
  const [leaveRequests, setLeaveRequests] = useState<
    (LeaveRequest & Employee)[]
  >([]);
  const [historyRequests, setHistoryRequests] = useState<
    (LeaveRequest & Employee)[]
  >([]);
  const [comments, setComments] = useState<{ [id: string]: string }>({});
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}`;
  });
  const [searchTerm, setSearchTerm] = useState("");

  // AI recommendations cache
  const [aiRecs, setAiRecs] = useState<{ [id: string]: { recommendation: string; reason: string } }>({});
  const [aiLoading, setAiLoading] = useState(false);

  // Add a 'viewed' flag to leave requests
  const [notifications, setNotifications] = useState<number>(0);
  const [showNotifications, setShowNotifications] = useState(false);

  // Fetch leave requests for any month, including future months
  const handleMonthChange = (direction: 'prev' | 'next') => {
    const [year, month] = selectedMonth.split('-').map(Number);
    let newYear = year;
    let newMonth = month + (direction === 'next' ? 1 : -1);
    if (newMonth > 12) { newMonth = 1; newYear++; }
    if (newMonth < 1) { newMonth = 12; newYear--; }
    setSelectedMonth(`${newYear}-${String(newMonth).padStart(2, '0')}`);
  };

  // Mark leave as viewed when admin sees it
  const markAsViewed = async (req: LeaveRequest & Employee) => {
    if (!req.viewed) {
      await updateDoc(doc(db, "leaveManage", req.id), { viewed: true });
      setLeaveRequests((prev) => prev.map(r => r.id === req.id ? { ...r, viewed: true } : r));
    }
  };

  // Count unviewed leave requests for notification
  useEffect(() => {
    setNotifications(leaveRequests.filter(r => !r.viewed).length);
  }, [leaveRequests]);

  useEffect(() => {
    const fetchRequests = async () => {
      const snapshot = await getDocs(collection(db, "leaveManage"));
      const pending: (LeaveRequest & Employee)[] = [];
      const history: (LeaveRequest & Employee)[] = [];

      for (const docSnap of snapshot.docs) {
        const data = docSnap.data() as LeaveRequest;
        const [userId, date] = docSnap.id.split("_");
        const docMonth = date?.slice(0, 7);

        const empSnap = await getDoc(doc(db, "employees", userId));
        const empData = empSnap.exists()
          ? (empSnap.data() as Employee)
          : { name: "Unknown", phone: "N/A", email: "" };

        const entry = {
          ...data,
          id: docSnap.id,
          userId,
          date,
          name: empData.name,
          phone: empData.phone,
          email: empData.email || "",
          viewed: data.viewed || false,
        };

        if (docMonth === selectedMonth) {
          if (data.status === "pending") {
            pending.push(entry);
          } else {
            history.push(entry);
          }
        }
      }

      setLeaveRequests(pending);
      setHistoryRequests(history);
    };

    fetchRequests();
  }, [selectedMonth]);

  // Fetch AI recommendations for pending requests
  useEffect(() => {
    const fetchRecs = async () => {
      const recs: { [id: string]: { recommendation: string; reason: string } } = {};
      for (const req of leaveRequests) {
        try {
          recs[req.id] = await getAILeaveRecommendation(req);
        } catch (err) {
          recs[req.id] = { recommendation: "Needs Review", reason: "AI error: Could not fetch recommendation." };
        }
      }
      setAiRecs(recs);
    };
    if (leaveRequests.length > 0) fetchRecs();
  }, [leaveRequests]);

  const handleDecision = async (
    id: string,
    status: "accepted" | "rejected"
  ) => {
    const comment = comments[id]?.trim();
    if (!comment) return alert("Please enter a comment before proceeding.");

    const [userId, date] = id.split("_");
    const month = date.slice(0, 7);
    const summaryId = `${userId}_${month}`;
    const summaryRef = doc(db, "attendanceSummary", summaryId);
    const leaveRef = doc(db, "leaveManage", id);
    const leaveSnap = await getDoc(leaveRef);
    const summarySnap = await getDoc(summaryRef);

    if (status === "accepted" && !isWorkingDay(date)) {
      alert("Cannot approve leave for a non-working day (weekend).");
      return;
    }

    await updateDoc(leaveRef, {
      status,
      hrComment: comment,
    });

    if (status === "accepted" && leaveSnap.exists()) {
      const leaveData = leaveSnap.data();

      // Get current month's working days
      const [year, monthNum] = month.split("-").map(Number);
      const totalWorkingDays = calculateWorkingDays(year, monthNum);
      
      const prevCarryForward = summarySnap.exists()
        ? summarySnap.data().carryForwardLeaves || 0
        : 0;

      const countedDates =
        (summarySnap.exists() ? summarySnap.data().countedDates : []) || [];
      if (!countedDates.includes(date)) countedDates.push(date);

      const absentDays = summarySnap.exists()
        ? summarySnap.data().absentDays || 0
        : 0;
      const presentDays = summarySnap.exists()
        ? summarySnap.data().presentDays || 0
        : 0;
      const leavesTaken = summarySnap.exists()
        ? summarySnap.data().leavesTaken || 0
        : 0;
      const lopDays = summarySnap.exists()
        ? summarySnap.data().lopDays || 0
        : 0;

      let newCarryForward = prevCarryForward;
      let newAbsent = absentDays;
      let newPresent = presentDays;
      let newLeavesTaken = leavesTaken;
      let newLopDays = lopDays;
      let carryUsed = false;
      let markedAs: "present" | "absent" = "absent";
      let leaveType: "paid" | "lop" = "lop";

      // Check if employee has carry forward leaves or hasn't used their monthly paid leave
      if (prevCarryForward > 0) {
        // Use carry forward leave first
        newCarryForward -= 1;
        carryUsed = true;
        leaveType = "paid";
      } else if (leavesTaken < 1) {
        // Use monthly paid leave
        newLeavesTaken += 1;
        leaveType = "paid";
      } else {
        // This will be LOP since no carry forward and monthly paid leave already used
        newLopDays += 1;
        leaveType = "lop";
      }

      // Update attendance summary
      await setDoc(
        summaryRef,
        {
          carryForwardLeaves: newCarryForward,
          absentDays: newAbsent,
          presentDays: newPresent,
          leavesTaken: newLeavesTaken,
          lopDays: newLopDays,
          extraLeaves: newLopDays, // Keep for backward compatibility
          [`dailyHours.${date}`]: "0h 0m 0s",
          countedDates,
          month,
          userId,
          totalWorkingDays,
        },
        { merge: true }
      );

      const empSnap = await getDoc(doc(db, "employees", userId));
      const employeeEmail = empSnap.exists() ? empSnap.data().email : "";

      const leaveTypeText = leaveType === "paid" ? 
        (carryUsed ? "paid leave (from carry forward)" : "paid leave") : 
        "Loss of Pay (LOP)";
      const generatedMessage = `Hi ${leaveData.name},\n\nYour leave request for ${date} has been approved as ${leaveTypeText}.\n\nRegards,\nHR Team`;

      // Only show email modal if employee has a valid email address
      if (employeeEmail && employeeEmail.trim() !== "") {
        // setEmailTo(employeeEmail); // Removed email functionality
        // setEmailBody(generatedMessage); // Removed email functionality
        // setShowEmailModal(true); // Removed email functionality
      } else {
        // If no email, just show success message without email modal
        alert(`Leave approved for ${leaveData.name} as ${leaveTypeText}. Note: No email sent - employee email not found.`);
      }

      const historyRef = doc(db, "leaveHistory", `${userId}_${date}`);
      await setDoc(historyRef, {
        ...leaveData,
        userId,
        date,
        month,
        status: "accepted",
        hrComment: comment,
        carryForwardAtThatTime: prevCarryForward,
        carryForwardUsed: carryUsed,
        markedAs,
        finalCarryForwardLeft: newCarryForward,
        leaveType, // Add leave type to history
        timestamp: new Date().toISOString(),
      });
    } else if (status === "rejected") {
      // When leave is rejected, it should be considered as a working day
      const leaveData = leaveSnap.data();
      
      if (isWorkingDay(date)) {
        // Update attendance to mark as present for the rejected leave date
        const countedDates =
          (summarySnap.exists() ? summarySnap.data().countedDates : []) || [];
        if (!countedDates.includes(date)) countedDates.push(date);

        const presentDays = summarySnap.exists()
          ? summarySnap.data().presentDays || 0
          : 0;

        await setDoc(
          summaryRef,
          {
            presentDays: presentDays + 1,
            [`dailyHours.${date}`]: "8h 0m 0s", // Standard working hours
            countedDates,
            month,
            userId,
          },
          { merge: true }
        );
      }

      const historyRef = doc(db, "leaveHistory", `${userId}_${date}`);
      await setDoc(historyRef, {
        ...leaveData,
        userId,
        date,
        month,
        status: "rejected",
        hrComment: comment,
        leaveType: "rejected",
        timestamp: new Date().toISOString(),
      });
    }

    setLeaveRequests((prev) => prev.filter((req) => req.id !== id));
  };

  // Removed sendEmail function

  // Update generateMonthOptions to include next 12 months (future months)
  const generateMonthOptions = () => {
    const options = [];
    const now = new Date();
    // Add past 12 months
    for (let i = 12; i > 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      options.push(val);
    }
    // Add current and next 12 months
    for (let i = 0; i < 13; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const val = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      options.push(val);
    }
    // Remove duplicates
    return Array.from(new Set(options));
  };

  const filterBySearch = (req: LeaveRequest & Employee) =>
    req.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    req.userId.toLowerCase().includes(searchTerm.toLowerCase());

  return (
    <div className="p-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-200 transition-all duration-500 relative">
      <h2 className="text-3xl font-bold mb-4 text-center">
        Leave Approvals
      </h2>

      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={() => handleMonthChange('prev')}
            className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600"
          >
            Prev
          </button>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="border px-3 py-1 rounded bg-white dark:bg-slate-800 dark:text-slate-100"
          >
            {generateMonthOptions().map((month) => (
              <option key={month} value={month}>
                {month}
              </option>
            ))}
          </select>
          <button
            onClick={() => handleMonthChange('next')}
            className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600"
          >
            Next
          </button>
        </div>

        <div className="w-full md:w-1/3">
          <input
            type="text"
            placeholder="Search by Name or Employee ID"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full border px-3 py-2 rounded bg-white dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Pending Requests */}
      <AILeaveApprovalPanel leaveRequests={leaveRequests} aiRecs={aiRecs} />
      <h3 className="text-xl font-semibold mb-2">Pending Requests</h3>
      {leaveRequests.filter(filterBySearch).length === 0 ? (
        <p className="text-slate-500 text-center mb-6">No pending requests.</p>
      ) : (
        <div className="overflow-x-auto mb-10 animate-fade-in-up transition-all duration-500">
          {aiLoading && (
            <div className="text-center text-brand-600 font-semibold mb-2 animate-pulse">AI recommendations loading...</div>
          )}
          <table className="min-w-[900px] w-full border border-slate-300 text-sm bg-white dark:bg-slate-800 dark:text-slate-100 shadow-md rounded-lg">
            <thead className="bg-slate-100 dark:bg-slate-700">
              <tr>
                {[
                  "Emp ID",
                  "Name",
                  "Phone",
                  "Date",
                  "Leave Type",
                  "Extra Leave",
                  "Reason",
                  "HR Comment",
                  "Actions",
                ].map((head, i) => (
                  <th key={i} className="border px-4 py-2">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leaveRequests.filter(filterBySearch).map((req) => (
                <tr
                  key={req.id}
                  className={`text-center hover:bg-brand-50 dark:hover:bg-slate-700 transition ${!req.viewed ? 'ring-2 ring-amber-400' : ''}`}
                  onClick={() => markAsViewed(req)}
                >
                  <td className="border px-4 py-2">{req.userId}</td>
                  <td className="border px-4 py-2">{req.name}</td>
                  <td className="border px-4 py-2">{req.phone}</td>
                  <td className="border px-4 py-2">{req.date}</td>
                  <td className="border px-4 py-2">
                    {req.leaveType || "Regular"}
                  </td>
                  <td className="border px-4 py-2">
                    {req.isExtra ? "Yes" : "No"}
                  </td>
                  <td className="border px-4 py-2">{req.reason}</td>
                  <td className="border px-4 py-2">
                    <textarea
                      value={comments[req.id] || ""}
                      onChange={(e) =>
                        setComments((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      className="w-full border p-1 rounded bg-white dark:bg-slate-700 dark:text-white"
                      rows={2}
                    />
                    {/* AI Recommendation Panel */}
                    {aiRecs[req.id] && (
                      <div className={`mt-2 p-2 rounded text-xs font-semibold ${aiRecs[req.id].recommendation === "Approve" ? "bg-green-100 text-green-800" : aiRecs[req.id].recommendation === "Deny" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                        <span className="block mb-1"><b>AI Recommendation:</b> {aiRecs[req.id].recommendation}</span>
                        <span className="block">{aiRecs[req.id].reason}</span>
                      </div>
                    )}
                  </td>
                  <td className="border px-4 py-2 space-y-1">
                    <button
                      onClick={() => handleDecision(req.id, "accepted")}
                      className="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700 w-full"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => handleDecision(req.id, "rejected")}
                      className="bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 w-full"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* History */}
      <h3 className="text-xl font-semibold mb-2">Leave History</h3>
      <div className="overflow-x-auto">
        <table className="min-w-full table-auto border border-slate-300 text-sm bg-white dark:bg-slate-800 dark:text-slate-100">
          <thead className="bg-slate-100 dark:bg-slate-700">
            <tr>
              {[
                "Emp ID",
                "Name",
                "Phone",
                "Date",
                "Leave Type",
                "Extra Leave",
                "Reason",
                "Status",
                "Leave Category",
                "Comment",
              ].map((head, i) => (
                <th key={i} className="border px-4 py-2">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {historyRequests.filter(filterBySearch).map((req) => (
              <tr
                key={req.id}
                className="text-center hover:bg-brand-50 dark:hover:bg-slate-700 transition"
              >
                <td className="border px-4 py-2">{req.userId}</td>
                <td className="border px-4 py-2">{req.name}</td>
                <td className="border px-4 py-2">{req.phone}</td>
                <td className="border px-4 py-2">{req.date}</td>
                <td className="border px-4 py-2">
                  {req.leaveType || "Regular"}
                </td>
                <td className="border px-4 py-2">
                  {req.isExtra ? "Yes" : "No"}
                </td>
                <td className="border px-4 py-2">{req.reason}</td>
                <td className="border px-4 py-2">
                  {req.status === "accepted" ? (
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      req.leaveType === "paid" 
                        ? (req.carryForwardUsed || false)
                          ? "bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-200"
                          : "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                        : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                    }`}>
                      {req.leaveType === "paid" 
                        ? ((req.carryForwardUsed || false) ? "CF Leave" : "Paid Leave") 
                        : "LOP"}
                    </span>
                  ) : req.status === "rejected" ? (
                    <span className="px-2 py-1 rounded text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200">
                      Rejected
                    </span>
                  ) : (
                    <span className="px-2 py-1 rounded text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                      Pending
                    </span>
                  )}
                </td>
                <td className="border px-4 py-2">{req.hrComment || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Notification bell icon */}
      <Modal
        isOpen={showNotifications}
        onRequestClose={() => setShowNotifications(false)}
        className="max-w-lg mx-auto mt-20 bg-white dark:bg-slate-900 p-6 rounded-lg shadow-sm animate-fade-in-up text-slate-900 dark:text-white"
      >
        <h2 className="text-xl font-semibold mb-4 text-brand-700 dark:text-brand-400">
          New Leave Requests
        </h2>
        <div className="overflow-y-auto max-h-60">
          {leaveRequests.filter(r => !r.viewed).map((req) => (
            <div key={req.id} className="bg-slate-100 dark:bg-slate-800 p-2 rounded mb-2 text-sm">
              <p><strong>Employee:</strong> {req.name} (ID: {req.userId})</p>
              <p><strong>Date:</strong> {req.date}</p>
              <p><strong>Reason:</strong> {req.reason}</p>
              <p><strong>Leave Type:</strong> {req.leaveType || "Regular"}</p>
              <p><strong>Extra Leave:</strong> {req.isExtra ? "Yes" : "No"}</p>
              <p><strong>Status:</strong> <span className="font-semibold">{req.status}</span></p>
              <p><strong>HR Comment:</strong> {req.hrComment || "None"}</p>
              <button
                onClick={() => markAsViewed(req)}
                className="mt-2 px-3 py-1 rounded bg-green-600 text-white text-xs hover:bg-green-700"
              >
                Mark as Viewed
              </button>
            </div>
          ))}
          {leaveRequests.filter(r => !r.viewed).length === 0 && (
            <p className="text-center text-slate-500">No new leave requests.</p>
          )}
        </div>
        <div className="flex justify-end mt-4">
          <button
            onClick={() => setShowNotifications(false)}
            className="px-4 py-2 rounded bg-slate-400 text-white"
          >
            Close
          </button>
        </div>
      </Modal>

      {/* Removed Email Modal */}
    </div>
  );
}
