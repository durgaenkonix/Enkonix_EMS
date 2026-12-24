import React, { useEffect, useState } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc, getDocs, doc, setDoc, getDoc, updateDoc, onSnapshot, deleteDoc, increment, Timestamp } from 'firebase/firestore';
import { useAuthStore } from '../store/authStore';
import { hasPermission } from '../lib/rbac';
import { UserCircle2, PartyPopper, ArrowLeft, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Poll {
  id: string;
  question: string;
  options: string[];
  optionCounts?: Record<string, number>;
  totalVotes?: number;
  votes?: Record<string, string>; // legacy fallback only
}

const COLORS = [
  'bg-brand-500',
  'bg-green-500',
  'bg-brand-500',
  'bg-amber-500',
  'bg-brand-500',
  'bg-brand-500',
  'bg-red-500',
];

// Helper to get initials from name
function getInitials(name: string) {
  if (!name) return '?';
  const parts = name.split(' ');
  return parts.length === 1 ? parts[0][0].toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
}

const VotingPage: React.FC = () => {
  const { userData } = useAuthStore();
  const navigate = useNavigate();
  const [polls, setPolls] = useState<Poll[]>([]);
  const [newQuestion, setNewQuestion] = useState('');
  const [newOptions, setNewOptions] = useState<string[]>(['', '']);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showResults, setShowResults] = useState<Record<string, boolean>>({});
  const [userVotes, setUserVotes] = useState<Record<string, string>>({});
  const [confetti, setConfetti] = useState<string | null>(null);
  // Admin: Delete all past polls
  const [deletingPast, setDeletingPast] = useState(false);

  // Fetch polls in real-time
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'polls'), (snap) => {
      const arr: Poll[] = [];
      snap.forEach(doc => {
        const d = doc.data();
        arr.push({
          id: doc.id,
          question: d.question,
          options: d.options,
          votes: d.votes || {},
        });
      });
      setPolls(arr);
    });
    return () => unsub();
  }, []);

  // Admin: Create a new poll
  const handleCreatePoll = async () => {
    if (!hasPermission(userData?.role, userData?.email, 'voting:manage')) return;
    setError('');
    if (!newQuestion.trim() || newOptions.some(opt => !opt.trim())) {
      setError('Please enter a question and at least two options.');
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'polls'), {
        question: newQuestion.trim(),
        options: newOptions.map(opt => opt.trim()),
        votes: {},
        createdAt: new Date().toISOString(),
      });
      setNewQuestion('');
      setNewOptions(['', '']);
      setCreating(false);
    } catch (err) {
      setError('Failed to create poll.');
    } finally {
      setSubmitting(false);
    }
  };

  // Admin: Delete a poll
  const handleDeletePoll = async (pollId: string) => {
    if (!hasPermission(userData?.role, userData?.email, 'voting:manage')) return;
    if (!window.confirm('Are you sure you want to delete this poll?')) return;
    setSubmitting(true);
    try {
      await (await import('firebase/firestore')).deleteDoc(doc(db, 'polls', pollId));
    } catch (err) {
      setError('Failed to delete poll.');
    } finally {
      setSubmitting(false);
    }
  };

  // Admin: Delete all past polls
  const handleDeletePastPolls = async () => {
    if (!hasPermission(userData?.role, userData?.email, 'voting:manage')) return;
    if (!window.confirm('Are you sure you want to delete all past polls? This cannot be undone.')) return;
    setDeletingPast(true);
    try {
      const pollsRef = collection(db, 'polls');
      const snapshot = await getDocs(pollsRef);
      const today = new Date();
      const toDelete = snapshot.docs.filter(docSnap => {
        const data = docSnap.data();
        if (!data.createdAt) return false;
        const created = new Date(data.createdAt);
        // Only delete if createdAt is before today (ignore time)
        return created < new Date(today.getFullYear(), today.getMonth(), today.getDate());
      });
      await Promise.all(toDelete.map(docSnap => deleteDoc(doc(db, 'polls', docSnap.id))));
    } catch (err) {
      setError('Failed to delete past polls.');
    } finally {
      setDeletingPast(false);
    }
  };

  // Fetch current user's private vote documents from polls/{id}/votes/{uid}
  useEffect(() => {
    if (!userData?.uid || polls.length === 0) return;
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      await Promise.all(
        polls.map(async (p) => {
          if (p.votes?.[userData.uid]) {
            next[p.id] = p.votes[userData.uid];
            return;
          }
          const voteSnap = await getDoc(doc(db, 'polls', p.id, 'votes', userData.uid));
          if (voteSnap.exists()) {
            next[p.id] = voteSnap.data().option;
          }
        })
      );
      if (!cancelled) setUserVotes(next);
    })();
    return () => { cancelled = true; };
  }, [polls, userData?.uid]);

  // User: Vote on a poll using private subcollection + aggregate counters
  const handleVote = async (pollId: string, option: string) => {
    if (!userData?.uid) return;
    setSubmitting(true);
    try {
      const voteRef = doc(db, 'polls', pollId, 'votes', userData.uid);
      const existingVote = await getDoc(voteRef);
      if (existingVote.exists()) {
        setUserVotes((prev) => ({ ...prev, [pollId]: existingVote.data().option }));
        return;
      }
      await setDoc(voteRef, { option, votedAt: Timestamp.now() });
      await updateDoc(doc(db, 'polls', pollId), {
        [`optionCounts.${option}`]: increment(1),
        totalVotes: increment(1),
      });
      setUserVotes((prev) => ({ ...prev, [pollId]: option }));
      setConfetti(pollId);
      setTimeout(() => setConfetti(null), 1800);
    } catch (err) {
      setError('Failed to vote.');
    } finally {
      setSubmitting(false);
    }
  };

  // UI for creating a poll
  const renderCreatePoll = () => (
    <div className="bg-white/70 dark:bg-slate-800/70 backdrop-blur-md rounded-2xl shadow-xs p-8 mb-10 max-w-xl mx-auto border border-brand-100 dark:border-slate-700 animate-fade-in">
      <h2 className="text-2xl font-bold mb-6 text-brand-700 dark:text-brand-300">Create Voting</h2>
      <div className="mb-4">
        <label className="block text-sm font-medium mb-1">Question</label>
        <input
          type="text"
          className="w-full p-3 border rounded-lg mb-2 dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-brand-400"
          value={newQuestion}
          onChange={e => setNewQuestion(e.target.value)}
        />
      </div>
      <div className="mb-4">
        <label className="block text-sm font-medium mb-1">Options</label>
        {newOptions.map((opt, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <input
              type="text"
              className="flex-1 p-3 border rounded-lg dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-brand-400"
              value={opt}
              onChange={e => {
                const arr = [...newOptions];
                arr[i] = e.target.value;
                setNewOptions(arr);
              }}
            />
            {newOptions.length > 2 && (
              <button
                className="px-2 py-1 bg-red-500 text-white rounded-lg hover:bg-red-600"
                onClick={() => setNewOptions(newOptions.filter((_, idx) => idx !== i))}
                type="button"
              >Remove</button>
            )}
          </div>
        ))}
        <button
          className="px-3 py-1 bg-brand-500 text-white rounded-lg hover:bg-brand-600"
          onClick={() => setNewOptions([...newOptions, ''])}
          type="button"
        >Add Option</button>
      </div>
      {error && <div className="text-red-600 mb-2">{error}</div>}
      <div className="flex gap-2 mt-4">
        <button
          className="px-5 py-2 bg-green-600 text-white rounded-lg font-semibold shadow hover:bg-green-700 transition"
          onClick={handleCreatePoll}
          disabled={submitting}
        >{submitting ? 'Creating...' : 'Create Poll'}</button>
        <button
          className="px-5 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white rounded-lg font-semibold shadow hover:bg-slate-300 dark:hover:bg-slate-600 transition"
          onClick={() => setCreating(false)}
          type="button"
        >Cancel</button>
      </div>
    </div>
  );

  const isHROrAdmin = hasPermission(userData?.role, userData?.email, 'voting:manage');

  // UI for voting and results
  const renderPoll = (poll: Poll) => {
    const userVote = userVotes[poll.id] || (userData?.uid && poll.votes ? poll.votes[userData.uid] : undefined);
    const optionCounts = poll.options.map((opt) => {
      if (poll.optionCounts && typeof poll.optionCounts[opt] === 'number') {
        return poll.optionCounts[opt];
      }
      return poll.votes ? Object.values(poll.votes).filter((v) => v === opt).length : 0;
    });
    const totalVotes = poll.totalVotes ?? optionCounts.reduce((a, b) => a + b, 0);
    const showResult = showResults[poll.id] || !!userVote || isHROrAdmin;
    return (
      <div key={poll.id} className="relative group bg-white/90 dark:bg-slate-900/90 rounded-2xl shadow-xs p-4 sm:p-8 mb-8 sm:mb-12 w-full border border-slate-200 dark:border-slate-700 backdrop-blur-md transition-transform duration-300 hover:scale-[1.03] hover:shadow-xs animate-slide-in">
        {/* Vote recorded indicator */}
        {confetti === poll.id && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold z-20">
            Vote recorded
          </div>
        )}
        {/* Delete button for HR/admins only */}
        {isHROrAdmin && (
          <button
            className="absolute top-3 right-3 sm:top-4 sm:right-4 p-2 rounded-full bg-brand-500 hover:bg-brand-600 text-white shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-brand-400 z-30 tooltip"
            onClick={() => handleDeletePoll(poll.id)}
            aria-label="Delete poll"
            disabled={submitting}
            title="Delete this poll"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        )}
        <h3 className="text-lg sm:text-2xl font-extrabold mb-4 text-slate-900 dark:text-white flex items-center gap-2 drop-shadow">
          <UserCircle2 className="w-7 h-7 sm:w-8 sm:h-8 text-brand-400" />
          {poll.question}
        </h3>
        <div className="mb-6 grid gap-3 sm:gap-4">
          {poll.options.map((opt, i) => {
            const isUserVote = userVote === opt;
            return (
              <button
                key={i}
                className={`w-full text-left px-4 sm:px-6 py-3 sm:py-4 rounded-xl border transition-all font-semibold text-base sm:text-lg flex items-center gap-3 shadow-sm relative overflow-hidden backdrop-blur-md
                  ${isUserVote ? 'ring-2 ring-brand-500 bg-brand-50 dark:bg-brand-900/40 border-brand-300 dark:border-brand-700 scale-[1.01]' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:scale-[1.01]'}`}
                disabled={!!userVote || submitting}
                onClick={() => handleVote(poll.id, opt)}
              >
                <span className="flex-1 text-slate-900 dark:text-white">{opt}</span>
                {isUserVote && <span className="ml-2 text-brand-600 font-bold animate-pulse flex items-center gap-1"><PartyPopper className="w-5 h-5" /> <span className="hidden xs:inline">Your Vote</span></span>}
              </button>
            );
          })}
        </div>
        <div className="mb-3 text-xs font-semibold text-brand-700 dark:text-brand-300">
          Total Members Voted: {totalVotes}
        </div>
        {showResult && totalVotes > 0 && (
          <div className="mb-4 sm:mb-6">
            <h4 className="font-semibold mb-2 sm:mb-3 text-slate-900 dark:text-white">Results</h4>
            <div className="space-y-2">
              {poll.options.map((opt, i) => {
                return (
                  <div key={i} className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
                    <span className="w-full sm:w-32 truncate text-slate-700 dark:text-slate-200">{opt}</span>
                    <span className="text-xs text-slate-400">{optionCounts[i]} votes</span>
                    <span className="text-base font-bold text-brand-700 dark:text-brand-300">{optionCounts[i]}</span>
                    <div className="flex-1 w-full sm:w-auto bg-slate-200 dark:bg-slate-700 rounded h-3 overflow-hidden ml-0 sm:ml-2">
                      <div
                        className="h-3 rounded transition-all duration-700 bg-brand-400"
                        style={{ width: (totalVotes > 0 ? (optionCounts[i] / totalVotes) * 100 : 0) + '%' }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {!userVote && !showResult && (
          <button
            className="w-full px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg mb-2 font-semibold hover:bg-brand-50 dark:hover:bg-brand-900 transition focus:outline-none focus:ring-2 focus:ring-brand-400"
            onClick={() => setShowResults(r => ({ ...r, [poll.id]: true }))}
          >See Results</button>
        )}
        {userVote && (
          <div className="mt-3 inline-flex bg-brand-500 text-white px-4 py-1.5 rounded-full shadow font-semibold text-sm items-center gap-2 animate-fade-in">
            <PartyPopper className="w-4 h-4" /> Thank you for voting!
          </div>
        )}
      </div>
    );
  };

  // Always show Create Voting button
  const handleCreateVotingClick = () => {
    setCreating(true);
  };

  return (
    <div className="relative min-h-screen bg-white dark:bg-dark-surface font-sans overflow-x-hidden">
      {/* Creative background pattern */}
      <svg className="absolute left-0 top-0 w-full h-40 md:h-64 opacity-20 pointer-events-none select-none" viewBox="0 0 1440 320"><path fill="#3b82f6" fillOpacity="0.2" d="M0,160L60,170.7C120,181,240,203,360,197.3C480,192,600,160,720,133.3C840,107,960,85,1080,101.3C1200,117,1320,171,1380,197.3L1440,224L1440,0L1380,0C1320,0,1200,0,1080,0C960,0,840,0,720,0C600,0,480,0,360,0C240,0,120,0,60,0L0,0Z"></path></svg>
      <div className="sticky top-0 z-40 flex items-center mb-8 w-full max-w-2xl mx-auto bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg rounded-b-2xl shadow-sm px-2 sm:px-4 py-3 gap-2 border-b border-slate-200 dark:border-slate-700 animate-fade-in">
        <button
          className="mr-2 sm:mr-4 px-2 sm:px-3 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white rounded-lg shadow hover:bg-slate-300 dark:hover:bg-slate-600 transition flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-brand-400"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="w-5 h-5" /> <span className="hidden sm:inline">Back</span>
        </button>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-brand-700 dark:text-brand-300 drop-shadow flex-1 text-center tracking-tight">Voting & Polls</h1>
        <div className="hidden sm:flex gap-2">
        {isHROrAdmin && (
          <>
            <button
              className="px-4 py-2 bg-brand-500 text-white rounded-lg shadow font-semibold hover:bg-brand-600 active:scale-95 transition flex items-center gap-2 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-400"
              onClick={handleCreateVotingClick}
            >Create Voting</button>
            <button
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-300 rounded-lg shadow font-semibold hover:bg-brand-50 dark:hover:bg-brand-900 active:scale-95 transition flex items-center gap-2 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-400"
              onClick={handleDeletePastPolls}
              disabled={deletingPast}
              title="Delete all polls created before today"
            >
              {deletingPast ? 'Deleting...' : 'Delete Past Polls'}
            </button>
          </>
        )}
        </div>
      </div>
      {/* Floating action button for mobile — admins only (BUG-002) */}
      {isHROrAdmin && (
        <button
          className="fixed bottom-6 right-6 z-50 sm:hidden bg-brand-600 hover:bg-brand-700 text-white rounded-full shadow-sm p-4 flex items-center justify-center transition-all focus:outline-none focus:ring-2 focus:ring-brand-400 animate-fade-in"
          onClick={handleCreateVotingClick}
          aria-label="Create Voting"
        >
          <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
        </button>
      )}
      {creating && isHROrAdmin && renderCreatePoll()}
      <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mb-6 max-w-2xl mx-auto text-brand-700 dark:text-brand-300 tracking-tight px-2">Active Polls</h2>
      {polls.length === 0 && <div className="text-slate-500 text-center">No polls yet.</div>}
      <div className="space-y-10 w-full max-w-2xl mx-auto px-2 sm:px-0">
        {polls.map((poll, idx) => (
          <div key={poll.id} className="animate-slide-in">
            {renderPoll(poll)}
            {idx < polls.length - 1 && <div className="h-px bg-slate-200 dark:bg-slate-700 rounded-full my-6 opacity-80" />}
          </div>
        ))}
      </div>
      {/* Sticky bottom bar for actions on mobile — admins only (BUG-002) */}
      {isHROrAdmin && (
        <div className="fixed bottom-0 left-0 w-full z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg border-t border-slate-200 dark:border-slate-700 flex sm:hidden justify-center gap-4 py-2 px-2 animate-fade-in">
          <button
            className="flex-1 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-300 rounded-lg shadow font-semibold hover:bg-brand-50 dark:hover:bg-brand-900 active:scale-95 transition focus:outline-none focus:ring-2 focus:ring-brand-400"
            onClick={handleDeletePastPolls}
            disabled={deletingPast}
          >
            {deletingPast ? 'Deleting...' : 'Delete Past Polls'}
          </button>
        </div>
      )}
    </div>
  );
};

export default VotingPage; 