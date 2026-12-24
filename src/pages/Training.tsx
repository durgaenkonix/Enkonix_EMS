import React, { useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { hasPermission } from '../lib/rbac';
import toast from 'react-hot-toast';
import { GraduationCap, Plus, Trash2 } from 'lucide-react';

interface Course {
  id: string;
  title: string;
  description: string;
  duration: string;
  category: string;
}

export default function Training() {
  const { user, userData } = useAuthStore();
  const isAdmin = hasPermission(userData?.role, userData?.email, 'training:manage');
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('2 hours');
  const [category, setCategory] = useState('Compliance');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [cSnap, eSnap] = await Promise.all([
        getDocs(collection(db, 'courses')),
        getDocs(collection(db, 'enrollments')),
      ]);
      setCourses(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })));
      setEnrollments(eSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err: any) {
      setError(err?.message || 'Failed to load training data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !user?.uid) return;
    try {
      await addDoc(collection(db, 'courses'), {
        title: title.trim(),
        description: description.trim(),
        duration: duration.trim(),
        category: category.trim(),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: user.uid,
        action: 'training.course_create',
        timestamp: serverTimestamp(),
      });
      toast.success('Course created.');
      setTitle('');
      setDescription('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create course.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this course?')) return;
    try {
      await deleteDoc(doc(db, 'courses', id));
      toast.success('Course deleted.');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete course.');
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
        <GraduationCap className="h-7 w-7 text-emerald-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Learning Management (LMS)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create training courses and monitor employee enrollments and completions.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Course Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Information Security Awareness"
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Category</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 dark:text-slate-300">Duration</label>
          <input
            type="text"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium"
        >
          <Plus className="h-4 w-4" />
          Add Course
        </button>
        <div className="md:col-span-5">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short course description..."
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white text-sm"
          />
        </div>
      </form>

      {loading && <div className="text-slate-500">Loading courses...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {!loading && !error && courses.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-8 text-center text-slate-500">
          No training courses created yet.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {courses.map((c) => {
          const enrolled = enrollments.filter((e) => e.courseId === c.id);
          const completed = enrolled.filter((e) => e.completed).length;
          return (
            <div key={c.id} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex justify-between items-start gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                    {c.category}
                  </span>
                  <button onClick={() => handleDelete(c.id)} className="text-slate-400 hover:text-red-600" title="Delete course">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <h2 className="font-semibold text-slate-900 dark:text-white mt-2">{c.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{c.description || 'No description.'}</p>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 flex justify-between pt-2 border-t dark:border-slate-700">
                <span>Duration: {c.duration}</span>
                <span>{enrolled.length} enrolled • {completed} done</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
