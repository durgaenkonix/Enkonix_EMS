import React, { useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { hasPermission } from '../lib/rbac';
import toast from 'react-hot-toast';
import { TrendingUp, Plus } from 'lucide-react';

interface PerformanceReview {
  id: string;
  employeeId: string;
  employeeName: string;
  cycle: string;
  goals: string;
  selfAssessment?: string;
  adminFeedback?: string;
  rating?: number;
  status: string;
}

interface EmployeeOption {
  id: string;
  name: string;
  email: string;
}

export default function Performance() {
  const { user, userData } = useAuthStore();
  const isAdmin = hasPermission(userData?.role, userData?.email, 'performance:manage');
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [cycle, setCycle] = useState('2026-Q4');
  const [goals, setGoals] = useState('');
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});
  const [ratingDraft, setRatingDraft] = useState<Record<string, number>>({});

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [revSnap, empSnap] = await Promise.all([
        getDocs(collection(db, 'performance')),
        getDocs(collection(db, 'employees')),
      ]);
      setReviews(revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PerformanceReview, 'id'>) })));
      setEmployees(
        empSnap.docs.map((d) => ({
          id: d.id,
          name: d.data().name || d.data().email || d.id,
          email: d.data().email || '',
        }))
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load performance reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === employeeId);
    if (!emp || !cycle.trim() || !goals.trim() || !user?.uid) {
      toast.error('Please fill all required fields.');
      return;
    }
    try {
      await addDoc(collection(db, 'performance'), {
        employeeId: emp.id,
        employeeName: emp.name,
        cycle: cycle.trim(),
        goals: goals.trim(),
        selfAssessment: '',
        adminFeedback: '',
        rating: 0,
        status: 'in_progress',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: user.uid,
        action: 'performance.create',
        targetUid: emp.id,
        timestamp: serverTimestamp(),
      });
      toast.success('Performance review assigned.');
      setEmployeeId('');
      setGoals('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create review.');
    }
  };

  const handleSaveEvaluation = async (rev: PerformanceReview) => {
    const adminFeedback = (feedbackDraft[rev.id] ?? rev.adminFeedback ?? '').trim();
    const rating = Number(ratingDraft[rev.id] ?? rev.rating ?? 0);
    try {
      await updateDoc(doc(db, 'performance', rev.id), {
        adminFeedback,
        rating,
        status: 'reviewed',
        updatedAt: serverTimestamp(),
      });
      toast.success('Evaluation saved.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save evaluation.');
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
        <TrendingUp className="h-7 w-7 text-brand-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Performance Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create review cycles, assign goals/OKRs, and record evaluations.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Employee</label>
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          >
            <option value="">Select employee...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Cycle</label>
          <input
            type="text"
            value={cycle}
            onChange={(e) => setCycle(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Goals / OKRs</label>
          <input
            type="text"
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
            placeholder="Key objectives for cycle"
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium"
        >
          <Plus className="h-4 w-4" />
          Assign Review
        </button>
      </form>

      {loading && <div className="text-slate-500">Loading performance reviews...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && reviews.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No performance reviews assigned yet.
        </div>
      )}

      <div className="space-y-4">
        {reviews.map((rev) => (
          <div key={rev.id} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
            <div className="flex justify-between items-start gap-2">
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">
                  {rev.employeeName} — {rev.cycle}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  <strong>Goals:</strong> {rev.goals}
                </p>
                {rev.selfAssessment && (
                  <p className="text-sm text-brand-700 dark:text-brand-300 mt-1">
                    <strong>Self-Assessment:</strong> {rev.selfAssessment}
                  </p>
                )}
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-100 text-brand-700 capitalize">
                {rev.status.replace('_', ' ')}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t dark:border-slate-700">
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={feedbackDraft[rev.id] ?? rev.adminFeedback ?? ''}
                  onChange={(e) => setFeedbackDraft((p) => ({ ...p, [rev.id]: e.target.value }))}
                  placeholder="Admin evaluation feedback..."
                  className="w-full px-3 py-1.5 text-sm border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                />
              </div>
              <div>
                <select
                  value={ratingDraft[rev.id] ?? rev.rating ?? 0}
                  onChange={(e) => setRatingDraft((p) => ({ ...p, [rev.id]: Number(e.target.value) }))}
                  className="w-full px-3 py-1.5 text-sm border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                >
                  <option value={0}>Rating...</option>
                  <option value={1}>1 — Needs Improvement</option>
                  <option value={2}>2 — Developing</option>
                  <option value={3}>3 — Meets Expectations</option>
                  <option value={4}>4 — Exceeds Expectations</option>
                  <option value={5}>5 — Outstanding</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => handleSaveEvaluation(rev)}
                className="px-3 py-1.5 text-sm bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium"
              >
                Save Evaluation
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
