import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { ClipboardCheck, CheckCircle2, Clock } from 'lucide-react';

interface ChecklistItem {
  label: string;
  done: boolean;
}

export default function MyOnboarding() {
  const { user } = useAuthStore();
  const [record, setRecord] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!user?.uid) return;
      setLoading(true);
      setError('');
      try {
        const snap = await getDoc(doc(db, 'onboarding', user.uid));
        setRecord(snap.exists() ? { id: snap.id, ...snap.data() } : null);
      } catch (err: any) {
        setError(err?.message || 'Unable to load your onboarding record.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.uid]);

  const checklist: ChecklistItem[] = Array.isArray(record?.checklist) ? record.checklist : [];
  const done = checklist.filter((i) => i.done).length;
  const pct = checklist.length ? Math.round((done / checklist.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ClipboardCheck className="h-7 w-7 text-brand-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Onboarding</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track your onboarding checklist and progress.
          </p>
        </div>
      </div>

      {loading && <div className="text-slate-500">Loading your onboarding details...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && !record && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No onboarding record is assigned to your account yet. Contact your Admin for assistance.
        </div>
      )}

      {record && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{record.name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {record.department || 'General'} • {record.designation || 'Employee'} • Joining {record.joiningDate || 'N/A'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${
                record.status === 'completed'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {record.status === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
              {record.status === 'completed' ? 'Completed' : 'In Progress'}
            </span>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
              <span>Completion</span>
              <span>
                {done}/{checklist.length} ({pct}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
              <div className="bg-brand-600 h-2.5 rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <ul className="space-y-2.5">
            {checklist.map((item, idx) => (
              <li
                key={idx}
                className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-700/50 text-sm"
              >
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                ) : (
                  <Clock className="h-5 w-5 text-amber-500 shrink-0" />
                )}
                <span className={item.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">
            Note: Onboarding task sign-off is verified and updated by Admin per Firestore security policy.
          </p>
        </div>
      )}
    </div>
  );
}
