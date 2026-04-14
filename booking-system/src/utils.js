/* ===============================
   📅 WEEK CALCULATION (ISO)
================================ */
export const getISOWeek = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);

  const target = new Date(d.valueOf());
  const dayNr = (d.getDay() + 6) % 7;

  target.setDate(target.getDate() - dayNr + 3);

  const firstThursday = target.valueOf();

  target.setMonth(0, 1);

  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
  }

  return 1 + Math.ceil((firstThursday - target) / 604800000);
};


/* ===============================
   📅 FORMAT DATE
================================ */
export const formatYYYYMMDD = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);

  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const year = d.getFullYear();

  return `${year}-${month}-${day}`;
};


/* ===============================
   🚫 HOLIDAYS
================================ */
const HOLIDAYS = [
  '2026-04-15',
  '2026-04-20',
  '2026-05-01',
  '2026-12-25'
];

export const isHoliday = (date) => {
  return HOLIDAYS.includes(formatYYYYMMDD(date));
};


/* ===============================
   🧠 BATCH SCHEDULER (CORE LOGIC)
================================ */
export const getAllowedDays = (batch, isWeek1) => {
  if (batch === '1') {
    return isWeek1 ? [1, 2, 3] : [4, 5]; // Mon-Wed OR Thu-Fri
  }

  if (batch === '2') {
    return isWeek1 ? [4, 5] : [1, 2, 3];
  }

  return [];
};


/* ===============================
   ✅ ELIGIBILITY CHECK
================================ */
export const isEligibleForBooking = (date, teamType, batch) => {
  const d = new Date(date);
  const dayOfWeek = d.getDay(); // 0 = Sun, 6 = Sat

  // ❌ Weekend
  if (dayOfWeek === 0 || dayOfWeek === 6) return false;

  // ❌ Holiday
  if (isHoliday(date)) return false;

  // ✅ Floater users → always allowed (if seat available)
  if (teamType === 'non-designation') {
    return true;
  }

  const weekNum = getISOWeek(d);
  const isWeek1 = weekNum % 2 !== 0;

  const allowedDays = getAllowedDays(batch, isWeek1);

  return allowedDays.includes(dayOfWeek);
};


/* ===============================
   ⏰ 3 PM RULE
================================ */
export const isAdvanceBookingOpen = (currentTime = new Date()) => {
  return currentTime.getHours() >= 15;
};


/* ===============================
   ➡️ NEXT WORKING DAY
================================ */
export const getNextWorkingDay = (fromTime) => {
  let nextDay = new Date(fromTime);

  do {
    nextDay.setDate(nextDay.getDate() + 1);
  } while (
    nextDay.getDay() === 0 ||
    nextDay.getDay() === 6 ||
    isHoliday(nextDay)
  );

  return nextDay;
};