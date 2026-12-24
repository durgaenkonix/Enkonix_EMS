import React, { useEffect } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { useAuthStore } from "./store/authStore";
import { useThemeStore } from "./store/themeStore";
import Dashboard from "./pages/Dashboard";
import Calendar from "./pages/Calendar";
import Projects from "./pages/Projects";
import Tasks from "./pages/Tasks";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import Layout from "./components/Layout";
import UserManagement from "./pages/UserManagement";
import { Toaster } from "react-hot-toast";
import Attendance from "./pages/Attendance";
import WorkLocationAssignment from "./pages/WorkLocationAssignment";
import ManageEmployes from "./pages/ManageEmployes";
import LeaveApprovalPage from "./pages/LeaveApprovalPage";
import ChatMeetingPage from "./pages/ChatMeetingPage";
import GeneratePayslip from "./pages/GeneratePayslip";
import UserPayslip from "./pages/UserPayslip";
import SalaryForm from "./pages/SalaryForm";
import OfficeIPConfig from "./pages/OfficeIPConfig";
import Chatbot from "./pages/Chatbot";
import FaqAdmin from "./pages/FaqAdmin";
import CheckDevice from "./pages/CheckDevice";
import ShiftAssign from "./pages/ShiftAssign";
import ComplaintManagement from "./pages/ComplaintManagement";
import OrgChart from "./pages/OrgChart";
import VotingPage from "./pages/Voting";
import AdminSetup from "./pages/AdminSetup";
import LeaveRequestPage from "./pages/LeaveRequestPage";
import BugReportPage from "./pages/BugReportPage";
import AIDashboard from "./components/ai/AIDashboard";
import Onboarding from "./pages/Onboarding";
import MyOnboarding from "./pages/MyOnboarding";
import Offboarding from "./pages/Offboarding";
import Performance from "./pages/Performance";
import MyPerformance from "./pages/MyPerformance";
import Training from "./pages/Training";
import MyTraining from "./pages/MyTraining";
import Recruitment from "./pages/Recruitment";
import AuditLogs from "./pages/AuditLogs";
import { canAccessRoute } from "./lib/rbac";


function ProtectedRoute({
  path,
  children,
}: {
  path: string;
  children: React.ReactElement;
}) {
  const { user, userData, loading } = useAuthStore();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!canAccessRoute(userData?.role, user?.email, path)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function App() {
  const { user, loading } = useAuthStore();
  const { theme } = useThemeStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        navigate("/login");
      }
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);
  }, [theme]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-dark-canvas">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          className:
            "font-sans text-sm bg-white text-slate-900 border border-slate-200 shadow-sm dark:bg-dark-surface dark:text-slate-100 dark:border-slate-800",
        }}
      />
      <Routes>
        <Route
          path="/login"
          element={!user ? <Login /> : <Navigate to="/" />}
        />
        <Route
          path="/admin-setup"
          element={
            <ProtectedRoute path="/admin-setup">
              <AdminSetup />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={user ? <Layout /> : <Navigate to="/login" />}>
          <Route index element={<Dashboard />} />
          <Route path="org-chart" element={<OrgChart />} />
          <Route path="voting" element={<VotingPage />} />
          <Route path="users" element={<ProtectedRoute path="/users"><UserManagement /></ProtectedRoute>} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="projects" element={<Projects />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="ManageEmployes" element={<ProtectedRoute path="/ManageEmployes"><ManageEmployes /></ProtectedRoute>} />
          <Route path="ManageEmployees" element={<ProtectedRoute path="/ManageEmployes"><ManageEmployes /></ProtectedRoute>} />
          <Route path="LeaveApprovalPage" element={<ProtectedRoute path="/LeaveApprovalPage"><LeaveApprovalPage /></ProtectedRoute>} />
          <Route path="leave-request" element={<LeaveRequestPage />} />
          <Route path="bug-report" element={<BugReportPage />} />
          <Route path="ChatMeetingPage" element={<ChatMeetingPage />} />
          <Route path="GeneratePayslip" element={<ProtectedRoute path="/GeneratePayslip"><GeneratePayslip /></ProtectedRoute>} />
          <Route path="UserPayslip" element={<UserPayslip />} />
          <Route path="SalaryForm" element={<ProtectedRoute path="/SalaryForm"><SalaryForm /></ProtectedRoute>} />
          <Route path="OfficeIPConfig" element={<ProtectedRoute path="/OfficeIPConfig"><OfficeIPConfig /></ProtectedRoute>} />
          <Route path="CheckDevice" element={<CheckDevice />} />

          <Route
            path="WorkLocationAssignment"
            element={<ProtectedRoute path="/WorkLocationAssignment"><WorkLocationAssignment /></ProtectedRoute>}
          />
          <Route path="ShiftAssign" element={<ProtectedRoute path="/ShiftAssign"><ShiftAssign /></ProtectedRoute>} />
          <Route path="Chatbot" element={<Chatbot />} />
          <Route path="Faqadmin" element={<ProtectedRoute path="/Faqadmin"><FaqAdmin /></ProtectedRoute>} />
          <Route path="complaint-management" element={<ProtectedRoute path="/complaint-management"><ComplaintManagement /></ProtectedRoute>} />
          <Route path="ai-dashboard" element={<ProtectedRoute path="/ai-dashboard"><AIDashboard /></ProtectedRoute>} />
          <Route path="onboarding" element={<ProtectedRoute path="/onboarding"><Onboarding /></ProtectedRoute>} />
          <Route path="my-onboarding" element={<ProtectedRoute path="/my-onboarding"><MyOnboarding /></ProtectedRoute>} />
          <Route path="offboarding" element={<ProtectedRoute path="/offboarding"><Offboarding /></ProtectedRoute>} />
          <Route path="performance" element={<ProtectedRoute path="/performance"><Performance /></ProtectedRoute>} />
          <Route path="my-performance" element={<ProtectedRoute path="/my-performance"><MyPerformance /></ProtectedRoute>} />
          <Route path="training" element={<ProtectedRoute path="/training"><Training /></ProtectedRoute>} />
          <Route path="my-training" element={<ProtectedRoute path="/my-training"><MyTraining /></ProtectedRoute>} />
          <Route path="recruitment" element={<ProtectedRoute path="/recruitment"><Recruitment /></ProtectedRoute>} />
          <Route path="audit-logs" element={<ProtectedRoute path="/audit-logs"><AuditLogs /></ProtectedRoute>} />

          <Route path="settings" element={<ProtectedRoute path="/settings"><Settings /></ProtectedRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </>
  );
}

export default App;
