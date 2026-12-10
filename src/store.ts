import { createClient } from "@supabase/supabase-js";
import { create } from "zustand";
import {
  defaults,
  empty,
  stamp,
  tables,
  updated,
  type Table,
  type Journal,
  type Entry,
  type Profile,
} from "./model";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const db = url && key ? createClient(url, key) : null;
const deviceKey = "becoming.device.v1";
type State = {
  data: Journal;
  profile: Profile;
  user: string | null;
  ready: boolean;
  error: string;
};
export const useJournal = create<State>(() => ({
  data: empty(),
  profile: defaults,
  user: null,
  ready: false,
  error: "",
}));
let epoch = 0;
export async function load(user: string | null, background = false) {
  if (Boolean(url) !== Boolean(key)) {
    useJournal.setState({
      ready: true,
      error:
        "Configure both Supabase environment variables and restart the app.",
    });
    return;
  }
  const version = ++epoch;
  if (!background)
    useJournal.setState({
      ready: false,
      user,
      error: "",
      data: empty(),
      profile: defaults,
    });
  try {
    let data = empty(),
      profile = { ...defaults };
    if (db && user) {
      await Promise.all(
        tables.map(async (t) => {
          const rows: Entry[] = [];
          for (let start = 0; ; start += 500) {
            const result = await db!
              .from(t)
              .select("*")
              .eq("user_id", user)
              .order("id")
              .range(start, start + 499);
            if (result.error) throw result.error;
            rows.push(...result.data);
            if (result.data.length < 500) break;
          }
          data[t] = rows;
        }),
      );
      const { data: p, error } = await db
        .from("profiles")
        .select("*")
        .eq("id", user)
        .maybeSingle();
      if (error) throw error;
      const pref = await db
        .from("preferences")
        .select("*")
        .eq("user_id", user)
        .maybeSingle();
      if (pref.error) throw pref.error;
      profile = {
        ...defaults,
        ...p,
        ...pref.data?.reminder_settings,
        measurement_units: pref.data?.measurement_units || "Metric",
      };
    } else if (!db) {
      const raw = localStorage.getItem(deviceKey);
      if (raw) {
        const local = JSON.parse(raw);
        data = { ...empty(), ...local.data };
        profile = { ...defaults, ...local.profile };
      }
    }
    if (version === epoch)
      useJournal.setState({ data, profile, ready: true, error: "" });
  } catch (e) {
    if (version === epoch)
      useJournal.setState({ error: message(e), ready: true });
  }
}
export function message(e: unknown) {
  return typeof e === "object" && e && "message" in e
    ? String(e.message)
    : String(e);
}
function persist(data: Journal, profile: Profile) {
  if (!db) localStorage.setItem(deviceKey, JSON.stringify({ data, profile }));
}
export async function change(t: Table, id: string, row?: Entry) {
  const { user } = useJournal.getState();
  if (db) {
    if (!user) throw Error("Sign in to save.");
    const query = row
      ? db
          .from(t)
          .upsert(
            { ...row, user_id: user },
            {
              onConflict:
                t === "daily_checkins" ? "user_id,checkin_date" : "id",
            },
          )
      : db.from(t).delete().eq("id", id).eq("user_id", user);
    const { error } = await query;
    if (error) throw error;
  }
  const s = useJournal.getState();
  if (user !== s.user) return;
  epoch++;
  const data = { ...s.data, [t]: updated(s.data[t], id, row) };
  persist(data, s.profile);
  useJournal.setState({ data });
}
export async function saveProfile(
  profile: Profile,
  weight: number | null = null,
) {
  const { user, data } = useJournal.getState();
  if (db) {
    const { error } = await db.rpc("save_profile", { p: profile, w: weight });
    if (error) throw error;
    await load(user);
  } else {
    const next = { ...data };
    if (weight)
      next.weight_logs = [
        ...data.weight_logs,
        {
          id: crypto.randomUUID(),
          weight_kg: weight,
          logged_at: new Date().toISOString(),
        },
      ];
    persist(next, profile);
    useJournal.setState({ profile, data: next });
  }
}
export function clearLocal() {
  localStorage.removeItem(deviceKey);
  void load(null);
}

export async function repeatMeal(rows: Entry[], date: string, tz: string) {
  const { user, profile, data } = useJournal.getState();
  const copies = rows.map((r) => ({
    ...r,
    id: crypto.randomUUID(),
    logged_at: stamp(
      date,
      new Date(String(r.logged_at)).toLocaleTimeString("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
      }),
      tz,
    ),
    created_at: new Date().toISOString(),
  }));
  if (db) {
    const result = await db
      .from("food_logs")
      .insert(copies.map((r) => ({ ...r, user_id: user })));
    if (result.error) throw result.error;
  }
  if (user !== useJournal.getState().user) return;
  epoch++;
  const next = {
    ...useJournal.getState().data,
    food_logs: [
      ...(db ? useJournal.getState().data : data).food_logs,
      ...copies,
    ],
  };
  persist(next, profile);
  useJournal.setState({ data: next });
}
