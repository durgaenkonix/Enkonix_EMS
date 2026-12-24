import React, { useState, useMemo } from "react";
import { Edit2, Trash2, Search, UserPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery, useQueryClient } from "react-query";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, deleteDoc, doc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { PageHeader, Card, Badge, EmptyState, TableSkeleton } from "../components/ui/EnterpriseUI";

interface User {
  id: string;
  name: string;
  email: string;
  title?: string;
  department?: string;
  location?: string;
  phone?: number;
  gender?: string;
  dob?: number;
  joiningDate?: number;
  status?: string;
  type?: string;
  photo?: string;
}

async function getUsers(): Promise<User[]> {
  const snapshot = await getDocs(collection(db, "employees"));
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as User[];
}

function UserManagement() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [deptFilter, setDeptFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const navigate = useNavigate();

  const { data: users = [], isLoading } = useQuery("users", getUsers, {
    staleTime: 5 * 60 * 1000,
  });

  const departments = useMemo(() => {
    const s = new Set<string>();
    users.forEach((u: User) => { if (u.department) s.add(u.department); });
    return ["All", ...Array.from(s).sort()];
  }, [users]);

  const filteredUsers = useMemo(
    () =>
      users.filter((user: User) => {
        if (deptFilter !== "All" && (user.department || "") !== deptFilter) return false;
        const term = searchTerm.toLowerCase();
        return (
          (user.name || "").toLowerCase().includes(term) ||
          (user.email || "").toLowerCase().includes(term) ||
          (user.department || "").toLowerCase().includes(term) ||
          (user.title || "").toLowerCase().includes(term)
        );
      }),
    [users, searchTerm, deptFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const pagedUsers = filteredUsers.slice((page - 1) * pageSize, page * pageSize);

  const handleDelete = async (userId: string) => {
    if (window.confirm("Are you sure you want to delete this user?")) {
      try {
        await deleteDoc(doc(db, "employees", userId));
        toast.success("User deleted successfully");
        queryClient.invalidateQueries("users");
      } catch (error) {
        toast.error("Failed to delete user");
      }
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="User Management" subtitle="Manage employees stored in Firestore" />
        <Card><TableSkeleton rows={6} /></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        subtitle="Manage employee directory accounts, departments, and status."
        actions={
          <button
            onClick={() => navigate("/ManageEmployes")}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add User
          </button>
        }
      />

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              className="h-9 w-full pl-9 pr-3 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 placeholder-slate-400 text-xs"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
            className="h-9 px-3 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs"
          >
            {departments.map((d) => <option key={d} value={d}>{d === "All" ? "All Departments" : d}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-900/60">
              <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ">
                <th className="px-5 py-3 text-left">User</th>
                <th className="px-5 py-3 text-left">Title</th>
                <th className="px-5 py-3 text-left">Department</th>
                <th className="px-5 py-3 text-left">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {pagedUsers.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState title="No users found" description="Adjust your search or department filter." />
                  </td>
                </tr>
              ) : (
                pagedUsers.map((user: User) => (
                  <tr key={user.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <img
                          className="h-8 w-8 rounded-full border border-slate-200 dark:border-slate-700 object-cover"
                          src={user.photo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name || user.email)}`}
                          alt={user.name}
                        />
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">{user.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                      {user.title || "—"}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-xs">
                      {user.department ? <Badge variant="info">{user.department}</Badge> : "—"}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Badge variant={user.status === "Active" ? "success" : "warning"}>
                        {user.status || "—"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-right text-xs font-medium space-x-2">
                      <button
                        onClick={() => navigate(`/ManageEmployes?edit=${encodeURIComponent(user.id)}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit user"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(user.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title="Delete user"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredUsers.length > pageSize && (
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredUsers.length)} of {filteredUsers.length}</span>
            <div className="flex items-center gap-1.5">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
              <span className="px-2 font-medium text-slate-700 dark:text-slate-200">Page {page} / {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

export default UserManagement;
