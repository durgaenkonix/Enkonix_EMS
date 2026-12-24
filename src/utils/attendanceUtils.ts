import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  calculateWorkingDays,
  isWorkingDay,
  calculateTotalSeconds,
  formatTime,
  getDayStatus,
} from "./attendanceMath";

export {
  calculateWorkingDays,
  isWorkingDay,
  calculateTotalSeconds,
  formatTime,
  getDayStatus,
};

export const generateMonthlySummary = async (
  userId: string,
  yearMonth: string
) => {
  const [year, month] = yearMonth.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalWorkingDays = calculateWorkingDays(year, month);
  const todayStr = new Date().toISOString().slice(0, 10);

  let presentDays = 0,
    halfDays = 0,
    absentDays = 0,
    totalSeconds = 0;
  const dailyHours: Record<string, string> = {};
  const countedDates: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${yearMonth}-${String(d).padStart(2, "0")}`;
    const ref = doc(db, "attendance", `${userId}_${date}`);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      if (date <= todayStr && isWorkingDay(date)) {
        absentDays++;
        countedDates.push(date);
      }
      continue;
    }

    const data = snap.data();
    const sessions = data.sessions || [];

    const daySeconds = calculateTotalSeconds(sessions, date === todayStr);
    const status = getDayStatus(daySeconds);
    dailyHours[date] = formatTime(daySeconds);
    countedDates.push(date);

    if (status === "Present") presentDays++;
    else if (status === "Half Day") halfDays++;
    else if (isWorkingDay(date)) absentDays++;

    totalSeconds += daySeconds;
  }

  const effectiveAbsences = absentDays + Math.floor(halfDays / 2);
  const leavesTaken = Math.min(effectiveAbsences, 1);
  const lopDays = Math.max(0, effectiveAbsences - 1);
  const carryForwardLeaves = presentDays > 0 && leavesTaken === 0 ? 1 : 0;
  const totalHours = formatTime(totalSeconds);

  const summary = {
    userId,
    month: yearMonth,
    presentDays,
    halfDays,
    absentDays,
    leavesTaken,
    lopDays,
    extraLeaves: lopDays,
    carryForwardLeaves,
    totalWorkingDays,
    totalHours,
    totalmonthHours: totalHours,
    dailyHours,
    countedDates,
  };

  await setDoc(doc(db, "attendanceSummary", `${userId}_${yearMonth}`), summary);
};
