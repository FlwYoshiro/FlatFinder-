/** Date helpers & validation for booking check-in / check-out */

export const MAX_STAY_NIGHTS = 90;
export const MAX_ADVANCE_BOOKING_DAYS = 365;
export const MIN_STAY_NIGHTS = 1;

export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfToday() {
  return startOfDay(new Date());
}

export function addDays(date, days) {
  const d = startOfDay(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function daysBetween(start, end) {
  const a = startOfDay(start).getTime();
  const b = startOfDay(end).getTime();
  return Math.max(0, Math.round((b - a) / (1000 * 60 * 60 * 24)));
}

export function formatDisplayDate(date) {
  return startOfDay(date).toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function toISODateString(date) {
  const d = startOfDay(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseLocalDateInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;

  const [, yearString, monthString, dayString] = match;
  const year = Number(yearString);
  const month = Number(monthString);
  const day = Number(dayString);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * @returns {{ valid: boolean, errors: { checkIn?: string, checkOut?: string }, nights: number }}
 */
export function validateBookingDates(checkIn, checkOut) {
  const today = startOfToday();
  const inDay = startOfDay(checkIn);
  const outDay = startOfDay(checkOut);
  const errors = {};

  if (Number.isNaN(inDay.getTime()) || Number.isNaN(outDay.getTime())) {
    errors.checkIn = "Please select valid dates.";
    return { valid: false, errors, nights: 0 };
  }

  if (inDay.getTime() < today.getTime()) {
    errors.checkIn = "Check-in cannot be in the past. Choose today or later.";
  }

  const maxCheckIn = addDays(today, MAX_ADVANCE_BOOKING_DAYS);
  if (inDay.getTime() > maxCheckIn.getTime()) {
    errors.checkIn = `Check-in can be at most ${MAX_ADVANCE_BOOKING_DAYS} days ahead.`;
  }

  const nights = daysBetween(inDay, outDay);

  if (outDay.getTime() <= inDay.getTime()) {
    errors.checkOut = "Check-out must be after check-in.";
  } else if (nights < MIN_STAY_NIGHTS) {
    errors.checkOut = `Minimum stay is ${MIN_STAY_NIGHTS} night.`;
  } else if (nights > MAX_STAY_NIGHTS) {
    errors.checkOut = `Maximum stay is ${MAX_STAY_NIGHTS} nights per booking.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    nights,
  };
}

export function defaultCheckOutAfter(checkIn, currentCheckOut) {
  const minOut = addDays(checkIn, MIN_STAY_NIGHTS);
  const out = startOfDay(currentCheckOut);
  const maxOut = addDays(checkIn, MAX_STAY_NIGHTS);
  if (out.getTime() <= startOfDay(checkIn).getTime()) return minOut;
  if (out.getTime() > maxOut.getTime()) return minOut;
  return out;
}

/** Default check-in at 2:00 PM local */
export const DEFAULT_CHECK_IN_HOUR = 14;
export const DEFAULT_CHECK_IN_MINUTE = 0;

export function applyCheckInTime(date, hour = DEFAULT_CHECK_IN_HOUR, minute = DEFAULT_CHECK_IN_MINUTE) {
  const d = new Date(date);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function formatDisplayTime(date) {
  return applyCheckInTime(date).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getInitialBookingDates() {
  const checkIn = applyCheckInTime(startOfToday());
  const checkOut = addDays(startOfDay(checkIn), 7);
  return { checkIn, checkOut };
}

/**
 * Merge date-only check-in with chosen hour/minute.
 */
export function mergeCheckInDateAndTime(checkInDate, checkInTime) {
  const day = startOfDay(checkInDate);
  const t = checkInTime || checkInDate;
  return applyCheckInTime(day, t.getHours(), t.getMinutes());
}
