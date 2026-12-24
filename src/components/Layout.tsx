import React, { useState, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { useThemeStore } from "../store/themeStore";
import { Sun, Moon, Search, PanelLeftClose, PanelLeftOpen, ChevronDown } from "lucide-react";

import {
  LayoutDashboard,
  Users,
  FolderKanban,
  ListTodo,
  Settings,
  LogOut,
  Menu,
  X,
  CalendarCheck,
  MessageSquare,
  Bell,
  MapPin,
  AlertTriangle,
  FileText,
  TrendingUp,
  Brain,
  Network,
  UserCog,
  Clock,
  DollarSign,
  Receipt,
  UserCheck,
  ClipboardCheck,
  CalendarPlus,
  Video,
  Shield,
  Laptop,
  Bot,
  MessageSquareWarning,
  Vote,
  UserPlus,
  Compass,
  UserMinus,
  Award,
  GraduationCap,
  Briefcase,
  ScrollText,
} from "lucide-react";
import {
  onSnapshot,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  updateDoc,
  doc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { canAccessRoute, normalizeRole } from "../lib/rbac";

function Layout() {
  const { signOut, user, userData } = useAuthStore();
  const currentRole = normalizeRole(userData?.role, user?.email);
  const isAdmin = currentRole === 'admin';
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme } = useThemeStore();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<string[]>([]);
  const [dashboardNotifications, setDashboardNotifications] = useState({ 
    leave: 0, 
    complaints: 0, 
    leaveList: [], 
    complaintList: [] 
  });
  const [viewedNotifications, setViewedNotifications] = useState({
    leave: new Set<string>(),
    complaints: new Set<string>(),
    system: new Set<string>()
  });

  const isActive = (path: string) => location.pathname === path;

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);
  const closeSidebar = () => setIsSidebarOpen(false);
  const toggleNotifications = () => setShowNotifications(!showNotifications);

  // Mark notifications as viewed
  const markAsViewed = async (type: 'leave' | 'complaints', id: string) => {
    try {
      if (type === 'leave') {
        await updateDoc(doc(db, "leaveManage", id), { viewed: true });
      } else if (type === 'complaints') {
        await updateDoc(doc(db, "complaints", id), { viewed: true });
      }
      
      // Update local state
      setViewedNotifications(prev => ({
        ...prev,
        [type]: new Set([...prev[type], id])
      }));
    } catch (error) {
      console.error("Error marking notification as viewed:", error);
    }
  };

  // Mark all notifications as viewed
  const markAllAsViewed = async () => {
    try {
      // Mark all leave requests as viewed
      for (const leave of dashboardNotifications.leaveList) {
        await updateDoc(doc(db, "leaveManage", leave.id), { viewed: true });
      }
      
      // Mark all complaints as viewed
      for (const complaint of dashboardNotifications.complaintList) {
        await updateDoc(doc(db, "complaints", complaint.id), { viewed: true });
      }
      
      // Update local state
      const leaveIds = dashboardNotifications.leaveList.map(l => l.id);
      const complaintIds = dashboardNotifications.complaintList.map(c => c.id);
      
      setViewedNotifications(prev => ({
        ...prev,
        leave: new Set([...prev.leave, ...leaveIds]),
        complaints: new Set([...prev.complaints, ...complaintIds])
      }));
    } catch (error) {
      console.error("Error marking all notifications as viewed:", error);
    }
  };

  // Fetch notification counts for leave and complaints
  useEffect(() => {
    async function fetchDashboardNotifications() {
      if (!isAdmin) {
        setDashboardNotifications({ leave: 0, complaints: 0, leaveList: [], complaintList: [] });
        return;
      }
      try {
        // Fetch unviewed leave requests
        const leaveSnap = await getDocs(collection(db, "leaveManage"));
        const leaveList = [];
        let leaveCount = 0;
        leaveSnap.forEach(docSnap => {
          const data = docSnap.data();
          if (data.status === "pending" && !data.viewed) {
            leaveCount++;
            leaveList.push({ id: docSnap.id, name: data.name, date: data.date });
          }
        });

        // Fetch new complaints (status === 'new' or !viewed)
        const complaintSnap = await getDocs(collection(db, "complaints"));
        const complaintList = [];
        let complaintCount = 0;
        complaintSnap.forEach(docSnap => {
          const data = docSnap.data();
          if ((data.status === "new" || !data.viewed)) {
            complaintCount++;
            complaintList.push({ id: docSnap.id, subject: data.subject || "Complaint", date: data.date });
          }
        });

        setDashboardNotifications({ 
          leave: leaveCount, 
          complaints: complaintCount, 
          leaveList, 
          complaintList 
        });
      } catch (error) {
        console.error("Error fetching dashboard notifications:", error);
      }
    }

    fetchDashboardNotifications();
    // Refresh notifications every 30 seconds
    const interval = setInterval(fetchDashboardNotifications, 30000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, "notifications"),
      where("receiverId", "==", user.uid),
      orderBy("timestamp", "desc")
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const newNotes: string[] = [];
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          const data = change.doc.data();
          newNotes.push(`${data.senderName || "Unknown"}: ${data.message}`);
          const sound = new Audio(
            "https://www.myinstants.com/media/sounds/bleep.mp3"
          );
          sound.play();
        }
      });
      setNotifications((prev) => [...newNotes, ...prev]);
    });
    return () => unsub();
  }, [user?.uid]);

  // Calculate unviewed notifications
  const unviewedLeaveCount = dashboardNotifications.leaveList.filter(
    leave => !viewedNotifications.leave.has(leave.id)
  ).length;
  
  const unviewedComplaintCount = dashboardNotifications.complaintList.filter(
    complaint => !viewedNotifications.complaints.has(complaint.id)
  ).length;
  
  const unviewedSystemCount = notifications.filter(
    (_, index) => !viewedNotifications.system.has(index.toString())
  ).length;
  
  const totalUnviewedNotifications = unviewedLeaveCount + unviewedComplaintCount + unviewedSystemCount;

  const navGroups = [
    {
      title: "Main",
      items: [
        { path: "/", icon: LayoutDashboard, label: "Dashboard" },
        { path: "/attendance", icon: CalendarCheck, label: "Attendance" },
        { path: "/projects", icon: FolderKanban, label: "Projects" },
        { path: "/tasks", icon: ListTodo, label: "Tasks" },
        { path: "/org-chart", icon: Network, label: "Org Chart" },
      ],
    },
    {
      title: "Workforce and Payroll",
      items: [
        { path: "/ManageEmployes", icon: Users, label: "Manage Employees" },
        { path: "/users", icon: UserCog, label: "User Management" },
        { path: "/WorkLocationAssignment", icon: MapPin, label: "Work Location" },
        { path: "/ShiftAssign", icon: Clock, label: "Shift Assign" },
        { path: "/SalaryForm", icon: DollarSign, label: "Salary Form" },
        { path: "/GeneratePayslip", icon: Receipt, label: "Generate Payslip" },
        { path: "/UserPayslip", icon: FileText, label: "My Payslip" },
        { path: "/LeaveApprovalPage", icon: ClipboardCheck, label: "Leave Approvals" },
        { path: "/leave-request", icon: CalendarPlus, label: "Leave Request" },
      ],
    },
    {
      title: "Talent",
      items: [
        { path: "/recruitment", icon: Briefcase, label: "Recruitment" },
        { path: "/onboarding", icon: UserPlus, label: "Onboarding" },
        { path: "/my-onboarding", icon: Compass, label: "My Onboarding" },
        { path: "/offboarding", icon: UserMinus, label: "Offboarding" },
        { path: "/performance", icon: TrendingUp, label: "Performance" },
        { path: "/my-performance", icon: Award, label: "My Performance" },
        { path: "/training", icon: GraduationCap, label: "Training (LMS)" },
        { path: "/my-training", icon: UserCheck, label: "My Training" },
      ],
    },
    {
      title: "Communication and AI",
      items: [
        { path: "/ai-dashboard", icon: Brain, label: "AI Analytics" },
        { path: "/Chatbot", icon: Bot, label: "Chatbot" },
        { path: "/ChatMeetingPage", icon: Video, label: "Chat & Meeting Room" },
        { path: "/voting", icon: Vote, label: "Voting" },
        { path: "/complaint-management", icon: MessageSquareWarning, label: "Complaints" },
        { path: "/bug-report", icon: MessageSquare, label: "Submit Complaint" },
      ],
    },
    {
      title: "System",
      items: [
        { path: "/OfficeIPConfig", icon: Shield, label: "Office IPs" },
        { path: "/CheckDevice", icon: Laptop, label: "Check Device" },
        { path: "/audit-logs", icon: ScrollText, label: "Audit Logs" },
        { path: "/settings", icon: Settings, label: "Settings" },
      ],
    },
  ];

  const allNavItems = navGroups
    .flatMap((g) => g.items)
    .filter(({ path }) => canAccessRoute(userData?.role, user?.email, path));
  const currentPageLabel =
    allNavItems.find((item) => item.path === location.pathname)?.label || "Workspace";

  const searchResults = globalSearch.trim()
    ? allNavItems
        .filter((i) => i.label.toLowerCase().includes(globalSearch.toLowerCase()))
        .slice(0, 6)
    : [];

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-dark-canvas text-slate-900 dark:text-slate-100 font-sans">
      {/* Sidebar */}
      <aside
        className={`${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${
          isCollapsed ? "md:w-16" : "md:w-64"
        } md:translate-x-0 fixed md:sticky md:top-0 md:h-screen inset-y-0 left-0 z-40 w-64 bg-brand-950 text-slate-200 border-r border-brand-900 transition-all duration-200 flex flex-col`}
      >
        {/* Brand Header */}
        <div className="shrink-0 h-16 flex items-center justify-between px-4 border-b border-brand-900">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="bg-white p-1 rounded-lg shrink-0">
              <img
                src="/logo.jpg"
                alt="ENKONIX"
                className="h-6 w-6 rounded object-cover"
              />
            </div>
            {!isCollapsed && (
              <div className="flex items-center gap-2">
                <span className="text-white font-semibold text-base tracking-tight">
                  ENKONIX
                </span>
                <span className="text-xs font-medium px-1.5 py-0.5 rounded bg-brand-800 text-brand-100">
                  EMS
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsCollapsed((c) => !c)}
            className="hidden md:inline-flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-brand-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
          <button
            onClick={closeSidebar}
            className="md:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-brand-900"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter(({ path }) =>
              canAccessRoute(userData?.role, user?.email, path)
            );
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title}>
                {!isCollapsed && (
                  <div className="px-3 mb-1.5 text-xs font-medium text-brand-300/80">
                    {group.title}
                  </div>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map(({ path, icon: Icon, label }) => {
                    const active = isActive(path);
                    return (
                      <Link
                        key={path}
                        to={path}
                        onClick={closeSidebar}
                        title={isCollapsed ? label : undefined}
                        className={`flex items-center ${
                          isCollapsed ? "justify-center px-2" : "px-3"
                        } h-10 rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                          active
                            ? "bg-brand-800 text-white font-semibold"
                            : "text-slate-300 hover:text-white hover:bg-brand-900/70 font-medium"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${isCollapsed ? "" : "mr-3"} ${
                            active ? "text-white" : "text-slate-300"
                          }`}
                        />
                        {!isCollapsed && <span className="truncate">{label}</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="shrink-0 border-t border-brand-900 px-3 py-3 bg-brand-950">
          {!isCollapsed && (
            <div className="flex items-center gap-2.5 px-1 mb-2.5">
              <img
                src={`https://api.dicebear.com/7.x/initials/svg?seed=${user?.email}`}
                alt="Avatar"
                className="h-8 w-8 rounded-lg border border-brand-800 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  {user?.email}
                </p>
                <p className="text-xs text-brand-200 capitalize truncate">
                  {currentRole.replace("_", " ")}
                </p>
              </div>
            </div>
          )}
          <button
            onClick={signOut}
            title="Sign out"
            className="w-full h-9 flex items-center justify-center gap-2 px-2.5 rounded-lg text-xs font-medium text-slate-200 bg-brand-900 hover:bg-red-600/20 hover:text-red-200 border border-brand-800 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isCollapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-30 md:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Enterprise Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white dark:bg-dark-surface border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400 dark:text-slate-500 font-medium hidden sm:inline">
                ENKONIX
              </span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {currentPageLabel}
              </span>
            </div>

            {/* Global Quick Search */}
            <div className="relative hidden lg:block ml-4">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchResults.length > 0) {
                    navigate(searchResults[0].path);
                    setGlobalSearch("");
                  }
                }}
                placeholder="Quick jump to module..."
                className="w-56 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 top-9 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm py-1.5 z-50">
                  {searchResults.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        navigate(item.path);
                        setGlobalSearch("");
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <item.icon className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              onClick={toggleNotifications}
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {totalUnviewedNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500"></span>
              )}
            </button>

            <button
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
              title={`Switch to ${theme === "light" ? "Dark" : "Light"} Mode`}
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400" />
              )}
            </button>

            <div className="relative hidden sm:block pl-2 ml-1 border-l border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowProfileMenu((v) => !v)}
                className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <img
                  src={`https://api.dicebear.com/7.x/initials/svg?seed=${user?.email}`}
                  alt="User"
                  className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700"
                />
                <div className="leading-tight text-left">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 max-w-[140px] truncate">
                    {userData?.fullName || user?.email}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                    {currentRole}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-11 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm py-1.5 z-50 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate("/UserPayslip");
                    }}
                    className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    My Payslip
                  </button>
                  {canAccessRoute(userData?.role, user?.email, "/settings") && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate("/settings");
                      }}
                      className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Settings
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      signOut();
                    }}
                    className="w-full text-left px-3 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>

            {/* Notifications Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 text-sm max-h-96 overflow-y-auto px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm z-50">
                {totalUnviewedNotifications === 0 ? (
                  <div className="text-slate-500 dark:text-slate-400 text-center py-4 text-xs">
                    No new notifications
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Notifications
                      </span>
                      <button
                        onClick={markAllAsViewed}
                        className="text-xs text-brand-600 dark:text-brand-300 hover:underline font-medium"
                      >
                        Mark all as viewed
                      </button>
                    </div>

                    {unviewedLeaveCount > 0 && (
                      <div>
                        <h4 className="font-semibold text-xs text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                          <ClipboardCheck className="h-3.5 w-3.5 text-brand-600 dark:text-brand-300" />
                          Leave Requests ({unviewedLeaveCount})
                        </h4>
                        <div className="space-y-1.5">
                          {dashboardNotifications.leaveList
                            .filter((leave) => !viewedNotifications.leave.has(leave.id))
                            .map((lr) => (
                              <div
                                key={lr.id}
                                className="p-2 bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                                onClick={() => markAsViewed("leave", lr.id)}
                              >
                                <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                  {lr.name} - {lr.date}
                                </div>
                                <div className="text-xs text-brand-600 dark:text-brand-300 mt-0.5">
                                  Click to mark as viewed
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {unviewedComplaintCount > 0 && (
                      <div>
                        <h4 className="font-semibold text-xs text-red-600 dark:text-red-400 mb-2 flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Complaints ({unviewedComplaintCount})
                        </h4>
                        <div className="space-y-1.5">
                          {dashboardNotifications.complaintList
                            .filter((complaint) => !viewedNotifications.complaints.has(complaint.id))
                            .map((c) => (
                              <div
                                key={c.id}
                                className="p-2 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-900 cursor-pointer"
                                onClick={() => markAsViewed("complaints", c.id)}
                              >
                                <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                  {c.subject} - {c.date}
                                </div>
                                <div className="text-xs text-red-600 dark:text-red-400 mt-0.5">
                                  Click to mark as viewed
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {unviewedSystemCount > 0 && (
                      <div>
                        <h4 className="font-semibold text-xs text-slate-600 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                          <Bell className="h-3.5 w-3.5" />
                          System ({unviewedSystemCount})
                        </h4>
                        <div className="space-y-1.5">
                          {notifications
                            .filter((_, index) => !viewedNotifications.system.has(index.toString()))
                            .map((note, i) => (
                              <div
                                key={i}
                                className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                                onClick={() =>
                                  setViewedNotifications((prev) => ({
                                    ...prev,
                                    system: new Set([...prev.system, i.toString()]),
                                  }))
                                }
                              >
                                <div className="text-xs text-slate-700 dark:text-slate-300">{note}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  Click to mark as viewed
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto p-4 md:p-6 max-w-full">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default Layout;
