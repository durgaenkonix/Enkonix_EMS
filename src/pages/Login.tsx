import React, { useState } from "react";
import { useAuthStore } from "../store/authStore";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Lock, Mail, Eye, EyeOff, ArrowRight, Shield } from "lucide-react";
import { getAuth, sendPasswordResetEmail, signOut } from "firebase/auth";
import { doc, deleteDoc, addDoc, collection } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import axios from "axios";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { signIn } = useAuthStore();
  const navigate = useNavigate();
  const [showForgot, setShowForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // Authenticate with Firebase (two roles: Admin and Employee)
      try {
        await signIn(email, password);
      } catch (authError: any) {
        console.error("Firebase auth error:", authError);
        toast.error("Invalid email or password");
        setIsLoading(false);
        return;
      }

      const loggedInUser = auth.currentUser;
      if (loggedInUser) {
        try {
          const ua = navigator.userAgent;
          const deviceType = /Mobi|Android/i.test(ua) ? "Mobile" : "Desktop";
          const os = /Windows/i.test(ua) ? "Windows" : /Mac/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Other";
          const browser = /Edg/i.test(ua) ? "Edge" : /Chrome/i.test(ua) ? "Chrome" : /Firefox/i.test(ua) ? "Firefox" : "Other";
          await addDoc(collection(db, "loginLogs", loggedInUser.uid, "entries"), {
            email: loggedInUser.email || email,
            ipAddress: window.location.hostname || "localhost",
            deviceType,
            os,
            browser,
            screenSize: `${window.screen.width}x${window.screen.height}`,
            loginTime: new Date().toISOString(),
          });
        } catch {
          // Non-blocking device log
        }
      }

      const currentRole = useAuthStore.getState().userData?.role || "employee";
      toast.success(`Successfully logged in (${currentRole})!`);
      navigate("/");
      setIsLoading(false);
      return;
    } catch (err: any) {
      console.error("Login error:", err);
      toast.error("Login failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg("");
    try {
      await sendPasswordResetEmail(getAuth(), resetEmail);
      setResetMsg("Password reset email sent!");
    } catch (err: any) {
      setResetMsg(err.message);
    }
  };

  async function handleLogout() {
    const user = auth.currentUser;
    if (user) {
      await deleteDoc(doc(db, "activeUsers", user.uid));
      await signOut(auth);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-canvas flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-5">
          <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs">
            <img src="/logo.jpg" alt="ENKONIX" className="w-10 h-10 rounded-lg object-cover" />
          </div>
        </div>
        <h2 className="text-center text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
          Welcome to ENKONIX
        </h2>
        <p className="mt-1.5 text-center text-sm text-slate-600 dark:text-slate-400">
          Sign in to your ENKONIX account
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-dark-surface py-7 px-6 rounded-xl border border-slate-200 dark:border-slate-800 sm:px-8">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 block w-full pl-9 pr-3 border border-slate-200 dark:border-slate-800 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 dark:bg-dark-canvas dark:text-white text-sm"
                  placeholder="Enter your work email"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 block w-full pl-9 pr-10 border border-slate-200 dark:border-slate-800 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 dark:bg-dark-canvas dark:text-white text-sm"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={isLoading}
                className={`w-full h-10 flex justify-center items-center px-4 rounded-lg text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-600 transition-colors ${
                  isLoading ? "opacity-75 cursor-not-allowed" : ""
                }`}
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                    Signing in...
                  </div>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="flex justify-end mt-4">
            <button
              type="button"
              className="text-brand-600 hover:text-brand-700 dark:text-brand-300 text-xs font-medium hover:underline"
              onClick={() => setShowForgot((v) => !v)}
            >
              Forgot Password?
            </button>
          </div>

          {showForgot && (
            <div className="mt-5 p-4 bg-slate-50 dark:bg-dark-canvas rounded-lg border border-slate-200 dark:border-slate-800">
              <form onSubmit={handleForgot} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Reset Email
                  </label>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    className="h-10 w-full px-3 border border-slate-200 dark:border-slate-800 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 dark:bg-dark-surface dark:text-white text-sm"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-10 bg-brand-600 hover:bg-brand-700 text-white px-4 rounded-lg text-xs font-medium transition-colors"
                >
                  Send Reset Email
                </button>
                {resetMsg && (
                  <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                    <div className="text-xs text-emerald-700 dark:text-emerald-300">{resetMsg}</div>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Login;
