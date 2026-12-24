// Pure attendance calculation helpers (no Firebase dependencies)

export const parseTimeToDate = (timeStr: string): Date => {
  const [time, modifier] = timeStr.split(" ");
  let [hours, minutes, seconds] = time.split(":").map(Number);

  if (modifier === "PM" && hours < 12) hours += 12;
  if (modifier === "AM" && hours === 12) hours = 0;

  return new Date(1970, 0, 1, hours, minutes, seconds);
};

export const calculateWorkingDays = (year: number, month: number): number => {
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day);
    const dayOfWeek = date.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      workingDays++;
    }
  }

  return workingDays;
};

export const isWorkingDay = (date: string): boolean => {
  const [year, month, day] = date.split("-").map(Number);
  const dateObj = new Date(year, month - 1, day);
  const dayOfWeek = dateObj.getDay();
  return dayOfWeek !== 0 && dayOfWeek !== 6;
};

export const calculateTotalSeconds = (
  sessions: { login: string; logout: string }[],
  includeCurrent = false
): number => {
  let totalSec = 0;

  for (const { login, logout } of sessions) {
    if (!login) continue;
    if (!logout && !includeCurrent) continue;

    try {
      const loginDate = parseTimeToDate(login);
      const logoutDate = logout
        ? parseTimeToDate(logout)
        : parseTimeToDate(new Date().toLocaleTimeString());

      let diff = (logoutDate.getTime() - loginDate.getTime()) / 1000;
      if (diff < 0) diff += 86400;

      totalSec += diff;
    } catch (err) {
      console.error("Time parse error", err);
    }
  }

  return totalSec;
};

export const formatTime = (seconds: number): string => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs}h ${mins}m ${secs}s`;
};

export const getDayStatus = (
  seconds: number
): "Present" | "Half Day" | "Absent" => {
  const hours = seconds / 3600;
  if (hours >= 9) return "Present";
  if (hours >= 4.5) return "Half Day";
  return "Absent";
};
