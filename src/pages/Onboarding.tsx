import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  serverTimestamp,
  addDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { hasPermission } from '../lib/rbac';
import toast from 'react-hot-toast';
import { ClipboardCheck, Plus, CheckCircle2, Clock } from 'lucide-react';

interface ChecklistItem {
  label: string;
  done: boolean;
}

interface OnboardingRecord {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  joiningDate?: string;
  department?: string;
  designation?: string;
  checklist: ChecklistItem[];
  status: string;
}

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
  department?: string;
  title?: string;
  joiningDate?: string;
}

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { label: 'Identity verification', done: false },
  { label: 'Offer letter signed', done: false },
  { label: 'IT account & device issued', done: false },
  { label: 'Policy acknowledgement', done: false },
];

export default function Onboarding() {
  const { user, userData } = useAuthStore();
  const isAdmin = hasPermission(userData?.role, userData?.email, 'onboarding:manage');
  const [records, setRecords] = useState<OnboardingRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [obSnap, empSnap] = await Promise.all([
        getDocs(collection(db, 'onboarding')),
        getDocs(collection(db, 'employees')),
      ]);
      setRecords(
        obSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OnboardingRecord, 'id'>) }))
      );
      setEmployees(
        empSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name || data.email || d.id,
            email: data.email || '',
            department: data.department || '',
            title: data.title || '',
            joiningDate: data.joiningDate || '',
          };
        })
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load onboarding records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === selectedEmpId);
    if (!emp || !user?.uid) {
      toast.error('Please select an employee.');
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, 'onboarding', emp.id), {
        employeeId: emp.id,
        name: emp.name,
        email: emp.email,
        joiningDate: emp.joiningDate || new Date().toISOString().slice(0, 10),
        department: emp.department || '',
        designation: emp.title || '',
        documents: [],
        checklist: DEFAULT_CHECKLIST,
        status: 'in_progress',
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      });
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: user.uid,
        action: 'onboarding.create',
        targetUid: emp.id,
        targetEmail: emp.email,
        timestamp: serverTimestamp(),
      });
      toast.success('Onboarding workflow created.');
      setSelectedEmpId('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create onboarding record.');
    } finally {
      setSaving(false);
    }
  };

  const toggleItem = async (rec: OnboardingRecord, idx: number) => {
    const nextList = rec.checklist.map((item, i) =>
      i === idx ? { ...item, done: !item.done } : item
    );
    const allDone = nextList.length > 0 && nextList.every((item) => item.done);
    try {
      await updateDoc(doc(db, 'onboarding', rec.id), {
        checklist: nextList,
        status: allDone ? 'completed' : 'in_progress',
        updatedAt: serverTimestamp(),
      });
      setRecords((prev) =>
        prev.map((r) =>
          r.id === rec.id
            ? { ...r, checklist: nextList, status: allDone ? 'completed' : 'in_progress' }
            : r
        )
      );
      toast.success('Checklist updated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update checklist.');
    }
  };

  const addTask = async (rec: OnboardingRecord) => {
    const label = newTaskLabel.trim();
    if (!label) return;
    const nextList = [...(rec.checklist || []), { label, done: false }];
    try {
      await updateDoc(doc(db, 'onboarding', rec.id), {
        checklist: nextList,
        status: 'in_progress',
        updatedAt: serverTimestamp(),
      });
      setNewTaskLabel('');
      setRecords((prev) =>
        prev.map((r) => (r.id === rec.id ? { ...r, checklist: nextList, status: 'in_progress' } : r))
      );
      toast.success('Task added.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add task.');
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
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="h-7 w-7 text-brand-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Onboarding Management</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create and track employee onboarding checklists.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 flex flex-col sm:flex-row gap-3 items-end"
      >
        <div className="flex-1 w-full">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Employee
          </label>
          <select
            value={selectedEmpId}
            onChange={(e) => setSelectedEmpId(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          >
            <option value="">Select an employee...</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.email})
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {saving ? 'Creating...' : 'Create Onboarding'}
        </button>
      </form>

      {loading && <div className="text-slate-500">Loading onboarding records...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && records.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No onboarding records yet.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {records.map((rec) => {
          const list = Array.isArray(rec.checklist) ? rec.checklist : [];
          const doneCount = list.filter((i) => i.done).length;
          const pct = list.length ? Math.round((doneCount / list.length) * 100) : 0;
          return (
            <div key={rec.id} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-slate-900 dark:text-white">{rec.name}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {rec.email} • {rec.department || 'General'} • Joining {rec.joiningDate || 'N/A'}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                    rec.status === 'completed'
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                  }`}
                >
                  {rec.status === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                  {rec.status === 'completed' ? 'Completed' : 'In Progress'}
                </span>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                  <span>Progress</span>
                  <span>
                    {doneCount}/{list.length} ({pct}%)
                  </span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                  <div className="bg-brand-600 h-2 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="space-y-2">
                {list.map((item, idx) => (
                  <label key={idx} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.done)}
                      onChange={() => toggleItem(rec, idx)}
                      className="rounded border-slate-300 text-brand-600"
                    />
                    <span className={item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex gap-2 pt-2 border-t dark:border-slate-700">
                <input
                  type="text"
                  value={newTaskLabel}
                  onChange={(e) => setNewTaskLabel(e.target.value)}
                  placeholder="Add onboarding task..."
                  className="flex-1 px-3 py-1.5 text-sm border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => addTask(rec)}
                  className="px-3 py-1.5 text-sm bg-slate-900 dark:bg-brand-600 text-white rounded-lg hover:opacity-90"
                >
                  Add
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
