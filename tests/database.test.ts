import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
it("applies migration, persists onboarding and enforces ownership in PostgreSQL", async () => {
  const pg = new PGlite();
  const first = "11111111-1111-4111-8111-111111111111",
    second = "22222222-2222-4222-8222-222222222222";
  try {
    await pg.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;grant usage on schema auth to authenticated;insert into auth.users values ('${first}'),('${second}')`,
    );
    await pg.exec(readFileSync("supabase/migrations/001_journal.sql", "utf8"));
    await pg.exec(
      `set role authenticated;set request.jwt.claim.sub='${first}'`,
    );
    await pg.query("select public.save_profile($1::jsonb,$2)", [
      JSON.stringify({
        first_name: "Test",
        age: 25,
        height_cm: 165,
        timezone: "UTC",
        activity_level: "Light",
        measurement_units: "Metric",
        hydration: false,
      }),
      65,
    ]);
    expect(
      (await pg.query("select onboarding_completed from profiles")).rows,
    ).toEqual([{ onboarding_completed: true }]);
    await pg.query(
      "insert into water_logs(user_id,amount_ml,logged_at) values ($1,250,now())",
      [first],
    );
    await pg.query(
      "insert into daily_checkins(user_id,checkin_date) values ($1,current_date)",
      [first],
    );
    await expect(
      pg.query(
        "insert into daily_checkins(user_id,checkin_date) values ($1,current_date)",
        [first],
      ),
    ).rejects.toThrow();
    await pg.exec(`set request.jwt.claim.sub='${second}'`);
    for (const t of [
      "water_logs",
      "profiles",
      "preferences",
      "daily_checkins",
      "weight_logs",
    ])
      expect((await pg.query("select * from " + t)).rows).toHaveLength(0);
    await expect(
      pg.query(
        "insert into water_logs(user_id,amount_ml,logged_at) values ($1,200,now())",
        [first],
      ),
    ).rejects.toThrow();
    await pg.exec(
      `set request.jwt.claim.sub='${first}';select public.delete_my_account();reset role`,
    );
    expect((await pg.query("select * from water_logs")).rows).toEqual([]);
    expect((await pg.query("select * from auth.users")).rows).toEqual([
      { id: second },
    ]);
  } finally {
    await pg.close();
  }
}, 30000);
