import React, { useMemo, useState } from "react";
import { format, addDays, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Plus, X } from "lucide-react";

export type TeamsViewMode = "day" | "workWeek" | "week" | "month";

export interface TeamsCalendarEvent {
  id: string;
  title: string;
  start: string;
  type?: string;
  status?: string;
  hours?: string;
  department?: string;
  subtitle?: string;
}

interface TeamsCalendarProps {
  year: number;
  month: number;
  events: TeamsCalendarEvent[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  defaultView?: TeamsViewMode;
  adminMode?: boolean;
  onAddEvent?: (date: string) => void;
  activeUsersByDate?: Record<string, any[]>;
  daySchedules?: Record<string, { type?: string; reason?: string; description?: string }>;
  onToggleDay?: (date: string, currentType?: string) => void;
  optimalLeaveDate?: string | null;
}

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8); // 8 AM to 6 PM

function getEventStyle(ev: TeamsCalendarEvent) {
  const t = (ev.type || ev.status || "").toLowerCase();
  if (t.includes("holiday") || t.includes("absent")) {
    return "border-l-rose-500 bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200";
  }
  if (t.includes("leave") || t.includes("deadline")) {
    return "border-l-amber-500 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200";
  }
  if (t.includes("present")) {
    return "border-l-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200";
  }
  return "border-l-brand-600 bg-brand-50/90 dark:bg-brand-950/50 text-brand-950 dark:text-brand-100";
}

export const TeamsCalendar: React.FC<TeamsCalendarProps> = ({
  year,
  month,
  events,
  onPrevMonth,
  onNextMonth,
  defaultView = "month",
  adminMode = false,
  onAddEvent,
  activeUsersByDate = {},
  daySchedules = {},
  onToggleDay,
  optimalLeaveDate = null,
}) => {
  const [view, setView] = useState<TeamsViewMode>(defaultView);
  const [anchorDate, setAnchorDate] = useState<Date>(new Date(year, month, new Date().getDate()));
  const [selectedEvent, setSelectedEvent] = useState<TeamsCalendarEvent | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const eventsByDate = useMemo(() => {
    const map: Record<string, TeamsCalendarEvent[]> = {};
    for (const ev of events) {
      const key = String(ev.start || "").slice(0, 10);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    }
    return map;
  }, [events]);

  // Keep month grid aligned with props year/month
  const monthWeeks = useMemo(() => {
    const days: string[] = [];
    for (let i = 1; i <= 31; i++) {
      const d = new Date(Date.UTC(year, month, i));
      if (d.getUTCMonth() === month) {
        days.push(d.toISOString().slice(0, 10));
      }
    }
    const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const weeks: string[][] = [[]];
    for (let i = 0; i < firstDay; i++) weeks[0].push("");
    for (const d of days) {
      if (weeks[weeks.length - 1].length === 7) weeks.push([]);
      weeks[weeks.length - 1].push(d);
    }
    while (weeks[weeks.length - 1].length < 7) weeks[weeks.length - 1].push("");
    return weeks;
  }, [year, month]);

  const timeGridDays = useMemo(() => {
    const base = new Date(year, month, anchorDate.getDate());
    if (view === "day") return [base];
    const weekStart = startOfWeek(base, { weekStartsOn: view === "workWeek" ? 1 : 0 });
    const count = view === "workWeek" ? 5 : 7;
    return Array.from({ length: count }, (_, i) => addDays(weekStart, i));
  }, [view, year, month, anchorDate]);

  const handleToday = () => {
    setAnchorDate(new Date());
  };

  const handlePrev = () => {
    if (view === "month") {
      onPrevMonth();
    } else {
      const delta = view === "day" ? -1 : -7;
      setAnchorDate((d) => addDays(d, delta));
    }
  };

  const handleNext = () => {
    if (view === "month") {
      onNextMonth();
    } else {
      const delta = view === "day" ? 1 : 7;
      setAnchorDate((d) => addDays(d, delta));
    }
  };

  const headerTitle =
    view === "month"
      ? format(new Date(year, month, 1), "MMMM yyyy")
      : view === "day"
      ? format(timeGridDays[0], "EEEE, MMM d, yyyy")
      : `${format(timeGridDays[0], "MMM d")} – ${format(timeGridDays[timeGridDays.length - 1], "MMM d, yyyy")}`;

  const nowHour = new Date().getHours() + new Date().getMinutes() / 60;
  const showNowLine = nowHour >= 8 && nowHour <= 19;
  const nowTopPct = ((nowHour - 8) / HOURS.length) * 100;

  return (
    <div className="bg-white dark:bg-dark-surface rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Microsoft Teams Style Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToday}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            Today
          </button>

          <div className="flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Prev"
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1 border-r border-slate-200 dark:border-slate-700"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Prev</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next"
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <h2 className="ml-2 text-sm sm:text-base font-semibold text-slate-900 dark:text-white tracking-tight">
            {headerTitle}
          </h2>
          {optimalLeaveDate && (
            <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-950/50 border border-brand-200/70 dark:border-brand-800/60 text-[11px] text-brand-700 dark:text-brand-300">
              Leave Tip: {new Date(optimalLeaveDate).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Teams View Switcher */}
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
            {(
              [
                { id: "day", label: "Day" },
                { id: "workWeek", label: "Work week" },
                { id: "week", label: "Week" },
                { id: "month", label: "Month" },
              ] as { id: TeamsViewMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  view === tab.id
                    ? "bg-brand-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {adminMode && onAddEvent && (
            <button
              type="button"
              onClick={() => onAddEvent(todayIso)}
              className="px-3 py-1.5 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              New event
            </button>
          )}
        </div>
      </div>

      {/* MONTH VIEW */}
      {view === "month" ? (
        <div className="w-full overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="sr-only">SMTWTFS</div>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
                <div
                  key={dayName}
                  className="py-2 px-3 text-[11px] font-semibold  text-slate-500 dark:text-slate-400 border-r last:border-r-0 border-slate-200 dark:border-slate-800"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {monthWeeks.map((week, wi) => (
              <div
                key={wi}
                className="grid grid-cols-7 border-b last:border-b-0 border-slate-200 dark:border-slate-800"
              >
                {week.map((date, di) => {
                  if (!date) {
                    return (
                      <div
                        key={di}
                        className="min-h-[108px] bg-slate-50/50 dark:bg-slate-900/20 border-r last:border-r-0 border-slate-200 dark:border-slate-800"
                      />
                    );
                  }
                  const isToday = date === todayIso;
                  const dayEvents = eventsByDate[date] || [];
                  const activeCount = activeUsersByDate[date]?.length || 0;
                  const sched = daySchedules[date];
                  const dow = new Date(date).getUTCDay();
                  const isWeekend = dow === 0 || dow === 6;

                  let dayBadge: { label: string; cls: string } | null = null;
                  if (sched?.type === "holiday") {
                    dayBadge = {
                      label: sched.reason || "Holiday",
                      cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300",
                    };
                  } else if (sched?.type === "working") {
                    dayBadge = {
                      label: "Working",
                      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                    };
                  } else if (date === optimalLeaveDate) {
                    dayBadge = {
                      label: "Suggested Leave",
                      cls: "bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300",
                    };
                  } else if (isWeekend) {
                    dayBadge = {
                      label: "Weekend",
                      cls: "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
                    };
                  }

                  const cellBg =
                    sched?.type === "holiday"
                      ? "bg-rose-50/40 dark:bg-rose-950/15"
                      : sched?.type === "working"
                      ? "bg-emerald-50/40 dark:bg-emerald-950/15"
                      : isToday
                      ? "bg-brand-50/30 dark:bg-brand-950/20"
                      : isWeekend
                      ? "bg-slate-50/60 dark:bg-slate-900/30"
                      : "";

                  return (
                    <div
                      key={di}
                      onClick={() => {
                        if (adminMode && onAddEvent) onAddEvent(date);
                      }}
                      className={`min-h-[112px] p-2 border-r last:border-r-0 border-slate-200 dark:border-slate-800 transition-colors ${
                        adminMode && onAddEvent ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40" : ""
                      } ${cellBg}`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full tabular-nums ${
                            isToday
                              ? "bg-brand-600 text-white"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {Number(date.slice(-2))}
                        </span>
                        <div className="flex items-center gap-1">
                          {dayBadge && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (adminMode && onToggleDay) onToggleDay(date, sched?.type);
                              }}
                              title={adminMode && onToggleDay ? "Click to toggle Holiday / Working Day" : dayBadge.label}
                              className={`text-[10px] font-medium px-1.5 py-0.5 rounded truncate max-w-[82px] ${dayBadge.cls}`}
                            >
                              {dayBadge.label}
                            </button>
                          )}
                          {activeCount > 0 && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                              {activeCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEvent(ev);
                            }}
                            className={`w-full text-left px-1.5 py-1 rounded border-l-2 text-[11px] font-medium truncate transition-opacity hover:opacity-90 ${getEventStyle(
                              ev
                            )}`}
                            title={ev.title}
                          >
                            {ev.title}
                          </button>
                        ))}
                        {dayEvents.length > 3 && (
                          <div className="text-[10px] font-medium text-brand-600 dark:text-brand-400 pl-1">
                            +{dayEvents.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* DAY / WORK WEEK / WEEK TIME-GRID (TEAMS STYLE) */
        <div className="w-full overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Day Column Headers */}
            <div
              className="grid border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
              style={{ gridTemplateColumns: `72px repeat(${timeGridDays.length}, minmax(0, 1fr))` }}
            >
              <div className="py-2.5 px-2 text-[10px] font-semibold  text-slate-400 flex items-center justify-center border-r border-slate-200 dark:border-slate-800">
                <Clock className="w-3.5 h-3.5" />
              </div>
              {timeGridDays.map((d) => {
                const iso = format(d, "yyyy-MM-dd");
                const isToday = iso === todayIso;
                return (
                  <div
                    key={iso}
                    className={`py-2 px-3 border-r last:border-r-0 border-slate-200 dark:border-slate-800 ${
                      isToday ? "border-b-2 border-b-brand-600 bg-brand-50/40 dark:bg-brand-950/20" : ""
                    }`}
                  >
                    <div className="text-[11px] font-semibold  text-slate-500 dark:text-slate-400">
                      {format(d, "EEE")}
                    </div>
                    <div
                      className={`text-lg font-semibold tabular-nums ${
                        isToday ? "text-brand-600 dark:text-brand-400" : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {format(d, "d")}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* All-day / Attendance Summary Strip */}
            <div
              className="grid border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-dark-surface"
              style={{ gridTemplateColumns: `72px repeat(${timeGridDays.length}, minmax(0, 1fr))` }}
            >
              <div className="py-2 px-2 text-[10px] font-semibold  text-slate-400 flex items-center justify-center border-r border-slate-200 dark:border-slate-800">
                All day
              </div>
              {timeGridDays.map((d) => {
                const iso = format(d, "yyyy-MM-dd");
                const dayEvents = eventsByDate[iso] || [];
                return (
                  <div
                    key={iso}
                    className="p-1.5 border-r last:border-r-0 border-slate-200 dark:border-slate-800 space-y-1 min-h-[38px]"
                  >
                    {dayEvents.slice(0, 2).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className={`w-full text-left px-2 py-1 rounded border-l-4 text-[11px] font-medium truncate ${getEventStyle(
                          ev
                        )}`}
                      >
                        {ev.title}
                      </button>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] text-brand-600 dark:text-brand-400 pl-1">
                        +{dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Hourly Time Grid */}
            <div className="relative">
              {showNowLine && (
                <div
                  className="pointer-events-none absolute left-[72px] right-0 z-10 flex items-center"
                  style={{ top: `${nowTopPct}%` }}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1" />
                  <div className="flex-1 h-[1.5px] bg-rose-500" />
                </div>
              )}

              {HOURS.map((hr) => (
                <div
                  key={hr}
                  className="grid border-b last:border-b-0 border-slate-100 dark:border-slate-800/80 h-12"
                  style={{ gridTemplateColumns: `72px repeat(${timeGridDays.length}, minmax(0, 1fr))` }}
                >
                  <div className="px-2 text-[11px] text-slate-400 tabular-nums flex items-start justify-end pt-1 border-r border-slate-200 dark:border-slate-800">
                    {hr === 12 ? "12 PM" : hr > 12 ? `${hr - 12} PM` : `${hr} AM`}
                  </div>
                  {timeGridDays.map((d) => {
                    const iso = format(d, "yyyy-MM-dd");
                    return (
                      <div
                        key={iso}
                        onClick={() => {
                          if (adminMode && onAddEvent) onAddEvent(iso);
                        }}
                        className={`border-r last:border-r-0 border-slate-100 dark:border-slate-800/80 ${
                          adminMode && onAddEvent ? "cursor-pointer hover:bg-brand-50/30 dark:hover:bg-brand-950/20" : ""
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-white dark:bg-dark-surface border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm max-w-md w-full p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <span className="text-[11px] font-semibold  text-brand-600 dark:text-brand-400">
                  {selectedEvent.type || selectedEvent.status || "Calendar Event"}
                </span>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {selectedEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <span className="font-medium text-slate-500">Date:</span> {selectedEvent.start}
              </div>
              {selectedEvent.hours && (
                <div>
                  <span className="font-medium text-slate-500">Hours:</span> {selectedEvent.hours}
                </div>
              )}
              {selectedEvent.department && (
                <div>
                  <span className="font-medium text-slate-500">Department:</span>{" "}
                  {selectedEvent.department}
                </div>
              )}
              {selectedEvent.subtitle && (
                <div>
                  <span className="font-medium text-slate-500">Details:</span>{" "}
                  {selectedEvent.subtitle}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamsCalendar;
