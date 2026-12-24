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
import { Briefcase, Plus } from 'lucide-react';

interface JobOpening {
  id: string;
  title: string;
  department: string;
  location: string;
  status: string;
}

interface Applicant {
  id: string;
  name: string;
  email: string;
  jobTitle: string;
  stage: string;
  notes?: string;
}

const STAGES = ['applied', 'screening', 'interview', 'offered', 'hired', 'rejected'];

export default function Recruitment() {
  const { user, userData } = useAuthStore();
  const isAdmin = hasPermission(userData?.role, userData?.email, 'recruitment:manage');
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [jobTitle, setJobTitle] = useState('');
  const [jobDept, setJobDept] = useState('Engineering');
  const [jobLoc, setJobLoc] = useState('Remote');

  const [appName, setAppName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appJob, setAppJob] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [jSnap, aSnap] = await Promise.all([
        getDocs(collection(db, 'jobOpenings')),
        getDocs(collection(db, 'applicants')),
      ]);
      setJobs(jSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JobOpening, 'id'>) })));
      setApplicants(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Applicant, 'id'>) })));
    } catch (err: any) {
      setError(err?.message || 'Failed to load recruitment data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) loadData();
  }, [isAdmin]);

  const createJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim() || !user?.uid) return;
    try {
      await addDoc(collection(db, 'jobOpenings'), {
        title: jobTitle.trim(),
        department: jobDept.trim(),
        location: jobLoc.trim(),
        status: 'open',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      toast.success('Job opening created.');
      setJobTitle('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create job opening.');
    }
  };

  const addApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() || !appEmail.trim() || !appJob.trim() || !user?.uid) return;
    try {
      await addDoc(collection(db, 'applicants'), {
        name: appName.trim(),
        email: appEmail.trim().toLowerCase(),
        jobTitle: appJob.trim(),
        stage: 'applied',
        notes: '',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      toast.success('Applicant added.');
      setAppName('');
      setAppEmail('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add applicant.');
    }
  };

  const updateStage = async (id: string, stage: string) => {
    try {
      await updateDoc(doc(db, 'applicants', id), { stage, updatedAt: serverTimestamp() });
      setApplicants((prev) => prev.map((a) => (a.id === id ? { ...a, stage } : a)));
      toast.success('Stage updated.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update stage.');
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
        <Briefcase className="h-7 w-7 text-brand-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Recruitment / ATS</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage job openings and track applicants through hiring stages.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={createJob} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
          <h2 className="font-semibold text-slate-900 dark:text-white">New Job Opening</h2>
          <input type="text" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Job title" required
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" value={jobDept} onChange={(e) => setJobDept(e.target.value)} placeholder="Department"
              className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white" />
            <input type="text" value={jobLoc} onChange={(e) => setJobLoc(e.target.value)} placeholder="Location"
              className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white" />
          </div>
          <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-medium">
            <Plus className="h-4 w-4" /> Create Opening
          </button>
        </form>

        <form onSubmit={addApplicant} className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 space-y-3">
          <h2 className="font-semibold text-slate-900 dark:text-white">Add Candidate</h2>
          <input type="text" value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="Candidate name" required
            className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white" />
          <div className="grid grid-cols-2 gap-2">
            <input type="email" value={appEmail} onChange={(e) => setAppEmail(e.target.value)} placeholder="Email" required
              className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white" />
            <input type="text" value={appJob} onChange={(e) => setAppJob(e.target.value)} placeholder="Role / Opening" required
              className="w-full px-3 py-2 border rounded-lg dark:bg-slate-700 dark:border-slate-600 dark:text-white" />
          </div>
          <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-medium">
            <Plus className="h-4 w-4" /> Add Candidate
          </button>
        </form>
      </div>

      {loading && <div className="text-slate-500">Loading recruitment pipeline...</div>}
      {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</div>}

      <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-5">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-3">Open Positions ({jobs.length})</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-slate-500">No job openings yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {jobs.map((j) => (
              <div key={j.id} className="p-3 rounded-lg border dark:border-slate-700">
                <div className="font-medium text-slate-900 dark:text-white">{j.title}</div>
                <div className="text-xs text-slate-500">{j.department} • {j.location}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl shadow p-5 overflow-x-auto">
        <h2 className="font-semibold text-slate-900 dark:text-white mb-3">Candidates ({applicants.length})</h2>
        {applicants.length === 0 ? (
          <p className="text-sm text-slate-500">No candidates yet.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b dark:border-slate-700 text-slate-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Stage</th>
              </tr>
            </thead>
            <tbody>
              {applicants.map((a) => (
                <tr key={a.id} className="border-b dark:border-slate-700">
                  <td className="py-2 pr-4 font-medium dark:text-white">{a.name}</td>
                  <td className="py-2 pr-4 text-slate-500">{a.email}</td>
                  <td className="py-2 pr-4 dark:text-slate-300">{a.jobTitle}</td>
                  <td className="py-2">
                    <select
                      value={a.stage}
                      onChange={(e) => updateStage(a.id, e.target.value)}
                      className="px-2 py-1 text-xs border rounded dark:bg-slate-700 dark:border-slate-600 dark:text-white capitalize"
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
