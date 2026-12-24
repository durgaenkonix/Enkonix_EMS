import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { hasPermission } from '../lib/rbac';
import toast from 'react-hot-toast';
import { UserMinus, CheckCircle2, Clock, Plus } from 'lucide-react';

interface ClearanceItem {
  label: string;
  done: boolean;
}

interface OffboardingRecord {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  lastWorkingDate: string;
  reason: string;
  checklist: ClearanceItem[];
  status: string;
}

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
}

const DEFAULT_EXIT_TASKS: ClearanceItem[] = [
  { label: 'Knowledge transfer / handover completed', done: false },
  { label: 'Company laptop & assets returned', done: false },
  { label: 'Access & credentials revoked', done: false },
  { label: 'Final settlement reviewed', done: false },
];

export default function Offboarding() {
  const { user, userData } = useAuthStore();
  const isAdmin = hasPermission(userData?.role, userData?.email, 'offboarding:manage');
  const [records, setRecords] = useState<OffboardingRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [lastWorkingDate, setLastWorkingDate] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [offSnap, empSnap] = await Promise.all([
        getDocs(collection(db, 'offboarding')),
        getDocs(collection(db, 'employees')),
      ]);
      setRecords(offSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OffboardingRecord, 'id'>) })));
      setEmployees(
        empSnap.docs.map((d) => ({
          id: d.id,
          name: d.data().name || d.data().email || d.id,
          email: d.data().email || '',
        }))
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load offboarding records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === selectedEmpId);
    if (!emp || !lastWorkingDate || !user?.uid) {
      toast.error('Please select an employee and last working date.');
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, 'offboarding', emp.id), {
        employeeId: emp.id,
        name: emp.name,
        email: emp.email,
        lastWorkingDate,
        reason: reason.trim(),
        checklist: DEFAULT_EXIT_TASKS,
        status: 'in_progress',
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      });
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: user.uid,
        action: 'offboarding.initiate',
        targetUid: emp.id,
        targetEmail: emp.email,
        timestamp: serverTimestamp(),
      });
      toast.success('Offboarding initiated.');
      setSelectedEmpId('');
      setLastWorkingDate('');
      setReason('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to initiate offboarding.');
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = async (rec: OffboardingRecord, idx: number) => {
    const nextList = rec.checklist.map((item, i) =>
      i === idx ? { ...item, done: !item.done } : item
    );
    const allDone = nextList.length > 0 && nextList.every((i) => i.done);
    try {
      await updateDoc(doc(db, 'offboarding', rec.id), {
        checklist: nextList,
        status: allDone ? 'completed' : 'in_progress',
        updatedAt: serverTimestamp(),
      });
      setRecords((prev) =>
        prev.map((r) =>
          r.id === rec.id ? { ...r, checklist: nextList, status: allDone ? 'completed' : 'in_progress' } : r
        )
      );
      toast.success('Clearance updated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update clearance.');
    }
  };

  const deactivateAccount = async (rec: OffboardingRecord) => {
    if (!user?.uid) return;
    if (!window.confirm(`Mark ${rec.name} as deactivated in EMS?`)) return;
    try {
      await updateDoc(doc(db, 'users', rec.employeeId), { status: 'deactivated', updatedAt: serverTimestamp() });
      await updateDoc(doc(db, 'employees', rec.employeeId), { status: 'Inactive' });
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: user.uid,
        action: 'employee.deactivate',
        targetUid: rec.employeeId,
        targetEmail: rec.email,
        timestamp: serverTimestamp(),
      });
      toast.success('Employee account marked deactivated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to deactivate account.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-6 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300">
        Access denied. Admin permission required.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <UserMinus className="h-7 w-7 text-red-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Offboarding Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Initiate exits, track clearance tasks, asset returns, and account deactivation.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleInitiate}
        className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Employee</label>
          <select
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          >
            <option value="">Select employee...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.name} ({e.email})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Last Working Date</label>
          <input
            type="date"
            value={lastWorkingDate}
            onChange={(e) => setLastWorkingDate(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Reason</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Resignation / End of contract"
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {saving ? 'Saving...' : 'Initiate Exit'}
        </button>
      </form>

      {loading && <div className="text-slate-500">Loading offboarding records...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && records.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No active offboarding records.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {records.map((rec) => (
          <div key={rec.id} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">{rec.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rec.email} • LWD: {rec.lastWorkingDate} {rec.reason ? `• ${rec.reason}` : ''}
                </p>
              </div>
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                rec.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
              }`}>
                {rec.status === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                {rec.status === 'completed' ? 'Completed' : 'In Progress'}
              </span>
            </div>

            <div className="space-y-2">
              {(rec.checklist || []).map((item, idx) => (
                <label key={idx} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() => toggleItem(rec, idx)}
                    className="rounded border-slate-300 text-red-600"
                  />
                  <span className={item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>

            <div className="pt-2 border-t dark:border-slate-700 flex justify-end">
              <button
                type="button"
                onClick={() => deactivateAccount(rec)}
                className="px-3 py-1.5 text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 rounded-lg"
              >
                Deactivate Account
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
