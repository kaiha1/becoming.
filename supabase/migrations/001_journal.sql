begin;
create table public.profiles(id uuid primary key references auth.users on delete cascade, first_name text not null check(length(trim(first_name)) between 1 and 80),age integer check(age between 1 and 125),height_cm numeric check(height_cm>0),activity_level text,goals text,timezone text not null,onboarding_completed boolean default false,created_at timestamptz default now(),updated_at timestamptz default now());
create table public.preferences(user_id uuid primary key references auth.users on delete cascade,measurement_units text check(measurement_units in ('Metric','Imperial')),hydration_reminders_enabled boolean default false,reminder_settings jsonb default '{}',theme text default 'light',updated_at timestamptz default now());
create table public.food_logs(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,food_name text not null check(length(trim(food_name)) between 1 and 200),serving_quantity numeric not null check(serving_quantity>0),serving_unit text not null,meal_type text not null check(meal_type in ('Breakfast','Lunch','Dinner','Snacks')),nutrition_data jsonb default '{}',source text not null,notes text,logged_at timestamptz not null,created_at timestamptz default now());
create table public.saved_foods(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,food_name text not null,external_food_id text,source text not null,nutrition_data jsonb default '{}',serving_quantity numeric check(serving_quantity>0),serving_unit text,created_at timestamptz default now());
create table public.exercise_logs(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,exercise_type text not null,exercise_name text not null,duration_minutes integer not null check(duration_minutes>0),distance_km numeric check(distance_km>0),sets integer check(sets>0),repetitions integer check(repetitions>0),weight_lifted_kg numeric check(weight_lifted_kg>0),notes text,logged_at timestamptz not null);
create table public.water_logs(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,amount_ml integer not null check(amount_ml>0),logged_at timestamptz not null);
create table public.weight_logs(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,weight_kg numeric not null check(weight_kg>0),logged_at timestamptz not null);
create table public.daily_checkins(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,checkin_date date not null,completed boolean not null default true,notes text,unique(user_id,checkin_date));
create table public.milestones(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,title text not null check(length(trim(title)) between 1 and 200),description text,category text,target_date date not null,completed boolean default false,created_at timestamptz default now());
do $$ declare t text; owner_col text;
begin
 foreach t in array array['profiles','preferences','food_logs','saved_foods','exercise_logs','water_logs','weight_logs','daily_checkins','milestones'] loop
 owner_col:=case when t='profiles' then 'id' else 'user_id' end;
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy own_records on public.%I for all to authenticated using (%I=(select auth.uid())) with check (%I=(select auth.uid()))',t,owner_col,owner_col);
 execute format('revoke all on public.%I from anon, public',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
 foreach t in array array['food_logs','exercise_logs','water_logs','weight_logs'] loop
 execute format('create index on public.%I(user_id,logged_at)',t);
 end loop;
end $$;
create index on public.milestones(user_id,target_date);
create index on public.saved_foods(user_id);
create function public.save_profile(p jsonb,w numeric default null) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from pg_timezone_names where name=p->>'timezone') then raise exception 'Unknown time zone'; end if;
 insert into public.profiles(id,first_name,age,height_cm,activity_level,goals,timezone,onboarding_completed) values(auth.uid(),p->>'first_name',(p->>'age')::int,(p->>'height_cm')::numeric,p->>'activity_level',p->>'goals',p->>'timezone',true) on conflict(id) do update set first_name=excluded.first_name,age=excluded.age,height_cm=excluded.height_cm,activity_level=excluded.activity_level,goals=excluded.goals,timezone=excluded.timezone,onboarding_completed=true,updated_at=now();
 insert into public.preferences(user_id,measurement_units,hydration_reminders_enabled,reminder_settings) values(auth.uid(),p->>'measurement_units',(p->>'hydration')::boolean,p-array['first_name','age','height_cm','goals','timezone','activity_level','measurement_units','onboarding_completed','id','created_at','updated_at']) on conflict(user_id) do update set measurement_units=excluded.measurement_units,hydration_reminders_enabled=excluded.hydration_reminders_enabled,reminder_settings=excluded.reminder_settings,updated_at=now();
 if w is not null then insert into public.weight_logs(user_id,weight_kg,logged_at) values(auth.uid(),w,now());end if;
end $$;
create function public.delete_my_account() returns void language sql security definer set search_path='' as $$delete from auth.users where id=auth.uid()$$;
revoke all on function public.delete_my_account(),public.save_profile(jsonb,numeric) from public,anon;
grant execute on function public.delete_my_account(),public.save_profile(jsonb,numeric) to authenticated;
commit;
