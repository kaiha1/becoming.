import { useState } from "react";
import { db, saveProfile, useJournal, message, clearLocal } from "./store";
import { defaults } from "./model";
export function Auth({
  recovery = false,
  done,
}: {
  recovery?: boolean;
  done: () => void;
}) {
  const [mode, choose] = useState(recovery ? "New password" : "Sign in"),
    [info, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <main className="auth">
      <div className="brand">becoming.</div>
      <h1>{mode}</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          wait(true);
          set("");
          const f = new FormData(e.currentTarget),
            email = String(f.get("email")),
            password = String(f.get("password"));
          try {
            const redirectTo = location.origin + "/";
            const r =
              mode === "New password"
                ? await db!.auth.updateUser({ password })
                : mode === "Reset password"
                  ? await db!.auth.resetPasswordForEmail(email, { redirectTo })
                  : mode === "Create account"
                    ? await db!.auth.signUp({
                        email,
                        password,
                        options: { emailRedirectTo: redirectTo },
                      })
                    : await db!.auth.signInWithPassword({ email, password });
            if (r.error) throw r.error;
            if (mode === "New password") done();
            else if (mode !== "Sign in") set("Check your email to continue.");
          } catch (e) {
            set(message(e));
          } finally {
            wait(false);
          }
        }}
      >
        {mode !== "New password" && (
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
        )}
        {mode !== "Reset password" && (
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={
                mode === "Sign in" ? "current-password" : "new-password"
              }
              minLength={8}
              required
            />
          </label>
        )}
        <button className="primary" disabled={busy}>
          {mode}
        </button>
        <span role="status">{info}</span>
      </form>
      {!recovery &&
        ["Sign in", "Create account", "Reset password"]
          .filter((s) => s !== mode)
          .map((s) => (
            <button
              key={s}
              onClick={() => {
                choose(s);
                set("");
              }}
            >
              {s}
            </button>
          ))}
    </main>
  );
}
export default function Account({ onboard = false }: { onboard?: boolean }) {
  const { profile, data } = useJournal(),
    [p, set] = useState(profile),
    [weight, setWeight] = useState(""),
    [info, notify] = useState(""),
    [busy, wait] = useState(false);
  const edit = <K extends keyof typeof defaults>(
    k: K,
    v: (typeof defaults)[K],
  ) => set({ ...p, [k]: v });
  return (
    <section className="card settings">
      <h2>{onboard ? "Set up your journal" : "Personal preferences"}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          wait(true);
          try {
            Intl.DateTimeFormat("en", { timeZone: p.timezone });
            if (!p.first_name.trim()) throw Error("Enter a first name.");
            await saveProfile(
              {
                ...p,
                first_name: p.first_name.trim(),
                onboarding_completed: true,
              },
              weight ? Number(weight) : null,
            );
            setWeight("");
            notify("Preferences saved.");
          } catch (e) {
            notify(message(e));
          } finally {
            wait(false);
          }
        }}
      >
        <div className="pair">
          <label>
            First name
            <input
              maxLength={80}
              required
              value={p.first_name}
              onChange={(e) => edit("first_name", e.target.value)}
            />
          </label>
          <label>
            Age
            <input
              type="number"
              required
              min="1"
              max="125"
              value={p.age}
              onChange={(e) => edit("age", e.target.value)}
            />
          </label>
          <label>
            Height (cm)
            <input
              type="number"
              required
              min="1"
              max="300"
              step="any"
              value={p.height_cm}
              onChange={(e) => edit("height_cm", e.target.value)}
            />
          </label>
          <label>
            Activity level
            <select
              value={p.activity_level}
              onChange={(e) => edit("activity_level", e.target.value)}
            >
              {["Light", "Moderate", "Active", "Very active"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Personal wellness goals
          <textarea
            value={p.goals}
            maxLength={2000}
            onChange={(e) => edit("goals", e.target.value)}
          />
        </label>
        <div className="pair">
          <label>
            Measurement units
            <select
              value={p.measurement_units}
              onChange={(e) => edit("measurement_units", e.target.value)}
            >
              <option>Metric</option>
              <option>Imperial</option>
            </select>
          </label>
          <label>
            Time zone
            <input
              required
              value={p.timezone}
              onChange={(e) => edit("timezone", e.target.value)}
            />
          </label>
          <label>
            Quick glass size (ml)
            <input
              type="number"
              required
              min="1"
              max="5000"
              value={p.glass}
              onChange={(e) => edit("glass", Number(e.target.value))}
            />
          </label>
          {onboard && (
            <label>
              Weight (kg, optional)
              <input
                type="number"
                min="1"
                step="any"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </label>
          )}
        </div>
        <label className="toggle">
          <input
            type="checkbox"
            checked={p.showWeight}
            onChange={(e) => edit("showWeight", e.target.checked)}
          />{" "}
          Show weight history
        </label>
        <h3>Reminders</h3>
        <small>
          Reminders appear while the journal is open. Device notifications
          depend on browser support and permission.
        </small>
        {(["hydration", "checkin", "milestone", "reflection"] as const).map(
          (k, i) => (
            <label className="toggle" key={k}>
              <input
                type="checkbox"
                checked={p[k]}
                onChange={(e) => {
                  edit(k, e.target.checked);
                  if (
                    e.target.checked &&
                    "Notification" in window &&
                    Notification.permission === "default"
                  )
                    void Notification.requestPermission().catch(() =>
                      notify("In-app reminders are available."),
                    );
                }}
              />
              {
                [
                  "Water · every two hours",
                  "Daily check-in · after 18:00",
                  "Milestones · on their target date",
                  "Weekly reflection · Sunday",
                ][i]
              }
            </label>
          ),
        )}
        <button className="primary" disabled={busy}>
          Save {onboard ? "and continue" : "preferences"}
        </button>
      </form>
      <p role="status">{info}</p>
      {!onboard && (
        <>
          <hr />
          <h3>Journal data</h3>
          <p>
            {db
              ? "Your journal is saved to your account."
              : "Device journal · saved in this browser. Use a private device."}
          </p>
          <div className="actions">
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify({ profile, data }, null, 2)], {
                    type: "application/json",
                  }),
                );
                a.download = "becoming-private-export.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              Export records
            </button>
            {db && (
              <button
                onClick={async () => {
                  const r = await db!.auth.signOut();
                  if (r.error) notify(r.error.message);
                }}
              >
                Sign out
              </button>
            )}
            <button
              onClick={async () => {
                if (
                  !confirm(
                    "Permanently delete " +
                      (db
                        ? "your account and all records?"
                        : "all journal records on this device?"),
                  )
                )
                  return;
                try {
                  if (db) {
                    const { error } = await db.rpc("delete_my_account");
                    if (error) throw error;
                    await db.auth.signOut({ scope: "local" });
                  } else {
                    clearLocal();
                    set(defaults);
                  }
                  notify("Journal deleted.");
                } catch (e) {
                  notify(message(e));
                }
              }}
            >
              {db ? "Delete account" : "Delete device journal"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
