import { useCallback, useEffect, useRef, useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { campuses, campusMap, campusDays, defaultCampusId } from "./schedules";
import { playSound, playSoundAndWait, unlockAudio, dueBells, secondsOfDay } from "./bell";
import { initNative, isNative, onRecordingAlert, clearRecordingNotification } from "./native";
import { speakRecordingCue } from "./speech";
import { acknowledgeCue, makeAlert, recentUnacknowledgedCue } from "./recording";
import { loadBellOffsetMinutes, saveBellOffsetMinutes, formatOffsetSign } from "./bellOffset";
import {
  formatClock24,
  formatRange,
  isBreak,
  pad2,
  parseRange,
} from "./scheduleView";
import RecordingAlert from "./RecordingAlert";
import FeedbackDialog from "./FeedbackDialog";
import UpdateDialog from "./UpdateDialog";
import { APP_VERSION } from "./appConfig";
import { getAppVersion, isAndroid, platformLabel } from "./platform";
import { checkForUpdates } from "./updates";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const CAMPUS_KEY = "rhema.campus";

const loadCampus = () => {
  try {
    const saved = localStorage.getItem(CAMPUS_KEY);
    if (saved && campusMap[saved]) return saved;
  } catch {
    // storage unavailable
  }
  return defaultCampusId;
};

const loadPage = (campusId) => {
  const campus = campusMap[campusId] || campuses[0];
  try {
    const saved = localStorage.getItem("page");
    if (saved && campus.days[saved]) return saved;
  } catch {
    // storage unavailable
  }
  const today = DAYS[new Date().getDay()].toLowerCase();
  return campus.days[today] ? today : campusDays(campus)[0];
};

const classLabel = (day) =>
  day?.heading?.includes("Night") ? "Night class" : "Weekend class";

export default function App() {
  const [campusId, setCampusId] = useState(loadCampus);
  const [page, setPage] = useState(() => loadPage(loadCampus()));
  const [now, setNow] = useState(() => new Date());
  const [audioLocked, setAudioLocked] = useState(false);
  const [recordingQueue, setRecordingQueue] = useState([]);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [updateResult, setUpdateResult] = useState(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [version, setVersion] = useState(APP_VERSION);
  const [bellOffsetMinutes, setBellOffsetMinutes] = useState(() => loadBellOffsetMinutes());
  const prevSec = useRef(null);
  const alertRef = useRef(null);
  const pageRef = useRef(page);
  pageRef.current = page;
  const campusRef = useRef(campusId);
  campusRef.current = campusId;
  // The bell engine runs in an interval; a ref keeps the current offset
  // available without restarting the interval whenever it changes.
  const offsetRef = useRef(bellOffsetMinutes);
  offsetRef.current = bellOffsetMinutes;

  const recordingAlert = recordingQueue[0] || null;

  const enqueueRecordingAlert = useCallback((alert) => {
    if (!alert) return;
    setRecordingQueue((queue) =>
      queue.some((item) => item.key === alert.key) ? queue : [...queue, alert],
    );
  }, []);

  const confirmRecording = useCallback(async (alert) => {
    try {
      acknowledgeCue(alert);
    } catch {
      // If storage is unavailable the alert will simply show again next launch.
    }
    await clearRecordingNotification(alert.notificationId);
    setRecordingQueue((queue) => queue.filter((item) => item.key !== alert.key));
    toast.success(
      alert.action === "start" ? "Recording start confirmed" : "Recording stop confirmed",
      { toastId: `recording-${alert.key}` },
    );
  }, []);

  const checkRecentRecordingCue = useCallback(() => {
    const activePage = campusMap[campusRef.current]?.days[pageRef.current];
    if (!activePage) return;
    const now = new Date();
    // Only catch up on today's schedule. Another day's bell is not "recent"
    // just because its time of day matches the clock.
    if (activePage.title !== DAYS[now.getDay()]) return;
    // Shift the reference "now" back by the offset so a cue whose bell was
    // delayed/advanced is still detected within the 12-minute window.
    const offsetSec = bellOffsetMinutes * 60;
    const adjustedNow = new Date(now.getTime() - offsetSec * 1000);
    enqueueRecordingAlert(recentUnacknowledgedCue(activePage.bells, adjustedNow));
  }, [enqueueRecordingAlert, bellOffsetMinutes]);

  const runUpdateCheck = useCallback(async () => {
    setCheckingUpdate(true);
    try {
      const result = await checkForUpdates();
      setUpdateResult(result);
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const openUpdates = () => {
    setUpdatesOpen(true);
    if (!updateResult) runUpdateCheck();
  };

  useEffect(() => {
    try {
      localStorage.setItem("page", page);
    } catch {
      // storage unavailable
    }
  }, [page]);

  useEffect(() => {
    try {
      localStorage.setItem(CAMPUS_KEY, campusId);
    } catch {
      // storage unavailable
    }
  }, [campusId]);

  // Persist the bell offset so it survives closing and reopening the app.
  useEffect(() => {
    try {
      saveBellOffsetMinutes(bellOffsetMinutes);
    } catch {
      // storage unavailable
    }
  }, [bellOffsetMinutes]);

  const changeBellOffset = (delta) => {
    setBellOffsetMinutes((current) => Math.min(120, Math.max(-120, current + delta)));
  };

  // Clock + bell engine.
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const sec = secondsOfDay(d);
      if (sec !== prevSec.current) {
        setNow(d);
        const active = campusMap[campusRef.current]?.days[pageRef.current];
        if (active) {
          // Bell-time offset layer: shifts every bell by the configured minutes
          // without touching the timetable itself. Positive = later, negative = earlier.
          const offsetSec = offsetRef.current * 60;
          const effPrev = prevSec.current == null ? null : prevSec.current - offsetSec;
          for (const bell of dueBells(active.bells, effPrev, sec - offsetSec)) {
            const playback = playSoundAndWait(bell.sound);
            playback.catch(() => setAudioLocked(true));
            // Android only: let the bell finish, then announce the recording cue.
            if (bell.recording && isAndroid()) {
              playback.then(() => speakRecordingCue(bell.recording)).catch(() => {});
            }
            toast.success(bell.message);

            // Layer the recording reminder on top of the unchanged bell.
            if (bell.recording) {
              const bellIndex = active.bells.indexOf(bell);
              enqueueRecordingAlert(makeAlert(bell, bellIndex, d));
            }
          }
        }
        prevSec.current = sec;
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [enqueueRecordingAlert]);

  useEffect(() => {
    initNative(() => campusMap[campusRef.current]?.days[pageRef.current]?.bells ?? []);
    // Detect whether the browser is blocking sound until a click. Where this
    // API is missing, the banner appears the first time a bell fails to play.
    if (navigator.getAutoplayPolicy?.("mediaelement") === "disallowed") setAudioLocked(true);

    const unsubscribe = onRecordingAlert((alert) => enqueueRecordingAlert(alert));
    const onFocus = () => checkRecentRecordingCue();
    const onVisibility = () => {
      if (!document.hidden) checkRecentRecordingCue();
    };
    const onNativeResume = () => checkRecentRecordingCue();

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("rhema:native-resume", onNativeResume);

    // Catch a recording cue that happened while the app was minimized/closed.
    checkRecentRecordingCue();

    return () => {
      unsubscribe?.();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("rhema:native-resume", onNativeResume);
    };
  }, [enqueueRecordingAlert, checkRecentRecordingCue]);

  // Ask Windows to restore/focus the window and flash the taskbar while a
  // recording warning is on screen. No-ops on web and Android.
  useEffect(() => {
    if (recordingAlert) {
      window.electron?.recordingAlert?.({
        action: recordingAlert.action,
        message: recordingAlert.message,
        time: recordingAlert.time,
      });
    } else {
      window.electron?.recordingAlertClear?.();
    }
    return () => window.electron?.recordingAlertClear?.();
  }, [recordingAlert?.key]);

  // The backdrop stays colourful down to the alert and turns grey below it,
  // exactly like the design. --cut is the alert's bottom edge.
  useEffect(() => {
    const el = alertRef.current;
    if (!el) return;
    const update = () =>
      document.body.style.setProperty(
        "--cut",
        `${Math.round(el.getBoundingClientRect().bottom + 4)}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      document.body.style.removeProperty("--cut");
    };
  }, []);

  useEffect(() => {
    let live = true;
    getAppVersion().then((value) => {
      if (live) setVersion(value);
    });
    return () => {
      live = false;
    };
  }, []);

  const enableSound = async () => {
    await unlockAudio();
    setAudioLocked(false);
  };

  const ringBell = () => {
    playSound("final").then(() => setAudioLocked(false)).catch(() => {});
    toast.success("Final Bell Rang");
  };

  const choosePage = (id) => setPage(id);

  const chooseCampus = (id) => {
    if (!campusMap[id] || id === campusId) return;
    setCampusId(id);
    const campus = campusMap[id];
    if (!campus.days[pageRef.current]) {
      const today = DAYS[new Date().getDay()].toLowerCase();
      setPage(campus.days[today] ? today : campusDays(campus)[0]);
    }
    // Do not replay bells that passed while another campus was shown.
    prevSec.current = null;
  };

  const campus = campusMap[campusId] || campuses[0];
  const active = campus.days[page];
  const today = DAYS[now.getDay()];
  const isToday = active?.title === today;
  const offset = bellOffsetMinutes;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const displayMinutes = nowMinutes - offset;

  const rows = (active?.table ?? []).map((row) => ({
    ...row,
    ...(parseRange(row.time) ?? {}),
  }));

  let nextBell = null;
  if (isToday && active) {
    const nowSec = secondsOfDay(now);
    nextBell = active.bells.find((bell) => {
      const t = bell.time.split(":").reduce((acc, part) => acc * 60 + Number(part), 0);
      return t + offset * 60 > nowSec;
    });
  }
  let nextText = null;
  if (isToday && active) {
    if (nextBell) {
      const bellSec = nextBell.time.split(":").reduce((acc, part) => acc * 60 + Number(part), 0);
      const remaining = bellSec + offset * 60 - secondsOfDay(now);
      const h = Math.floor(remaining / 3600);
      const m = Math.floor((remaining % 3600) / 60);
      const s = remaining % 60;
      nextText = <>Next bell in <b>{h ? `${h}:` : ""}{pad2(m)}:{pad2(s)}</b></>;
    } else {
      nextText = "No more bells today";
    }
  } else if (active) {
    nextText = `Showing ${active.title}. Bells ring on ${today}'s times.`;
  }

  const hh = now.getHours() % 12 || 12;
  const meridiem = now.getHours() >= 12 ? "PM" : "AM";
  const offsetNote =
    offset === 0
      ? "Current offset: 0 min. Bells ring on time."
      : `Current offset: ${formatOffsetSign(offset)}. A 19:00 bell rings at ${formatClock24(1140 + offset)}.`;

  return (
    <>
      {/* Kept outside .app: it is a fixed overlay and must not take a grid row. */}
      <ToastContainer position="top-right" autoClose={8000} />
      <div className="app">

      <header>
        <img src="./icon.png" alt="Rhema Nigeria" />
        <div className="brand">Rhema Nigeria</div>
        <label className="campus-pick">
          <span>Campus</span>
          <select
            value={campusId}
            aria-label="Campus"
            onChange={(e) => chooseCampus(e.target.value)}
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="keep">
          <span className="dot" />
          <div>
            <b>Keep this {isNative || window.electron ? "app" : "page"} open.</b>
            <br />
            Time synced to this device.
          </div>
        </div>
      </header>

      <nav aria-label="Class and day">
        {campus.groups.map((group) => (
          <div className="grp" key={group.label}>
            <span>{group.label}</span>
            {group.days.map((id) => (
              <button
                key={id}
                type="button"
                className="chip"
                aria-pressed={page === id}
                onClick={() => choosePage(id)}
              >
                {campus.days[id].title.slice(0, 3)}
              </button>
            ))}
          </div>
        ))}
      </nav>

      {audioLocked ? (
        <div className="alert" role="status" ref={alertRef}>
          <span><b>Bell sound is blocked.</b> Allow sound so the bells ring.</span>
          <button type="button" onClick={enableSound}>Enable sound</button>
        </div>
      ) : (
        <div className="alert" role="status" ref={alertRef}>
          <span>
            <b>Recording reminders are on.</b> Red at every session start, amber
            at every session end. Confirm each to clear it.
          </span>
        </div>
      )}

      <main>
        <section className="left">
          <div className="clock">
            <div className="date">
              {DAYS[now.getDay()]}, <br />
              {now.getDate()} {now.toLocaleDateString("en-GB", { month: "short" })},{" "}
              {now.getFullYear()}
            </div>
            <div className="time">
              {hh}:{pad2(now.getMinutes())}:{pad2(now.getSeconds())}
              <small>{meridiem}</small>
            </div>
            <div className="next">{nextText}</div>
          </div>

          <button className="ring" type="button" onClick={ringBell}>
            Ring bell
          </button>

          <div className="off">
            <h2>Bell time offset</h2>
            <div className="row">
              <input
                type="number"
                step="1"
                min={-120}
                max={120}
                value={bellOffsetMinutes}
                aria-label="Minutes offset"
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (Number.isFinite(v)) setBellOffsetMinutes(Math.min(120, Math.max(-120, v)));
                }}
              />
              <button
                type="button"
                className="reset"
                onClick={() => setBellOffsetMinutes(0)}
                disabled={bellOffsetMinutes === 0}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => changeBellOffset(-5)}
                disabled={bellOffsetMinutes <= -120}
              >
                −5
              </button>
              <button
                type="button"
                onClick={() => changeBellOffset(5)}
                disabled={bellOffsetMinutes >= 120}
              >
                +5
              </button>
            </div>
            <p>{offsetNote}</p>
          </div>
        </section>

        <section className="sched">
          <h1>
            <div>{active ? `${active.title} schedule` : "Schedule"}</div>
            <span>{classLabel(active)}</span>
          </h1>
          <ul className={`list${rows.length > 10 ? " long" : ""}`}>
            {rows.map((row, index) => {
              const hasRange = row.start != null && row.end != null;
              const isNow =
                isToday && hasRange && displayMinutes >= row.start && displayMinutes < row.end;
              const past = isToday && hasRange && displayMinutes >= row.end;
              const brk = isBreak(row.event);
              const pct = isNow
                ? Math.min(
                    100,
                    (((displayMinutes - row.start) * 60 + now.getSeconds()) /
                      ((row.end - row.start) * 60)) *
                      100,
                  )
                : 0;
              return (
                <li
                  key={`${row.time}-${index}`}
                  className={[brk ? "brk" : "", isNow ? "now" : "", past ? "past" : ""]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="t">
                    {hasRange ? formatRange(row.start, row.end, offset) : row.time}
                  </span>
                  <span className="e">{row.event}</span>
                  {isNow && (
                    <>
                      <span className="tag">Now</span>
                      <i className="bar" style={{ width: `${pct}%` }} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      <footer>
        <button type="button" onClick={() => setFeedbackOpen(true)}>Send feedback</button>
        <button type="button" onClick={openUpdates}>Check for updates</button>
        <span className="c">
          All Rights Reserved. © 2025 · v{version} · {platformLabel()}
        </span>
      </footer>

      {feedbackOpen && <FeedbackDialog onClose={() => setFeedbackOpen(false)} />}

      {updatesOpen && (
        <UpdateDialog
          result={updateResult}
          checking={checkingUpdate}
          onClose={() => {
            setUpdatesOpen(false);
            setUpdateResult(null);
          }}
          onCheckAgain={runUpdateCheck}
        />
      )}

      {recordingAlert && (
        <RecordingAlert alert={recordingAlert} onConfirm={confirmRecording} />
      )}
      </div>
    </>
  );
}
