import React, { useEffect, useState } from "react";
import { collection, getDocs, doc, setDoc, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { eachDayOfInterval, format, parseISO, isWithinInterval } from "date-fns";

interface Employee {
  id: string;
  name: string;
  email: string;
  assignedUntil?: string;
}

export default function AssignGeoFenceWithReverse() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [radius, setRadius] = useState("1");
  const [address, setAddress] = useState("");
  const [workFromHome, setWorkFromHome] = useState(false);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [assignLoading, setAssignLoading] = useState(false);

  const [allocatedEmployees, setAllocatedEmployees] = useState<any[]>([]);
  const [editEmployee, setEditEmployee] = useState<any>(null);
  const [editFromDate, setEditFromDate] = useState("");
  const [editToDate, setEditToDate] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editWFH, setEditWFH] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  const openEditModal = (emp: any) => {
    setEditEmployee(emp);
    setEditFromDate(emp.assignedUntil || "");
    setEditToDate(emp.assignedUntil || "");
    setEditAddress(emp.location || "");
    setEditWFH(emp.workFromHome || false);
  };

  const handleEditSave = async () => {
    if (!editEmployee || !editFromDate || !editToDate) return;
    const start = parseISO(editFromDate);
    const end = parseISO(editToDate);
    if (start > end) {
      alert("From Date must be on or before To Date.");
      return;
    }
    setEditSaving(true);
    try {
      const range = eachDayOfInterval({ start, end });
      for (const d of range) {
        const dateStr = format(d, "yyyy-MM-dd");
        const zone = {
          lat: editWFH ? 0 : Number(editEmployee.lat ?? 0),
          lng: editWFH ? 0 : Number(editEmployee.lng ?? 0),
          radius: editWFH ? 0 : Number(editEmployee.radius ?? 1),
          address: editWFH ? "Work From Home" : editAddress,
          workFromHome: editWFH,
          date: dateStr,
        };
        const dateDocRef = doc(db, "geoAssignments", editEmployee.id, "dates", dateStr);
        await setDoc(dateDocRef, zone, { merge: true });
      }
      setEditEmployee(null);
      setEditFromDate("");
      setEditToDate("");
      setEditAddress("");
      setEditWFH(false);
      window.dispatchEvent(new Event('shiftOrWorkLocationChanged'));
      window.location.reload();
    } catch (err) {
      console.error("Failed to save geo-fence edit:", err);
      alert("Failed to update work location.");
    } finally {
      setEditSaving(false);
    }
  };

  useEffect(() => {
    const fetchEmployees = async () => {
      // Get all employees
      const snapshot = await getDocs(collection(db, "employees"));
      const empList = snapshot.docs.map((doc) => ({
        id: doc.id,
        name: doc.data().name,
        email: doc.data().email || "",
      }));
      
      // Get current date in YYYY-MM-DD format
      const today = format(new Date(), "yyyy-MM-dd");
      
      const allocatedList: any[] = [];
      
      // Check each employee's current assignment status
      const employeesWithAssignmentStatus = await Promise.all(
        empList.map(async (emp) => {
          // Get the latest assignment for this employee
          const assignmentsRef = collection(db, "geoAssignments", emp.id, "dates");
          const assignmentsSnap = await getDocs(assignmentsRef);
          
          // Find the latest assignment date that is >= today
          const futureAssignments = assignmentsSnap.docs
            .filter(doc => doc.id >= today)
            .sort((a, b) => b.id.localeCompare(a.id));
          
          if (futureAssignments.length > 0) {
            // Get the latest assignment end date
            const latestAssignment = futureAssignments[0];
            const assignmentData = latestAssignment.data();
            
            // Add to allocated employees list
            allocatedList.push({
              id: emp.id,
              name: emp.name,
              assignedUntil: latestAssignment.id,
              location: assignmentData.address,
              workFromHome: assignmentData.workFromHome,
              lat: assignmentData.lat,
              lng: assignmentData.lng,
              radius: assignmentData.radius,
            });
            
            return {
              ...emp,
              assignedUntil: latestAssignment.id
            };
          }
          
          return emp;
        })
      );
      
      setAllocatedEmployees(allocatedList);
      setEmployees(employeesWithAssignmentStatus);
    };
    fetchEmployees();
  }, []);

  useEffect(() => {
    const handler = () => {
      // Re-fetch employees and assignments
      window.location.reload(); // Or call fetchEmployees() if you want a softer update
    };
    window.addEventListener('shiftOrWorkLocationChanged', handler);
    return () => window.removeEventListener('shiftOrWorkLocationChanged', handler);
  }, []);

  const toggleSelect = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (filteredEmployees.length === 0) return;
    const allFilteredSelected = filteredEmployees.every((e) => selected.includes(e.id));
    if (allFilteredSelected) {
      // Deselect only filtered (visible) employees
      setSelected((prev) => prev.filter((id) => !filteredEmployees.some((e) => e.id === id)));
    } else {
      // Select all filtered (visible) employees
      setSelected((prev) => Array.from(new Set([...prev, ...filteredEmployees.map((e) => e.id)])));
    }
  };

  const getGPSLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation not supported.");
      return;
    }

    setGpsLoading(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latVal = pos.coords.latitude.toFixed(6);
        const lngVal = pos.coords.longitude.toFixed(6);
        setLat(latVal);
        setLng(lngVal);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latVal}&lon=${lngVal}&zoom=18&addressdetails=1`
          );
          const data = await res.json();
          const fullAddress =
            data.display_name ||
            `${data.address.road || ""}, ${
              data.address.city ||
              data.address.town ||
              data.address.village ||
              ""
            }, ${data.address.state || ""}, ${data.address.country || ""}`;
          setAddress(fullAddress.trim() || `Lat: ${latVal}, Lng: ${lngVal}`);
        } catch (err) {
          console.error("Reverse geocoding failed:", err);
          setAddress(`Lat: ${latVal}, Lng: ${lngVal}`);
        } finally {
          setGpsLoading(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        alert("Unable to retrieve your location.");
        setGpsLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const assignLocation = async () => {
    if (!fromDate || !toDate) {
      alert("Please select a valid date range.");
      return;
    }

    if (!workFromHome && (!lat || !lng) && !address) {
      alert("Please get or enter a location.");
      return;
    }

    const start = parseISO(fromDate);
    const end = parseISO(toDate);
    if (start > end) {
      alert("From Date must be on or before To Date.");
      return;
    }

    setAssignLoading(true);
    try {
      const zoneBase = {
        lat: workFromHome ? 0 : parseFloat(lat) || 0,
        lng: workFromHome ? 0 : parseFloat(lng) || 0,
        radius: workFromHome ? 0 : parseFloat(radius) || 1,
        address: workFromHome ? "Work From Home" : address,
        workFromHome,
      };

      const range = eachDayOfInterval({ start, end });

      const newAssignments: any[] = [];

      for (const empId of selected) {
        const emp = employees.find((e) => e.id === empId);
        if (!emp) continue;

        for (const d of range) {
          const dateStr = format(d, "yyyy-MM-dd");
          const zone = { ...zoneBase, date: dateStr };
          const dateDocRef = doc(db, "geoAssignments", emp.id, "dates", dateStr);
          await setDoc(dateDocRef, zone);
        }
        // Ensure today is updated if in range
        const today = format(new Date(), "yyyy-MM-dd");
        const rangeDates = range.map(d => format(d, "yyyy-MM-dd"));
        if (rangeDates.includes(today)) {
          const dateDocRef = doc(db, "geoAssignments", emp.id, "dates", today);
          await setDoc(dateDocRef, { ...zoneBase, date: today });
        }
      }

      setAssignments((prev) => [...prev, ...newAssignments]);
      setSelected([]);
      setLat("");
      setLng("");
      setRadius("1");
      setAddress("");
      setWorkFromHome(false);
      setFromDate("");
      setToDate("");
      window.dispatchEvent(new Event('shiftOrWorkLocationChanged'));
    } catch (err) {
      console.error("Error assigning work location:", err);
      alert("Failed to assign work location.");
    } finally {
      setAssignLoading(false);
    }
  };

  // Update filteredEmployees to include all employees, not just those without active assignments
  const filteredEmployees = employees.filter(
    (e) => {
      // Filter by search term (name or email)
      const matchesSearch = 
        e.name.toLowerCase().includes(search.toLowerCase()) ||
        e.email.toLowerCase().includes(search.toLowerCase());
      return matchesSearch;
    }
  );

  return (
    <div className="p-6 mx-auto max-w-4xl text-slate-800 dark:text-slate-100">
      <h2 className="text-2xl font-bold mb-4 text-center">
        Assign Geo-Fence with Auto Address
      </h2>

      {/* Employee Selection */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded shadow mb-6">
        <h3 className="font-semibold mb-2">Select Employees</h3>
        <input
          type="text"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full p-2 border rounded mb-2 dark:bg-slate-900 dark:border-slate-700"
        />
        <label className="flex items-center font-semibold mb-2">
          <input
            type="checkbox"
            onChange={toggleSelectAll}
            checked={filteredEmployees.length > 0 && filteredEmployees.every((emp) => selected.includes(emp.id))}
            className="mr-2"
          />
          Select All
        </label>
        <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto border p-2 rounded dark:border-slate-700">
          {filteredEmployees.length > 0 ? (
            filteredEmployees.map((emp) => (
              <label key={emp.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={selected.includes(emp.id)}
                  onChange={() => toggleSelect(emp.id)}
                />
                <span>{emp.name} <span className="text-xs text-slate-500">({emp.email})</span></span>
              </label>
            ))
          ) : (
            <p className="col-span-2 text-center py-4 text-slate-500 dark:text-slate-400">
              No available employees found. Employees with active assignments are hidden.
            </p>
          )}
        </div>
        {/* Info message about filtered employees */}
        {employees.length > 0 && filteredEmployees.length === 0 && (
          <div className="mt-2 p-2 bg-brand-100 dark:bg-brand-900 text-brand-800 dark:text-brand-200 rounded text-sm">
            <p>
              No employees match the current search filter.
            </p>
          </div>
        )}
      </div>

      {/* Geo-Fence Assignment */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded shadow mb-6">
        <h3 className="font-semibold mb-2">Define Geo-Fence</h3>

        <label className="font-medium flex items-center gap-2 mb-4">
          <input
            type="checkbox"
            checked={workFromHome}
            onChange={(e) => setWorkFromHome(e.target.checked)}
          />
          Allow Work From Home
        </label>

        <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-medium">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full border p-2 rounded dark:bg-slate-900 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="font-medium">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full border p-2 rounded dark:bg-slate-900 dark:border-slate-700"
            />
          </div>
        </div>

        {!workFromHome && (
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <input
              type="number"
              step="0.000001"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="w-full border p-2 rounded dark:bg-slate-900 dark:border-slate-700"
              placeholder="Latitude"
            />
            <input
              type="number"
              step="0.000001"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className="w-full border p-2 rounded dark:bg-slate-900 dark:border-slate-700"
              placeholder="Longitude"
            />
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              className="w-full border p-2 rounded dark:bg-slate-900 dark:border-slate-700"
              placeholder="Radius (km)"
            />
            <button
              onClick={getGPSLocation}
              className="w-full bg-brand-600 text-white p-2 rounded hover:bg-brand-700 flex items-center justify-center"
              disabled={gpsLoading}
            >
              {gpsLoading ? (
                <svg
                  className="animate-spin h-5 w-5 mr-2 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  ></path>
                </svg>
              ) : (
                "Use My GPS Location"
              )}
            </button>
          </div>
        )}

        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="w-full border p-2 rounded mb-4 dark:bg-slate-900 dark:border-slate-700"
          placeholder="Address or Zone Name"
        />

        <button
          onClick={assignLocation}
          className="bg-green-600 text-white p-2 rounded hover:bg-green-700 w-full flex items-center justify-center"
          disabled={selected.length === 0 || assignLoading}
        >
          {assignLoading ? (
            <>
              <svg
                className="animate-spin h-5 w-5 mr-2 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                ></path>
              </svg>
              Assigning...
            </>
          ) : (
            "Assign Geo‑Fence"
          )}
        </button>
      </div>

      {/* Currently Allocated Employees */}
      <div className="bg-white dark:bg-slate-800 rounded shadow p-4 mb-6">
        <h3 className="font-semibold mb-2">Currently Allocated Employees</h3>
        {allocatedEmployees.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full table-auto border text-center text-sm dark:text-slate-200">
              <thead className="bg-slate-100 dark:bg-slate-700">
                <tr>
                  <th className="p-2 border">Employee</th>
                  <th className="p-2 border">Allocated Until</th>
                  <th className="p-2 border">Location</th>
                  <th className="p-2 border">Work From Home</th>
                  <th className="p-2 border">Actions</th>
                </tr>
              </thead>
              <tbody>
                {allocatedEmployees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="p-2 border">
                      {emp.name} ({emp.id})
                    </td>
                    <td className="p-2 border">{emp.assignedUntil}</td>
                    <td className="p-2 border">{emp.location}</td>
                    <td className="p-2 border">
                      {emp.workFromHome ? "Yes" : "No"}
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
          <p className="text-center py-4 text-slate-500 dark:text-slate-400">
            No employees are currently allocated to any work location.
          </p>
        )}
      </div>

      {/* Preview Assignments */}
      {assignments.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded shadow p-4">
          <h3 className="font-semibold mb-2">Assigned Geo‑Zones</h3>
          <div className="overflow-x-auto">
            <table className="w-full table-auto border text-center text-sm dark:text-slate-200">
              <thead className="bg-slate-100 dark:bg-slate-700">
                <tr>
                  <th className="p-2 border">Employee</th>
                  <th className="p-2 border">Date</th>
                  <th className="p-2 border">Latitude</th>
                  <th className="p-2 border">Longitude</th>
                  <th className="p-2 border">Radius</th>
                  <th className="p-2 border">Address</th>
                  <th className="p-2 border">WFH</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a, i) => (
                  <tr key={i}>
                    <td className="p-2 border">
                      {a.emp.name} ({a.emp.id})
                    </td>
                    <td className="p-2 border">{a.zone.date}</td>
                    <td className="p-2 border">{a.zone.lat}</td>
                    <td className="p-2 border">{a.zone.lng}</td>
                    <td className="p-2 border">{a.zone.radius}</td>
                    <td className="p-2 border">{a.zone.address}</td>
                    <td className="p-2 border">
                      {a.zone.workFromHome ? "Yes" : "No"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-xs w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Edit Work Location for {editEmployee.name}</h2>
            <div className="mb-2">
              <label className="block font-semibold mb-1">From Date</label>
              <input type="date" value={editFromDate} onChange={e => setEditFromDate(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="mb-2">
              <label className="block font-semibold mb-1">To Date</label>
              <input type="date" value={editToDate} onChange={e => setEditToDate(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="mb-2">
              <label className="block font-semibold mb-1">Address</label>
              <input type="text" value={editAddress} onChange={e => setEditAddress(e.target.value)} className="w-full border p-2 rounded dark:bg-slate-900" />
            </div>
            <div className="mb-2 flex items-center gap-2">
              <input type="checkbox" checked={editWFH} onChange={e => setEditWFH(e.target.checked)} />
              <label className="font-semibold">Work From Home</label>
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