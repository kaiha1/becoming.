export const tables = [
  "food_logs",
  "exercise_logs",
  "water_logs",
  "daily_checkins",
  "milestones",
  "weight_logs",
  "saved_foods",
] as const;
export type Table = (typeof tables)[number];
export type Value =
  string | number | boolean | null | Record<string, string | number>;
export type Entry = { id: string } & Record<string, Value>;
export type Journal = Record<Table, Entry[]>;
export const empty = (): Journal => ({
  food_logs: [],
  exercise_logs: [],
  water_logs: [],
  daily_checkins: [],
  milestones: [],
  weight_logs: [],
  saved_foods: [],
});
export function day(
  date = new Date(),
  tz = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export const dateOf = (key: string) => new Date(key + "T12:00:00");
export function shift(key: string, count: number) {
  const d = dateOf(key);
  d.setDate(d.getDate() + count);
  return day(d);
}
export function countdown(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}
export function stamp(key: string, time: string, tz: string) {
  const target = Date.parse(key + "T" + time + ":00Z");
  let ms = target;
  for (let i = 0; i < 4; i++) {
    const d = new Date(ms);
    const clock = d.toLocaleTimeString("en-GB", {
      timeZone: tz,
      hour12: false,
    });
    const delta = target - Date.parse(day(d, tz) + "T" + clock + "Z");
    if (!delta) return d.toISOString();
    ms += delta;
  }
  throw Error(
    "Choose another time. This local time falls within a daylight-saving change.",
  );
}
export function entries(rows: Entry[], key: string, tz: string) {
  return rows
    .filter((r) => day(new Date(String(r.logged_at)), tz) === key)
    .sort((a, b) => String(a.logged_at).localeCompare(String(b.logged_at)));
}
export function updated(rows: Entry[], id: string, row?: Entry) {
  const others = rows.filter((r) => r.id !== id);
  return row ? [...others, row] : others;
}
export const defaults = {
  first_name: "",
  age: "",
  height_cm: "",
  activity_level: "Moderate",
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  goals: "",
  measurement_units: "Metric",
  glass: 250,
  showWeight: false,
  hydration: false,
  checkin: false,
  milestone: false,
  reflection: false,
  onboarding_completed: false,
};
export type Profile = typeof defaults;
export const quotes = `Keep showing up for yourself.
Food does not define your worth.
{name}, trust the process.
Be patient with your progress.
Discipline includes knowing when to rest.
Make yourself proud.
Consistency over perfection.
If not now, when?
Remember why you started.
Give your day room to unfold.
A quiet start still counts.
Come back to what feels good.
Take a breath before the next step.
There is time to begin again.
Your pace belongs to you.
Let curiosity guide your choices.
Small rituals can steady a busy day.
Rest deserves a place in your plans.
Notice one thing that went well.
You can change your mind.
Bring kindness to your table.
Every season asks something different.
Walk at the pace of your thoughts.
Give yourself a little patience.
Find a moment to stretch.
A pause can be progress.
Choose a rhythm you can return to.
{name}, take today as it comes.
Notice how you feel after a walk.
Make room for the meals you love.
Listen when your body asks for rest.
Water and a quiet moment can be a start.
Write down something worth remembering.
Let a fresh page be a fresh start.
You deserve care on ordinary days.
Enjoy the company around your table.
Take the long view.
Return to a habit that feels like home.
Begin with what is within reach.
There is value in paying attention.
Your journal holds space for change.
Today can be simple.
Step outside for a moment of air.
Celebrate a moment of ease.
Find movement that feels like play.
Make time for the things that restore you.
A small choice is still yours.
Let your reflection be honest and kind.
Your needs can change with the day.
{name}, you can begin where you are.
Keep a little space for joy.
Try something new at your own pace.
One gentle step is enough to begin.
Give your attention to the present.
Let yourself enjoy a familiar meal.
Leave room for an unplanned rest.
A thoughtful check-in takes a moment.
Look for a routine that fits your life.
Be a good companion to yourself.
Close the day with kindness.`.split("\n");
export function dailyQuote(key: string, name: string) {
  return quotes[
    ((Math.floor(Date.parse(key) / 86400000) % quotes.length) + quotes.length) %
      quotes.length
  ]
    .replace("{name}, ", name ? name + ", " : "")
    .replace(/^./, (c) => c.toUpperCase());
}
