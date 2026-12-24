import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  collection, addDoc, updateDoc, deleteDoc, doc, getDocs, query, where, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import { hasPermission } from '../lib/rbac';
import { PlusCircle, Edit2, Trash2, Calendar, Users, CheckCircle, Clock, AlertTriangle, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

interface TaskComment {
  uid: string;
  name: string;
  text: string;
  createdAt: any;
}

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  due_date: any;
  project_id: string;
  assigned_to: string;
  created_by: string;
  comments?: TaskComment[];
  created_at: any;
}

function AITaskPanel({ tasks }: { tasks: Task[] }) {
  const overdue = React.useMemo(() => tasks.filter(t => t.status === 'overdue'), [tasks]);
  const inProgress = React.useMemo(() => tasks.filter(t => t.status === 'in_progress'), [tasks]);
  const completed = React.useMemo(() => tasks.filter(t => t.status === 'completed'), [tasks]);
  const [expanded, setExpanded] = useState(false);
  const insights = [
    `${overdue.length} overdue task(s)`,
    `${inProgress.length} in-progress task(s)`,
    `${completed.length} completed task(s)`,
  ];
  return (
    <div className="bg-white dark:bg-dark-surface border border-brand-200 dark:border-slate-700 rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-brand-800 dark:text-brand-300">Task Insights</h3>
        <button onClick={() => setExpanded(e => !e)} className="text-xs text-brand-600 dark:text-brand-300 underline">
          {expanded ? 'Hide' : 'Show'}
        </button>
      </div>
      {expanded && (
        <ul className="mt-3 space-y-1 text-sm text-slate-700 dark:text-slate-300">
          {insights.map(i => <li key={i}>• {i}</li>)}
        </ul>
      )}
    </div>
  );
}

function Tasks() {
  const [showModal, setShowModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    title: '', description: '', status: 'pending' as Task['status'],
    due_date: '', project_id: '', assigned_to: '',
  });
  const queryClient = useQueryClient();
  const { user, userData } = useAuthStore();
  const canManageTasks = hasPermission(userData?.role, userData?.email, 'task:manage');

  const invalidate = () => queryClient.invalidateQueries('tasks');

  const { data: tasks = [], isLoading: tasksLoading } = useQuery(['tasks', user?.uid, canManageTasks], async () => {
    if (!user?.uid) return [];
    const tasksRef = collection(db, 'tasks');
    if (canManageTasks) {
      const snap = await getDocs(tasksRef);
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Task[];
    }
    const snap = await getDocs(query(tasksRef, where('assigned_to', '==', user.uid)));
    return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Task[];
  });

  const { data: projects = [] } = useQuery(['projects', canManageTasks], async () => {
    const projectsRef = collection(db, 'projects');
    if (canManageTasks) {
      const snap = await getDocs(projectsRef);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    const [createdSnap, teamSnap] = await Promise.all([
      getDocs(query(projectsRef, where('created_by', '==', user?.uid))),
      getDocs(query(projectsRef, where('team', 'array-contains', user?.uid))),
    ]);
    const byId = new Map<string, any>();
    for (const d of [...createdSnap.docs, ...teamSnap.docs]) byId.set(d.id, { id: d.id, ...d.data() });
    return Array.from(byId.values());
  });

  const { data: users = [] } = useQuery('users', async () => {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }, { enabled: canManageTasks });

  const createTask = useMutation(async (taskData: typeof formData) => {
    await addDoc(collection(db, 'tasks'), {
      ...taskData,
      status: taskData.status || 'pending',
      comments: [],
      created_by: user?.uid,
      created_at: serverTimestamp(),
    });
  }, {
    onSuccess: () => { invalidate(); setShowModal(false); toast.success('Task created successfully'); },
    onError: (err: any) => toast.error(`Failed to create task: ${err.message}`),
  });

  const updateTask = useMutation(async ({ id, data }: { id: string; data: Partial<Task> }) => {
    await updateDoc(doc(db, 'tasks', id), data);
  }, {
    onSuccess: () => { invalidate(); setShowModal(false); toast.success('Task updated successfully'); },
    onError: (err: any) => toast.error(`Failed to update task: ${err.message}`),
  });

  const deleteTask = useMutation(async (taskId: string) => {
    await deleteDoc(doc(db, 'tasks', taskId));
  }, {
    onSuccess: () => { invalidate(); setShowDeleteConfirm(null); toast.success('Task deleted successfully'); },
    onError: (err: any) => toast.error(`Failed to delete task: ${err.message}`),
  });

  const updateOwnStatus = async (taskId: string, status: 'pending' | 'in_progress' | 'completed') => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { status, updatedAt: serverTimestamp() });
      invalidate();
      toast.success(`Status changed to ${status.replace('_', ' ')}`);
    } catch (err: any) {
      toast.error(`Failed to update status: ${err.message}`);
    }
  };

  const addComment = async (task: Task) => {
    const text = (commentDrafts[task.id] || '').trim();
    if (!text || !user?.uid) return;
    const comment: TaskComment = {
      uid: user.uid,
      name: userData?.fullName || user.email || 'Employee',
      text,
      createdAt: new Date().toISOString(),
    };
    try {
      await updateDoc(doc(db, 'tasks', task.id), {
        comments: [...(task.comments || []), comment],
        updatedAt: serverTimestamp(),
      });
      setCommentDrafts(prev => ({ ...prev, [task.id]: '' }));
      invalidate();
      toast.success('Comment added');
    } catch (err: any) {
      toast.error(`Failed to add comment: ${err.message}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageTasks) return;
    if (editingTask) updateTask.mutate({ id: editingTask.id, data: formData });
    else createTask.mutate(formData);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'in_progress': return 'bg-brand-100 text-brand-800';
      case 'overdue': return 'bg-red-100 text-red-800';
      default: return 'bg-amber-100 text-amber-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'in_progress': return <Clock className="w-4 h-4" />;
      case 'overdue': return <AlertTriangle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  if (tasksLoading) {
    return <div className="flex items-center justify-center h-full"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div></div>;
  }

  return (
    <div className="p-6">
      <AITaskPanel tasks={tasks} />
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Tasks</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {canManageTasks ? 'Manage all tasks and assignments' : 'Update your assigned tasks and collaborate via comments'}
          </p>
        </div>
        {canManageTasks && (
          <button
            onClick={() => {
              setEditingTask(null);
              setFormData({ title: '', description: '', status: 'pending', due_date: '', project_id: '', assigned_to: '' });
              setShowModal(true);
            }}
            className="px-4 py-2 bg-brand-600 text-white rounded-lg flex items-center hover:bg-brand-700"
          >
            <PlusCircle className="w-5 h-5 mr-2" /> New Task
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tasks.map((task: Task) => {
          const isAssignedToMe = task.assigned_to === user?.uid;
          return (
            <div key={task.id} className="bg-white dark:bg-slate-800 rounded-lg shadow-md flex flex-col">
              <div className="p-6 flex-1">
                <div className="flex justify-between items-start gap-2">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{task.title}</h2>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center shrink-0 ${getStatusColor(task.status)}`}>
                    {getStatusIcon(task.status)}<span className="ml-1">{task.status.toUpperCase()}</span>
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{task.description}</p>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center text-sm text-slate-500 dark:text-slate-400">
                    <Calendar className="w-4 h-4 mr-2" />
                    Due: {task.due_date ? new Date(task.due_date).toLocaleDateString() : 'Not set'}
                  </div>
                  <div className="flex items-center text-sm text-slate-500 dark:text-slate-400">
                    <Users className="w-4 h-4 mr-2" />
                    Assigned to: {users.find(u => u.id === task.assigned_to)?.fullName || (isAssignedToMe ? 'You' : 'Team member')}
                  </div>
                </div>

                {/* Employee-owned status update */}
                {!canManageTasks && isAssignedToMe && (
                  <div className="mt-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Update status</label>
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={task.status === 'overdue' ? 'pending' : task.status}
                      onChange={e => updateOwnStatus(task.id, e.target.value as 'pending' | 'in_progress' | 'completed')}
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm px-2 py-1.5"
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                )}

                {/* Comments */}
                <div className="mt-4 border-t border-slate-200 dark:border-slate-700 pt-3">
                  <div className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    <MessageSquare className="w-3.5 h-3.5" /> Comments ({task.comments?.length || 0})
                  </div>
                  {(task.comments || []).length > 0 && (
                    <ul className="space-y-2 mb-2 max-h-40 overflow-y-auto">
                      {task.comments!.map((c, i) => (
                        <li key={i} className="text-xs bg-slate-50 dark:bg-slate-700 rounded p-2">
                          <span className="font-semibold">{c.name}</span>: {c.text}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={commentDrafts[task.id] || ''}
                      onChange={e => setCommentDrafts(prev => ({ ...prev, [task.id]: e.target.value }))}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addComment(task); } }}
                      className="flex-1 text-xs border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 bg-white dark:bg-slate-700"
                    />
                    <button onClick={() => addComment(task)} className="text-xs px-3 py-1.5 bg-brand-600 text-white rounded hover:bg-brand-700">
                      Post
                    </button>
                  </div>
                </div>

                {canManageTasks && (
                  <div className="mt-4 flex justify-end space-x-2">
                    <button
                      onClick={() => {
                        setEditingTask(task);
                        setFormData({
                          title: task.title, description: task.description, status: task.status,
                          due_date: task.due_date, project_id: task.project_id, assigned_to: task.assigned_to,
                        });
                        setShowModal(true);
                      }}
                      className="p-2 text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/50 rounded-full"
                    ><Edit2 className="w-4 h-4" /></button>
                    <button
                      onClick={() => setShowDeleteConfirm(task.id)}
                      className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/50 rounded-full"
                    ><Trash2 className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {tasks.length === 0 && <div className="col-span-full text-center text-slate-500 py-10">No tasks assigned.</div>}
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4">Delete Task</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Are you sure you want to delete this task?</p>
            <div className="flex justify-end space-x-3">
              <button onClick={() => setShowDeleteConfirm(null)} className="px-4 py-2 text-slate-700 dark:text-slate-300 rounded-md">Cancel</button>
              <button onClick={() => deleteTask.mutate(showDeleteConfirm)} className="px-4 py-2 bg-red-600 text-white rounded-md">Delete</button>
            </div>
          </div>
        </div>
      )}

      {showModal && canManageTasks && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">
                {editingTask ? 'Edit Task' : 'Create New Task'}
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Task Title</label>
                  <input type="text" required value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    className="mt-1 block w-full rounded-md border-slate-300 dark:bg-slate-700 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Description</label>
                  <textarea required rows={3} value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="mt-1 block w-full rounded-md border-slate-300 dark:bg-slate-700 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Status</label>
                  <select value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as Task['status'] })}
                    className="mt-1 block w-full rounded-md border-slate-300 dark:bg-slate-700 dark:text-white">
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Due Date</label>
                  <input type="date" required value={formData.due_date}
                    onChange={e => setFormData({ ...formData, due_date: e.target.value })}
                    className="mt-1 block w-full rounded-md border-slate-300 dark:bg-slate-700 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Project</label>
                  <select required value={formData.project_id}
                    onChange={e => setFormData({ ...formData, project_id: e.target.value })}
                    className="mt-1 block w-full rounded-md border-slate-300 dark:bg-slate-700 dark:text-white">
                    <option value="">Select Project</option>
                    {projects.map((project: any) => <option key={project.id} value={project.id}>{project.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Assign To</label>
                  <select required value={formData.assigned_to}
                    onChange={e => setFormData({ ...formData, assigned_to: e.target.value })}
                    className="mt-1 block w-full rounded-md border-slate-300 dark:bg-slate-700 dark:text-white">
                    <option value="">Select Team Member</option>
                    {users.map((u: any) => (
                      <option key={u.id} value={u.id}>{u.fullName || u.email} ({u.role || 'employee'})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-6 flex justify-end space-x-3">
                <button type="button" onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-md">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-brand-600 text-white rounded-md">
                  {editingTask ? 'Update Task' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Tasks;
