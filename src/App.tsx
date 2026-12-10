import { Records } from "./Records";
import { Heading } from "./Heading";
import { Calendar } from "./Calendar";
import { WeightHistory } from "./WeightHistory";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, Navigate, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Utensils,
  Footprints,
  Droplets,
  CalendarDays,
  ChartNoAxesColumn,
  Settings,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Plus,
  GlassWater,
  Flame,
  Check,
  Flag,
  BookOpen,
  Sun,
  Cloud,
  Monitor,
  ArrowRight,
  Sunrise,
  Sunset,
  Apple,
  Bookmark,
  Leaf,
} from "lucide-react";
import {
  type Entry,
  type Table,
  day,
  dateOf,
  shift,
  entries,
  countdown,
  dailyQuote,
  stamp,
} from "./model";
import { useJournal, change, db, load, message, repeatMeal } from "./store";
import { Editor, meals, nouns } from "./Editor";
import { Auth } from "./Account";
import { Chart } from "./Chart";
const Account = lazy(() => import("./Account"));
const nav = [
  ["Overview", "/", LayoutDashboard],
  ["Food Journal", "/food", Utensils],
  ["Movement", "/movement", Footprints],
  ["Hydration", "/hydration", Droplets],
  ["Calendar", "/calendar", CalendarDays],
  ["Progress", "/progress", ChartNoAxesColumn],
  ["Settings", "/settings", Settings],
] as const;
const fmt = (key: string, options: Intl.DateTimeFormatOptions) =>
  dateOf(key).toLocaleDateString("en-US", options);
const sum = (rows: Entry[], key: string) =>
  rows.reduce((a, r) => a + Number(r[key] || 0), 0);
export default function App() {
  const { data, profile, user, ready, error } = useJournal(),
    tz = profile.timezone;
  const [recovery, recover] = useState(false),
    [chosen, setDate] = useState(""),
    date = chosen || day(new Date(), tz),
    today = day(new Date(), tz);
  const [modal, open] = useState<{
      table: Table;
      row?: Entry;
      copy?: boolean;
    } | null>(null),
    [notice, notify] = useState(""),
    busy = useRef(false);
  const path = useLocation().pathname,
    section = nav.find((n) => n[1] === path)?.[0];
  useEffect(() => {
    open(null);
    notify("");
    setDate("");
  }, [user]);
  useEffect(() => {
    if (!db) {
      void load(null);
      const refresh = (e: StorageEvent) => {
        if (e.key === "becoming.device.v1" || e.key === null)
          void load(null, true);
      };
      window.addEventListener("storage", refresh);
      return () => window.removeEventListener("storage", refresh);
    }
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") recover(true);
      if (event !== "TOKEN_REFRESHED")
        void load(
          s?.user.id || null,
          useJournal.getState().ready &&
            useJournal.getState().user === (s?.user.id || null),
        );
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!db || !user) return;
    const sync = () => {
      if (document.visibilityState === "visible" && !busy.current)
        void load(user, true);
    };
    window.addEventListener("focus", sync);
    const timer = window.setInterval(sync, 60000);
    return () => {
      window.removeEventListener("focus", sync);
      clearInterval(timer);
    };
  }, [user]);
  useEffect(() => {
    if (!ready) return;
    function remind() {
      const now = new Date(),
        key = day(now, tz),
        hour = Number(
          now.toLocaleTimeString("en-GB", { hour: "2-digit", timeZone: tz }),
        );
      const items = [
        profile.hydration &&
          hour >= 8 &&
          hour <= 21 && [
            "water" + Math.floor(hour / 2),
            "Time for a water break.",
          ],
        profile.checkin &&
          hour >= 18 &&
          !data.daily_checkins.some(
            (r) => r.checkin_date === key && r.completed,
          ) && ["check", "Take a moment for your daily check-in."],
        profile.reflection &&
          dateOf(key).getDay() === 0 && [
            "week",
            "Your weekly reflection is ready.",
          ],
        profile.milestone &&
          data.milestones.some(
            (r) => r.target_date === key && !r.completed,
          ) && ["goal", "You have a milestone today."],
      ];
      for (const item of items) {
        if (!item) continue;
        const id = [user || "device", key, item[0]].join("/");
        if (sessionStorage.getItem(id)) continue;
        sessionStorage.setItem(id, "1");
        notify(item[1]);
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("becoming.", { body: item[1] });
          } catch {
            /* In-app message is already visible. */
          }
        }
      }
    }
    remind();
    const id = setInterval(remind, 60000);
    return () => clearInterval(id);
  }, [profile, ready, tz, data, user]);
  async function act(fn: () => Promise<void>, msg = "Saved.") {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
      notify(msg);
    } catch (e) {
      notify(message(e));
    } finally {
      busy.current = false;
    }
  }
  if (!ready) return <main className="auth">Opening your journal…</main>;
  if (error)
    return (
      <main className="auth">
        <p role="alert">{error}</p>
        <button onClick={() => void load(user)}>Retry loading journal</button>
      </main>
    );
  if (db && (!user || recovery))
    return <Auth recovery={recovery} done={() => recover(false)} />;
  if (db && !profile.onboarding_completed)
    return (
      <main className="auth">
        <Suspense>
          <Account onboard />
        </Suspense>
      </main>
    );
  if (!section) return <Navigate to="/" replace />;
  const food = entries(data.food_logs, date, tz),
    water = entries(data.water_logs, date, tz),
    motion = entries(data.exercise_logs, date, tz),
    ml = sum(water, "amount_ml"),
    mins = sum(motion, "duration_minutes"),
    glass = profile.glass;
  const check = data.daily_checkins.find((r) => r.checkin_date === date),
    done = !!check?.completed;
  const next = data.milestones
    .filter((r) => !r.completed && String(r.target_date) >= date)
    .sort((a, b) =>
      String(a.target_date).localeCompare(String(b.target_date)),
    )[0];
  const edit = (table: Table, row?: Entry, copy = false) =>
    open({ table, row, copy });
  const quickWater = () =>
    act(async () => {
      const id = crypto.randomUUID();
      await change("water_logs", id, {
        id,
        amount_ml: glass,
        logged_at: stamp(
          date,
          new Date().toLocaleTimeString("en-GB", {
            timeZone: tz,
            hour: "2-digit",
            minute: "2-digit",
          }),
          tz,
        ),
      });
    }, glass + " ml added.");
  const toggle = () =>
    act(
      async () => {
        const id = check?.id || crypto.randomUUID();
        await change("daily_checkins", id, {
          ...check,
          id,
          checkin_date: date,
          completed: !done,
        });
      },
      done ? "Check-in unmarked." : "Check-in saved.",
    );
  const add = (t: Table, label: string) => (
    <button className="soft" onClick={() => edit(t)}>
      <Plus size={14} />
      {label}
    </button>
  );
  const remove = (t: Table, r: Entry) => {
    if (confirm("Delete this " + nouns[t] + " entry?"))
      void act(() => change(t, r.id), "Entry deleted.");
  };
  const list = (table: Table, rows: Entry[]) => (
    <Records table={table} rows={rows} edit={edit} remove={remove} act={act} />
  );
  const overview = path === "/",
    hour = Number(
      new Date().toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit" }),
    ),
    greeting =
      "Good " +
      (hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening") +
      (profile.first_name ? ", " + profile.first_name : "") +
      ".";
  const cal = (
    <Calendar
      date={date}
      pick={setDate}
      checks={data.daily_checkins}
      milestones={data.milestones}
    />
  );
  const foodCard = (
    <section className="card">
      <Heading icon={Utensils} title="Food journal">
        {add("food_logs", "Log food")}
      </Heading>
      <div className="tablehead">
        <span>MEAL</span>
        <span>ENTRY</span>
      </div>
      {meals.map((m, i) => {
        const rows = food.filter((r) => r.meal_type === m);
        const I = [Sunrise, Sun, Sunset, Apple][i];
        return (
          <div className="mealrow" key={m}>
            <span>
              <I size={15} />
              {m}
            </span>
            <span className={!rows.length ? "muted" : ""}>
              {rows.map((r) => r.food_name).join(", ") || "No entries yet"}
            </span>
          </div>
        );
      })}
      <Link className="footerlink" to="/food">
        Open food journal <ArrowRight />
      </Link>
    </section>
  );
  const waterCard = (
    <section className="card water">
      <Heading icon={Droplets} title="Hydration">
        <button className="soft" onClick={quickWater}>
          <Plus size={14} />
          {glass} ml
        </button>
      </Heading>
      <div className="glasses">
        {Array.from({ length: 8 }, (_, i) => (
          <GlassWater
            key={i}
            size={25}
            fill={ml > i * glass ? "#96ad91" : "none"}
            strokeWidth={1.25}
          />
        ))}
      </div>
      <small>
        {ml.toLocaleString()} ml logged · {glass} ml per glass
      </small>
    </section>
  );
  const moveCard = (
    <section className="card">
      <Heading icon={Footprints} title="Movement">
        {add("exercise_logs", "Log activity")}
      </Heading>
      <p className="movementline">
        <Footprints size={16} />
        {motion.length
          ? motion.map((r) => r.exercise_name).join(", ")
          : "No activities logged"}
        <b>{mins} min</b>
      </p>
    </section>
  );
  const weekStart = shift(date, -((dateOf(date).getDay() + 6) % 7)),
    weekEnd = shift(weekStart, 6);
  const periods = (table: Table, field: string, unit: string) => {
    const grouped = data[table].map((r) => ({
      d: day(new Date(String(r.logged_at)), tz),
      v: Number(r[field]),
    }));
    return (
      <div className="summary">
        {[
          [
            "This week",
            grouped.filter((r) => r.d >= weekStart && r.d <= weekEnd),
          ],
          [
            "This month",
            grouped.filter((r) => r.d.startsWith(date.slice(0, 7))),
          ],
        ].map(([label, rows]) => (
          <div key={String(label)}>
            <small>{String(label)}</small>
            <strong>
              {(rows as { v: number }[]).reduce((a, r) => a + r.v, 0)} {unit}
            </strong>
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="shell">
      <aside>
        <Link className="brand" to="/">
          becoming<span>.</span>
        </Link>
        <div className="navlabel">WORKSPACE</div>
        <nav>
          {nav.map(([title, to, I]) => (
            <NavLink key={to} to={to} end>
              <I size={17} />
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="sidefoot">
          <Leaf size={18} />
          <span>Personal journal</span>
        </div>
      </aside>
      <main className="main">
        <header>
          <div className="crumb">
            <BookOpen size={16} />
            My workspace <i>/</i>
            <strong>{section}</strong>
          </div>
          <div className="headright">
            <span className="device">
              {db ? <Cloud /> : <Monitor />}
              {db ? "Cloud journal" : "Device journal"}
            </span>
            <Link
              className="avatar"
              aria-label="Profile settings"
              to="/settings"
            >
              {profile.first_name?.[0]?.toUpperCase() || <Leaf size={17} />}
            </Link>
          </div>
        </header>
        <div className="content">
          <div className="intro">
            <div>
              <div className="eyebrow">
                {fmt(date, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </div>
              <h1>{overview ? greeting : section}</h1>
              <p>
                {overview
                  ? "You are what you eat and do."
                  : (
                      {
                        "Food Journal":
                          "Meals, ingredients and the foods you return to.",
                        Movement: "Your activity journal.",
                        Hydration: "Your daily water journal.",
                        Progress:
                          "Trends, milestones and personal reflections.",
                        Calendar: "Your monthly check-ins and journal history.",
                        Settings: "Manage your personal journal.",
                      } as Record<string, string>
                    )[section]}
              </p>
            </div>
            {path !== "/settings" && (
              <div className="datepick">
                <button
                  aria-label="Previous day"
                  onClick={() => setDate(shift(date, -1))}
                >
                  <ChevronLeft />
                </button>
                <label>
                  <CalendarDays size={14} />
                  {date === today
                    ? "Today"
                    : fmt(date, { month: "short", day: "numeric" })}
                  <input
                    aria-label="Select journal date"
                    type="date"
                    value={date}
                    onChange={(e) => e.target.value && setDate(e.target.value)}
                  />
                </label>
                <button
                  aria-label="Next day"
                  onClick={() => setDate(shift(date, 1))}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
          {notice && (
            <div role="status" className="notice">
              {notice}
              <button onClick={() => notify("")}>Dismiss</button>
            </div>
          )}
          {overview && (
            <>
              <div className="quote">
                <div className="eyebrow">
                  <Leaf size={13} /> DAILY REFLECTION
                </div>
                <blockquote>{dailyQuote(date, profile.first_name)}</blockquote>
              </div>
              <div className="sectiontitle">
                <h2>Daily overview</h2>
                <span className="rule" />
              </div>
              <div className="stats">
                {[
                  [Utensils, "Food entries", food.length, "entries", "/food"],
                  [Droplets, "Water intake", ml, "ml", "/hydration"],
                  [Footprints, "Active time", mins, "min", "/movement"],
                  [
                    Flame,
                    "Check-in",
                    done ? "Complete" : "Open",
                    "",
                    "/calendar",
                  ],
                ].map(([I, title, value, unit, url], i) => {
                  const Icon = I as typeof Utensils;
                  return (
                    <Link className="stat" key={i} to={String(url)}>
                      <span className={"tile t" + i}>
                        <Icon size={16} />
                      </span>
                      <small>{String(title)}</small>
                      <strong>
                        {String(value)} <em>{String(unit)}</em>
                      </strong>
                      <ArrowUpRight className="statlink" size={13} />
                    </Link>
                  );
                })}
              </div>
              <div className="dashboard">
                <div>{foodCard}</div>
                <div className="stack">
                  {waterCard}
                  {moveCard}
                </div>
              </div>
              <div className="dashboard lower">
                <section className="card">
                  <Heading icon={ChartNoAxesColumn} title="Weekly activity" />
                  <small>
                    Minutes of movement ·{" "}
                    {fmt(weekStart, { month: "short", day: "numeric" })} –{" "}
                    {fmt(weekEnd, { month: "short", day: "numeric" })}
                  </small>
                  <Chart rows={data.exercise_logs} date={date} tz={tz} />
                </section>
                <section className="card">
                  <Heading icon={CalendarDays} title="Monthly check-in" />
                  {cal}
                  <button className="footerlink" onClick={toggle}>
                    <Check />
                    {done ? "Unmark check-in" : "Check in for this day"}
                  </button>
                </section>
              </div>
              <section className="card milestone">
                <Flag />
                <div>
                  <small>Next personal milestone</small>
                  <strong>
                    {next
                      ? next.title +
                        " · " +
                        countdown(date, String(next.target_date)) +
                        " days remaining"
                      : "No upcoming milestone"}
                  </strong>
                </div>
                {add("milestones", "Add milestone")}
              </section>
            </>
          )}
          {path === "/food" && (
            <>
              <section className="card">
                <Heading icon={Utensils} title="Daily meals">
                  {add("food_logs", "Log food")}
                </Heading>
                {meals.map((m) => (
                  <div key={m}>
                    <h3>{m}</h3>
                    {list(
                      "food_logs",
                      food.filter((r) => r.meal_type === m),
                    )}
                  </div>
                ))}
              </section>
              <section className="card">
                <Heading icon={Bookmark} title="Favourites & custom foods">
                  {add("saved_foods", "Custom food")}
                </Heading>
                {list("saved_foods", data.saved_foods)}
              </section>
              <section className="card">
                <h2>Repeat a previous meal</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const rows = entries(
                      data.food_logs,
                      String(f.get("from")),
                      tz,
                    ).filter((r) => r.meal_type === f.get("meal"));
                    if (!rows.length) {
                      notify("No entries for that meal and date.");
                      return;
                    }
                    void act(
                      () => repeatMeal(rows, date, tz),
                      "Meal copied to " + date + ".",
                    );
                  }}
                >
                  <div className="pair">
                    <label>
                      From date
                      <input
                        type="date"
                        name="from"
                        defaultValue={shift(date, -1)}
                        required
                      />
                    </label>
                    <label>
                      Meal
                      <select name="meal">
                        {meals.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button>Copy meal to {date}</button>
                </form>
                <h3>Previously logged foods</h3>
                {list(
                  "food_logs",
                  data.food_logs
                    .filter((r) => !food.some((f) => f.id === r.id))
                    .sort((a, b) =>
                      String(b.logged_at).localeCompare(String(a.logged_at)),
                    ),
                )}
              </section>
            </>
          )}
          {path === "/movement" && (
            <>
              {moveCard}
              <section className="card">
                {periods("exercise_logs", "duration_minutes", "min")}
                <Chart date={date} tz={tz} rows={data.exercise_logs} />
                {list("exercise_logs", motion)}
              </section>
            </>
          )}
          {path === "/hydration" && (
            <>
              {waterCard}
              <section className="card">
                <Heading icon={GlassWater} title="Daily water entries">
                  {add("water_logs", "Custom amount")}
                </Heading>
                {list("water_logs", water)}
                {periods("water_logs", "amount_ml", "ml")}
                <Chart
                  date={date}
                  tz={tz}
                  rows={data.water_logs}
                  field="amount_ml"
                />
              </section>
            </>
          )}
          {path === "/calendar" && (
            <div className="dashboard">
              <section className="card">
                <Heading
                  icon={CalendarDays}
                  title="Check-in calendar"
                ></Heading>
                {cal}
              </section>
              <section className="card">
                <h2>{fmt(date, { month: "long", day: "numeric" })}</h2>
                <button className="primary" onClick={toggle}>
                  {done ? "Unmark check-in" : "Complete check-in"}
                </button>
                <p>{String(check?.notes || "")}</p>
                <button onClick={() => edit("daily_checkins", check)}>
                  Write reflection
                </button>
                {check && (
                  <button onClick={() => remove("daily_checkins", check)}>
                    Delete check-in
                  </button>
                )}
                <h3>Daily records</h3>
                {list("food_logs", food)}
                {list("exercise_logs", motion)}
                {list("water_logs", water)}
                <h3>Milestones</h3>
                {list(
                  "milestones",
                  data.milestones.filter((r) => r.target_date === date),
                )}
              </section>
            </div>
          )}
          {path === "/progress" && (
            <>
              <section className="card">
                <Heading icon={ChartNoAxesColumn} title="Activity trends" />
                {periods("exercise_logs", "duration_minutes", "min")}
                <Chart rows={data.exercise_logs} date={date} tz={tz} />
              </section>
              <section className="card">
                <Heading icon={Flag} title="Personal milestones">
                  {add("milestones", "Add milestone")}
                </Heading>
                {list("milestones", data.milestones)}
              </section>
              <section className="card">
                <Heading icon={BookOpen} title="Reflections">
                  <button onClick={() => edit("daily_checkins", check)}>
                    Write reflection
                  </button>
                </Heading>
                {data.daily_checkins
                  .filter((r) => r.notes)
                  .map((r) => (
                    <p key={r.id}>
                      <b>{String(r.checkin_date)}</b> · {String(r.notes)}{" "}
                      <button onClick={() => remove("daily_checkins", r)}>
                        Delete check-in
                      </button>
                    </p>
                  ))}
              </section>
              {profile.showWeight && (
                <section className="card">
                  <Heading icon={ChartNoAxesColumn} title="Weight history">
                    {add("weight_logs", "Measurement")}
                  </Heading>
                  <WeightHistory
                    rows={data.weight_logs}
                    imperial={profile.measurement_units === "Imperial"}
                    tz={tz}
                  />
                  {list("weight_logs", data.weight_logs)}
                </section>
              )}
            </>
          )}
          {path === "/settings" && (
            <Suspense fallback="Loading settings…">
              <Account />
            </Suspense>
          )}
        </div>
      </main>
      <nav className="mobile">
        {nav.map(([title, to, I]) => (
          <NavLink key={to} to={to} end>
            <I size={18} />
            {title === "Food Journal"
              ? "Food"
              : title === "Movement"
                ? "Move"
                : title === "Hydration"
                  ? "Water"
                  : title}
          </NavLink>
        ))}
      </nav>
      {modal && <Editor {...modal} date={date} close={() => open(null)} />}
    </div>
  );
}
