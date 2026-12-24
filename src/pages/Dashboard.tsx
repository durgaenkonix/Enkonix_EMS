import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useAuthStore } from "../store/authStore";
import { normalizeRole } from "../lib/rbac";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy
} from "firebase/firestore";
import { db } from "../lib/firebase";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { format, addDays, isWithinInterval } from "date-fns";
import {
  Calendar as CalendarIcon,
  Clock,
  Users,
  List,
  LayoutGrid,
  PartyPopper,
  PlusCircle,
  Trash2,
  Brain,
  ChevronUp,
  ChevronDown,
  Sparkles,
  LightbulbIcon,
  Bell,
  TrendingUp,
  AlertTriangle,
  MapPin,
  LogIn,
  LogOut,
  Building2,
  Laptop,
  Wifi,
  WifiOff
} from "lucide-react";
import HRDashboardVisuals from "../components/HRDashboardVisuals";
import TeamsCalendar from "../components/TeamsCalendar";
import { useCalendarInfo } from '../hooks/useCalendarInfo';
import { useNavigate } from "react-router-dom";

// Calendar utility functions
const getMonthDays = (year: any, month: any): string[] => {
  const days: string[] = [];
  const date = new Date(Date.UTC(year, month, 1));
  while (date.getUTCMonth() === month) {
    days.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return days;
};
const isAdmin = (profile: any) => normalizeRole(profile?.role, profile?.email) === "admin";
// Default holiday data for India - no external API calls
const fetchHolidays = async (year: number, month: number) => {
  // Use local holiday data only - no external API calls
  const localHolidays = getLocalHolidayData(year, month);
  
  // Convert to the expected format
  return localHolidays.map(holiday => ({
    date: `${year}-${String(month + 1).padStart(2, '0')}-${String(holiday.day).padStart(2, '0')}`,
    type: "holiday",
    reason: holiday.name,
    description: holiday.description || ''
  }));
};

// Fallback local holiday data for India
const commonHolidays: Record<number, Array<{day: number, name: string, description?: string}>> = { 
  0: [  // January
    { day: 1, name: "New Year's Day", description: "First day of the year in the Gregorian calendar" }, 
    { day: 14, name: "Makar Sankranti / Pongal", description: "Harvest festival celebrating the arrival of spring" }, 
    { day: 26, name: "Republic Day", description: "National holiday celebrating the adoption of the Constitution of India" } 
  ], 
  1: [  // February
    { day: 14, name: "Valentine's Day", description: "Widely recognized day of love and affection" },
    { day: 26, name: "Maha Shivaratri", description: "Hindu festival celebrating Lord Shiva" }
  ], 
  2: [  // March
    { day: 14, name: "Holi", description: "Festival of colors celebrating the arrival of spring" }, 
    { day: 29, name: "Ugadi / Gudi Padwa", description: "New Year festival in Andhra, Telangana, Karnataka, and Maharashtra" } 
  ], 
  3: [  // April
    { day: 10, name: "Ram Navami", description: "Celebrates the birth of Lord Rama" }, 
    { day: 13, name: "Mahavir Jayanti", description: "Birth of Lord Mahavir, 24th Tirthankara of Jainism" },
    { day: 14, name: "Dr. Ambedkar Jayanti", description: "Birth anniversary of Dr. B.R. Ambedkar" }, 
    { day: 18, name: "Good Friday", description: "Christian holiday commemorating the crucifixion of Jesus Christ" } 
  ], 
  4: [  // May
    { day: 1, name: "Labour Day", description: "International Workers' Day" }, 
    { day: 12, name: "Buddha Purnima", description: "Celebrates the birth of Gautama Buddha" } 
  ], 
  5: [  // June
    { day: 6, name: "Bakrid / Eid al-Adha", description: "Festival of sacrifice celebrated by Muslims" }
  ], 
  6: [  // July
    { day: 7, name: "Muharram / Ashura", description: "Islamic day of mourning" },
    { day: 9, name: "Guru Purnima", description: "Day to honor spiritual and academic teachers" }
  ], 
  7: [  // August
    { day: 15, name: "Independence Day", description: "India's independence from British rule" }, 
    { day: 16, name: "Janmashtami", description: "Birth of Lord Krishna" }, 
    { day: 27, name: "Ganesh Chaturthi", description: "Festival celebrating Lord Ganesha" } 
  ], 
  8: [  // September
    { day: 5, name: "Teachers' Day", description: "Honors teachers and their contributions" }, 
    { day: 6, name: "Onam", description: "Harvest festival mainly in Kerala" }, 
    { day: 25, name: "Navratri Begins", description: "Nine-day Hindu festival celebrating Goddess Durga" } 
  ], 
  9: [  // October
  { day: 2, name: "Gandhi Jayanti", description: "Birthday of Mahatma Gandhi" }, 
  { day: 2, name: "Dussehra (Vijayadashami)", description: "Victory of good over evil - Lord Rama vs Ravana" }, 
  { day: 20, name: "Diwali", description: "Festival of lights celebrated across India" }, 
  { day: 21, name: "Govardhan Puja / Balipadyami", description: "Day after Diwali, also known as Annakut in North India" } 
],
 
  10: [  // November
    { day: 1, name: "Kannada Rajyotsava", description: "State formation day of Karnataka" }, 
    { day: 5, name: "Guru Nanak Jayanti", description: "Birth anniversary of Guru Nanak Dev Ji" } 
  ], 
  11: [  // December
    { day: 25, name: "Christmas", description: "Christian holiday celebrating the birth of Jesus Christ" }, 
    { day: 31, name: "New Year's Eve", description: "Celebration marking the end of the year" } 
  ] 
};



interface HolidayData {
  day: number;
  name: string;
  description?: string;
}

const getLocalHolidayData = (year: number, month: number): HolidayData[] => {
  return commonHolidays[month] || [];
}

// AI-powered attendance pattern analysis
const analyzeAttendancePatterns = (attendanceData: any[]) => {
  if (!attendanceData || attendanceData.length === 0) {
    return {
      insights: [],
      recommendations: []
    };
  }
  
  const insights = [];
  const recommendations = [];
  
  // Calculate attendance statistics
  const totalDays = attendanceData.length;
  const presentDays = attendanceData.filter(day => day.status === 'present').length;
  const lateDays = attendanceData.filter(day => day.status === 'late').length;
  const absentDays = attendanceData.filter(day => day.status === 'absent').length;
  const attendanceRate = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;
  
  // Analyze day of week patterns
  const dayOfWeekCounts: { [key: number]: number } = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const dayOfWeekAbsences: { [key: number]: number } = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const dayOfWeekLates: { [key: number]: number } = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  
  attendanceData.forEach(day => {
    const date = new Date(day.date);
    const dayOfWeek = date.getDay();
    dayOfWeekCounts[dayOfWeek]++;
    
    if (day.status === 'absent') {
      dayOfWeekAbsences[dayOfWeek]++;
    } else if (day.status === 'late') {
      dayOfWeekLates[dayOfWeek]++;
    }
  });
  
  // Find the day with highest absence rate
  let maxAbsenceRate = 0;
  let maxAbsenceDay = 0;
  
  for (let i = 0; i < 7; i++) {
    if (dayOfWeekCounts[i] > 0) {
      const absenceRate = (dayOfWeekAbsences[i] / dayOfWeekCounts[i]) * 100;
      if (absenceRate > maxAbsenceRate) {
        maxAbsenceRate = absenceRate;
        maxAbsenceDay = i;
      }
    }
  }
  
  // Generate insights
  if (attendanceRate >= 90) {
    insights.push("Excellent attendance rate of " + attendanceRate.toFixed(1) + "%");
  } else if (attendanceRate >= 80) {
    insights.push("Good attendance rate of " + attendanceRate.toFixed(1) + "%");
  } else if (attendanceRate < 80) {
    insights.push("Below average attendance rate of " + attendanceRate.toFixed(1) + "%");
  }
  
  if (lateDays > totalDays * 0.1) {
    insights.push("Frequent late arrivals detected (" + lateDays + " days)");
  }
  
  if (maxAbsenceRate > 30) {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    insights.push(`Higher absence rate on ${dayNames[maxAbsenceDay]}s (${maxAbsenceRate.toFixed(1)}%)`); 
  }
  
  // Generate recommendations
  if (attendanceRate < 80) {
    recommendations.push("Focus on improving overall attendance");
  }
  
  if (lateDays > totalDays * 0.1) {
    recommendations.push("Consider adjusting your morning routine to arrive on time");
  }
  
  if (maxAbsenceRate > 30) {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    recommendations.push(`Plan ahead for ${dayNames[maxAbsenceDay]}s to improve attendance`); 
  }
  
  return {
    insights,
    recommendations,
    stats: {
      attendanceRate,
      presentDays,
      lateDays,
      absentDays,
      totalDays
    }
  };
};
// AI Insights Component to display attendance analysis
function AIInsightsPanel({ attendanceData, className = "" }: { attendanceData: any[], className?: string }) {
  const [expanded, setExpanded] = useState(false);
  const analysis = useMemo(() => analyzeAttendancePatterns(attendanceData), [attendanceData]);
  
  if (!attendanceData || attendanceData.length === 0) {
    return null;
  }
  
  return (
    <div className={`bg-white dark:bg-slate-800 rounded-xl shadow-md overflow-hidden ${className}`}>
      <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
        <div className="flex items-center">
          <Brain className="h-5 w-5 text-brand-500 mr-2" />
          <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">AI Attendance Insights</h3>
        </div>
        <button 
          onClick={() => setExpanded(!expanded)}
          className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </button>
      </div>
      
      <div className={`transition-all duration-300 ease-in-out overflow-hidden ${expanded ? 'max-h-96' : 'max-h-32'}`}>
        <div className="p-4">
          {/* Stats Summary */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            <div className="bg-brand-50 dark:bg-brand-900/30 p-2 rounded text-center">
              <div className="text-sm text-slate-600 dark:text-slate-400">Attendance</div>
              <div className="text-xl font-bold text-brand-600 dark:text-brand-400">{analysis.stats?.attendanceRate?.toFixed(1) ?? '--'}%</div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/30 p-2 rounded text-center">
              <div className="text-sm text-slate-600 dark:text-slate-400">Present</div>
              <div className="text-xl font-bold text-green-600 dark:text-green-400">{analysis.stats?.presentDays ?? '--'}</div>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/30 p-2 rounded text-center">
              <div className="text-sm text-slate-600 dark:text-slate-400">Late</div>
              <div className="text-xl font-bold text-amber-600 dark:text-amber-400">{analysis.stats?.lateDays ?? '--'}</div>
            </div>
            <div className="bg-red-50 dark:bg-red-900/30 p-2 rounded text-center">
              <div className="text-sm text-slate-600 dark:text-slate-400">Absent</div>
              <div className="text-xl font-bold text-red-600 dark:text-red-400">{analysis.stats?.absentDays ?? '--'}</div>
            </div>
          </div>
          
          {/* Insights */}
          {analysis.insights.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Insights</h4>
              <ul className="space-y-1">
                {analysis.insights.map((insight, index) => (
                  <li key={index} className="flex items-start">
                    <LightbulbIcon className="h-4 w-4 text-amber-500 mr-2 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-slate-600 dark:text-slate-400">{insight}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          
          {/* Recommendations */}
          {analysis.recommendations.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Recommendations</h4>
              <ul className="space-y-1">
                {analysis.recommendations.map((recommendation, index) => (
                  <li key={index} className="flex items-start">
                    <Sparkles className="h-4 w-4 text-brand-500 mr-2 mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-slate-600 dark:text-slate-400">{recommendation}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function HolidayCalendar({
  year,
  month,
  calendarDays,
  onToggleDay,
  loading,
  adminMode,
  externalHolidays,
  customEvents,
}: {
  year: any;
  month: any;
  calendarDays: Record<string, { type: string; reason?: string; description?: string }>;
  onToggleDay?: (date: string, currentType: string | undefined) => void;
  loading: boolean;
  adminMode: boolean;
  externalHolidays?: Record<string, { type: string; reason?: string; description?: string }>;
  customEvents?: any[];
}) {
  const days: string[] = getMonthDays(year, month);
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const weeks: any[] = [[]];
  for (let i = 0; i < firstDay; i++) weeks[0].push("");
  days.forEach((d: string) => {
    if (weeks[weeks.length - 1].length === 7) weeks.push([]);
    weeks[weeks.length - 1].push(d);
  });
  while (weeks[weeks.length - 1].length < 7) weeks[weeks.length - 1].push("");
  const today = new Date().toISOString().slice(0, 10);
  // Use externalHolidays if provided, else calendarDays from Firestore
  const holidays = externalHolidays || calendarDays;
  // Map custom events by date for quick lookup
  const customEventsByDate: Record<string, any[]> = {};
  (customEvents || []).forEach(ev => {
    if (!customEventsByDate[ev.start]) customEventsByDate[ev.start] = [];
    customEventsByDate[ev.start].push(ev);
  });
  
  // AI-powered holiday importance prediction
  const getHolidayImportance = (date: string, info?: { type: string; reason?: string }) => {
    if (!info || info.type !== "holiday") return 0;
    
    // Check if it's a major holiday
    const majorHolidays = ["Diwali", "Christmas", "Independence Day", "Republic Day", "Holi"];
    if (info.reason && majorHolidays.some(h => info.reason?.includes(h))) return 3; // High importance
    
    // Check if it's on a Monday or Friday (long weekend potential)
    const dayOfWeek = new Date(date).getUTCDay();
    if (dayOfWeek === 1 || dayOfWeek === 5) return 2; // Medium importance
    
    return 1; // Standard importance
  };
  
  // AI-powered optimal leave suggestion
  const [optimalLeaveDate, setOptimalLeaveDate] = useState<string | null>(null);
  
  useEffect(() => {
    // Find the best date to take leave (near holidays for long weekends)
    const findOptimalLeaveDate = () => {
      const holidayDates = Object.entries(holidays)
        .filter(([_, info]) => info.type === "holiday")
        .map(([date]) => date);
      
      if (holidayDates.length === 0) return null;
      
      // Check for potential long weekends
      for (const date of holidayDates) {
        const holidayDate = new Date(date);
        const dayOfWeek = holidayDate.getUTCDay();
        
        // If holiday is on Tuesday, suggest Monday
        if (dayOfWeek === 2) {
          const suggestedDate = new Date(holidayDate);
          suggestedDate.setUTCDate(holidayDate.getUTCDate() - 1);
          return suggestedDate.toISOString().slice(0, 10);
        }
        
        // If holiday is on Thursday, suggest Friday
        if (dayOfWeek === 4) {
          const suggestedDate = new Date(holidayDate);
          suggestedDate.setUTCDate(holidayDate.getUTCDate() + 1);
          return suggestedDate.toISOString().slice(0, 10);
        }
      }
      
      return null;
    };
    
    setOptimalLeaveDate(findOptimalLeaveDate());
  }, [holidays]);
  
  return (
    <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
          Holiday & Working Day Schedule — {year}-{String(Number(month) + 1).padStart(2, "0")}
        </h2>
        {optimalLeaveDate && (
          <div className="px-2.5 py-1 bg-brand-50 dark:bg-brand-950/50 border border-brand-200/70 dark:border-brand-800/60 rounded-md text-xs text-brand-700 dark:text-brand-300">
            <span className="font-semibold">Leave Tip:</span> {new Date(optimalLeaveDate).toLocaleDateString()} forms a long weekend
          </div>
        )}
      </div>

      <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
        <div className="sr-only">SMTWTFS</div>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div
            key={d}
            className="py-2 px-3 text-[11px] font-semibold  text-slate-500 dark:text-slate-400 border-r last:border-r-0 border-slate-200 dark:border-slate-800"
          >
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week: any[], wi: number) => (
        <div key={wi} className="grid grid-cols-7 border-b last:border-b-0 border-slate-200 dark:border-slate-800">
          {week.map((date: any, di: number) => {
            if (!date) {
              return (
                <div
                  key={`${wi}-${di}`}
                  className="min-h-[76px] bg-slate-50/50 dark:bg-slate-900/20 border-r last:border-r-0 border-slate-200 dark:border-slate-800"
                />
              );
            }
            const info = holidays[date];
            const isWeekend =
              new Date(date).getUTCDay() === 0 || new Date(date).getUTCDay() === 6;
            let cellBg = "bg-white dark:bg-dark-surface";
            let badgeClass = "";
            let text = "";
            let importance = getHolidayImportance(date, info);

            if (info?.type === "holiday") {
              cellBg = "bg-rose-50/50 dark:bg-rose-950/20";
              badgeClass = "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300";
              text = "Holiday";
            } else if (info?.type === "working") {
              cellBg = "bg-emerald-50/50 dark:bg-emerald-950/20";
              badgeClass = "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300";
              text = "Working";
            } else if (isWeekend) {
              cellBg = "bg-slate-50/70 dark:bg-slate-900/40";
              badgeClass = "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
              text = "Weekend";
            }

            if (date === optimalLeaveDate) {
              badgeClass = "bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300";
              text = "Suggested Leave";
            }

            const isToday = date === today;

            return (
              <div
                key={`${wi}-${di}`}
                className={`relative group border-r last:border-r-0 border-slate-200 dark:border-slate-800 ${cellBg}`}
              >
                <button
                  className={`p-2 min-h-[76px] w-full flex flex-col items-start justify-between text-left ${
                    adminMode ? "hover:bg-slate-100/70 dark:hover:bg-slate-800/60" : ""
                  } transition-colors`}
                  title={info?.description || info?.reason || text}
                  disabled={!adminMode || loading}
                  onClick={() => adminMode && onToggleDay && onToggleDay(date, info?.type)}
                >
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full tabular-nums ${
                      isToday
                        ? "bg-brand-600 text-white"
                        : "text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {Number(String(date).slice(-2))}
                  </span>
                  {text && (
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${badgeClass}`}>
                      {text}
                    </span>
                  )}
                  {info?.reason && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                      {info.reason}
                    </span>
                  )}
                </button>
                
                {/* Holiday tooltip with more details */}
                {info?.type === "holiday" && info.description && (
                  <div className="absolute z-10 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity duration-300 bottom-full left-1/2 transform -translate-x-1/2 w-48 bg-white dark:bg-slate-800 p-2 rounded shadow-sm text-xs mb-2">
                    <div className="font-bold text-brand-600 dark:text-brand-300">{info.reason}</div>
                    <div className="mt-1 text-slate-600 dark:text-slate-300">{info.description}</div>
                  </div>
                )}
                
                {/* Show custom events as dots or icons below the date */}
                {customEventsByDate[date] && (
                  <div className="flex flex-wrap justify-center gap-1 mt-0.5">
                    {customEventsByDate[date].map((ev, idx) => {
                      let icon = '', bg = 'bg-brand-400', ring = 'ring-brand-300';
                      if (ev.extendedProps.customType === 'Meeting') { icon = ''; bg = 'bg-brand-400'; ring = 'ring-brand-300'; }
                      if (ev.extendedProps.customType === 'Deadline') { icon = ''; bg = 'bg-amber-400'; ring = 'ring-amber-300'; }
                      if (ev.extendedProps.customType === 'Announcement') { icon = ''; bg = 'bg-brand-400'; ring = 'ring-brand-300'; }
                      return (
                        <span
                          key={ev.id}
                          className={`inline-block w-6 h-6 md:w-7 md:h-7 rounded-full text-[15px] flex items-center justify-center ${bg} shadow ring-2 ${ring} cursor-pointer hover:scale-110 transition-transform duration-200`}
                          title={ev.title}
                        >
                          {icon}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
const AdminAttendanceCalendar = () => {
  const { user, userData } = useAuthStore();
  const currentRole = normalizeRole(userData?.role, user?.email);
  const isAdminOrManager = currentRole === 'admin';
  const currentUserEmail = userData?.email || '';
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("calendar");
  const [activeUsers, setActiveUsers] = useState<any[]>([]);
  const [offlineUsers, setOfflineUsers] = useState<any[]>([]);
  const [wfhUsers, setWfhUsers] = useState<any[]>([]);
  const [officeUsers, setOfficeUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<string[]>(["All"]);
  const [selectedDepartment, setSelectedDepartment] = useState<string>("All");
  const [employeeMap, setEmployeeMap] = useState<Record<string, any>>({});
  // Calendar state
  const [calendarDays, setCalendarDays] = useState<Record<string, { type: string; reason?: string }>>({});
  const [calendarLoading, setCalendarLoading] = useState(false);
  interface HolidayEvent {
    date: Date;
    name: string;
    description: string;
    type?: string;
    reason?: string;
  }

  const [upcomingEvents, setUpcomingEvents] = useState<HolidayEvent[]>([]);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getUTCMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getUTCFullYear());
  const [calendarRefresh, setCalendarRefresh] = useState(0);
  // Attendance anomaly state
  const [attendanceAlerts, setAttendanceAlerts] = useState<any[]>([]);
  const [burnoutAlerts, setBurnoutAlerts] = useState<any[]>([]);

  // Add event modal state
  const [showEventModal, setShowEventModal] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    date: new Date().toISOString().slice(0, 10),
    type: "Meeting",
    logoUrl: "",
  });
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);
  const [customEvents, setCustomEvents] = useState<any[]>([]);
  const [highlightAllEvents, setHighlightAllEvents] = useState<any[]>([]);
  const [todaysBirthdays, setTodaysBirthdays] = useState<any[]>([]);

  // In the Dashboard component, add state for the add event modal
  const [addEventDate, setAddEventDate] = useState<string | null>(null);
  const [addEventType, setAddEventType] = useState('event');
  const [addEventTitle, setAddEventTitle] = useState('');
  const [addEventReason, setAddEventReason] = useState('');
  const [addEventLoading, setAddEventLoading] = useState(false);

  // Add this useMemo to define activeUsersByDate
  const activeUsersByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    events.forEach(ev => {
      if (!ev.extendedProps || !ev.extendedProps.name || !ev.start) return;
      const dateObj = new Date(ev.start);
      const date = format(dateObj, 'yyyy-MM-dd');
      // Skip Sundays (0 = Sunday) and holidays
      if (dateObj.getDay() === 0) return;
      if (calendarDays[date]?.type === 'holiday') return;
      if (!map[date]) map[date] = [];
      if (ev.extendedProps.status?.toLowerCase() === 'present') map[date].push(ev.extendedProps);
    });
    return map;
  }, [events, calendarDays]);

  useEffect(() => {
    if (!user) return;
    const fetchEmployees = async () => {
      try {
        const q = isAdmin(userData)
          ? collection(db, "employees")
          : query(collection(db, "employees"), where("email", "==", user.email || ""));
        const employeeSnapshot = await getDocs(q);
        const empMap: Record<string, any> = {};
        employeeSnapshot.forEach((doc) => {
          empMap[doc.id] = { id: doc.id, ...doc.data() };
        });
        setEmployeeMap(empMap);
      } catch (err) {
        console.error("Failed to fetch employees:", err);
      }
    };
    fetchEmployees();
  }, [user, userData]);

  useEffect(() => {
    // Birthday check from ManageEmployes.tsx
    const today = new Date();
    const todayStr = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const birthdayEmps = Object.values(employeeMap).filter(emp => {
      if (!emp.dob) return false;
      const [_year, month, day] = emp.dob.split('-');
      return `${month}-${day}` === todayStr;
    });
    setTodaysBirthdays(birthdayEmps);
  }, [employeeMap]);

  useEffect(() => {
      if (Object.keys(employeeMap).length === 0) return;
    // Real-time listener for active users
    const unsubscribe = onSnapshot(collection(db, "activeUsers"), (snapshot) => {
      const allActive = snapshot.docs.map((doc) => {
          const userData = doc.data();
          const employee = employeeMap[userData.uid];
        // Prefer loginTime, fallback to login
        let loginRaw = userData.loginTime || userData.login;
        let login = loginRaw;
        if (loginRaw && typeof loginRaw === "object" && loginRaw.seconds) {
          login = new Date(loginRaw.seconds * 1000).toLocaleString();
        } else if (loginRaw && typeof loginRaw === "string") {
          const d = new Date(loginRaw);
          login = isNaN(d.getTime()) ? loginRaw : d.toLocaleString();
        }
        // Do NOT use employee.status for active/offline logic
        return { ...employee, ...userData, login };
      });
      const activeUIDs = allActive.map((u) => u.uid);
      const allEmployees = Object.values(employeeMap);
      // Only use presence in activeUsers for active, absence for offline
      const offline = allEmployees.filter((emp) => !activeUIDs.includes(emp.id));
      setActiveUsers(allActive);
      setOfflineUsers(offline);
    });
    return () => unsubscribe();
  }, [employeeMap, calendarRefresh]);

  const fetchWFHAssignments = async () => {
    if (Object.keys(employeeMap).length === 0) return;
    const todayStr = new Date().toISOString().split("T")[0];
    const allEmployees: any[] = Object.values(employeeMap);

    const wfhList: any[] = [];
    const officeList: any[] = [];

    await Promise.all(
      allEmployees.map(async (emp) => {
        try {
          const assignmentRef = doc(
            db,
            "geoAssignments",
            emp.id,
            "dates",
            todayStr
          );
          const assignmentSnap = await getDoc(assignmentRef);

          if (assignmentSnap.exists()) {
            const data = assignmentSnap.data();
            const isWFH =
              data.workFromHome === true || data.workFromHome === "true";
            const isOffice =
              data.workFromHome === false || data.workFromHome === "false";

            if (isWFH) wfhList.push(emp);
            else if (isOffice) officeList.push(emp);
          }
        } catch (err) {
          console.error(`Error fetching geoAssignment for ${emp.name}:`, err);
        }
      })
    );

    setWfhUsers(wfhList);
    setOfficeUsers(officeList);
  };

  useEffect(() => {
    fetchWFHAssignments();
  }, [employeeMap]);

  // Load customEvents independently so adding an event always updates calendar even if employeeMap is empty
  useEffect(() => {
    const fetchCustomEvents = async () => {
      try {
        const customEventsSnap = await getDocs(collection(db, "customEvents"));
        const customEventsArr = customEventsSnap.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            title: data.title,
            start: data.date,
            allDay: true,
            extendedProps: {
              type: "custom",
              customType: data.type,
              title: data.title,
              logoUrl: data.logoUrl,
            },
          };
        });
        setCustomEvents(customEventsArr);
      } catch (err) {
        console.error("Error fetching custom events:", err);
      }
    };
    fetchCustomEvents();
  }, [calendarRefresh]);

  useEffect(() => {
    const fetchAllAttendanceSummaries = async () => {
      if (Object.keys(employeeMap).length === 0) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
      const summaryQuery = isAdmin(userData)
        ? collection(db, "attendanceSummary")
        : query(collection(db, "attendanceSummary"), where("userId", "==", user?.uid || ""));
      const snapshot = await getDocs(summaryQuery);
      const attendanceEvents: any[] = [];
      const deptSet = new Set<string>();

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.department) {
          deptSet.add(data.department);
        }
        const userId = data.userId;
        const employee = employeeMap[userId];
        const {
          name,
          department,
          dailyHours = {},
          countedDates = [],
        } = data;

        countedDates.forEach((date: string) => {
          const hours = dailyHours[date] || "0h 0m 0s";
          const hoursNum = parseFloat(hours.split("h")[0]) || 0;
          const status = hoursNum >= 4.5 ? "Present" : "Leave";

          attendanceEvents.push({
            id: `${userId}_${date}`,
            title: employee?.name || name,
            start: date,
            allDay: true,
            extendedProps: {
              date,
              hours,
              status,
              name: employee?.name || name,
              email: employee?.email || currentUserEmail,
              department,
              profileImageUrl: employee?.profileImageUrl,
            },
          });
        });
      });

      const birthdayEvents: any[] = [];
      const year = calendarYear;
      const month = calendarMonth;

      Object.values(employeeMap).forEach((employee: any) => {
        if (employee.dob) {
            const dob = new Date(employee.dob + 'T00:00:00Z');
            if (dob.getUTCMonth() === month) {
                const birthdayDate = new Date(Date.UTC(year, month, dob.getUTCDate()));
                birthdayEvents.push({
                    id: `birthday_${employee.id}_${year}`,
                    title: `${employee.name}'s Birthday`,
                    start: birthdayDate.toISOString().slice(0, 10),
                    allDay: true,
                    extendedProps: {
                        type: 'birthday',
                        name: employee.name,
                        userId: employee.id,
                        profileImageUrl: employee.profileImageUrl,
                    },
                });
            }
        }
      });

      const customEventsSnap = await getDocs(collection(db, "customEvents"));
      const customEventsArr = customEventsSnap.docs.map(doc => {
          const data = doc.data();
          return {
              id: doc.id,
              title: data.title,
              start: data.date,
              allDay: true,
              extendedProps: {
                  type: 'custom',
                  customType: data.type,
                  title: data.title,
                  logoUrl: data.logoUrl,
              }
          }
      });
      setCustomEvents(customEventsArr);

      setEvents([...attendanceEvents, ...birthdayEvents, ...customEventsArr]);
      setDepartments(["All", ...Array.from(deptSet).sort()]);
      } catch (err) {
        console.error("Error fetching attendance summaries:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAllAttendanceSummaries();
  }, [employeeMap, calendarMonth, calendarYear, calendarRefresh]);

  useEffect(() => {
    const getHighlights = async () => {
      if (Object.keys(employeeMap).length === 0) return;

      const all: any[] = [];
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const end = new Date(today);
      end.setUTCDate(today.getUTCDate() + 30);

      // 1. Birthdays - Rewritten for robustness
      Object.values(employeeMap).forEach((employee: any) => {
        if (employee.dob && /^\d{4}-\d{2}-\d{2}$/.test(employee.dob)) {
          const [_dobYear, dobMonth, dobDay] = employee.dob.split('-').map(Number);
          
          let upcomingBirthday = new Date(Date.UTC(today.getUTCFullYear(), dobMonth - 1, dobDay));

          // If this year's birthday has already passed today, check for next year's.
          if (upcomingBirthday.getTime() < today.getTime()) {
            upcomingBirthday.setUTCFullYear(today.getUTCFullYear() + 1);
          }

          // Check if the upcoming birthday is within the 30-day window from today.
          if (upcomingBirthday.getTime() >= today.getTime() && upcomingBirthday.getTime() <= end.getTime()) {
            all.push({
              id: `bday-${employee.id}-${upcomingBirthday.getUTCFullYear()}`,
              date: upcomingBirthday.toISOString().slice(0, 10),
              name: employee.name,
              profileImageUrl: employee.profileImageUrl,
              type: 'birthday',
            });
          }
        }
      });

      // 2. Custom Events
      customEvents.forEach(ev => {
        const eventDate = new Date(ev.start + "T00:00:00Z");
        if (eventDate >= today && eventDate <= end) {
          all.push({
            id: ev.id,
            date: ev.start,
            title: ev.title,
            type: 'custom',
            customType: ev.extendedProps.customType,
            logoUrl: ev.extendedProps.logoUrl,
          });
        }
      });

      // 3. Holidays
      try {
        const currentYear = today.getUTCFullYear();
        const nextYear = currentYear + 1;
        const currentMonthHolidays = await fetchHolidays(currentYear, today.getUTCMonth());
        
        const nextMonthDate = new Date(today);
        nextMonthDate.setMonth(today.getMonth() + 1);
        const nextMonthHolidays = await fetchHolidays(nextMonthDate.getFullYear(), nextMonthDate.getMonth());
        
        let holidaysForNextYear: any[] = [];
        if (today.getUTCMonth() === 11) { // If it's December, also fetch for January next year
          holidaysForNextYear = await fetchHolidays(nextYear, 0);
        }

        const uniqueHolidays = [...currentMonthHolidays, ...nextMonthHolidays, ...holidaysForNextYear].filter(
          (h, index, self) => index === self.findIndex(t => t.date === h.date)
        );

        uniqueHolidays.forEach(h => {
          const holidayDate = new Date(h.date + "T00:00:00Z");
          if (holidayDate >= today && holidayDate <= end) {
            all.push({ id: `holiday-${h.date}`, date: h.date, reason: h.reason, type: 'holiday' });
          }
        });
      } catch (error) {
          console.error("Could not fetch holidays for highlights:", error);
      }

      all.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      setHighlightAllEvents(all);
    };

    getHighlights();
  }, [employeeMap, customEvents, calendarRefresh]);

  // Fetch upcoming events for the next 30 days
  const fetchUpcomingEvents = useCallback(async () => {
    try {
      const today = new Date();
      const next30Days = new Date(today);
      next30Days.setDate(today.getDate() + 30);
      // Get all holidays for the current and next month
      const currentMonth = today.getMonth();
      const nextMonthDate = new Date(today);
      nextMonthDate.setMonth(today.getMonth() + 1);
      const nextMonth = nextMonthDate.getMonth();
      let events: HolidayEvent[] = [];
      // Add holidays from both months
      [currentMonth, nextMonth].forEach(month => {
        const holidays = getLocalHolidayData(today.getFullYear(), month);
        holidays.forEach(holiday => {
          const eventDate = new Date(today.getFullYear(), month, holiday.day);
          if (isWithinInterval(eventDate, { start: today, end: next30Days })) {
            events.push({
              name: holiday.name,
              description: holiday.description || 'Company holiday',
              date: eventDate,
              type: 'holiday',
              reason: holiday.description
            });
          }
        });
      });
      // Sort events by date
      events.sort((a, b) => a.date.getTime() - b.date.getTime());
      setUpcomingEvents(events);
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  }, []);

  // Fetch data on component mount
  useEffect(() => {
    fetchUpcomingEvents();
    setCalendarLoading(true);
    const fetchCalendar = async () => {
      setCalendarLoading(true);
      const start = new Date(Date.UTC(calendarYear, calendarMonth, 1)).toISOString().slice(0, 10);
      const endDate = new Date(Date.UTC(calendarYear, Number(calendarMonth) + 1, 0)).toISOString().slice(0, 10);
      const qSnap = await getDocs(collection(db, "calendarDays"));
      const days: Record<string, { type: string; reason?: string }> = {};
      qSnap.forEach((doc) => {
        const data = doc.data();
        if (data.date >= start && data.date <= endDate) {
          days[data.date] = { type: data.type, reason: data.reason };
        }
      });
      setCalendarDays(days);
      setCalendarLoading(false);
    };
    fetchCalendar();
  }, [calendarMonth, calendarYear, calendarRefresh]);

  // Attendance Anomaly Detection
  useEffect(() => {
    if (!user) return;
    const detectAnomalies = async () => {
      try {
        const year = calendarYear;
        const month = calendarMonth;
        const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
        const summaryQuery = isAdmin(userData)
          ? collection(db, "attendanceSummary")
          : query(collection(db, "attendanceSummary"), where("userId", "==", user.uid));
        const summarySnap = await getDocs(summaryQuery);
      const alerts: any[] = [];
      for (const docSnap of summarySnap.docs) {
        const data = docSnap.data();
        if (!data.userId || !data.dailyHours || !data.countedDates) continue;
        for (const date of data.countedDates) {
          if (!date.startsWith(monthKey)) continue;
          const hoursStr = data.dailyHours[date] || "0h 0m 0s";
          const [h, m] = hoursStr.split(/[hm ]+/).filter(Boolean).map(Number);
          const totalHrs = h + m / 60;
          if (totalHrs === 0) {
            alerts.push({
              name: data.name,
              date,
              type: "Missed Day",
              message: `No login on ${date}`,
            });
          } else if (totalHrs < 4.5) {
            alerts.push({
              name: data.name,
              date,
              type: "Short Day",
              message: `Worked only ${hoursStr} on ${date}`,
            });
          } else if (totalHrs < 9) {
            alerts.push({
              name: data.name,
              date,
              type: "Half Day",
              message: `Worked only ${hoursStr} on ${date}`,
            });
          }
        }
      }
      setAttendanceAlerts(alerts);
      } catch (err) {
        console.error("Failed to detect attendance anomalies:", err);
      }
    };
    detectAnomalies();
  }, [calendarMonth, calendarYear, calendarRefresh, user, userData]);

  // Burnout Risk Detection
  useEffect(() => {
    if (!user) return;
    const detectBurnoutRisk = async () => {
      try {
        const year = calendarYear;
        const month = calendarMonth;
        const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;

        const summaryQuery = isAdmin(userData)
          ? collection(db, "attendanceSummary")
          : query(collection(db, "attendanceSummary"), where("userId", "==", user.uid));
        const summarySnap = await getDocs(summaryQuery);
      const alerts: any[] = [];

      for (const docSnap of summarySnap.docs) {
        const data = docSnap.data();
        if (!data.userId || !data.dailyHours || !data.countedDates) continue;

        const monthDates = data.countedDates.filter((d: string) => d.startsWith(monthKey));
        if (monthDates.length === 0) continue;

        let totalHours = 0;
        let workingDays = 0;
        let nonStandardWorkDays = 0;

        for (const date of monthDates) {
          const hoursStr = data.dailyHours[date] || "0h 0m 0s";
          const [h, m] = hoursStr.split(/[hm ]+/).filter(Boolean).map(Number);
          const dailyTotalHrs = h + (m / 60);
          totalHours += dailyTotalHrs;
          if (dailyTotalHrs > 0) {
            workingDays++;
          }

          // Check if it's a weekend or holiday
          const dayInfo = calendarDays[date];
          const dayOfWeek = new Date(date).getUTCDay();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const isHoliday = dayInfo?.type === 'holiday';

          if ((isWeekend && !dayInfo) || (isWeekend && dayInfo?.type !== 'working')) {
              if(dailyTotalHrs > 0) nonStandardWorkDays++;
          } else if (isHoliday) {
              if(dailyTotalHrs > 0) nonStandardWorkDays++;
          }
        }

        const avgHours = workingDays > 0 ? totalHours / workingDays : 0;

        if (avgHours > 10) {
          alerts.push({
            name: data.name,
            type: "High Average Hours",
            message: `Averaging ${avgHours.toFixed(1)} hours/day.`,
          });
        }
        
        if (nonStandardWorkDays > 2) {
            alerts.push({
                name: data.name,
                type: "Working Off-Hours",
                message: `Worked on ${nonStandardWorkDays} weekends/holidays.`
            })
        }
      }
      setBurnoutAlerts(alerts);
      } catch (err) {
        console.error("Failed to detect burnout risk:", err);
      }
    };

    if(!calendarLoading) {
        detectBurnoutRisk();
    }
  }, [calendarMonth, calendarYear, calendarDays, calendarLoading, user, userData]);

  const renderEventContent = (eventInfo: any) => {
    const { profileImageUrl, name, status, type, customType, title, logoUrl } = eventInfo.event.extendedProps;
    const s = status ? status.toLowerCase() : '';

    if (type === 'custom') {
      if (logoUrl) {
        return (
          <div title={title} className="w-full h-full">
            <img src={logoUrl} alt={title} className="w-full h-full object-cover rounded-md" />
          </div>
        );
      }
        const icon = customType === 'Meeting' ? '' : customType === 'Deadline' ? '' : customType === 'Announcement' ? '' : '';
        const bgColor = customType === 'Meeting' ? 'bg-brand-100' : customType === 'Deadline' ? 'bg-amber-100' : customType === 'Announcement' ? 'bg-brand-100' : 'bg-brand-100';
        const textColor = customType === 'Meeting' ? 'text-brand-800' : customType === 'Deadline' ? 'text-amber-800' : customType === 'Announcement' ? 'text-brand-800' : 'text-brand-800';
        return (
             <div title={title} className={`flex items-center gap-1.5 w-full h-full p-1 ${bgColor} border rounded-md`}>
                <span className="text-sm">{icon}</span>
                <span className={`font-semibold text-xs ${textColor} truncate hidden sm:inline`}>{title}</span>
            </div>
        )
    }

    if (type === 'birthday') {
        return (
          <div className="flip-card w-full h-full">
            <div className="flip-card-inner">
              <div className="flip-card-front flex items-center justify-center bg-brand-100 border border-brand-200 rounded-md">
                <PartyPopper className="h-5 w-5 text-brand-600" />
              </div>
              <div className="flip-card-back bg-white dark:bg-dark-surface text-white p-1">
                <img
                  src={profileImageUrl || '/public/logo.jpg'}
                  alt={name}
                  className="w-8 h-8 rounded-full object-cover border-2 border-white shadow-md mx-auto"
                />
                <div className="text-xs font-bold mt-1 truncate">{name}</div>
              </div>
            </div>
          </div>
        );
    }

    const content = profileImageUrl ? (
        <img
            src={profileImageUrl}
            alt={name}
            className={`w-6 h-6 object-cover rounded-full ring-2 ${s === 'present' ? 'ring-green-500' : 'ring-red-500'}`}
        />
    ) : (
        <div
            className={`w-6 h-6 rounded-full flex items-center justify-center ${s === 'present' ? 'bg-green-500' : 'bg-red-500'}`}
        >
            <span className="text-white font-bold text-xs">{name ? name.charAt(0).toUpperCase() : '?'}</span>
        </div>
    );

    return (
        <div title={name} className="flex items-center justify-center w-full h-full">
            {content}
        </div>
    );
  };


  // Admin: toggle day type
  const handleToggleDay = async (date: string, currentType: string | undefined) => {
    if (!isAdminOrManager) return;
    let newType = currentType === "holiday" ? "working" : "holiday";
    let reason = prompt(`Set reason for ${newType} on ${date}:`, calendarDays[date]?.reason || "");
    if (reason === null) return;
    setCalendarLoading(true);
    const ref = doc(db, "calendarDays", date);
    await setDoc(ref, { date, type: newType, reason });
    setCalendarDays((prev) => ({ ...prev, [date]: { type: newType, reason } }));
    setCalendarLoading(false);
    setCalendarRefresh((r) => r + 1);
  };

  const handleEventClick = (info: any) => {
    setSelectedEvent(info.event.toPlainObject());
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "present":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "leave":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      default:
        return "bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200";
    }
  };

  // Month/year selector
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  // For demo: allow passing a dict of holidays (replace with your dict)
  const [externalHolidays, setExternalHolidays] = useState<Record<string, { type: string; reason?: string }> | undefined>(undefined);
  // Example: setExternalHolidays({"2024-07-04": {type: "holiday", reason: "Independence Day"}});

  // Filter events by selected department
  const filteredEvents = React.useMemo(() => {
    if (selectedDepartment === "All") return events;
    return events.filter(event => event.extendedProps && event.extendedProps.department === selectedDepartment);
  }, [events, selectedDepartment]);

  // Only show attendance and birthday events in the main calendar
  const calendarEvents = React.useMemo(() => {
    return events.filter(ev =>
      (ev.extendedProps?.type === undefined || ev.extendedProps?.type === 'birthday')
    );
  }, [events]);

  const handleAddNewEvent = async () => {
    if (!newEvent.title || !newEvent.date) {
      alert("Title and Date are required for the event.");
      return;
    }
    setIsSubmittingEvent(true);
    try {
      await setDoc(doc(db, "customEvents", `${newEvent.date}_${newEvent.title}`), {
        title: newEvent.title,
        date: newEvent.date,
        type: newEvent.type,
        logoUrl: newEvent.logoUrl,
        createdAt: new Date().toISOString(),
      });
      setShowEventModal(false);
      setNewEvent({ title: "", date: new Date().toISOString().slice(0, 10), type: "Meeting", logoUrl: "" });
      setCalendarRefresh((r) => r + 1);
    } catch (err) {
      console.error("Error adding new event:", err);
      alert("Failed to add new event.");
    } finally {
      setIsSubmittingEvent(false);
    }
  };

  // Delete custom event
  const handleDeleteEvent = async (eventId: string) => {
    if (!window.confirm("Are you sure you want to delete this event?")) return;
    try {
      await deleteDoc(doc(db, "customEvents", eventId));
      // Update state locally for instant UI feedback
      setCustomEvents(prev => prev.filter(ev => ev.id !== eventId));
      setEvents(prev => prev.filter(ev => ev.id !== eventId));
    } catch (err) {
      console.error("Error deleting event:", err);
      alert("Failed to delete event.");
    }
  };

  // AttractiveCalendar component
  function AttractiveCalendar({
    year,
    month,
    activeUsersByDate,
    holidays,
    customEvents,
    onPrevMonth,
    onNextMonth,
    adminMode,
    onAddEvent,
    events,
  }: {
    year: number;
    month: number;
    activeUsersByDate: Record<string, any[]>;
    holidays: Record<string, { type: string; reason?: string }>;
    customEvents: any[];
    onPrevMonth: () => void;
    onNextMonth: () => void;
    adminMode: boolean;
    onAddEvent: (date: string) => void;
    events: any[];
  }) {
    const days: string[] = getMonthDays(year, month);
    const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const weeks: any[] = [[]];
    for (let i = 0; i < firstDay; i++) weeks[0].push("");
    days.forEach((d: string) => {
      if (weeks[weeks.length - 1].length === 7) weeks.push([]);
      weeks[weeks.length - 1].push(d);
    });
    while (weeks[weeks.length - 1].length < 7) weeks[weeks.length - 1].push("");
    const today = new Date().toISOString().slice(0, 10);
    // Map custom events by date for quick lookup
    const customEventsByDate: Record<string, any[]> = {};
    (customEvents || []).forEach(ev => {
      if (!customEventsByDate[ev.start]) customEventsByDate[ev.start] = [];
      customEventsByDate[ev.start].push(ev);
    });
    return (
      <div className="bg-white dark:bg-dark-surface rounded-xl shadow p-2 sm:p-4 w-full max-w-6xl mx-auto overflow-x-auto">
        <div className="flex justify-between items-center mb-2">
          <button onClick={onPrevMonth} className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600">Prev</button>
          <h2 className="text-lg font-bold text-brand-700 dark:text-brand-300">
            {months[month]} {year}
          </h2>
          <button onClick={onNextMonth} className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600">Next</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-xs font-semibold text-center mb-1">
          {"SMTWTFS".split("").map((d: string, i: number) => (
            <div key={`${d}-${i}`}>{d}</div>
          ))}
      </div>
        {weeks.map((week: any[], wi: number) => (
          <div key={wi} className="grid grid-cols-7 gap-1 mb-1 min-h-[90px] sm:min-h-[110px] md:min-h-[120px]">
            {week.map((date: any, di: number) => {
              if (!date) return <div key={`${wi}-${di}`} />;
              const info = holidays[date];
              const isWeekend = new Date(date).getUTCDay() === 0 || new Date(date).getUTCDay() === 6;
              let bg = "";
              if (date === today) bg = "ring-2 ring-brand-500";
              else if (info?.type === "holiday") bg = "bg-white dark:bg-dark-surface";
              else if (isWeekend) bg = "bg-white dark:bg-dark-surface";
              else bg = "bg-white dark:bg-slate-800";
    return (
                <div key={`${wi}-${di}`} className={`relative group transition-all duration-200 rounded-lg shadow-sm p-1 h-20 sm:h-24 flex flex-col items-center justify-start ${bg} `}>
                  <span className="font-bold text-base md:text-lg lg:text-xl mb-1">{Number(String(date).slice(-2))}</span>
                  {/* Active users avatars or count */}
                  {activeUsersByDate[date] && activeUsersByDate[date].length > 0 ? (
                    <div className="flex flex-wrap justify-center gap-1 mb-1">
                      {activeUsersByDate[date].slice(0, 3).map((user, idx) => (
                        user.profileImageUrl ? (
                          <img
                            key={idx}
                            src={user.profileImageUrl}
                            alt={user.name}
                            className="w-6 h-6 rounded-full object-cover border-2 border-white shadow"
                            title={user.name}
                          />
                        ) : (
                          <span key={idx} className="w-6 h-6 rounded-full bg-brand-400 flex items-center justify-center text-white text-xs font-bold shadow" title={user.name}>{user.name ? user.name.charAt(0) : '?'}</span>
                        )
                      ))}
                      {activeUsersByDate[date].length > 3 && (
                        <span className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center text-xs font-bold shadow">+{activeUsersByDate[date].length - 3}</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400 mb-1">No active</span>
                  )}
                  {/* Holiday/event icons */}
                  <div className="flex flex-wrap gap-1 justify-center">
                    {info?.type === "holiday" && (
                      <span title={info.reason} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                        Holiday
                      </span>
                    )}
                    {customEventsByDate[date] && customEventsByDate[date].map((ev, idx) => {
                      let icon = '';
                      if (ev.extendedProps?.customType === 'Meeting') icon = '';
                      if (ev.extendedProps?.customType === 'Deadline') icon = '';
                      if (ev.extendedProps?.customType === 'Announcement') icon = '';
                      return <span key={idx} title={ev.title} className="text-lg">{icon}</span>;
                    })}
                </div>
                  {/* Add event button for admin */}
                  {adminMode && (
                <button
                      className="absolute top-1 right-1 p-1 rounded bg-brand-200 hover:bg-brand-400 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() => onAddEvent(date)}
                      disabled={new Date(date) < new Date(new Date().toISOString().slice(0, 10))}
                      title={new Date(date) < new Date(new Date().toISOString().slice(0, 10)) ? 'Cannot add to past days' : 'Add event/holiday'}
                    >
                      +
                  </button>
                )}
                  {/* Tooltip/modal for details */}
                  {/* You can add a modal or tooltip here for more details on click */}
              </div>
              );
            })}
            </div>
        ))}
      </div>
    );
  }

  // National holidays are managed via Firestore calendarDays rather than seeding 2025 lunar dates on mount

  // 1. Ensure openAddEventModal is defined in Dashboard and passed to AttractiveCalendar
  function openAddEventModal(date: string) {
    if (!isAdminOrManager) return;
    setAddEventDate(date);
    setAddEventType('event');
    setAddEventTitle('');
    setAddEventReason('');
  }

  async function handleAddEventSubmit() {
    setAddEventLoading(true);
    try {
      if (addEventDate && new Date(addEventDate) < new Date(new Date().toISOString().slice(0, 10))) {
        setAddEventDate(null);
        setAddEventLoading(false);
        return;
      }
      if (addEventType === 'holiday' || addEventType === 'working') {
        await setDoc(doc(db, 'calendarDays', addEventDate!), {
          date: addEventDate,
          type: addEventType === 'holiday' ? 'holiday' : 'working',
          reason: addEventTitle,
          description: addEventReason,
        });
    } else {
        await setDoc(doc(db, 'customEvents', `${addEventDate}_${addEventTitle}`), {
          title: addEventTitle,
          date: addEventDate,
          type: 'custom',
          customType: 'Event',
          reason: addEventReason,
          createdAt: new Date().toISOString(),
        });
      }
      setAddEventDate(null);
      setCalendarRefresh(r => r + 1);
    } finally {
      setAddEventLoading(false);
    }
  }

  // --- Attendance-based Online/Offline Users ---
  const [attendanceUsers, setAttendanceUsers] = useState<{ online: { id: string; name: string; wfh: boolean }[]; offline: { id: string; name: string; wfh: boolean }[] }>({ online: [], offline: [] });

  useEffect(() => {
    if (!user || !isAdmin(userData)) return;
    const fetchAttendanceStatus = async () => {
      try {
        const employeeSnap = await getDocs(collection(db, "employees"));
      const employeeData = employeeSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      const attendanceSnap = await getDocs(collection(db, "attendance"));
      const todayStr = new Date().toISOString().split("T")[0];
      const wfhStatus: Record<string, boolean> = {};
      // Fetch WFH status for each user for today
      for (const emp of employeeData) {
        try {
          const assignmentSnap = await getDocs(collection(db, `geoAssignments/${emp.id}/dates`));
          assignmentSnap.forEach((doc) => {
            if (doc.id === todayStr) {
              const data = doc.data();
              wfhStatus[emp.id] = data.workFromHome === true || data.workFromHome === "true";
            }
          });
        } catch {}
      }
      const online: { id: string; name: string; wfh: boolean }[] = [];
      const offline: { id: string; name: string; wfh: boolean }[] = [];
      for (const emp of employeeData) {
        // Find all sessions for this employee
        const sessions: { login: string; logout: string }[] = [];
        attendanceSnap.docs.forEach((att) => {
          const data = att.data();
          if (data.userId === emp.id && Array.isArray(data.sessions)) {
            data.sessions.forEach((s: any) => {
              sessions.push({ login: s.login, logout: s.logout });
            });
          }
        });
        // Find the latest session (by login time)
        let latestSession = null;
        if (sessions.length > 0) {
          latestSession = sessions.reduce((a, b) => {
            return new Date(a.login) > new Date(b.login) ? a : b;
          });
        }
        const wfh = wfhStatus[emp.id] || false;
        if (latestSession) {
          if (latestSession.login && !latestSession.logout) {
            online.push({ id: emp.id, name: emp.name, wfh });
          } else if (latestSession.logout) {
            offline.push({ id: emp.id, name: emp.name, wfh });
          }
        } else {
          offline.push({ id: emp.id, name: emp.name, wfh });
        }
      }
      setAttendanceUsers({ online, offline });
      } catch (err) {
        console.error("Failed to fetch attendance status:", err);
      }
    };
    fetchAttendanceStatus();
  }, [calendarRefresh, user, userData]);

  useEffect(() => {
    if (isAdmin(userData) && attendanceUsers.online.length > 0) {
      // Write the list to Firestore (overwrite each time)
      setDoc(doc(db, "onlineUsers", "current"), {
        users: attendanceUsers.online.map(u => u.name),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }
  }, [attendanceUsers.online, userData]);

  // Filter user lists by selected department for all user panels
  const filteredWfhUsers = React.useMemo(() => {
    if (selectedDepartment === "All") return wfhUsers;
    return wfhUsers.filter(user => user.department === selectedDepartment);
  }, [wfhUsers, selectedDepartment]);
  const filteredOfficeUsers = React.useMemo(() => {
    if (selectedDepartment === "All") return officeUsers;
    return officeUsers.filter(user => user.department === selectedDepartment);
  }, [officeUsers, selectedDepartment]);
  const filteredOnlineUsers = React.useMemo(() => {
    // Attendance users don't have department property, so return all
    return attendanceUsers.online;
  }, [attendanceUsers.online]);
  const filteredOfflineUsers = React.useMemo(() => {
    // Attendance users don't have department property, so return all
    return attendanceUsers.offline;
  }, [attendanceUsers.offline]);

  // State for hover tooltip
  const [hoveredUser, setHoveredUser] = useState<any>(null);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

  const navigate = useNavigate();

  // Handle mouse move for tooltip positioning
  const handleMouseMove = (e: React.MouseEvent) => {
    setTooltipPosition({ x: e.clientX, y: e.clientY });
  };

  const handleMouseEnter = (user: any, e: React.MouseEvent) => {
    setHoveredUser(user);
    setTooltipVisible(true);
    setTooltipPosition({ x: e.clientX, y: e.clientY });
  };

  const handleMouseLeave = () => {
    setTooltipVisible(false);
    setHoveredUser(null);
    setSelectedChatUser(null);
  }

  useEffect(() => {
    const handler = () => {
      // Re-fetch all relevant data
      setCalendarRefresh((v) => v + 1);
      // Optionally, re-fetch employees and assignments directly if needed
      // fetchEmployees(); // Commented out as it's not defined in this scope
      fetchWFHAssignments();
      // Add any other fetches if needed
    };
    window.addEventListener('shiftOrWorkLocationChanged', handler);
    return () => window.removeEventListener('shiftOrWorkLocationChanged', handler);
  }, []);

  // Add global mouse move handler for tooltip positioning
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (tooltipVisible) {
        setTooltipPosition({ x: e.clientX, y: e.clientY });
      }
    };

    document.addEventListener('mousemove', handleGlobalMouseMove);
    return () => document.removeEventListener('mousemove', handleGlobalMouseMove);
  }, [tooltipVisible]);

  // Function to fetch attendance data for a user
  const fetchUserAttendanceData = async (userId: string, date: string) => {
    try {
      const attendanceRef = doc(db, "attendance", `${userId}_${date}`);
      const attendanceSnap = await getDoc(attendanceRef);
      
      if (attendanceSnap.exists()) {
        const data = attendanceSnap.data();
        const sessions = data.sessions || [];
        
        if (sessions.length > 0) {
          const firstSession = sessions[0];
          const lastSession = sessions[sessions.length - 1];
          
          return {
            firstLogin: firstSession.login || "N/A",
            lastLogout: lastSession.logout || "Still Online",
            firstLoginLocation: firstSession.loginLocation?.address || "N/A",
            lastLogoutLocation: lastSession.logoutLocation?.address || "N/A",
            totalSessions: sessions.length
          };
        }
      }
      return null;
    } catch (error) {
      console.error("Error fetching attendance data:", error);
      return null;
    }
  };

  // Hover Tooltip Component for Online Users
  const UserAttendanceTooltip = ({ user, isVisible }: { user: any; isVisible: boolean }) => {
    const [attendanceData, setAttendanceData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
      if (isVisible && user?.id) {
        setLoading(true);
        fetchUserAttendanceData(user.id, today).then(data => {
          setAttendanceData(data);
          setLoading(false);
        });
      }
    }, [isVisible, user?.id, today]);

    if (!isVisible) return null;

    return (
      <div 
        className="fixed z-[9999] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg shadow-sm p-4 min-w-80 max-w-96 pointer-events-none"
        style={{
          left: tooltipPosition.x - 160, // Center the tooltip
          top: tooltipPosition.y - 200, // Position above the cursor
        }}
      >
        <div className="flex items-center gap-2 mb-3">
          <div className="w-3 h-3 rounded-full bg-green-500"></div>
          <span className="font-semibold text-slate-800 dark:text-white">{user.name}</span>
          {user.wfh && (
            <span className="text-xs text-brand-600 bg-brand-100 dark:bg-brand-900 dark:text-brand-300 px-2 py-1 rounded-full">
              WFH
            </span>
          )}
        </div>
        
        {loading ? (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600 mx-auto"></div>
            <p className="text-sm text-slate-500 mt-2">Loading attendance data...</p>
          </div>
        ) : attendanceData ? (
          <div className="space-y-3">
            <div className="border-b border-slate-200 dark:border-slate-600 pb-2">
              <div className="flex items-center gap-2 text-green-600 dark:text-green-400 mb-1">
                <LogIn className="w-4 h-4" />
                <span className="font-medium text-sm">First Login</span>
              </div>
              <div className="text-sm text-slate-700 dark:text-slate-300 ml-6">
                <div className="tabular-nums">{attendanceData.firstLogin}</div>
                <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                  <MapPin className="w-3 h-3" />
                  <span className="truncate">{attendanceData.firstLoginLocation}</span>
                </div>
              </div>
            </div>
            
            <div className="border-b border-slate-200 dark:border-slate-600 pb-2">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 mb-1">
                <LogOut className="w-4 h-4" />
                <span className="font-medium text-sm">Last Logout</span>
              </div>
              <div className="text-sm text-slate-700 dark:text-slate-300 ml-6">
                <div className="tabular-nums">{attendanceData.lastLogout}</div>
                <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                  <MapPin className="w-3 h-3" />
                  <span className="truncate">{attendanceData.lastLogoutLocation}</span>
                </div>
              </div>
            </div>
            
            <div className="text-xs text-slate-500">
              <span className="font-medium">Sessions today:</span> {attendanceData.totalSessions}
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-slate-500">
            <p className="text-sm">No attendance data available</p>
          </div>
        )}
        
        {/* Arrow pointing down */}
        <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-200 dark:border-t-slate-600"></div>
      </div>
    );
  };

  // State for hover/clicked user for chat
  const [selectedChatUser, setSelectedChatUser] = useState<any>(null);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [onLeaveTodayCount, setOnLeaveTodayCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetchLeaveCounts = async () => {
      try {
        const q = isAdmin(userData)
          ? collection(db, "leaveManage")
          : query(collection(db, "leaveManage"), where("userId", "==", user.uid));
        const snap = await getDocs(q);
        const todayStr = new Date().toISOString().slice(0, 10);
        let pending = 0;
        let onLeaveToday = 0;
        snap.forEach((d) => {
          const data = d.data();
          if (data.status === "pending") pending++;
          if (data.status === "accepted" && data.date === todayStr) onLeaveToday++;
        });
        setPendingApprovalsCount(pending);
        setOnLeaveTodayCount(onLeaveToday);
      } catch {
        // Non-blocking
      }
    };
    fetchLeaveCounts();
  }, [user, userData]);

  return (
    <div className="space-y-6">
      {/* Enterprise HR KPI & Visual Analytics */}
      <HRDashboardVisuals
        userName={userData?.fullName || user?.email || "HR Administrator"}
        role={normalizeRole(userData?.role, user?.email)}
        wfhCount={filteredWfhUsers.length}
        officeCount={filteredOfficeUsers.length}
        onlineCount={filteredOnlineUsers.length}
        offlineCount={filteredOfflineUsers.length}
        pendingApprovalsCount={pendingApprovalsCount}
        onLeaveCount={onLeaveTodayCount}
        events={events}
        employeeMap={employeeMap}
      />
      {/* Birthday wishes */}
      {todaysBirthdays.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-4 items-center justify-center animate-fade-in">
          {todaysBirthdays.map(emp => (
            <div
              key={emp.id}
              className="flex items-center gap-3 bg-white dark:bg-dark-surface rounded-2xl shadow-sm px-6 py-4 border border-brand-200 dark:border-brand-600  transition-all duration-300"
            >
              {emp.profileImageUrl ? (
                <img src={emp.profileImageUrl} alt={emp.name} className="w-14 h-14 rounded-full object-cover border-4 border-brand-400 shadow-sm" />
              ) : (
                <span className="w-14 h-14 rounded-full bg-white dark:bg-dark-surface flex items-center justify-center text-white text-2xl font-bold shadow-sm">{emp.name.charAt(0)}</span>
              )}
              <div>
                <div className="font-bold text-brand-700 dark:text-brand-200 text-xl flex items-center gap-2">Happy Birthday, {emp.name}!</div>
                <div className="text-sm text-slate-600 dark:text-slate-200">Wishing you a wonderful year ahead!</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Highlights Bar */}
      <div className="w-full mb-8">
        <div className="flex flex-nowrap gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-brand-200 scrollbar-track-brand-50">
          {highlightAllEvents.length === 0 && (
            <div className="text-slate-500 dark:text-slate-300 text-sm p-6 bg-white/50 dark:bg-slate-800/50 rounded-xl">No upcoming events, birthdays, or holidays in the next 30 days.</div>
          )}
          {highlightAllEvents.map(ev => {
            if (ev.type === 'birthday') {
              return (
                <div
                  key={ev.id}
                  className="min-w-[250px] max-w-xs flex-shrink-0 bg-white dark:bg-dark-surface rounded-2xl shadow-sm p-6 flex items-center gap-4  transition-all duration-300 cursor-pointer border border-brand-200 dark:border-brand-600"
                  title={`Wish Happy Birthday to ${ev.name}!`}
                >
                  <img
                    src={ev.profileImageUrl || '/public/logo.jpg'}
                    alt={ev.name}
                    className="w-14 h-14 rounded-full object-cover border-4 border-brand-400 shadow-sm"
                  />
                  <div>
                    <div className="font-bold text-brand-700 dark:text-brand-200 text-lg flex items-center gap-2">
                      {ev.name}
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-200 mt-1">
                      {format(new Date(ev.date), 'MMM d')}
                    </div>
                    <div className="text-sm text-brand-600 dark:text-brand-200 font-semibold">Birthday</div>
                  </div>
                </div>
              );
            }
            if (ev.type === 'custom') {
              let icon = '', bg = 'bg-white dark:bg-dark-surface', text = 'text-brand-800', border = 'border-brand-200';
              if (ev.customType === 'Meeting') { icon = ''; bg = 'bg-white dark:bg-dark-surface'; text = 'text-brand-800'; border = 'border-brand-200'; }
              if (ev.customType === 'Deadline') { icon = ''; bg = 'bg-white dark:bg-dark-surface'; text = 'text-amber-800'; border = 'border-amber-200'; }
              if (ev.customType === 'Announcement') { icon = ''; bg = 'bg-white dark:bg-dark-surface'; text = 'text-brand-800'; border = 'border-brand-200'; }
              return (
                <div
                  key={ev.id}
                  className="min-w-[250px] max-w-xs flex-shrink-0 bg-white dark:bg-dark-surface rounded-xl p-5 flex items-center gap-4 cursor-pointer relative border border-slate-200 dark:border-slate-800"
                  title={ev.title}
                >
                  {ev.logoUrl ? (
                    <img src={ev.logoUrl} alt={ev.title} className="w-14 h-14 rounded-xl object-cover shadow-sm border-2 border-white" />
                  ) : (
                    <span className="w-14 h-14 rounded-xl flex items-center justify-center text-4xl shadow-sm border-2 border-white bg-white">{icon}</span>
                  )}
                  <div>
                    <div className={`font-bold ${text} text-lg flex items-center gap-2`}>{ev.title}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-200 mt-1">{format(new Date(ev.date), 'MMM d')}</div>
                    <div className={`text-sm font-semibold ${text}`}>{ev.customType}</div>
                  </div>
                  {isAdminOrManager && (
                    <button
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="absolute top-3 right-3 bg-white/80 hover:bg-red-100 rounded-full p-2 text-red-600 hover:text-red-800 transition-all duration-200 shadow-md"
                      title="Delete Event"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            }
            if (ev.type === 'holiday') {
              return (
                <div
                  key={ev.id}
                  className="min-w-[250px] max-w-xs flex-shrink-0 bg-white dark:bg-dark-surface rounded-2xl shadow-sm p-6 flex items-center gap-4  transition-all duration-300 cursor-pointer border border-red-200 dark:border-red-600"
                  title={ev.reason}
                >
                  <span className="w-12 h-12 rounded-xl flex items-center justify-center text-xs font-semibold uppercase tracking-wide border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300">Hol</span>
                  <div>
                    <div className="font-bold text-red-700 dark:text-red-200 text-lg flex items-center gap-2">{ev.reason}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-200 mt-1">{format(new Date(ev.date), 'MMM d')}</div>
                    <div className="text-sm font-semibold text-red-600 dark:text-red-200">Holiday</div>
                  </div>
                </div>
              );
            }
            return null;
          })}
        </div>
      </div>

      {/* AI Insights Panel */}
      {userData && !loading && (
        <AIInsightsPanel 
          attendanceData={events
            .filter(event => event.extendedProps?.name === userData.fullName)
            .map(event => ({
              date: event.start,
              status: event.extendedProps.status.toLowerCase(),
              hours: event.extendedProps.hours
            }))}
          className="mb-6"
        />
      )}
      
      {/* Status Panels */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full">
        {[
          {
            title: "Work From Home",
            users: filteredWfhUsers,
            dot: "bg-brand-600",
            Icon: Laptop,
            iconBg: "bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400",
          },
          {
            title: "Work From Office",
            users: filteredOfficeUsers,
            dot: "bg-brand-600",
            Icon: Building2,
            iconBg: "bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400",
          },
        ].map(({ title, users, dot, Icon, iconBg }, i) => (
          <div
            key={i}
            className="bg-white dark:bg-dark-surface rounded-xl shadow-xs p-5 border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {title} ({users.length})
              </h2>
              <div className={`p-2 rounded-lg ${iconBg}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="max-h-[260px] overflow-y-auto space-y-2">
              {users.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 py-3">
                  No employees in this category.
                </div>
              ) : (
                users.map((user) => (
                  <div
                    key={user.id || user.uid}
                    className="flex items-center gap-2.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/70 dark:border-slate-700/70"
                  >
                    <div className={`w-2 h-2 ${dot} rounded-full`} />
                    <div className="text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-100">
                        {user.name}
                      </p>
                      {user.login && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Login: {user.login}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
        
        <div className="bg-white dark:bg-dark-surface rounded-xl shadow-xs p-5 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Online Users ({filteredOnlineUsers.length})
            </h2>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <Wifi className="w-4 h-4" />
            </div>
          </div>
          <ul className="space-y-2 max-h-64 overflow-y-auto">
            {filteredOnlineUsers.length === 0 ? (
              <li className="text-xs text-slate-500 dark:text-slate-400 py-3">No users currently online.</li>
            ) : (
              filteredOnlineUsers.map((user) => (
                <li
                  key={user.name}
                  className="relative flex items-center gap-2.5 p-2.5 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-lg border border-emerald-200/70 dark:border-emerald-800/50 cursor-pointer hover:bg-emerald-100/60 transition-colors"
                  onMouseEnter={(e) => handleMouseEnter(user, e)}
                  onMouseLeave={handleMouseLeave}
                  onMouseMove={handleMouseMove}
                  onClick={() => setSelectedChatUser(user)}
                >
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" aria-label="Online"></span>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-100">{user.name}</span>
                  {user.wfh && (
                    <span className="text-[10px] font-semibold text-brand-700 bg-brand-100 dark:bg-brand-900/50 dark:text-brand-300 px-1.5 py-0.5 rounded">WFH</span>
                  )}
                  {selectedChatUser?.id === user.id && (
                    <button
                      className="ml-auto px-2.5 py-1 rounded-md bg-brand-600 text-white text-[11px] font-medium hover:bg-brand-700"
                      onClick={e => {
                        e.stopPropagation();
                        navigate(`/chat/${user.id}`);
                      }}
                    >
                      Chat
                    </button>
                  )}
                  {hoveredUser === user && tooltipVisible && (
                    <UserAttendanceTooltip user={user} isVisible={tooltipVisible} />
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
        
        {/* Tooltip removed from outside <li> to prevent duplicate rendering */}
        
        <div className="bg-white dark:bg-dark-surface rounded-xl shadow-xs p-5 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Offline Users ({filteredOfflineUsers.length})
            </h2>
            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
              <WifiOff className="w-4 h-4" />
            </div>
          </div>
          <ul className="space-y-2 max-h-64 overflow-y-auto">
            {filteredOfflineUsers.length === 0 ? (
              <li className="text-xs text-slate-500 dark:text-slate-400 py-3">No users currently offline.</li>
            ) : (
              filteredOfflineUsers.map((user) => (
                <li key={user.name} className="flex items-center gap-2.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                  <span className="inline-block w-2 h-2 rounded-full bg-slate-400" aria-label="Offline"></span>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{user.name}</span>
                  {user.wfh && (
                    <span className="text-[10px] font-semibold text-brand-700 bg-brand-100 dark:bg-brand-900/50 dark:text-brand-300 px-1.5 py-0.5 rounded">WFH</span>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white dark:bg-dark-surface py-4 px-5 rounded-xl shadow-xs border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Attendance Dashboard
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            View and manage employee attendance, status, and daily assignments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 items-center">
          {isAdminOrManager && (
            <button
              onClick={() => setShowEventModal(true)}
              className="px-4 py-2 rounded-lg transition-colors bg-brand-600 text-white hover:bg-brand-700 flex items-center gap-2 text-xs font-semibold"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Add Event</span>
            </button>
          )}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:bg-slate-800 dark:text-white bg-white focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          >
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
          <button
            onClick={() => setViewMode("calendar")}
              className={`p-3 rounded-xl shadow-sm transition-all duration-300 ${
              viewMode === "calendar"
                  ? "bg-brand-600 text-white"
                  : "bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
          <button
            onClick={() => setViewMode("list")}
              className={`p-3 rounded-xl shadow-sm transition-all duration-300 ${
              viewMode === "list"
                  ? "bg-brand-600 text-white"
                  : "bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            <List className="w-5 h-5" />
          </button>
          </div>
        </div>
      </div>

      {/* Calendar or List View */}
      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="animate-spin h-12 w-12 border-4 border-brand-600 border-t-transparent rounded-full"></div>
        </div>
      ) : viewMode === "calendar" ? (
        <TeamsCalendar
          year={calendarYear}
          month={calendarMonth}
          defaultView="month"
          activeUsersByDate={activeUsersByDate}
          events={[
            ...filteredEvents.map((ev: any) => ({
              id: ev.id,
              title: ev.title,
              start: ev.start,
              type: ev.extendedProps?.type,
              status: ev.extendedProps?.status,
              hours: ev.extendedProps?.hours,
              department: ev.extendedProps?.department,
            })),
            ...customEvents.map((ce: any) => ({
              id: `custom_${ce.id}`,
              title: ce.title,
              start: ce.start || ce.date,
              type: ce.extendedProps?.customType || ce.customType || "Meeting",
            })),
          ]}
          onPrevMonth={() => setCalendarMonth((m) => (m === 0 ? 11 : m - 1))}
          onNextMonth={() => setCalendarMonth((m) => (m === 11 ? 0 : m + 1))}
          adminMode={isAdminOrManager}
          onAddEvent={openAddEventModal}
          daySchedules={calendarDays}
          onToggleDay={handleToggleDay}
        />
      ) : (
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl shadow-sm overflow-hidden border border-slate-200/50 dark:border-slate-700/50">
        <div className="overflow-x-auto w-full">
            <table className="min-w-full table-auto text-sm">
              <thead className="bg-white dark:bg-dark-surface">
              <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700 dark:text-white">
                  Name
                </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700 dark:text-white">
                  Email
                </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700 dark:text-white">
                  Date
                </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700 dark:text-white">
                  Status
                </th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-700 dark:text-white">
                  Hours
                </th>
              </tr>
            </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {filteredEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors duration-200">
                    <td className="px-6 py-4 text-sm text-slate-900 dark:text-white font-medium">
                    {event.extendedProps.name}
                  </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                    {event.extendedProps.email}
                  </td>
                    <td className="px-6 py-4 text-sm text-slate-900 dark:text-white">
                    {format(new Date(event.extendedProps.date), "PPP")}
                  </td>
                    <td className="px-6 py-4 text-sm">
                    <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                        event.extendedProps.status
                      )}`}
                    >
                      {event.extendedProps.status}
                    </span>
                  </td>
                    <td className="px-6 py-4 text-sm text-slate-900 dark:text-white">
                    {event.extendedProps.hours}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {selectedEvent && (
        <div className="mt-6 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-2xl shadow-sm p-8 border border-slate-200/50 dark:border-slate-700/50">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
            Event Details
          </h2>
          {selectedEvent.extendedProps.type === 'birthday' ? (
            <div className="flex flex-col items-center justify-center text-center p-8">
                <PartyPopper className="h-16 w-16 text-brand-500 mb-6" />
                <h3 className="text-3xl font-bold text-slate-800 dark:text-white mb-4">Happy Birthday!</h3>
                <p className="text-slate-600 dark:text-slate-300 text-lg">
                    Wishing a wonderful birthday to <span className="font-semibold text-brand-600 dark:text-brand-400">{selectedEvent.extendedProps.name}</span>!
                </p>
            </div>
          ) : selectedEvent.extendedProps.type === 'custom' ? (
            <div className="p-6">
                <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-4">{selectedEvent.extendedProps.title}</h3>
                <p className="text-lg text-slate-600 dark:text-slate-300">
                    {selectedEvent.extendedProps.customType} on {format(new Date(selectedEvent.start), "PPP")}
                </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Employee
                </h3>
                  <div className="flex items-center text-lg text-slate-900 dark:text-white">
                    <Users className="h-5 w-5 mr-3 text-brand-500" />
                  {selectedEvent.extendedProps.name}
                </div>
              </div>
              <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Date
                </h3>
                  <div className="flex items-center text-lg text-slate-900 dark:text-white">
                    <CalendarIcon className="h-5 w-5 mr-3 text-green-500" />
                  {format(new Date(selectedEvent.extendedProps.date), "PPP")}
                </div>
              </div>
              </div>
              <div className="space-y-4">
              <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Status
                </h3>
                <span
                    className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-semibold ${getStatusColor(
                    selectedEvent.extendedProps.status
                  )}`}
                >
                  {selectedEvent.extendedProps.status.toUpperCase()}
                </span>
              </div>
              <div>
                  <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Hours
                </h3>
                  <div className="flex items-center text-lg text-slate-900 dark:text-white">
                    <Clock className="h-5 w-5 mr-3 text-brand-500" />
                  {selectedEvent.extendedProps.hours}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showEventModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-sm w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Add New Event</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Title</label>
                <input
                  type="text"
                  value={newEvent.title}
                  onChange={e => setNewEvent({...newEvent, title: e.target.value})}
                  className="mt-1 block w-full p-2 border rounded-md dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Date</label>
                <input
                  type="date"
                  value={newEvent.date}
                  onChange={e => setNewEvent({...newEvent, date: e.target.value})}
                  className="mt-1 block w-full p-2 border rounded-md dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Logo URL (Optional)</label>
                <input
                  type="text"
                  value={newEvent.logoUrl}
                  onChange={e => setNewEvent({...newEvent, logoUrl: e.target.value})}
                  className="mt-1 block w-full p-2 border rounded-md dark:bg-slate-900 dark:text-white"
                  placeholder="https://example.com/logo.png"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Type</label>
                <select
                    value={newEvent.type}
                    onChange={e => setNewEvent({...newEvent, type: e.target.value})}
                    className="mt-1 block w-full p-2 border rounded-md dark:bg-slate-900 dark:text-white"
                >
                    <option>Meeting</option>
                    <option>Deadline</option>
                    <option>Announcement</option>
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowEventModal(false)}
                className="px-4 py-2 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white"
                disabled={isSubmittingEvent}
              >
                Cancel
              </button>
              <button
                onClick={handleAddNewEvent}
                className="px-4 py-2 rounded-md bg-brand-600 text-white"
                disabled={isSubmittingEvent}
              >
                {isSubmittingEvent ? "Adding..." : "Add Event"}
              </button>
            </div>
          </div>
        </div>
      )}
      {attendanceAlerts.length > 0 && (
        <div className="bg-amber-100 border border-amber-400 text-amber-900 px-4 py-3 rounded relative mb-4">
          <strong className="font-bold">Attendance Alerts:</strong>
          <ul className="mt-2 ml-4 list-disc text-sm">
            {attendanceAlerts.map((a, i) => (
              <li key={i}><span className="font-semibold">{a.name}</span> - {a.type}: {a.message}</li>
            ))}
          </ul>
        </div>
      )}
      {burnoutAlerts.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 px-4 py-3 rounded-xl mb-4">
          <strong className="font-semibold text-xs ">Burnout Risk Alerts</strong>
          <ul className="mt-2 ml-4 list-disc text-xs space-y-1">
            {burnoutAlerts.map((a, i) => (
              <li key={i}><span className="font-semibold">{a.name}</span> - {a.type}: {a.message}</li>
            ))}
          </ul>
        </div>
      )}
      {/* AI Personalized Widgets removed - using local holiday data instead */}
      {addEventDate && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-sm w-full max-w-sm">
            <h2 className="text-lg font-bold mb-2">Add to {addEventDate}</h2>
            <div className="mb-2">
              <label className="block text-sm font-medium mb-1">Type</label>
              <select value={addEventType} onChange={e => setAddEventType(e.target.value)} className="w-full p-2 border rounded">
                <option value="event">Event</option>
                <option value="holiday">Holiday</option>
                <option value="working">Working Day</option>
              </select>
    </div>
            <div className="mb-2">
              <label className="block text-sm font-medium mb-1">Title/Reason</label>
              <input value={addEventTitle} onChange={e => setAddEventTitle(e.target.value)} className="w-full p-2 border rounded" />
        </div>
            <div className="mb-2">
              <label className="block text-sm font-medium mb-1">Description (optional)</label>
              <input value={addEventReason} onChange={e => setAddEventReason(e.target.value)} className="w-full p-2 border rounded" />
        </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setAddEventDate(null)} className="px-4 py-2 bg-slate-200 rounded">Cancel</button>
              <button onClick={handleAddEventSubmit} className="px-4 py-2 bg-brand-600 text-white rounded" disabled={addEventLoading}>{addEventLoading ? 'Saving...' : 'Save'}</button>
        </div>
      </div>
    </div>
      )}

    </div>
  );
};

export default AdminAttendanceCalendar;
