import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { type Entry, type Table, stamp, day } from "./model";
import { change, message, useJournal } from "./store";
import type { Food } from "../api/food-search";
export const nouns: Record<Table, string> = {
  food_logs: "food",
  saved_foods: "custom food",
  exercise_logs: "movement",
  water_logs: "water",
  weight_logs: "measurement",
  milestones: "milestone",
  daily_checkins: "reflection",
};
export const meals = ["Breakfast", "Lunch", "Dinner", "Snacks"];
export function Editor({
  table,
  row,
  date,
  close,
  copy = false,
}: {
  table: Table;
  row?: Entry;
  date: string;
  close: () => void;
  copy?: boolean;
}) {
  const { profile } = useJournal(),
    tz = profile.timezone,
    imperial = profile.measurement_units === "Imperial";
  const dialog = useRef<HTMLDialogElement>(null),
    busy = useRef(false);
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [q, setQ] = useState(""),
    [foods, setFoods] = useState<Food[]>([]),
    [status, setStatus] = useState(""),
    [picked, pick] = useState<Food | null>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    setFoods([]);
    setStatus("");
    if (q.trim().length < 2) return;
    setStatus("Searching…");
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/food-search?q=" + encodeURIComponent(q), {
          signal: abort.signal,
        });
        const j = await r.json();
        if (!r.ok) throw Error(j.error);
        setFoods(j.foods);
        setStatus(
          j.warning ||
            (!j.foods.length ? "No matches. Enter the food below." : ""),
        );
      } catch (e) {
        if (!abort.signal.aborted)
          setStatus(
            e instanceof SyntaxError
              ? "Search requires Vercel Functions. Manual entry is available."
              : message(e),
          );
      }
    }, 400);
    return () => {
      clearTimeout(t);
      abort.abort();
    };
  }, [q]);
  const field = (
    key: string,
    label: string,
    type = "text",
    fallback: string | number = "",
    required = true,
    factor = 1,
  ) => (
    <label>
      {label}
      <input
        name={key}
        type={type}
        required={required}
        maxLength={key === "notes" ? 2000 : 200}
        min={
          type === "number"
            ? ["duration_minutes", "sets", "repetitions", "amount_ml"].includes(
                key,
              )
              ? 1
              : 0.001
            : undefined
        }
        step={
          type === "number"
            ? ["duration_minutes", "sets", "repetitions", "amount_ml"].includes(
                key,
              )
              ? 1
              : "any"
            : undefined
        }
        defaultValue={
          row?.[key] != null
            ? factor === 1
              ? String(row[key])
              : Number((Number(row[key]) * factor).toFixed(2))
            : fallback
        }
      />
    </label>
  );
  const select = (
    key: string,
    label: string,
    options: string[],
    fallback?: string,
  ) => (
    <label>
      {label}
      <select
        name={key}
        defaultValue={String(row?.[key] || fallback || options[0])}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  const food = table === "food_logs" || table === "saved_foods";
  return (
    <dialog
      aria-labelledby="editor-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
    >
      <div className="panelhead">
        <h2 id="editor-title">
          {row && !copy ? "Edit" : "Add"} {nouns[table]}
        </h2>
        <button disabled={saving} aria-label="Close" onClick={close}>
          <X size={17} />
        </button>
      </div>
      {food && (
        <div className="lookup">
          <label>
            <Search size={14} /> Search food or barcode
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Food, brand or barcode"
            />
          </label>
          <small role="status">{status}</small>
          {foods.map((f) => (
            <button
              key={f.name + f.brand}
              onClick={() => {
                pick(f);
                setQ("");
              }}
            >
              {f.name} {f.brand}
              <small>
                {f.source} · {f.serving || f.nutrition.basis} ·{" "}
                {Object.entries(f.nutrition)
                  .filter(([k]) => k !== "basis")
                  .map(([k, v]) => v + " " + k)
                  .join(", ")}
              </small>
            </button>
          ))}
        </div>
      )}
      <form
        key={picked?.name}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy.current) return;
          busy.current = true;
          setSaving(true);
          setError("");
          try {
            const f = new FormData(e.currentTarget);
            const id = row && !copy ? row.id : crypto.randomUUID();
            const r: Entry = { id };
            for (const [k, v] of f) {
              const el = e.currentTarget.elements.namedItem(
                k,
              ) as HTMLInputElement;
              if (k === "date" || k === "time") continue;
              r[k] =
                el.type === "number"
                  ? v
                    ? Number(v)
                    : null
                  : String(v).trim();
              if (el.required && r[k] === "")
                throw Error("Complete all required fields.");
            }
            if (f.has("time"))
              r.logged_at = stamp(
                String(f.get("date")),
                String(f.get("time")),
                tz,
              );
            if (food) {
              r.source = picked?.source || row?.source || "Manual";
              const n = {
                ...(picked?.nutrition ||
                  (row?.nutrition_data as Food["nutrition"]) ||
                  {}),
              };
              if (!picked) {
                for (const key of ["kcal", "protein_g", "carbs_g", "fat_g"]) {
                  delete n[key];
                  if (f.get(key) != null && f.get(key) !== "")
                    n[key] = Number(f.get(key));
                  delete r[key];
                }
                if (!n.basis) n.basis = "per entered serving";
              }
              r.nutrition_data = n;
            }
            if (table === "milestones") r.completed = row?.completed || false;
            if (table === "daily_checkins") {
              r.completed = true;
              r.checkin_date = date;
            }
            if (imperial) {
              for (const [k, coef] of [
                ["weight_kg", 2.20462],
                ["weight_lifted_kg", 2.20462],
                ["distance_km", 0.621371],
              ] as const)
                if (r[k]) r[k] = Number(r[k]) / coef;
            }
            await change(table, id, r);
            close();
          } catch (e) {
            setError(message(e));
          } finally {
            busy.current = false;
            setSaving(false);
          }
        }}
      >
        {food && (
          <>
            {picked ? (
              <label>
                Food name
                <input
                  required
                  maxLength={200}
                  name="food_name"
                  defaultValue={picked.name}
                />
              </label>
            ) : (
              field("food_name", "Food name")
            )}
            <div className="pair">
              {field(
                "serving_quantity",
                "Quantity",
                "number",
                picked?.quantity || 1,
              )}
              {select(
                "serving_unit",
                "Unit",
                ["portion", "g", "ml", "cup", "piece"],
                picked?.unit,
              )}
            </div>
            {table === "food_logs" && select("meal_type", "Meal", meals)}
            {picked ? (
              <small>
                {picked.source} ·{" "}
                {Object.entries(picked.nutrition)
                  .map(([k, v]) => k + " " + v)
                  .join(" · ")}
              </small>
            ) : (
              <details open={!!row?.nutrition_data}>
                <summary>Optional nutrition details</summary>
                <small>
                  {String(
                    (row?.nutrition_data as Food["nutrition"])?.basis ||
                      "Per entered serving",
                  )}
                </small>
                <div className="pair">
                  {Object.entries({
                    kcal: "Energy (kcal)",
                    protein_g: "Protein (g)",
                    carbs_g: "Carbohydrate (g)",
                    fat_g: "Fat (g)",
                  }).map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        type="number"
                        min="0"
                        step="any"
                        name={key}
                        defaultValue={
                          (row?.nutrition_data as Food["nutrition"])?.[key] ??
                          ""
                        }
                      />
                    </label>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
        {table === "exercise_logs" && (
          <>
            {select("exercise_type", "Activity", [
              "Walking",
              "Running",
              "Cardio",
              "Cycling",
              "Dumbbell exercises",
              "Weight training",
              "Swimming",
              "Stretching",
              "Other activities",
            ])}
            {field("exercise_name", "Activity name")}
            {field("duration_minutes", "Duration (minutes)", "number")}
            <div className="pair">
              {field(
                "distance_km",
                "Distance (" + (imperial ? "mi" : "km") + ", optional)",
                "number",
                "",
                false,
                imperial ? 0.621371 : 1,
              )}
              {field(
                "weight_lifted_kg",
                "Load (" + (imperial ? "lb" : "kg") + ", optional)",
                "number",
                "",
                false,
                imperial ? 2.20462 : 1,
              )}
              {field("sets", "Sets (optional)", "number", "", false)}
              {field("repetitions", "Reps (optional)", "number", "", false)}
            </div>
          </>
        )}
        {table === "weight_logs" &&
          field(
            "weight_kg",
            "Weight (" + (imperial ? "lb" : "kg") + ")",
            "number",
            "",
            true,
            imperial ? 2.20462 : 1,
          )}
        {table === "water_logs" &&
          field("amount_ml", "Water (ml)", "number", profile.glass)}
        {table === "milestones" && (
          <>
            {field("title", "Title")}
            {field("description", "Description", "text", "", false)}
            {field("target_date", "Target date", "date", date)}
            {select("category", "Category", [
              "Reflection",
              "Movement",
              "Routine",
              "Personal",
            ])}
          </>
        )}
        {["food_logs", "water_logs", "exercise_logs", "weight_logs"].includes(
          table,
        ) && (
          <div className="pair">
            <label>
              Date
              <input
                type="date"
                name="date"
                required
                defaultValue={
                  row?.logged_at && !copy
                    ? day(new Date(String(row.logged_at)), tz)
                    : date
                }
              />
            </label>
            <label>
              Time
              <input
                type="time"
                name="time"
                required
                defaultValue={new Date(
                  row?.logged_at && !copy ? String(row.logged_at) : Date.now(),
                ).toLocaleTimeString("en-GB", {
                  timeZone: tz,
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              />
            </label>
          </div>
        )}
        {["food_logs", "exercise_logs", "daily_checkins"].includes(table) &&
          field(
            "notes",
            table === "daily_checkins"
              ? "How did today feel?"
              : "Notes (optional)",
            "text",
            "",
            false,
          )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={saving}>
          {saving ? "Saving…" : "Save " + nouns[table]}
        </button>
      </form>
    </dialog>
  );
}
