import { Check, Pencil, Trash2, Bookmark, Copy } from "lucide-react";
import { useJournal, change } from "./store";
import { type Table, type Entry } from "./model";
import { nouns } from "./Editor";
type Props = {
  table: Table;
  rows: Entry[];
  edit: (t: Table, row?: Entry, copy?: boolean) => void;
  remove: (t: Table, r: Entry) => void;
  act: (fn: () => Promise<void>, msg?: string) => Promise<void>;
};
export function Records({ table: t, rows, edit, remove, act }: Props) {
  const { profile } = useJournal();
  const tz = profile.timezone;
  const clock = (r: Entry) =>
    new Date(String(r.logged_at)).toLocaleTimeString("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
    });
  return rows.length ? (
    <ul className="records">
      {rows.map((r) => (
        <li key={r.id}>
          <div>
            <strong>
              {String(
                r.food_name ||
                  r.exercise_name ||
                  r.title ||
                  (t === "water_logs"
                    ? r.amount_ml + " ml"
                    : (
                        Number(r.weight_kg) *
                        (profile.measurement_units === "Imperial" ? 2.20462 : 1)
                      ).toFixed(1) +
                      (profile.measurement_units === "Imperial"
                        ? " lb"
                        : " kg")),
              )}
            </strong>
            <small>
              {[
                r.logged_at &&
                  new Date(String(r.logged_at)).toLocaleDateString(undefined, {
                    timeZone: tz,
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }) +
                    " · " +
                    clock(r),
                r.exercise_type,
                r.distance_km &&
                  (
                    Number(r.distance_km) *
                    (profile.measurement_units === "Imperial" ? 0.621371 : 1)
                  ).toFixed(2) +
                    (profile.measurement_units === "Imperial" ? " mi" : " km"),
                r.sets && r.sets + " sets",
                r.repetitions && r.repetitions + " reps",
                r.weight_lifted_kg &&
                  (
                    Number(r.weight_lifted_kg) *
                    (profile.measurement_units === "Imperial" ? 2.20462 : 1)
                  ).toFixed(1) +
                    (profile.measurement_units === "Imperial" ? " lb" : " kg"),
                r.category,
                r.meal_type,
                r.serving_quantity && r.serving_quantity + " " + r.serving_unit,
                r.duration_minutes && r.duration_minutes + " min",
                r.target_date,
                r.source,
                r.notes,
                r.description,
                r.completed && "Completed",
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
            {r.nutrition_data && (
              <small>
                {Object.entries(r.nutrition_data)
                  .map(([k, v]) => k + " " + v)
                  .join(" · ")}
              </small>
            )}
          </div>
          <span className="tools">
            {t === "food_logs" && (
              <button
                aria-label="Save favourite food"
                onClick={() =>
                  void act(async () => {
                    const id = crypto.randomUUID();
                    await change("saved_foods", id, {
                      id,
                      food_name: r.food_name,
                      serving_unit: r.serving_unit,
                      serving_quantity: r.serving_quantity,
                      nutrition_data: r.nutrition_data,
                      source: r.source,
                    });
                  }, "Favourite saved.")
                }
              >
                <Bookmark />
              </button>
            )}
            {["saved_foods", "food_logs"].includes(t) && (
              <button
                aria-label="Log again"
                onClick={() => edit("food_logs", r, true)}
              >
                <Copy />
              </button>
            )}
            {t === "milestones" && (
              <button
                aria-label="Toggle completion"
                onClick={() =>
                  void act(() =>
                    change(t, r.id, { ...r, completed: !r.completed }),
                  )
                }
              >
                <Check />
              </button>
            )}
            <button aria-label={"Edit " + nouns[t]} onClick={() => edit(t, r)}>
              <Pencil />
            </button>
            <button
              aria-label={"Delete " + nouns[t]}
              onClick={() => remove(t, r)}
            >
              <Trash2 />
            </button>
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="empty">No entries yet.</p>
  );
}
