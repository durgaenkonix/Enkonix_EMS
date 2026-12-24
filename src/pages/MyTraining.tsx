import React, { useEffect, useState } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';
import { GraduationCap, CheckCircle2 } from 'lucide-react';

interface Course {
  id: string;
  title: string;
  description: string;
  duration: string;
  category: string;
}

interface Enrollment {
  id: string;
  courseId: string;
  employeeId: string;
  progress: number;
  completed: boolean;
  status: string;
}

export default function MyTraining() {
  const { user } = useAuthStore();
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    if (!user?.uid) return;
    setLoading(true);
    setError('');
    try {
      const [cSnap, eSnap] = await Promise.all([
        getDocs(collection(db, 'courses')),
        getDocs(query(collection(db, 'enrollments'), where('employeeId', '==', user.uid))),
      ]);
      setCourses(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })));
      setEnrollments(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, 'id'>) })));
    } catch (err: any) {
      setError(err?.message || 'Failed to load training courses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.uid]);

  const enroll = async (courseId: string) => {
    if (!user?.uid) return;
    try {
      await addDoc(collection(db, 'enrollments'), {
        courseId,
        employeeId: user.uid,
        status: 'enrolled',
        progress: 0,
        completed: false,
        createdAt: serverTimestamp(),
      });
      toast.success('Enrolled successfully.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to enroll.');
    }
  };

  const updateProgress = async (enr: Enrollment, progress: number) => {
    const completed = progress >= 100;
    try {
      await updateDoc(doc(db, 'enrollments', enr.id), {
        progress,
        completed,
        ...(completed ? { completedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
      toast.success(completed ? 'Course completed!' : 'Progress updated.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update progress.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <GraduationCap className="h-7 w-7 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Training</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Browse courses, enroll, and track your learning progress.
          </p>
        </div>
      </div>

      {loading && <div className="text-slate-500">Loading courses...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && courses.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No training courses available yet.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {courses.map((c) => {
          const enr = enrollments.find((e) => e.courseId === c.id);
          return (
            <div key={c.id} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  {c.category}
                </span>
                <span className="text-xs text-slate-500">{c.duration}</span>
              </div>
              <h2 className="font-semibold text-slate-900 dark:text-white">{c.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{c.description || 'No description.'}</p>

              {!enr ? (
                <button
                  onClick={() => enroll(c.id)}
                  className="w-full py-2 text-sm bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium"
                >
                  Enroll
                </button>
              ) : (
                <div className="space-y-2 pt-2 border-t dark:border-slate-700">
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      {enr.completed && <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />}
                      {enr.completed ? 'Completed' : 'In Progress'}
                    </span>
                    <span>{enr.progress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-600 h-2 rounded-full" style={{ width: `${enr.progress}%` }} />
                  </div>
                  {!enr.completed && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => updateProgress(enr, Math.min(100, enr.progress + 25))}
                        className="flex-1 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:text-white rounded-lg"
                      >
                        +25% Progress
                      </button>
                      <button
                        onClick={() => updateProgress(enr, 100)}
                        className="flex-1 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                      >
                        Mark Complete
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
