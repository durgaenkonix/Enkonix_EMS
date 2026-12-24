import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { Building2, Laptop, Users, UserCheck, Clock, CalendarDays, AlertCircle, CalendarOff } from "lucide-react";

interface HRDashboardVisualsProps {
  userName: string;
  role: string;
  wfhCount: number;
  officeCount: number;
  onlineCount: number;
  offlineCount: number;
  pendingApprovalsCount?: number;
  onLeaveCount?: number;
  events: any[];
  employeeMap: Record<string, any>;
}

const DONUT_COLORS = ["#1F4E79", "#163552", "#8AB4DD", "#94A3B8"];

export const HRDashboardVisuals: React.FC<HRDashboardVisualsProps> = ({
  userName,
  role,
  wfhCount,
  officeCount,
  onlineCount,
  offlineCount,
  pendingApprovalsCount = 0,
  onLeaveCount = 0,
  events,
  employeeMap,
}) => {
  const totalTracked = Math.max(onlineCount + offlineCount, wfhCount + officeCount);
  const activeRate = totalTracked > 0 ? Math.round((onlineCount / totalTracked) * 100) : 0;

  const distributionData = useMemo(() => {
    const data = [
      { name: "Work From Office", value: officeCount },
      { name: "Work From Home", value: wfhCount },
      { name: "Online", value: onlineCount },
      { name: "Offline", value: offlineCount },
    ].filter((d) => d.value > 0);
    return data.length > 0 ? data : [{ name: "No active records", value: 1 }];
  }, [officeCount, wfhCount, onlineCount, offlineCount]);

  const hasDistribution = officeCount + wfhCount + onlineCount + offlineCount > 0;

  const trendData = useMemo(() => {
    const byDay: Record<string, { day: string; present: number; leave: number }> = {};
    for (const ev of events) {
      const dateStr = String(ev.start || "").slice(0, 10);
      if (!dateStr) continue;
      const dayLabel = dateStr.slice(8, 10);
      if (!byDay[dateStr]) {
        byDay[dateStr] = { day: dayLabel, present: 0, leave: 0 };
      }
      const status = String(ev.extendedProps?.status || "").toLowerCase();
      if (status.includes("present") || status.includes("half")) {
        byDay[dateStr].present += 1;
      } else if (status.includes("absent") || ev.extendedProps?.type === "leave") {
        byDay[dateStr].leave += 1;
      }
    }
    const sorted = Object.entries(byDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([, v]) => v);
    if (sorted.length > 0) return sorted;
    return [
      { day: "01", present: 0, leave: 0 },
      { day: "05", present: 0, leave: 0 },
      { day: "10", present: 0, leave: 0 },
      { day: "15", present: 0, leave: 0 },
    ];
  }, [events]);

  const departmentData = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(employeeMap).forEach((emp: any) => {
      const dept = emp?.department || "General";
      counts[dept] = (counts[dept] || 0) + 1;
    });
    const list = Object.entries(counts)
      .map(([department, headcount]) => ({ department, headcount }))
      .slice(0, 6);
    return list.length > 0 ? list : [{ department: "Unassigned", headcount: 0 }];
  }, [employeeMap]);

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLabel = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* Greeting Card */}
        <div className="xl:col-span-1 bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-semibold  text-slate-400">
              {greeting}
            </p>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-1 truncate">
              {userName}
            </h2>
            <span className="inline-block mt-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
              {role} Workspace
            </span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" />
              {dateLabel}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Live
            </span>
          </div>
        </div>

        {/* KPI 1 */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold  text-slate-500 dark:text-slate-400">
              Online Workforce
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {onlineCount}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeRate}% of tracked staff active
          </p>
        </div>

        {/* KPI 2 */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold  text-slate-500 dark:text-slate-400">
              On-Site (Office)
            </span>
            <div className="p-2 rounded-lg bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {officeCount}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            On-site geo-assigned today
          </p>
        </div>

        {/* KPI 3 */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold  text-slate-500 dark:text-slate-400">
              Remote (WFH)
            </span>
            <div className="p-2 rounded-lg bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400">
              <Laptop className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {wfhCount}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Remote-approved today
          </p>
        </div>

        {/* KPI 4 */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold  text-slate-500 dark:text-slate-400">
              Pending Approvals
            </span>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {pendingApprovalsCount}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <CalendarOff className="w-3.5 h-3.5 text-slate-400" />
            {onLeaveCount} on leave today · {Object.keys(employeeMap).length} total staff
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Workforce Breakdown Donut */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Workforce Breakdown
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time presence & location split
              </p>
            </div>
          </div>
          <div className="h-56 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={hasDistribution ? 3 : 0}
                >
                  {distributionData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={hasDistribution ? DONUT_COLORS[idx % DONUT_COLORS.length] : "#e2e8f0"}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px]  text-slate-400">Total</span>
              <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {totalTracked}
              </span>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-600" />
              Office: <strong className="tabular-nums">{officeCount}</strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-600" />
              WFH: <strong className="tabular-nums">{wfhCount}</strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
              Online: <strong className="tabular-nums">{onlineCount}</strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              Offline: <strong className="tabular-nums">{offlineCount}</strong>
            </div>
          </div>
        </div>

        {/* Attendance Trend Area Chart */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Attendance Trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daily present vs absent/leave logs
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3272AE" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3272AE" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="present"
                  name="Present"
                  stroke="#3272AE"
                  strokeWidth={2}
                  fill="url(#presentFill)"
                />
                <Area
                  type="monotone"
                  dataKey="leave"
                  name="Absent / Leave"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department Headcount Bar Chart */}
        <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Department Headcount
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active employees by department
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="headcount" name="Employees" fill="#1F4E79" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HRDashboardVisuals;
