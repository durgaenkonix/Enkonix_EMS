import React, { useState, useEffect } from "react";
import { db } from "../lib/firebase";
import { collection, doc, getDocs, setDoc } from "firebase/firestore";
import { format, eachDayOfInterval, parseISO } from "date-fns";
import { useAuthStore } from "../store/authStore";

interface Employee {
  id: string;
  name: string;
  email: string;
  shiftEndDate?: string;
}

interface ShiftAssignment {
  id: string; // Add id for table rendering
  startTime: string;
  endTime: string;
  assignedBy: string;
  createdAt: string;
}

interface AllocatedEmployee {
  id: string;
  name: string;
  email: string;
  shiftEndDate: string;
  startTime: string;
  endTime: string;
}

export default function ShiftAssignmentPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [extraHours, setExtraHours] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shiftHistory, setShiftHistory] = useState<ShiftAssignment[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [allocatedEmployees, setAllocatedEmployees] = useState<AllocatedEmployee[]>([]);
  const [editEmployee, setEditEmployee] = useState<AllocatedEmployee | null>(null);
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    const fetchEmployees = async () => {
      setLoading(true);

      // Get all employees
      const snap = await getDocs(collection(db, "employees"));
      const employeeData = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) }));

      // Get current date in YYYY-MM-DD format
      const today = format(new Date(), "yyyy-MM-dd");

      const allocatedList: AllocatedEmployee[] = [];

      // Check each employee's current shift status
      const employeesWithShiftStatus = await Promise.all(
        employeeData.map(async (emp) => {
          // Get the shifts for this employee
          const shiftsRef = collection(db, "shiftAssignments", emp.id, "dates");
          const shiftsSnap = await getDocs(shiftsRef);

          // Find the latest shift date that is >= today
          const futureShifts = shiftsSnap.docs
            .filter((doc) => doc.id >= today)
            .sort((a, b) => b.id.localeCompare(a.id));

          if (futureShifts.length > 0) {
            // Get the latest shift end date
            const latestShift = futureShifts[0];
            const shiftData = latestShift.data();

            // Add to allocated employees list
            allocatedList.push({
              id: emp.id,
              name: emp.name || "",
              email: emp.email || "",
              shiftEndDate: latestShift.id,
              startTime: shiftData.startTime,
              endTime: shiftData.endTime,
            });

            return {
              ...emp,
              shiftEndDate: latestShift.id,
              name: emp.name || "",
              email: emp.email || "",
            } as Employee;
          }

          return emp as Employee;
        })
      );

      setAllocatedEmployees(allocatedList);
      setEmployees(employeesWithShiftStatus);
      setLoading(false);
    };
    fetchEmployees();
  }, []);

  useEffect(() => {
    const handler = () => {
      window.location.reload(); // Or call fetchEmployees() if you want a softer update
    };
    window.addEventListener('shiftOrWorkLocationChanged', handler);
    return () => window.removeEventListener('shiftOrWorkLocationChanged', handler);
  }, []);

  useEffect(() => {
    const fetchShifts = async () => {
      if (selectedIds.length !== 1) return;
      const ref = collection(db, "shiftAssignments", selectedIds[0], "dates");
      const snap = await getDocs(ref);
      const data = snap.docs.map((d) => {
        const shiftData = d.data() as ShiftAssignment;
        return { ...shiftData, id: d.id };
      });
      setShiftHistory(data.sort((a, b) => a.id.localeCompare(b.id)));
    };
    fetchShifts();
  }, [selectedIds]);

  const assignShift = async () => {
    if (!selectedIds.length || !startDate || !endDate) {
      alert("Please fill all fields.");
      return;
    }

    const start = parseISO(startDate);
    const end = parseISO(endDate);
    if (start > end) {
      alert("Start date must be on or before End date.");
      return;
    }

    setSaving(true);
    try {
      const allDates = eachDayOfInterval({ start, end }).map((d) =>
        format(d, "yyyy-MM-dd")
      );

      // Parse start and end times
      const [startHour, startMinute] = startTime.split(":").map(Number);
      const [endHour, endMinute] = endTime.split(":").map(Number);
      const finalEndHour = endHour + extraHours;
      const isNextDay = finalEndHour >= 24;
      const newEndHour = ((finalEndHour % 24) + 24) % 24;
      const newEndTime = `${String(newEndHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}:00`;
      const newStartTime = `${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}:00`;

      const currentUser = useAuthStore.getState().user;
      const actor = currentUser?.email || currentUser?.uid || "admin";

      for (const empId of selectedIds) {
        for (const date of allDates) {
          const ref = doc(db, "shiftAssignments", empId, "dates", date);
          await setDoc(ref, {
            startTime: newStartTime,
            endTime: newEndTime,
            isNextDay,
            assignedBy: actor,
            createdAt: new Date().toISOString(),
          });
        }
        const today = format(new Date(), "yyyy-MM-dd");
        if (allDates.includes(today)) {
          const ref = doc(db, "shiftAssignments", empId, "dates", today);
          await setDoc(ref, {
            startTime: newStartTime,
            endTime: newEndTime,
            isNextDay,
            assignedBy: actor,
            createdAt: new Date().toISOString(),
          });
        }
      }

      window.dispatchEvent(new Event('shiftOrWorkLocationChanged'));
      alert(
        `Shift assigned to ${allDates.length} day(s) for ${selectedIds.length} employee(s)`
      );
    } catch (err) {
      console.error("Failed to assign shift:", err);
      alert("Failed to assign shift.");
    } finally {
      setSaving(false);
    }
  };

  const formatTime12Hour = (time: string) => {
    const [hourStr, minute] = time.split(":");
    let hour = parseInt(hourStr);
    const ampm = hour >= 12 ? "PM" : "AM";
    hour = hour % 12 || 12;
    return `${hour}:${minute} ${ampm}`;
  };

  const filteredEmployees = employees.filter((emp) => {
    // Filter by search term
    const matchesSearch =
      emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchTerm.toLowerCase());
    // Allow all employees to be shown (including those with active shifts)
    return matchesSearch;
  });

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(filteredEmployees.map((emp) => emp.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const openEditModal = (emp: AllocatedEmployee) => {
    setEditEmployee(emp);
    setEditStartDate(emp.shiftEndDate); // Default to last allocated date
    setEditEndDate(emp.shiftEndDate);
    setEditStartTime(emp.startTime.slice(0,5));
    setEditEndTime(emp.endTime.slice(0,5));
  };

  const handleEditSave = async () => {
    if (!editEmployee || !editStartDate || !editEndDate) return;
    const start = new Date(editStartDate);
    const end = new Date(editEndDate);
    if (start > end) {
      alert("Start Date must be on or before End Date.");
      return;
    }
    setEditSaving(true);
    try {
      const allDates: string[] = [];
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        allDates.push(d.toISOString().slice(0, 10));
      }
      const isNextDay = editEndTime < editStartTime;
      for (const date of allDates) {
        const ref = doc(db, "shiftAssignments", editEmployee.id, "dates", date);
        await setDoc(ref, {
          startTime: `${editStartTime}:00`,
          endTime: `${editEndTime}:00`,
          isNextDay,
          assignedBy: user?.email || user?.uid || "admin",
          createdAt: new Date().toISOString(),
        });
      }
      setEditEmployee(null);
      setEditStartDate("");
      setEditEndDate("");
      setEditStartTime("");
      setEditEndTime("");
      window.dispatchEvent(new Event('shiftOrWorkLocationChanged'));
      window.location.reload();
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 mt-10 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow rounded-lg">
      <h2 className="text-2xl font-bold mb-6 text-center">
        Assign Shift to Employee
      </h2>

      <input
        type="text"
        placeholder="Search by name or email"
        className="mb-4 p-2 w-full border rounded dark:bg-slate-800"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {loading ? (
        <div className="text-center py-10">
          <div className="animate-spin inline-block w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full" />
          <p className="mt-2">Loading employees...</p>
        </div>
      ) : (
        <>
          <div className="mb-4 max-h-60 overflow-y-auto border p-2 rounded dark:bg-slate-800">
            <label className="flex items-center font-semibold mb-2">
              <input
                type="checkbox"
                onChange={handleSelectAll}
                checked={
                  filteredEmployees.length > 0 &&
                  selectedIds.length === filteredEmployees.length
                }
                className="mr-2"
              />
              Select All
            </label>
            
            {/* Info message about filtered employees */}
            {employees.length > 0 && filteredEmployees.length === 0 && (
              <div className="mb-2 p-2 bg-brand-100 dark:bg-brand-900 text-brand-800 dark:text-brand-200 rounded text-sm">
                <p>No employees match the current filter.</p>
              </div>
            )}
            
            {filteredEmployees.length > 0 ? (
              filteredEmployees.map((emp) => (
                <label key={emp.id} className="flex items-center mb-1">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(emp.id)}
                    onChange={() => handleSelectOne(emp.id)}
                    className="mr-2"
                  />
                  {emp.name} ({emp.email})
                </label>
              ))
            ) : (
              <p className="text-center py-4 text-slate-500 dark:text-slate-400">
                No available employees found. Employees with active shift assignments are hidden.
              </p>
            )}
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <label className="block">
              <span className="font-semibold">Start Date:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border p-2 rounded dark:bg-slate-800"
              />
            </label>

            <label className="block">
              <span className="font-semibold">End Date:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border p-2 rounded dark:bg-slate-800"
              />
            </label>

            <label className="block">
              <span className="font-semibold">Extra Hours (optional):</span>
              <input
                type="number"
                min={0}
                max={12}
                value={extraHours}
                onChange={(e) => setExtraHours(Number(e.target.value))}
                className="w-full border p-2 rounded dark:bg-slate-800"
              />
            </label>
          </div>

          <div className="grid md:grid-cols-2 gap-4 mt-4">
            <label className="block">
              <span className="font-semibold">
                Start Time ({formatTime12Hour(startTime)}):
              </span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full border p-2 rounded dark:bg-slate-800"
              />
            </label>

            <label className="block">
              <span className="font-semibold">
                End Time ({formatTime12Hour(endTime)} + {extraHours}hr):
              </span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full border p-2 rounded dark:bg-slate-800"
              />
            </label>
          </div>

          <button
            onClick={assignShift}
            disabled={saving}
            className={`w-full mt-4 bg-brand-600 text-white font-semibold px-4 py-2 rounded hover:bg-brand-700 transition ${
              saving && "opacity-50 cursor-not-allowed"
            }`}
          >
            {saving ? (
              <span className="flex justify-center items-center gap-2">
                <span className="animate-spin inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
                Saving...
              </span>
            ) : (
              "Save Shift"
            )}
          </button>

          {/* Currently Allocated Employees */}
          <div className="mt-10">
            <h3 className="text-xl font-bold mb-2">
              Currently Allocated Employees
            </h3>
            {allocatedEmployees.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full table-auto border border-slate-300 dark:border-slate-700 text-sm">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800">
                      <th className="p-2 border">Employee</th>
                      <th className="p-2 border">Email</th>
                      <th className="p-2 border">Allocated Until</th>
                      <th className="p-2 border">Start Time</th>
                      <th className="p-2 border">End Time</th>
                      <th className="p-2 border">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allocatedEmployees.map((emp) => (
                      <tr key={emp.id} className="text-center">
                        <td className="p-2 border">{emp.name}</td>
                        <td className="p-2 border">{emp.email}</td>
                        <td className="p-2 border">{emp.shiftEndDate}</td>
                        <td className="p-2 border">{formatTime12Hour(emp.startTime.slice(0, 5))}</td>
                        <td className="p-2 border">
                          {formatTime12Hour(emp.endTime.slice(0, 5))}
                          {emp.endTime.slice(0, 5) < emp.startTime.slice(0, 5) && (
                            <span className="ml-1 text-xs text-amber-600 dark:text-amber-400 font-medium">(next day)</span>
                          )}
                        </td>
                        <td className="p-2 border">
                          <button
                            className="px-2 py-1 bg-amber-500 text-white rounded hover:bg-amber-600"
                            onClick={() => openEditModal(emp)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center py-4 text-slate-500 dark:text-slate-400 border rounded p-4">
                No employees are currently allocated to any shifts.
              </p>
            )}
          </div>

          {/* Shift History */}
          {shiftHistory.length > 0 && selectedIds.length === 1 && (
            <div className="mt-10">
              <h3 className="text-xl font-bold mb-2">
                Shift History ({shiftHistory.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full table-auto border border-slate-300 dark:border-slate-700 text-sm">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800">
                      <th className="p-2 border">Date</th>
                      <th className="p-2 border">Start Time</th>
                      <th className="p-2 border">End Time</th>
                      <th className="p-2 border">Assigned By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shiftHistory.map((shift) => (
                      <tr key={shift.id} className="text-center">
                        <td className="p-2 border">{shift.id}</td>
                        <td className="p-2 border">{shift.startTime}</td>
                        <td className="p-2 border">{shift.endTime}</td>
                        <td className="p-2 border">{shift.assignedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit modal */}
      {editEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-xs w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Edit Shift for {editEmployee.name}</h2>
            <div className="mb-2">
              <label className="block font-semibold mb-1">Start Date</label>
              <input type="date" value={editStartDate} onChange={e => setEditStartDate(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="mb-2">
              <label className="block font-semibold mb-1">End Date</label>
              <input type="date" value={editEndDate} onChange={e => setEditEndDate(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="mb-2">
              <label className="block font-semibold mb-1">Start Time</label>
              <input type="time" value={editStartTime} onChange={e => setEditStartTime(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="mb-2">
              <label className="block font-semibold mb-1">End Time</label>
              <input type="time" value={editEndTime} onChange={e => setEditEndTime(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setEditEmployee(null)} className="px-4 py-2 rounded bg-slate-400 text-white">Cancel</button>
              <button onClick={handleEditSave} className="px-4 py-2 rounded bg-brand-600 text-white" disabled={editSaving}>{editSaving ? "Saving..." : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}