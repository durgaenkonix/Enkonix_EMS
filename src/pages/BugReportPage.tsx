import React, { useEffect, useState } from "react";
import { auth, db } from "../lib/firebase";
import {
  doc,
  setDoc,
  onSnapshot,
  serverTimestamp,
  collection,
  query,
  where,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useNavigate } from "react-router-dom";

interface BugReport {
  id: string;
  date: string;
  title: string;
  description: string;
  status: string;
  submittedOn?: string;
}

// --- AI Bug/Complaint Panel ---
function AIBugComplaintPanel({ reports }: { reports: BugReport[] }) {
  // Sentiment: count negative words
  const negativeWords = ['not working', 'problem', 'angry', 'frustrated', 'issue', 'error'];
  const negativeCount = React.useMemo(() => reports.filter(r => negativeWords.some(w => r.description.toLowerCase().includes(w))).length, [reports]);
  // Auto-categorization: by status
  const pending = React.useMemo(() => reports.filter(r => r.status === 'pending'), [reports]);
  const resolved = React.useMemo(() => reports.filter(r => r.status === 'resolved'), [reports]);
  const [expanded, setExpanded] = React.useState(false);
  return (
    <div className="mb-6 bg-white dark:bg-dark-surface rounded-xl shadow p-4">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold text-brand-700 dark:text-brand-300 flex items-center gap-2">AI Bug/Complaint Insights</h3>
        <button onClick={() => setExpanded(e => !e)} className="text-xs text-brand-600 dark:text-brand-300 underline">{expanded ? 'Hide' : 'Show'}</button>
      </div>
      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <h4 className="font-semibold text-red-700 dark:text-red-300 mb-1 text-xs flex items-center gap-1">Negative Sentiment</h4>
            <div className="text-xs text-slate-700 dark:text-slate-200">{negativeCount} report(s) with negative sentiment</div>
          </div>
          <div>
            <h4 className="font-semibold text-amber-700 dark:text-amber-300 mb-1 text-xs flex items-center gap-1">Pending</h4>
            {pending.length === 0 ? <div className="text-xs text-slate-400">None</div> : (
              <ul className="text-xs text-slate-700 dark:text-slate-200 space-y-1">
                {pending.map((r, i) => <li key={i}>{r.title}</li>)}
              </ul>
            )}
          </div>
          <div>
            <h4 className="font-semibold text-green-700 dark:text-green-300 mb-1 text-xs flex items-center gap-1">Resolved</h4>
            {resolved.length === 0 ? <div className="text-xs text-slate-400">None</div> : (
              <ul className="text-xs text-slate-700 dark:text-slate-200 space-y-1">
                {resolved.map((r, i) => <li key={i}>{r.title}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BugReportPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [category, setCategory] = useState<"complaint" | "bug">("complaint");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reports, setReports] = useState<BugReport[]>([]);
  const [complaints, setComplaints] = useState<BugReport[]>([]);

  useEffect(() => {
    let unsubBugs: (() => void) | null = null;
    let unsubComplaints: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (authUser) => {
      if (unsubBugs) { unsubBugs(); unsubBugs = null; }
      if (unsubComplaints) { unsubComplaints(); unsubComplaints = null; }
      if (authUser) {
        setUser(authUser);
        unsubBugs = onSnapshot(
          query(collection(db, "bugReports"), where("userId", "==", authUser.uid)),
          (snapshot) => {
            setReports(
              snapshot.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  date: data.date,
                  title: data.title,
                  description: data.description,
                  status: data.status,
                  submittedOn: data.submittedOn,
                };
              })
            );
          }
        );
        unsubComplaints = onSnapshot(
          query(collection(db, "complaints"), where("userId", "==", authUser.uid)),
          (snapshot) => {
            setComplaints(
              snapshot.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  date: data.date,
                  title: data.subject || data.title || "Complaint",
                  description: data.description,
                  status: data.status,
                  submittedOn: data.submittedOn,
                };
              })
            );
          }
        );
      }
    });
    return () => {
      if (unsubBugs) unsubBugs();
      if (unsubComplaints) unsubComplaints();
      unsubAuth();
    };
  }, []);

  const getCurrentDateStr = () => new Date().toLocaleDateString("en-CA");

  const onSubmit = async () => {
    if (!user || !title.trim() || !description.trim()) return;
    const todayStr = getCurrentDateStr();
    if (category === "complaint") {
      await setDoc(doc(db, "complaints", `${user.uid}_${Date.now()}`), {
        userId: user.uid,
        date: todayStr,
        subject: title.trim(),
        description: description.trim(),
        status: "pending",
        submittedOn: todayStr,
        timestamp: serverTimestamp(),
        userEmail: user.email,
      });
      setTitle("");
      setDescription("");
      alert("Complaint submitted successfully!");
    } else {
      await setDoc(doc(db, "bugReports", `${user.uid}_${Date.now()}`), {
        userId: user.uid,
        date: todayStr,
        title: title.trim(),
        description: description.trim(),
        status: "pending",
        submittedOn: todayStr,
        timestamp: serverTimestamp(),
        userEmail: user.email,
      });
      setTitle("");
      setDescription("");
      alert("Bug report submitted successfully!");
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto transition-all duration-300">
      <AIBugComplaintPanel reports={reports} />
      <button
        onClick={() => navigate(-1)}
        className="mb-4 px-4 py-2 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-600 transition"
      >
        ← Back
      </button>
      <h2 className="text-2xl sm:text-3xl font-bold text-center mb-6 text-brand-800 dark:text-brand-300">
        Complaints &amp; Bug Reports
      </h2>
      <div className="bg-white dark:bg-slate-800 border dark:border-slate-700 rounded shadow p-4 mb-6">
        <label className="block font-medium mb-1 dark:text-slate-300">
          Category:
        </label>
        <select
          className="w-full border dark:border-slate-600 px-3 py-2 mb-4 rounded bg-white dark:bg-slate-700 dark:text-white"
          value={category}
          onChange={(e) => setCategory(e.target.value as "complaint" | "bug")}
        >
          <option value="complaint">HR / Workplace Complaint</option>
          <option value="bug">Application Bug Report</option>
        </select>
        <label className="block font-medium mb-1 dark:text-slate-300">
          {category === "complaint" ? "Subject:" : "Title:"}
        </label>
        <input
          className="w-full border dark:border-slate-600 px-3 py-2 mb-4 rounded bg-white dark:bg-slate-700 dark:text-white"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={category === "complaint" ? "Enter complaint subject" : "Enter bug title"}
        />
        <label className="block font-medium mb-1 dark:text-slate-300">
          Description:
        </label>
        <textarea
          className="w-full border dark:border-slate-600 px-3 py-2 mb-4 rounded bg-white dark:bg-slate-700 dark:text-white"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={category === "complaint" ? "Describe your complaint in detail..." : "Describe the bug in detail..."}
        ></textarea>
        <button
          className="block w-full bg-brand-600 text-white py-2 rounded hover:bg-brand-700 transition duration-300"
          onClick={onSubmit}
        >
          {category === "complaint" ? "Submit Complaint" : "Submit Bug Report"}
        </button>
      </div>
      <div className="bg-white dark:bg-slate-800 border dark:border-slate-700 shadow rounded p-4 overflow-auto transition-all duration-300 space-y-6">
        <div>
          <h3 className="text-xl font-semibold mb-4 text-center text-slate-800 dark:text-slate-200">
            Your Bug Reports ({reports.length})
          </h3>
          <table className="w-full text-sm table-auto border dark:border-slate-700">
            <thead className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="border px-3 py-2">Date</th>
                <th className="border px-3 py-2">Title</th>
                <th className="border px-3 py-2">Status</th>
                <th className="border px-3 py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 ? (
                <tr><td colSpan={4} className="border px-3 py-4 text-center text-slate-500">No bug reports submitted yet.</td></tr>
              ) : (
                [...reports]
                  .sort((a, b) => (a.date < b.date ? 1 : -1))
                  .map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700 transition">
                      <td className="border px-3 py-2">{r.date}</td>
                      <td className="border px-3 py-2">{r.title}</td>
                      <td className="border px-3 py-2 capitalize">{r.status}</td>
                      <td className="border px-3 py-2">{r.description}</td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-xl font-semibold mb-4 text-center text-slate-800 dark:text-slate-200">
            Your Complaints ({complaints.length})
          </h3>
          <table className="w-full text-sm table-auto border dark:border-slate-700">
            <thead className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="border px-3 py-2">Date</th>
                <th className="border px-3 py-2">Subject</th>
                <th className="border px-3 py-2">Status</th>
                <th className="border px-3 py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              {complaints.length === 0 ? (
                <tr><td colSpan={4} className="border px-3 py-4 text-center text-slate-500">No complaints submitted yet.</td></tr>
              ) : (
                [...complaints]
                  .sort((a, b) => (a.date < b.date ? 1 : -1))
                  .map((c, i) => (
                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-700 transition">
                      <td className="border px-3 py-2">{c.date}</td>
                      <td className="border px-3 py-2">{c.subject}</td>
                      <td className="border px-3 py-2 capitalize">{c.status}</td>
                      <td className="border px-3 py-2">{c.description}</td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}