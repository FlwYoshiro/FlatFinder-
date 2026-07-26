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
  if (!date || Number.isNaN(new Date(date).getTime())) return "—";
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

/**
 * @returns {{ valid: boolean, errors: { checkIn?: string, checkOut?: string }, nights: number }}
 */
export function validateBookingDates(checkIn, checkOut) {
  const today = startOfToday();
  const errors = {};

  if (!checkIn) {
    errors.checkIn = "Please select a check-in date.";
  }

  if (!checkOut) {
    errors.checkOut = "Please select a check-out date.";
  }

  if (!checkIn || !checkOut) {
    return { valid: false, errors, nights: 0 };
  }

  const inDay = startOfDay(checkIn);
  const outDay = startOfDay(checkOut);

  if (Number.isNaN(inDay.getTime()) || Number.isNaN(outDay.getTime())) {
    errors.checkIn = "Please select valid dates.";
    return { valid: false, errors, nights: 0 };
  }

  const now = new Date();
  if (inDay.getTime() < today.getTime()) {
    errors.checkIn = "Check-in cannot be in the past. Choose today or later.";
  }

  if (inDay.getTime() === today.getTime() && checkIn.getTime() < now.getTime()) {
    errors.checkInTime = "Check-in time must be later than the current time.";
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
  if (out.getTime() > maxOut.getTime()) return maxOut;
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
  if (!date || Number.isNaN(new Date(date).getTime())) return "—";
  const d = new Date(date);
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getInitialBookingDates() {
  const checkIn = applyCheckInTime(startOfToday());
  const checkOut = applyCheckInTime(addDays(startOfDay(checkIn), 7), checkIn.getHours(), checkIn.getMinutes());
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
