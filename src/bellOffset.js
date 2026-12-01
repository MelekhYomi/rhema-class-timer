// Persisted bell-time offset (in minutes), applied on top of every scheduled
// bell so all bells ring earlier or later without touching the timetable itself.
//
// Positive minutes  -> delay (bells ring later)
// Negative minutes  -> advance (bells ring earlier)
//
// Example: with offset +5, a bell set for 19:00 rings at 19:05.
// Example: with offset -5, a bell set for 19:00 rings at 18:55.
//
// Stored in localStorage so it survives closing and reopening the app.
const KEY = "rhema.bellOffsetMinutes";
const MIN_MINUTES = -120;
const MAX_MINUTES = 120;

export function loadBellOffsetMinutes() {
  try {
    const value = parseInt(localStorage.getItem(KEY), 10);
    if (Number.isFinite(value)) {
      return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, value));
    }
  } catch {
    // storage unavailable
  }
  return 0;
}

export function saveBellOffsetMinutes(minutes) {
  const value = Math.min(
    MAX_MINUTES,
    Math.max(MIN_MINUTES, parseInt(minutes, 10) || 0),
  );
  try {
    localStorage.setItem(KEY, String(value));
  } catch {
    // storage unavailable
  }
  return value;
}

export function bellOffsetSeconds() {
  return loadBellOffsetMinutes() * 60;
}

export function formatOffsetSign(minutes) {
  if (minutes > 0) return `+${minutes} min`;
  if (minutes < 0) return `${minutes} min`;
  return "0 min";
}
