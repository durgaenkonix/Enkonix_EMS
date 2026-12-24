import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  collection,
  doc,
  getDocs,
  updateDoc,
  setDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';
import {
  createEmployeeAccount,
  NewEmployeeInput,
} from '../lib/employeeOnboarding';
import toast from 'react-hot-toast';
import { Search, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, UserPlus, Edit2, Power, Trash2 } from 'lucide-react';
import { PageHeader, Card, Badge, EmptyState } from '../components/ui/EnterpriseUI';

interface Employee extends NewEmployeeInput {
  id: string;
}

const emptyForm: Employee = {
  id: '',
  employeeId: '',
  name: '',
  email: '',
  phone: '',
  gender: '',
  dob: '',
  photo: '',
  title: '',
  department: '',
  type: 'Full-time',
  joiningDate: '',
  manager: '',
  location: '',
  status: 'Active',
};

export default function EmployeeManagement() {
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState<Employee>(emptyForm);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [activationNotice, setActivationNotice] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortField, setSortField] = useState<'name' | 'employeeId' | 'department' | 'status'>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const loadEmployees = async () => {
    try {
      const snap = await getDocs(collection(db, 'employees'));
      setEmployees(snap.docs.map((d) => ({ id: d.id, ...(d.data() as NewEmployeeInput) })));
    } catch (err: any) {
      toast.error(`Unable to load employees: ${err.message}`);
    }
  };

  useEffect(() => { loadEmployees(); }, []);

  useEffect(() => {
    const editId = searchParams.get('edit');
    if (!editId || employees.length === 0) return;
    const idx = employees.findIndex((e) => e.id === editId);
    if (idx !== -1) {
      setForm(employees[idx]);
      setEditIndex(idx);
    }
  }, [searchParams, employees]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleAddOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.employeeId.trim() || !form.dob) {
      toast.error('Please fill all required fields.');
      return;
    }
    if (!user?.uid) return;
    setLoading(true);
    setMessage('');
    setActivationNotice('');
    try {
      if (editIndex !== null) {
        const target = employees[editIndex];
        const updated = { ...form, id: target.id, email: target.email };
        await updateDoc(doc(db, 'employees', target.id), updated);
        await setDoc(doc(db, 'users', target.id), {
          fullName: updated.name,
          department: updated.department || '',
          status: updated.status === 'Inactive' ? 'inactive' : 'active',
        }, { merge: true });
        await setDoc(doc(db, 'chatDirectory', target.id), {
          uid: target.id,
          name: updated.name,
          email: target.email,
          updatedAt: serverTimestamp(),
        }, { merge: true });
        await setDoc(doc(collection(db, 'auditLogs')), {
          actorUid: user.uid,
          action: 'employee.update',
          targetUid: target.id,
          timestamp: serverTimestamp(),
        });
        setMessage('Employee updated successfully.');
      } else {
        const result = await createEmployeeAccount(form, user.uid);
        setMessage(`Employee added successfully (${result.uid}).`);
        setActivationNotice(result.activationMessage);
        toast.success('Employee account created with the employee role.');
      }
      setForm(emptyForm);
      setEditIndex(null);
      await loadEmployees();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save employee.');
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(''), 6000);
    }
  };

  const handleToggleStatus = async (emp: Employee) => {
    if (!user?.uid) return;
    const nextStatus = emp.status === 'Active' ? 'Inactive' : 'Active';
    if (!window.confirm(`Set ${emp.name} to ${nextStatus}?`)) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'employees', emp.id), { status: nextStatus });
      batch.update(doc(db, 'users', emp.id), {
        status: nextStatus === 'Active' ? 'active' : 'inactive',
      });
      batch.set(doc(db, 'chatDirectory', emp.id), {
        uid: emp.id,
        name: emp.name,
        email: emp.email,
        online: nextStatus === 'Active',
        updatedAt: serverTimestamp(),
      }, { merge: true });
      batch.set(doc(collection(db, 'auditLogs')), {
        actorUid: user.uid,
        action: nextStatus === 'Active' ? 'employee.activate' : 'employee.deactivate',
        targetUid: emp.id,
        timestamp: serverTimestamp(),
      });
      await batch.commit();
      toast.success(`Employee ${nextStatus.toLowerCase()}.`);
      await loadEmployees();
    } catch (err: any) {
      toast.error(`Failed to update status: ${err.message}`);
    }
  };

  const handleDelete = async (emp: Employee) => {
    if (!user?.uid) return;
    if (!window.confirm(`Delete the employee record for ${emp.name}? This does not delete the Firebase Auth account.`)) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'employees', emp.id));
      batch.set(doc(db, 'users', emp.id), { status: 'inactive' }, { merge: true });
      batch.set(doc(collection(db, 'auditLogs')), {
        actorUid: user.uid,
        action: 'employee.delete',
        targetUid: emp.id,
        timestamp: serverTimestamp(),
      });
      await batch.commit();
      await loadEmployees();
      toast.success('Employee record removed and account deactivated.');
    } catch (err: any) {
      toast.error(`Failed to remove employee: ${err.message}`);
    }
  };

  const departments = React.useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return ['All', ...Array.from(set).sort()];
  }, [employees]);

  const filteredEmployees = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return employees
      .filter((emp) => {
        if (deptFilter !== 'All' && (emp.department || '') !== deptFilter) return false;
        if (statusFilter !== 'All' && (emp.status || '') !== statusFilter) return false;
        if (!q) return true;
        return (
          (emp.name || '').toLowerCase().includes(q) ||
          (emp.email || '').toLowerCase().includes(q) ||
          (emp.employeeId || '').toLowerCase().includes(q) ||
          (emp.title || '').toLowerCase().includes(q) ||
          (emp.department || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const av = String(a[sortField] || '').toLowerCase();
        const bv = String(b[sortField] || '').toLowerCase();
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
  }, [employees, searchTerm, deptFilter, statusFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / pageSize));
  const pagedEmployees = filteredEmployees.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (field: 'name' | 'employeeId' | 'department' | 'status') => {
    if (sortField === field) setSortAsc((v) => !v);
    else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100">
      <PageHeader
        title="Employee Management"
        subtitle="Create, update, and manage employee directory records and account status."
      />
      {loading && (
        <div className="px-4 py-2.5 rounded-lg bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-800 text-xs font-medium text-brand-700 dark:text-brand-300">
          Saving employee changes...
        </div>
      )}
      {message && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}
      {activationNotice && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200">
          {activationNotice}
        </div>
      )}

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <UserPlus className="w-4 h-4 text-brand-600" />
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
            {editIndex !== null ? 'Edit Employee' : 'Add Employee'}
          </h3>
        </div>
        <form onSubmit={handleAddOrUpdate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {([
            ['name', 'Full Name', 'text', true],
            ['employeeId', 'Employee ID', 'text', true],
            ['email', 'Email', 'email', true],
            ['phone', 'Phone', 'text', false],
            ['dob', 'Date of Birth', 'date', true],
            ['joiningDate', 'Joining Date', 'date', false],
            ['title', 'Designation', 'text', false],
            ['department', 'Department', 'text', false],
            ['manager', 'Reporting To', 'text', false],
            ['location', 'Location', 'text', false],
            ['photo', 'Photo URL', 'text', false],
          ] as const).map(([field, label, type, required]) => (
            <div key={field}>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1" htmlFor={field}>
                {label}{required && <span className="text-red-500 ml-0.5">*</span>}
              </label>
              <input
                id={field}
                name={field}
                type={type}
                value={form[field] as string}
                onChange={handleChange}
                disabled={field === 'email' && editIndex !== null}
                required={required}
                className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg w-full text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>
          ))}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1" htmlFor="gender">Gender</label>
            <select id="gender" name="gender" value={form.gender} onChange={handleChange}
              className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg w-full text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
              <option value="">Select Gender</option>
              <option>Male</option><option>Female</option><option>Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1" htmlFor="type">Employment Type</label>
            <select id="type" name="type" value={form.type} onChange={handleChange}
              className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg w-full text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
              <option>Full-time</option><option>Part-time</option><option>Intern</option><option>Contract</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1" htmlFor="status">Status</label>
            <select id="status" name="status" value={form.status} onChange={handleChange}
              className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg w-full text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
              <option>Active</option><option>Inactive</option><option>Terminated</option>
            </select>
          </div>
          <div className="lg:col-span-4 flex gap-2 pt-2">
            <button type="submit" disabled={loading}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-xs font-semibold transition-colors">
              {editIndex !== null ? 'Update Employee' : 'Add Employee'}
            </button>
            {editIndex !== null && (
              <button type="button" onClick={() => { setEditIndex(null); setForm(emptyForm); }}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-lg text-xs font-medium hover:bg-slate-50">Cancel</button>
            )}
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">All Employees</h3>
            <Badge variant="neutral">{filteredEmployees.length}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                placeholder="Search name, ID, email..."
                className="h-9 pl-8 pr-3 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900 w-56"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
              className="h-9 px-2.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900"
            >
              {departments.map((d) => <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>)}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="h-9 px-2.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Terminated">Terminated</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
              <tr className="text-[11px] font-semibold  text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3 cursor-pointer select-none" onClick={() => toggleSort('name')}>
                  <span className="inline-flex items-center gap-1">Employee {sortField === 'name' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</span>
                </th>
                <th className="px-4 py-3 cursor-pointer select-none" onClick={() => toggleSort('employeeId')}>
                  <span className="inline-flex items-center gap-1">ID {sortField === 'employeeId' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</span>
                </th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3 cursor-pointer select-none" onClick={() => toggleSort('department')}>
                  <span className="inline-flex items-center gap-1">Department {sortField === 'department' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</span>
                </th>
                <th className="px-4 py-3 cursor-pointer select-none" onClick={() => toggleSort('status')}>
                  <span className="inline-flex items-center gap-1">Status {sortField === 'status' && (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}</span>
                </th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {pagedEmployees.map((emp) => {
                const origIdx = employees.findIndex((e) => e.id === emp.id);
                const statusVariant = emp.status === 'Active' ? 'success' : emp.status === 'Inactive' ? 'warning' : 'danger';
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={emp.photo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(emp.name || emp.email)}`}
                          alt={emp.name}
                          className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 object-cover"
                        />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white text-xs">{emp.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{emp.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600 dark:text-slate-300">{emp.employeeId}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{emp.title || '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      {emp.department ? <Badge variant="info">{emp.department}</Badge> : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Badge variant={statusVariant}>{emp.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button onClick={() => { setForm(emp); setEditIndex(origIdx); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                        title="Edit"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button onClick={() => handleToggleStatus(emp)}
                        title={emp.status === 'Active' ? 'Deactivate' : 'Activate'}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <Power className="w-3 h-3" /> {emp.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button onClick={() => handleDelete(emp)}
                        title="Delete"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30">
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
              {pagedEmployees.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <EmptyState title="No employees found" description="Try adjusting your search or filter criteria, or add a new employee above." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filteredEmployees.length > pageSize && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredEmployees.length)} of {filteredEmployees.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-medium text-slate-700 dark:text-slate-200">Page {page} / {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
