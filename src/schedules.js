// Bell schedules, transcribed from the original rhemangtimer.vercel.app source.
// Each bell: [24h time "HH:MM:SS", sound, toast message, recording cue?]
//
// The optional fourth value is the recording-reminder cue layered on top of the
// timer. It does not change the bell at all:
//   "start" -> red "START RECORDING NOW" alert when the session begins
//   "stop"  -> amber "STOP RECORDING NOW" alert when the break begins
// Warning bells and "Close Meeting" intentionally have no cue.

const W = "warning";
const F = "final";

const nightBells = [
  // Session 1
  ["17:00:00", W, "Start Session 1", "start"],
  ["17:40:00", W, "Session 1: Warning Bell to Break Time"],
  ["17:50:00", F, "Session 1: Final Bell to Break Time", "stop"],
  // Session 2
  ["17:55:00", F, "Start Session 2", "start"],
  ["18:35:00", W, "Session 2: Warning Bell to Break Time"],
  ["18:45:00", F, "Session 2: Final Bell to Break Time", "stop"],
  // Session 3
  ["19:05:00", F, "Start Session 3", "start"],
  ["19:35:00", W, "Session 3: Warning Bell to Break Time"],
  ["19:45:00", F, "Session 3: Final Bell to Break Time", "stop"],
  // Session 4
  ["19:50:00", F, "Start Session 4", "start"],
  ["20:20:00", W, "Session 4: Warning Bell to Closing Time"],
  ["20:30:00", F, "Session 4: Final Bell to Closing Time", "stop"],
  // Close meeting
  ["20:40:00", F, "Close Meeting"],
];

const nightTable = [
  ["5.00 - 5.50pm", "Session 1"],
  ["5.50 - 5.55pm", "5 Minute break"],
  ["5.55 - 6.45pm", "Session 2"],
  ["6.45 - 7.05pm", "20 Minute break"],
  ["7.05 - 7.45pm", "Session 3"],
  ["7.45 - 7.50pm", "5 Minute break"],
  ["7.50 - 8.30pm", "Session 4"],
  ["8.30 - 8.40pm", "Notices"],
];

const dayBells = [
  ["08:00:00", W, "Prayer session", "start"],
  ["08:20:00", F, "Final Bell", "stop"],
  // Session 5
  ["08:30:00", W, "Break Over, Start Session", "start"],
  ["09:10:00", W, "Warning Bell"],
  ["09:20:00", F, "Final Bell", "stop"],
  // Session 6
  ["09:30:00", W, "Break Over, Start Session", "start"],
  ["10:10:00", W, "Warning Bell"],
  ["10:20:00", F, "Final Bell", "stop"],
  // Session 7
  ["10:40:00", W, "Break Over, Start Session", "start"],
  ["11:10:00", W, "Warning Bell"],
  ["11:20:00", F, "Final Bell", "stop"],
  // Session 8
  ["11:30:00", W, "Break Over, Start Session", "start"],
  ["12:10:00", W, "Warning Bell"],
  ["12:20:00", F, "Final Bell", "stop"],
  // Session 9
  ["13:30:00", W, "Break Over, Start Session", "start"],
  ["14:10:00", W, "Warning Bell"],
  ["14:20:00", F, "Final Bell", "stop"],
  // Session 10
  ["14:30:00", W, "Break Over, Start Session", "start"],
  ["15:10:00", W, "Warning Bell"],
  ["15:20:00", F, "Final Bell", "stop"],
  // Session 11
  ["15:40:00", W, "Break Over, Start Session", "start"],
  ["16:10:00", W, "Warning Bell"],
  ["16:20:00", F, "Final Bell", "stop"],
  // Session 12
  ["16:30:00", W, "Break Over, Start Session", "start"],
  ["17:10:00", W, "Warning Bell"],
  ["17:20:00", F, "Final Bell", "stop"],
  // Close meeting
  ["17:30:00", F, "Close Meeting"],
];

const dayTable = [
  ["8.00 - 8.20am", "Prayer"],
  ["8.20 - 8.30am", "10 Minute break"],
  ["8.30 - 9.20am", "Session 5"],
  ["9.20 - 9.30am", "10 Minute break"],
  ["9.30 - 10.20am", "Session 6"],
  ["10.20 - 10.40am", "20 Minute break"],
  ["10.40 - 11.20am", "Session 7"],
  ["11.20 - 11.30am", "10 Minute break"],
  ["11.30 - 12.20pm", "Session 8"],
  ["12.20 - 1.30pm", "Lunch break"],
  ["1.30 - 2.20pm", "Session 9"],
  ["2.20 - 2.30pm", "10 Minute break"],
  ["2.30 - 3.20pm", "Session 10"],
  ["3.20 - 3.40pm", "20 Minute break"],
  ["3.40 - 4.20pm", "Session 11"],
  ["4.20 - 4.30pm", "10 Minute break"],
  ["4.30 - 5.20pm", "Session 12"],
  ["5.20 - 5.30pm", "Notices"],
];

const toBells = (rows) =>
  rows.map(([time, sound, message, recording = null]) => ({ time, sound, message, recording }));
const toTable = (rows) => rows.map(([time, event]) => ({ time, event }));

const night = { bells: toBells(nightBells), table: toTable(nightTable) };
const day = { bells: toBells(dayBells), table: toTable(dayTable) };

// Pages, keyed by id. Matches the original sidebar menu and routes.
export const pages = {
  sunday: { title: "Sunday", heading: "Level 1 - Night Class", ...night },
  monday: { title: "Monday", heading: "Level 1 - Night Class", ...night },
  tuesday: { title: "Tuesday", heading: "Level 1 - Night Class", ...night },
  friday: { title: "Friday", heading: "Level 1 - Weekend Class", ...night },
  saturday: { title: "Saturday", heading: "Level 1 - Weekend Class", ...day },
};

// Campuses. Every campus carries its own complete timetable (days, bells and
// the display table), so one app can serve all of them and the user just picks
// their campus. Add a campus by adding an entry here -- it costs a few KB.
//
// Shape:
//   id:     short unique key, stored on the device
//   name:   shown in the campus picker
//   groups: how the day chips are grouped at the top ("Night", "Weekend", ...)
//   days:   full timetable per day, same shape as `pages` above
//
// Abuja is the headquarters and the default campus; `pages` above is its
// timetable.

// --- Helpers for campuses given as a plain timetable -------------------------
const mins = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
};
const hms = (t) => {
  const [h, m] = String(t).split(":");
  return `${String(h).padStart(2, "0")}:${String(m || 0).padStart(2, "0")}:00`;
};
const clock12 = (min) => {
  const h = Math.floor(min / 60) % 24;
  return `${h % 12 || 12}.${String(min % 60).padStart(2, "0")}`;
};
const ampm = (min) => (min >= 720 ? "pm" : "am");
const rangeText = (start, end) => `${clock12(start)} - ${clock12(end)}${ampm(end)}`;
const isSession = (event) => /session|school/i.test(event) && !/break/i.test(event);

// Build a day from [start "HH:MM", end "HH:MM", event] rows.
// A bell rings at the start of every row. Session starts are the recording
// "start" cue, and the first break after a session is the recording "stop" cue,
// matching how the Abuja timetable works.
const dayFromRows = (title, heading, rows) => {
  const table = toTable(rows.map(([s, e, event]) => [rangeText(mins(s), mins(e)), event]));
  const bells = [];
  let prevWasSession = false;
  for (const [s, , event] of rows) {
    const session = isSession(event);
    bells.push({
      time: hms(s),
      sound: session ? W : F,
      message: session ? `Start ${event}` : event,
      recording: session ? "start" : prevWasSession ? "stop" : null,
    });
    prevWasSession = session;
  }
  return { title, heading, bells: toBells(bells.map((b) => [b.time, b.sound, b.message, b.recording])), table };
};

// Port Harcourt: typical school weekend, Friday - Sunday.
const phFriday = [
  ["16:00", "16:50", "Healing School"],
  ["16:50", "17:00", "10 Minute Break"],
  ["17:00", "17:50", "1st Session"],
  ["17:50", "17:55", "5 Minutes Break"],
  ["17:55", "18:35", "Session 2"],
  ["18:35", "18:45", "10 Minute Break"],
  ["18:45", "19:35", "3rd Session"],
  ["19:35", "19:40", "5 Minutes Break"],
  ["19:40", "20:20", "4th Session"],
  ["20:20", "20:30", "Notices & Sign out"],
];
const phSaturday = [
  ["07:00", "07:50", "Prayer School"],
  ["07:50", "08:00", "10 Minute Break"],
  ["08:00", "08:40", "5th Session"],
  ["08:40", "08:50", "10 Minute Break"],
  ["08:50", "09:40", "6th Session"],
  ["09:40", "10:00", "20 Minute Break"],
  ["10:00", "10:40", "7th Session"],
  ["10:40", "10:50", "10 Minute Break"],
  ["10:50", "11:30", "8th Session"],
  ["11:30", "11:40", "Sign Out"],
  ["11:40", "12:30", "Lunch Break"],
  ["12:30", "13:10", "9th Session"],
  ["13:10", "13:20", "10 Minute Break"],
  ["13:20", "14:10", "10th Session"],
  // The PDF prints "1.10- 2.30pm" for this break; it follows the 10th session
  // (ends 2.10pm), so 2.10 - 2.30pm is the intended time.
  ["14:10", "14:30", "20 Minute Break"],
  ["14:30", "15:10", "11th Session"],
  ["15:10", "15:20", "10 Minute Break"],
  ["15:20", "16:00", "12th Session"],
  ["16:00", "16:20", "20 Minute Break"],
  ["16:20", "17:00", "1st Session"],
  ["17:00", "17:10", "10 Minute Break"],
  ["17:10", "18:00", "2nd Session"],
  ["18:00", "18:10", "10 Minute Break"],
  ["18:10", "19:00", "3rd Session"],
  ["19:00", "19:10", "10 Minute Break"],
  ["19:10", "19:50", "4th Session"],
  ["19:50", "20:00", "Notices"],
];
const phSunday = [
  ["14:00", "14:40", "5th Session"],
  ["14:40", "14:55", "15 Minute Break"],
  ["14:55", "15:35", "6th Session"],
  ["15:35", "15:40", "5 Minute Break"],
  ["15:40", "16:20", "7th Session"],
  ["16:20", "16:30", "10 Minute Break"],
  ["16:30", "17:20", "8th Session"],
  ["17:20", "17:25", "5 Minute Break"],
  ["17:25", "18:05", "9th Session"],
  ["18:05", "18:15", "10 Minute Break"],
  ["18:15", "18:55", "10th Session"],
  ["18:55", "19:00", "5 Minute Break"],
  ["19:00", "19:40", "11th Session"],
  ["19:40", "19:45", "10 Minute Break"],
  ["19:45", "20:25", "12th Session"],
  ["20:25", "20:35", "Notices"],
];
const ph = (title, rows) => dayFromRows(title, "Level 1 - Weekend Class", rows);

// Nasarawa: Level Two, Sunday - Tuesday.
const nasarawaRows = [
  ["17:00", "17:50", "Session 1"],
  ["17:50", "17:55", "5 Minutes Break"],
  ["17:55", "18:35", "Session 2"],
  ["18:35", "18:45", "10 Minutes Break"],
  ["18:45", "19:35", "Session 3"],
  ["19:35", "19:40", "5 Minutes Break"],
  ["19:40", "20:30", "Session 4"],
  ["20:30", "20:35", "Notices"],
];
const nasarawa = (title) => dayFromRows(title, "Level 2 - Night Class", nasarawaRows);

export const campuses = [
  {
    id: "abuja",
    name: "Abuja Campus",
    groups: [
      { label: "Night", days: ["sunday", "monday", "tuesday"] },
      { label: "Weekend", days: ["friday", "saturday"] },
    ],
    days: pages,
  },
  {
    id: "port-harcourt",
    name: "Port Harcourt Campus",
    groups: [{ label: "Weekend", days: ["friday", "saturday", "sunday"] }],
    days: {
      friday: ph("Friday", phFriday),
      saturday: ph("Saturday", phSaturday),
      sunday: ph("Sunday", phSunday),
    },
  },
  {
    id: "nasarawa",
    name: "Nasarawa Campus",
    groups: [{ label: "Night", days: ["sunday", "monday", "tuesday"] }],
    days: {
      sunday: nasarawa("Sunday"),
      monday: nasarawa("Monday"),
      tuesday: nasarawa("Tuesday"),
    },
  },
];

export const campusMap = Object.fromEntries(campuses.map((c) => [c.id, c]));
export const defaultCampusId = campuses[0].id;

// Every day of a campus, in the order the chips are shown.
export const campusDays = (campus) => campus.groups.flatMap((g) => g.days);

export const menu = [
  { id: "home", title: "Home", icon: "home" },
  { title: "Level 1 Night", icon: "alarmFill", children: ["sunday", "monday", "tuesday"] },
  { title: "Level 1 Weekend", icon: "alarm", children: ["friday", "saturday"] },
];

export const toSeconds = (hms) => {
  const [h, m, s] = hms.split(":").map(Number);
  return h * 3600 + m * 60 + s;
};
