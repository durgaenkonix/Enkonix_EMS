import React, { useEffect, useState } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';
import { TrendingUp } from 'lucide-react';

interface MyReview {
  id: string;
  cycle: string;
  goals: string;
  selfAssessment?: string;
  adminFeedback?: string;
  rating?: number;
  status: string;
}

export default function MyPerformance() {
  const { user } = useAuthStore();
  const [reviews, setReviews] = useState<MyReview[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    if (!user?.uid) return;
    setLoading(true);
    setError('');
    try {
      const snap = await getDocs(
        query(collection(db, 'performance'), where('employeeId', '==', user.uid))
      );
      setReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MyReview, 'id'>) })));
    } catch (err: any) {
      setError(err?.message || 'Failed to load performance reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user?.uid]);

  const submitSelfAssessment = async (rev: MyReview) => {
    const text = (drafts[rev.id] ?? rev.selfAssessment ?? '').trim();
    if (!text) {
      toast.error('Please enter your self-assessment.');
      return;
    }
    try {
      // Strictly matches firestore.rules allowed keys for employee self-update
      await updateDoc(doc(db, 'performance', rev.id), {
        selfAssessment: text,
        selfAssessmentUpdatedAt: serverTimestamp(),
      });
      toast.success('Self-assessment submitted.');
      await load();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit self-assessment.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <TrendingUp className="h-7 w-7 text-brand-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Performance</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            View your review cycles, goals, feedback, and submit self-assessments.
          </p>
        </div>
      </div>

      {loading && <div className="text-slate-500">Loading your reviews...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && reviews.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No performance reviews assigned to you yet.
        </div>
      )}

      <div className="space-y-4">
        {reviews.map((rev) => (
          <div key={rev.id} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-slate-900 dark:text-white">Cycle: {rev.cycle}</h2>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-100 text-brand-700 capitalize">
                {rev.status.replace('_', ' ')}
              </span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              <strong>Assigned Goals:</strong> {rev.goals}
            </p>
            {rev.adminFeedback && (
              <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 text-sm text-green-800 dark:text-green-200">
                <strong>Admin Feedback:</strong> {rev.adminFeedback}
                {rev.rating ? <span className="ml-2 font-semibold">(Rating: {rev.rating}/5)</span> : null}
              </div>
            )}
            <div className="space-y-2 pt-2 border-t dark:border-slate-700">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Your Self-Assessment
              </label>
              <textarea
                rows={3}
                value={drafts[rev.id] ?? rev.selfAssessment ?? ''}
                onChange={(e) => setDrafts((p) => ({ ...p, [rev.id]: e.target.value }))}
                placeholder="Summarize your progress and achievements..."
                className="w-full px-3 py-2 text-sm border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
              />
              <button
                type="button"
                onClick={() => submitSelfAssessment(rev)}
                className="px-4 py-1.5 text-sm bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium"
              >
                Save Self-Assessment
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
