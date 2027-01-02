# Backend Migration — Technical Guide

> **Status, 2026-12-31:** the move to Supabase is done, and every migration in `supabase/migrations/` is live. Sections 0–12 are the original plan, kept for its reasoning. Sections 12a and up describe what was built since. For the current schema, read the migrations.

For whoever (human or agent) implements the Supabase migration described in the product-level backend plan. This document is the executable version of that plan: real table definitions, real file-by-file porting instructions, grounded in the actual shapes currently in `lib/*.ts` and `app/(tabs)/health.tsx` — not a generic schema.

## 0. Decided inputs — don't re-litigate these

- **Minimum age: 18.** Self-attestation checkbox at signup, no DOB collection.
- **EU users: yes.** Requires picking an EU region when the real Supabase project is created — **this is a manual dashboard step, not scriptable**, and the region can't be changed after creation (moving regions later means a new project + full data migration). Confirm the exact region (e.g. Frankfurt `eu-central-1`) with the product owner before creating it.
- **Offline support: undecided.** Affects Step 9 below (whether AsyncStorage is removed outright or kept as a sync cache). Don't remove it as a read path until this is answered.
- **Partner-access timeline: undecided.** Build `pregnancy_members` now regardless (Step 3) — it's cheap scaffolding. The invite/login flow itself is separate, larger-scoped work.

## 1. Current inventory

| File | AsyncStorage key(s) | Shape |
|---|---|---|
| `lib/carePlan.ts` | `tinyfistbump_care_items`, `tinyfistbump_lmp`, `tinyfistbump_catchup_done`, `tinyfistbump_booked_done` | `CareItemWithCustom[]`, LMP `Date`, two boolean flags |
| `app/(tabs)/health.tsx` | `tinyfistbump_health_checkins` | `CheckIn[]`: `{ date, mood, symptoms, note, weight, bloodPressure, loggedAt }` |
| `lib/brainDump.ts` | `tinyfistbump_brain_dump` | `Entry[]`: `{ id, text, details?, kind, tags, linkedAppointmentId?, linkedAppointmentTitle?, done, createdAt }` |
| `lib/birthPrefs.ts` | `tinyfistbump_birth_prefs` | `{ answers: Partial<Record<TopicId,string>>, supportContacts: SupportContact[] }` |
| `lib/partner.ts` | `tinyfistbump_partner` | `{ name, email }` |
| `lib/momContact.ts` | `tinyfistbump_mom_contact` | plain phone string |
| `lib/devBypass.ts` | `tinyfistbump_dev_bypass` | boolean flag, `__DEV__`-gated — confirmed by its own comment to never ship in release; worth one smoke-test on a release build, not a design flaw |
| `app/_layout.tsx`, `app/(auth)/onboarding.tsx` | `tinyfistbump_onboarding_seen` | boolean, device-local by design (not a backend concern) |

Existing Supabase state: `profiles` table (from `20240403090422_init.sql`) plus two migrations from an unrelated prior pivot (`20260612000000_bonap_core.sql`, `20260612000001_food_logs.sql`) that add `food_logs` and nutrition columns to `profiles`. These get dropped in Step 4, not built around.

## 2. Non-obvious gotchas — read before writing migrations

- **Care items must be seeded, not lazily created.** `loadCareItems()` today falls back to the 18 hardcoded `DEFAULT_CARE_ITEMS` *in memory* whenever nothing is stored yet — nothing gets written to AsyncStorage until the user interacts with at least one item (any `markDone`/`scheduleItem`/etc. call re-serializes the *whole* array). If the new schema only inserts a `care_items` row on interaction, a brand-new pregnancy's Plan screen queries an empty table and renders nothing. **Insert all 18 default rows into `care_items` at the moment a `pregnancies` row is created** (app-side bulk insert right after creating the pregnancy, or a trigger — app-side is simpler to reason about and debug).
- **Keep `care_items.id` as text, not uuid.** Default item ids (`'first-ob-visit'`, `'nuchal-translucency'`, …) are looked up directly against i18n keys in `getItemTitle()` (`carePlan:${item.id}`) and custom items use `custom-${Date.now()}`. Switching to generated uuids breaks every default item's translated title.
- **`window_start_week` / `window_end_week` must be `numeric`, not `int`.** Default items use whole weeks, but `addCustomItem()` computes a fractional week offset (`weeksSinceLMP`) for user-added items.
- **Brain dump ids currently come from the client** (`Date.now().toString()`). Switch to `gen_random_uuid()` as the column default and use the id Supabase returns from the insert — don't keep generating ids client-side once this is backed by Postgres.
- **`health_logs` is a one-row-per-day upsert**, mirroring today's "replace today's entry" logic (`checkIns.filter(c => c.date !== entry.date)` then prepend). Model this as a unique constraint on `(user_id, log_date)` and use `upsert(..., { onConflict: 'user_id,log_date' })` — not insert-then-manual-dedupe.
- **`birth_preferences` ports cleanest as two `jsonb` columns** (`answers`, `support_contacts`), mirroring the existing shape exactly. Nothing today queries across users by topic, so normalizing into per-topic rows buys nothing and costs a rewrite.
- **The AsyncStorage-backed Supabase session (`lib/supabase.ts`) is unencrypted on disk.** Swap for `expo-secure-store` (Step 6) — but iOS Keychain items cap around 2048 bytes per entry; verify the session payload fits after wiring it up, and chunk across multiple keys if it ever doesn't, rather than letting it fail silently. **`expo-secure-store` has no web implementation at all** — Platform-branch the storage adapter (SecureStore on native, AsyncStorage on web) or the web build crashes on first load.
- **`catchup_done` and `booked_done` are independent, not a single mode.** The real onboarding flow runs catch-up *then* booked, in sequence — both complete for every user, it's not an either/or choice. Modeling this as one `mode` column (`'catchup' | 'booked'`) means the second write silently erases the first, and the layout's auth-gating effect (`app/_layout.tsx`) bounces the user back to catch-up forever since it reads `hasCompletedCatchUp()` as false again. Caught live by querying the production table directly after a real test account got stuck in exactly this loop.

## 3. Target schema

Run as migrations in this order (see Step 4 for filenames). RLS policies live in the *same* migration that creates each table.

```sql
-- pregnancies
-- catchup_done / booked_done are independent flags, not a mutually exclusive
-- mode — the original design used a single `mode` enum here and it was
-- wrong: the real flow runs catch-up then booked in sequence, and
-- markBookedDone() was silently un-setting catch-up completion by
-- overwriting the same column. Caught live (see Section 2).
create table pregnancies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lmp_date date not null,
  catchup_done boolean not null default false,
  booked_done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table pregnancies enable row level security;
create policy "pregnancies: owner select" on pregnancies for select using (auth.uid() = user_id);
create policy "pregnancies: owner insert" on pregnancies for insert with check (auth.uid() = user_id);
create policy "pregnancies: owner update" on pregnancies for update using (auth.uid() = user_id);
create policy "pregnancies: owner delete" on pregnancies for delete using (auth.uid() = user_id);

-- care_items (id stays text — see Step 2)
create table care_items (
  pregnancy_id uuid not null references pregnancies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  title text not null,
  window_start_week numeric not null,
  window_end_week numeric not null,
  booking_lead_days numeric not null,
  scheduled_at timestamptz,
  scheduled_time_label text,
  location text,
  prep_note text,
  visit_notes text,
  done boolean not null default false,
  done_at timestamptz,
  skipped boolean not null default false,
  skipped_at timestamptz,
  custom boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (pregnancy_id, id)
);
alter table care_items enable row level security;
create policy "care_items: owner select" on care_items for select using (auth.uid() = user_id);
create policy "care_items: owner insert" on care_items for insert with check (auth.uid() = user_id);
create policy "care_items: owner update" on care_items for update using (auth.uid() = user_id);
create policy "care_items: owner delete" on care_items for delete using (auth.uid() = user_id);

-- health_logs (one row per user per day — see Step 2)
create table health_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pregnancy_id uuid references pregnancies(id) on delete cascade,
  log_date date not null,
  mood text check (mood in ('happy', 'calm', 'okay', 'tired', 'anxious')),
  symptoms text[] not null default '{}',
  note text,
  weight text,
  blood_pressure text,
  logged_at timestamptz not null default now(),
  unique (user_id, log_date)
);
alter table health_logs enable row level security;
create policy "health_logs: owner select" on health_logs for select using (auth.uid() = user_id);
create policy "health_logs: owner insert" on health_logs for insert with check (auth.uid() = user_id);
create policy "health_logs: owner update" on health_logs for update using (auth.uid() = user_id);
create policy "health_logs: owner delete" on health_logs for delete using (auth.uid() = user_id);

-- brain_dump_entries
create table brain_dump_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  details text,
  kind text not null check (kind in ('thought', 'doctor')),
  tags text[] not null default '{}',
  linked_appointment_id text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table brain_dump_entries enable row level security;
create policy "brain_dump_entries: owner select" on brain_dump_entries for select using (auth.uid() = user_id);
create policy "brain_dump_entries: owner insert" on brain_dump_entries for insert with check (auth.uid() = user_id);
create policy "brain_dump_entries: owner update" on brain_dump_entries for update using (auth.uid() = user_id);
create policy "brain_dump_entries: owner delete" on brain_dump_entries for delete using (auth.uid() = user_id);

-- birth_preferences (jsonb — see Step 2; one row per pregnancy)
create table birth_preferences (
  pregnancy_id uuid primary key references pregnancies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  support_contacts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table birth_preferences enable row level security;
create policy "birth_preferences: owner select" on birth_preferences for select using (auth.uid() = user_id);
create policy "birth_preferences: owner insert" on birth_preferences for insert with check (auth.uid() = user_id);
create policy "birth_preferences: owner update" on birth_preferences for update using (auth.uid() = user_id);
create policy "birth_preferences: owner delete" on birth_preferences for delete using (auth.uid() = user_id);

-- partner_contacts
create table partner_contacts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  updated_at timestamptz not null default now()
);
alter table partner_contacts enable row level security;
create policy "partner_contacts: owner all" on partner_contacts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- mom_contacts
create table mom_contacts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text,
  updated_at timestamptz not null default now()
);
alter table mom_contacts enable row level security;
create policy "mom_contacts: owner all" on mom_contacts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- consent_logs (append-only — never updated, see Step 8)
create table consent_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document text not null,          -- 'terms' | 'privacy' | 'health_data' | 'marketing_opt_in' | 'age_attestation'
  version text not null,           -- e.g. '2026-10-17'
  accepted_at timestamptz not null default now()
);
alter table consent_logs enable row level security;
create policy "consent_logs: owner select" on consent_logs for select using (auth.uid() = user_id);
create policy "consent_logs: owner insert" on consent_logs for insert with check (auth.uid() = user_id);
-- deliberately no update/delete policy: consent is a historical record, not an editable one.

-- pregnancy_members (future-proofing for partner access — see Decided Inputs)
create table pregnancy_members (
  pregnancy_id uuid not null references pregnancies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'partner')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (pregnancy_id, user_id)
);
alter table pregnancy_members enable row level security;
create policy "pregnancy_members: member or owner select" on pregnancy_members for select
  using (auth.uid() = user_id or auth.uid() in (select user_id from pregnancies where id = pregnancy_id));
create policy "pregnancy_members: owner manages" on pregnancy_members for all
  using (auth.uid() in (select user_id from pregnancies where id = pregnancy_id))
  with check (auth.uid() in (select user_id from pregnancies where id = pregnancy_id));
```

Not revisited in this pass: every table above uses `user_id = auth.uid()` directly rather than routing through `pregnancy_members`. That's intentional — correct for today's single-owner model, and it's a known, scoped follow-up once partner access actually gets built (swap the `using` clause to check membership instead of direct ownership).

## 4. Migration files — order

Use `supabase migration new <name>` so the timestamp prefix is generated correctly; don't hand-write timestamps.

1. `drop_bonap_leftovers` — `drop table if exists food_logs; alter table profiles drop column if exists height_cm, drop column if exists weight_kg, drop column if exists age;` (confirm with the product owner that nothing currently reads these columns before dropping — PRODUCT.md already calls them stale, but a repo grep for `height_cm`/`weight_kg` costs nothing and removes any doubt).
2. `create_pregnancies`
3. `create_care_items`
4. `create_health_logs`
5. `create_brain_dump_entries`
6. `create_birth_preferences`
7. `create_partner_and_mom_contacts`
8. `create_consent_logs`
9. `create_pregnancy_members`

## 5. Config changes

- `supabase/config.toml`: rename `project_id = "expo-user-management"` to something app-specific.
- EU region: chosen at project creation in the Supabase **dashboard**, not in `config.toml` — this is the one step in this whole document that can't be automated. Do it before running any migrations against the real project.
- Session/JWT lifetime (ties to the security-practices item on session expiry): `[auth]` section of `config.toml` has `jwt_expiry` and the refresh-token settings; mirror whatever gets set locally in the hosted project's Authentication settings in the dashboard.

## 6. Session storage swap

`lib/supabase.ts` currently passes `AsyncStorage` directly as the auth storage adapter. Replace with a small adapter over `expo-secure-store`, since `SecureStore` doesn't expose the exact `{getItem,setItem,removeItem}` shape Supabase expects out of the box:

```ts
import * as SecureStore from 'expo-secure-store'

const SecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})
```

Run `npx expo install expo-secure-store` first. Test sign-in/sign-out/app-restart on a real device, not just the simulator — Keychain behavior differs.

## 7. Per-file porting recipes

Keep exported function names and signatures stable where practical so call sites in `app/` don't need rewrites beyond passing `pregnancyId` where one is now needed.

**`lib/momContact.ts`** and **`lib/partner.ts`** (smallest, do these first):
```ts
export async function loadPartner(): Promise<Partner> {
  const { data } = await supabase.from('partner_contacts').select('name,email').single()
  return data ?? EMPTY_PARTNER
}
export async function savePartner(partner: Partner): Promise<void> {
  await supabase.from('partner_contacts').upsert({ user_id: (await supabase.auth.getUser()).data.user!.id, ...partner })
}
```
Same pattern for `mom_contacts` (single `phone` column instead of `name`/`email`).

**`lib/brainDump.ts`**: `loadEntries` → `select('*').order('created_at', { ascending: false })`; `addEntry` → `insert({...}).select().single()` and use the returned `id`/`created_at` instead of generating them client-side; `toggleDone`/`removeEntry` → `update`/`delete` filtered by `id`. RLS makes the `user_id` filter implicit — don't add a redundant `.eq('user_id', ...)` in the query itself, the policy already enforces it, but do still set `user_id` on insert.

**`lib/birthPrefs.ts`**: `loadBirthPrefs` → `select('answers,support_contacts').eq('pregnancy_id', pregnancyId).maybeSingle()`, default to `EMPTY` if null; `saveBirthPrefAnswer`/`saveSupportContacts` → `upsert` the whole row (matches today's "save the whole blob" behavior exactly).

**`lib/carePlan.ts`** (do last, once the pattern above is proven):
- `loadLMP`/`saveLMP`/`hasLMP` → read/write `pregnancies.lmp_date` for the current user's pregnancy row (there's exactly one today).
- `hasCompletedCatchUp`/`markCatchUpDone`/`hasCompletedBooked`/`markBookedDone` → these two booleans collapse into `pregnancies.mode`; once a pregnancy row exists with a `mode`, both "has completed X setup" checks become `mode === 'catchup'` / `mode === 'booked'` on the already-loaded row — no separate flags needed.
- `loadCareItems` → `select('*').eq('pregnancy_id', pregnancyId)`. **On first creation of the pregnancy row, bulk-insert `DEFAULT_CARE_ITEMS` into `care_items`** (see Step 2's gotcha) before the user ever reaches the Plan screen.
- `scheduleItem`/`markDone`/`markSkipped`/`saveVisitNotes`/etc. → each becomes a single-row `update` filtered by `(pregnancy_id, id)` instead of rewriting the whole array — this is actually simpler than the current AsyncStorage version, not harder.
- `addCustomItem` → `insert` one row with `custom: true`.

**`app/(tabs)/health.tsx`**: `load()` → `select('*').eq('pregnancy_id', pregnancyId).order('log_date', { ascending: false })`; `save()` → `upsert({...}, { onConflict: 'user_id,log_date' })` (see Step 2's gotcha — this replaces the current filter-then-prepend dedupe logic).

## 8. Registration & consent flow

In the signup component (`components/Auth.tsx`) add, as separate unticked checkboxes:
1. Terms of Service + Privacy Policy
2. Health-data processing consent
3. Age attestation ("I confirm I am 18 years of age or older")

On successful signup, write one `consent_logs` row per accepted document (not one row covering all three — a future policy-version bump needs to know exactly which document a user last accepted and when):
```ts
await supabase.from('consent_logs').insert([
  { user_id, document: 'terms', version: TERMS_VERSION },
  { user_id, document: 'privacy', version: PRIVACY_VERSION },
  { user_id, document: 'health_data', version: HEALTH_CONSENT_VERSION },
  { user_id, document: 'age_attestation', version: TERMS_VERSION },
])
```
Surface the medical disclaimer at both signup (next to the checkbox) and onboarding (in-voice) — exact suggested copy for both is in the plan artifact's Section 05; keep the two versions distinct, don't just repeat the signup legal wording in onboarding.

## 9. Account deletion & data export

- **Deletion**: the cleanest implementation is a single Postgres function, `security definer`, owned by a role with rights to delete from `auth.users` directly — Supabase's documented pattern for self-service account deletion. It cascades automatically through every table above because they're all `on delete cascade` against `auth.users(id)` or `pregnancies(id)`. Expose it via `supabase.rpc('delete_my_account')`, callable with the user's own session (no service_role key needed client-side).
- **Export**: don't build a backend endpoint for this — simpler to have the client query each of the 8 user-owned tables directly (RLS already scopes every query to the signed-in user) and assemble the results into one JSON object client-side for sharing/saving. No new backend code required.
- Both depend on the offline-support decision being irrelevant here — they're explicitly online-only actions regardless of what Step 2's AsyncStorage question resolves to.

## 10. Session expiry & dormant accounts

Two distinct mechanisms, don't conflate them:
- **Session/token lifetime** — how long a signed-in session lasts before requiring fresh login. Configured in `[auth]` of `config.toml` locally and in Authentication → Sessions in the hosted dashboard.
- **Dormant-account sweep** — accounts that haven't opened the app in ~12 months. This needs outbound email (not yet wired up anywhere in this codebase) before it can send a "still want us to keep this?" notice, so sequence it after the core migration (Steps 1–9) and after email sending exists for any other reason (e.g. password reset already uses Supabase's built-in email — that's likely reusable). Implement as a scheduled Supabase Edge Function (cron-triggered) querying `auth.users.last_sign_in_at`.

## 11. Order of work (PR-sized)

1. Migrations: drop stale tables, create the 9 new ones with RLS (Steps 3–4).
2. Consent + age-gate signup changes, writing to `consent_logs` (Step 8) — land before any feature-data porting, so every row ported afterward belongs to a user who gave informed consent.
3. Port `momContact.ts` + `partner.ts` (smallest surface area, proves the pattern).
4. Port `brainDump.ts`.
5. Port `birthPrefs.ts`.
6. Port `carePlan.ts` + the default-care-items seeding step — the biggest, most central change, do it once 3–5 are merged and the pattern is settled.
7. Port `health.tsx`.
8. Swap session storage to `expo-secure-store` (Step 6) — independent of the above, can land any time, but do it before shipping to real users.
9. Account deletion + data export screens (Step 9).
10. Resolve the offline-support decision, then either remove AsyncStorage entirely or demote it to an explicit sync cache.

## 12. Before merging — verification checklist

- [ ] Create a second test account and confirm it **cannot** read the first account's rows in any of the 9 tables (RLS actually enforced, not just declared).
- [ ] Confirm only the anon/publishable key appears in `EXPO_PUBLIC_*` env vars — grep the bundle output for `service_role` if unsure.
- [ ] Confirm `.env` is still gitignored after any new env vars are added.
- [ ] Sign in, kill the app, relaunch — session should survive via `expo-secure-store`.
- [ ] Create a brand-new pregnancy and open Plan immediately — all 18 default care items should already be there (the seeding-gotcha check).
- [ ] Run `delete_my_account` against a disposable test user and confirm every one of the 9 tables plus `auth.users` is actually empty for that user afterward.

## 12a. Username (added post-launch-testing)

`profiles.username` now has a case-insensitive unique index (`lower(username)`, replacing the original plain-text `unique`). A `username_available(check_username text)` function, `security definer`, granted to `anon` and `authenticated`, lets the signup form check availability live before a session exists — it only returns a boolean, never leaks other profile data. `handle_new_user()` was updated to also read `username` out of `raw_user_meta_data`, so it's set the moment `auth.users` gets a row, via `signUp({ options: { data: { username } } })`. Profile's own username edit reuses the same RPC for a friendly "taken" message instead of surfacing the raw Postgres constraint error.

## 12b. Editing LMP after onboarding

`app/change-lmp.tsx`, linked from Profile settings, reuses `saveLMP()` as-is — no new backend logic needed, since it already handles the "pregnancy row exists → update `lmp_date`" path without touching `care_items` (every item's window is computed live from `lmp_date` + relative week offsets, never stored as an absolute date). Changing LMP is safe and doesn't disturb anything already scheduled or marked done.

## 13. Deferred: Sign in with Apple / Google

Deliberately not implemented yet — needs an Apple Developer account first, which isn't set up. A `TODO` in `components/Auth.tsx` points here.

- **Apple**: enable the "Sign in with Apple" capability on the app's identifier in the Apple Developer portal (no extra cost beyond the existing $99/year membership), then configure the same in Supabase under Authentication → Providers → Apple. Code-side: `expo-apple-authentication` + `supabase.auth.signInWithIdToken()`.
- **Google**: free Google Cloud project, OAuth consent screen, OAuth client ID — configured in Supabase under Authentication → Providers → Google. Code-side: either Supabase's hosted `signInWithOAuth()` redirect flow, or a native Google Sign-In SDK for a more in-app feel.
- **Not optional once Google ships**: Apple's App Store Review Guideline 4.8 requires offering Sign in with Apple as an equivalent option if any other third-party login (Google included) is offered. Budget for both together, not Google alone.
- Both are a native rebuild, not an OTA update — plan for an EAS/`expo run:ios` build when this actually gets picked up.

## 14. Partner access (built)

`pregnancy_members` (already scaffolded) plus a new `pregnancy_invites` table drive this. No deep-linking/universal-link infrastructure — that needs a hosted domain with an `apple-app-site-association` file, a separate project on its own — so the invite is a short code, not a clickable link, shared through the device share sheet (`createInvite` in `lib/partnerInvite.ts`).

- **Scope decision**: partner gets read-only access to `pregnancies`, `care_items`, `birth_preferences` — not `health_logs`, `mom_contacts`, or `partner_contacts`. `brain_dump_entries` stays private by default; mom marks individual entries `shared_with_partner` to selectively share a note.
- **Redeem flow**: `redeem_pregnancy_invite(code)`, a `security definer` RPC, looks up the code, inserts the `pregnancy_members` row with `auth.uid()` as the partner, marks the invite redeemed. Grant tightened to `authenticated` only after discovering this project's default privileges grant every new function to `anon` too, regardless of an explicit `revoke ... from public` — same gap existed on `delete_my_account`, fixed in the same pass. Neither was actually exploitable (both key off `auth.uid()`, which is `NULL` for an anonymous caller), but worth closing explicitly.
- **Routing**: `app/_layout.tsx` checks `isPartner()` before any of the owner-onboarding checks. If mom hasn't set an LMP yet at all, a partner sees `app/partner-home.tsx` (now just a "waiting" screen — nothing else exists to show). Once she has, a partner lands in the real `(tabs)` navigator, same as any owner.
- **Same screens, not a parallel UI**: `currentPregnancy()` in `lib/carePlan.ts` resolves either the signed-in user's own pregnancy (owner) or the one they're an accepted partner on — one function, one code path, both roles. This is what makes Today/Plan/birth-preferences "just work" for a partner without forking those screens. `currentRole()` exposes which one applies, for screens that need to hide write actions.
- **Per-tab scoping**: Health tab is hidden entirely for a partner (`(tabs)/_layout.tsx` sets `href: null`; `health.tsx` also redirects away directly as a backup). Brain Dump forks its render: a partner sees only `shared_with_partner` entries, read-only, no composer — reusing `lib/partnerView.ts`'s `loadSharedNotes()`. Plan hides its two remaining write entry points (Schedule now, Add custom item) for a partner but still navigates to `/appointment/[id]` and `/add-item` from elsewhere.
- **`/appointment/[id]` role-gated (built)**: this screen previously had zero partner-awareness, which produced two real bugs a partner hit in practice — editing the date silently no-op'd (RLS has no partner UPDATE policy on `care_items`, confirmed: view-only for partner is still the intended design, not a gap to close by adding write RLS), and the "Share with partner" row read the *owner's* `partner_contacts` row via `loadPartner()`, which is always empty for a signed-in partner (that table stays owner-only per the scope decision above) — so it rendered "Add their email in Profile," a dead end since Profile hides that whole section for a partner. Fixed by gating the screen itself rather than opening up writes: reschedule, mark-done/skip/undo, notes editing, "Share with partner," "Questions for doctor" (links to Brain Dump's composer, which a partner doesn't get either), and "Remove from plan" are all hidden for `isPartnerView`. Notes become a plain read-only row (shown only if non-empty) instead of a `TouchableOpacity` into edit mode. "Add to calendar" stays for both roles — it only touches the device's own calendar, no backend write. `/add-item` and `/catch-up-review` (the two write-only destination screens Plan's hidden buttons and this screen's hidden buttons both point at) got the same defense-in-depth `currentRole()` redirect-to-`/(tabs)/plan` that `health.tsx` already used, so reaching them by a direct route still bounces a partner away instead of landing on a dead write screen.
- **Birth plan, read-only for a partner**: `birth_preferences` RLS already granted the accepted partner a `select`, but nothing in the UI surfaced it — the Plan tab's birth-prep card was simply hidden for a partner (`!isPartnerView &&`), a real gap since it left the one table scoped for partner access with no screen that actually showed it. Fixed: the card now renders for both roles, routing a partner straight to `/birth-preferences-summary` (skipping `/prepare-for-birth`'s hub, which is a write flow) instead of to `/prepare-for-birth`. That summary screen now checks `currentRole()` itself: a partner gets non-interactive topic rows (no navigation into `/birth-preferences`, the edit screen) and no "Edit" button, but keeps "Share / Save PDF" — it's a read action. One real bug caught along the way: the PDF's `momName` came from `loadProfile()`, which reads the *signed-in user's own* profile row — fine for the owner, but would have put the partner's own name on the header when they're the one exporting. Now branches on role: partner reads `loadConnectedMomName()` (already used on the partner's own Profile screen) instead. `momPhone` needed no equivalent fix — it reads `mom_contacts`, which stays owner-only by RLS, so it silently comes back empty for a partner and the PDF just omits that line, consistent with the scope decision above.
- **Profile**: last-period row, mom's own phone, and the partner-contact section (name/email + invite button) are all hidden for a partner — none of it is theirs to manage. Name/username/password/delete-account stay, since a partner has their own real account.
- **`RadialTabBar`**: hand-tuned for exactly 3 fan tabs; with Health hidden a partner only has 2 (Plan, Brain Dump). Patched to use the left/right offsets instead of the first two (which bunched both tabs toward one side) — a small fix, not a general re-layout for arbitrary tab counts.
- **Not built**: partner write access (view-only for now, by design), revoking/expiring an invite from the owner's side beyond the 14-day default expiry, any UI for the owner to see invite/membership status (accepted vs. pending), and role-gating the write screens noted above.

## 15. Avatar upload (built)

Profile's camera button was pure decoration — no `onPress` at all — despite `profiles.avatar_url`, an `avatars` storage bucket, `expo-image-picker`, and a fully-working (but disconnected) `Avatar.tsx` component all already existing from the original pre-rewrite Supabase starter template. That old component is only ever imported from `App.tsx`, which isn't the app's actual entry point (`package.json`'s `main` is `expo-router/entry`) — it, `Account.tsx`, and `App.tsx` stay dead code; this wires up the real Profile screen instead.

- **Storage policies were broken, not just missing**: the original `avatars` bucket policies (migration `20240403090422_init.sql`) had a select policy calling `storage.allow_any_operation()`, which isn't a real Supabase function (fails closed), and an insert policy with no owner check at all (`with check (bucket_id = 'avatars')` — any authenticated caller could write to any path). Migration `20261019150000_fix_avatar_storage_policies.sql` drops all three and replaces them with a standard public-read / owner-scoped-write setup, keyed on a `${userId}/...` path prefix via `(storage.foldername(name))[1] = auth.uid()::text`.
- **`lib/avatar.ts`**: `uploadAvatar()` launches `expo-image-picker`'s library picker (square crop, quality 0.7), uploads to `avatars/${userId}/${timestamp}.${ext}`, resolves the public URL, and writes it onto `profiles.avatar_url` in one call. No old-file cleanup on replace — storage will accumulate orphaned avatars over time; fine for now, worth a cron/trigger later if it matters.
- **`lib/profileData.ts`**: `ProfileData` now carries `avatar_url`, loaded and cached alongside `full_name`/`username`.
- **Profile screen**: avatar circle shows the uploaded image when present, falls back to the `BabyMark` placeholder otherwise. Upload is independent of the text-field save flow (fires immediately on pick, like `invitePartner`), not gated behind "Save changes".
- **`app.json`**: added the `expo-image-picker` config plugin with a custom photo-library permission string (previously relied on the plugin's own default, since the dependency was installed but never actually used by the real app).
- **Not built**: health-log photos (the Health tab still shows an explicit "coming soon" stub for this — `photoTrackingComingSoon()`) and showing a partner's own avatar anywhere beyond their own Profile screen.
- **Bug found and fixed in the same pass**: the bucket itself was never flagged `public` (the original `insert into storage.buckets (id, name) values ('avatars', 'avatars')` never set it, so it defaulted to `false`). `getPublicUrl()` still happily returns a `/object/public/...` URL regardless — but Storage's public-object endpoint checks the bucket's own flag directly, not our RLS select policy, so every "public" avatar URL 400'd and `<Image>` silently rendered nothing. Fixed in `20261019151500_make_avatars_bucket_public.sql`.
- **Private since 2026-12-30** (`20261230160000_private_avatars.sql`): the bucket is no longer public and only the owner can read it. `profiles.avatar_url` holds the path, and the app shows the photo through a link that lasts an hour. Changing the photo deletes the old one, and account deletion deletes them all.
- **Kept on the phone**: the photo is cached under its path (`loadAvatar`), so it is only downloaded once, not on every start. Signing out or deleting the account clears it. New photos are shrunk to a 480 px JPEG before upload.

## 16. Partner unlink on email change (built)

Profile's "Invite to app" button stayed visible forever, even after the partner had already signed up and been accepted — there was no way to tell from the UI, and no way to revoke a partner's access short of editing the database directly.

- **`lib/partnerInvite.ts`**: added `hasAcceptedPartner()` (does this pregnancy already have an accepted `pregnancy_members` row with `role = 'partner'`?) and `removePartnerAccess()` (deletes that row, plus any still-unredeemed `pregnancy_invites` row for the pregnancy — otherwise a stale code sitting in an old text thread could still be redeemed later and silently re-grant access even after the owner thinks they've disconnected someone).
- **No migration needed**: the owner already had full delete rights on both tables — `pregnancy_members`'s "owner manages" policy is `for all` (covers delete), and `pregnancy_invites` already has a dedicated "owner delete" policy. This was pure client wiring.
- **Profile UI**: when `hasAcceptedPartner()` is true, the invite button is replaced by a "Your partner is on Tiny Fist Bump!" banner. Editing the partner's *name* alone leaves that banner in place (`partnerEmailDirty` tracks the email field specifically, not the whole partner form). Editing the *email* swaps the banner back to the invite button immediately in the UI, but the actual `removePartnerAccess()` call only fires on **Save** — and since it revokes another signed-in person's access, Save is gated behind a confirmation dialog first (`confirmSave()`, same Platform-branched pattern as `confirmDeleteAccount`).
- **Not built**: any notice to the partner that they've been unlinked (they just quietly lose access and land back on the "waiting" screen next time they open the app), and multi-partner support (the schema technically allows more than one `role = 'partner'` row per pregnancy, but this assumes exactly one throughout).

## 17. Craving push notifications (backend deployed, app setup pending)

When the owner adds a craving, the accepted partner gets a push notification.

- **Flow**: `notifyPartner()` in `lib/cravings.ts` invokes the `notify-craving` Edge Function with the new entry's id. The screen doesn't wait for it, but remembers on the phone whether anything was sent, so the owner only reads "We sent … a notification" when it is true. The function verifies the caller, claims the entry through `partner_notified_at` (so it is announced at most once), finds the accepted partner's tokens, and sends through Expo's push service.
- **Privacy**: the notification names the owner but never includes the craving text, since it shows on a lock screen and passes through Expo and Apple.
- **Tokens**: `push_tokens` has one row per device. Writes only go through `register_push_token()`, which moves a token to whoever signed in last. Sign-out deletes the row; account deletion cascades.
- **Permission**: only requested when a partner taps the card on their Brain Dump tab. `lib/pushNotifications.web.ts` stubs everything out on web.
- **Deployed 2026-12-25**: the migration and the `notify-craving` function.
- **Still to do**: `expo prebuild -p ios` and a rebuild. Real iPhones also need a paid Apple Developer account and an APNs key uploaded through `eas credentials`.
- **Not built**: notifications for edited entries or notes shared later, and checking Expo's delayed delivery receipts.

## 18. Live contraction sharing (built, migration deployed 2026-12-26)

An owner can let her linked partner follow the contraction timer live.

- **Source of truth**: her phone. `contraction_shares` holds one row per pregnancy with a copy of the current run. Doctor's notes and the ward phone are never uploaded. The `reached` column is no longer used and always sent as `false`; it stays so older app versions keep working.
- **Access**: she turns it on for one person. A partner reads the row only if they are its `partner_id` and still an accepted member, so unlinking cuts access and a later partner inherits nothing.
- **Stopping** empties the row (enforced by a check constraint) instead of deleting it, so the partner's screen is told.
- **`lib/contractionShare.ts`**: every change marks the phone's copy as pending and sends the whole snapshot, retrying every 10 seconds. A stop made offline is remembered and also retried from Today.
- **Partner side**: a Today card while sharing is on, and `app/contractions-live.tsx`. Realtime, plus a refresh every 15 seconds.
- **Not built**: a push notification when contractions start, and starting or stopping the timer from the partner's phone.

## 19. Bump photos and the end of the Health tab (built, no backend change)

- **Bump photos** (`lib/bumpPhotos.ts`, `app/bump-photos.tsx`, `app/bump-camera.tsx`): files in the app's documents folder, one folder per user, named by the time they were taken. There is no index and no table; the week is worked out from the name and her dates, so changing the LMP moves photos to the right week. Imported photos are re-encoded, which also strips their location. A cropped photo's whole version is kept under the same name in `originals/`, and moves and goes with it. Account deletion removes the folder; signing out keeps it. Native only.
- **Note photos** (`lib/notePhotos.ts`): the same approach for Brain dump, one file per note, named by the note's id. Deleting the note, clearing Brain dump or deleting the account removes them; signing out keeps them. Native only.
- **Note photo backup** (migration `note_photo_backup`, deployed 2026-12-30): opt-in through `profiles.back_up_note_photos`. Files go to the private `note-photos` bucket under `<user id>/`, with the same names as on the phone, and `syncNotePhotos()` matches the two sides when Brain dump or Profile opens. A partner reads a file only while its note is shared, through short-lived signed links. Database cascades don't touch stored files, so account deletion empties the backup first.
- **Health tab removed**, and later the weight and blood pressure log with it. Migration `drop_health_logs` removes the `health_logs` table, and stops if it holds any row. Earlier sections describe it as it was.
- **Tab bar**: `components/TabBar.tsx` replaces `RadialTabBar`; owner and partner have the same tabs (four since Cravings got its own).
- **"Next up"**: `nextUp()` in `lib/pregnancy.ts` is the first of `inOrder()`, which orders the path on Plan. It includes booked appointments by their date and drops ones from past days.
- **Not built**: exporting a time-lapse video, and photos in "Download my data".

## 20. Craving history (built, migration deployed 2026-12-30)

`craving_events` gets one row each time a craving becomes done (`done`) or stops being done (`again`), with the time, the person, and whether it was the partner. It is for a later "Cravings Wrapped".

- **Written by a trigger** on `brain_dump_entries.done`, so it covers `set_craving_status()`, direct updates by the owner, and older app versions. The app can't write to the table.
- **Access**: only the owner reads it. It is part of "Download my data".
- **Deletion**: a craving's history goes with the craving. If the partner deletes their account, the rows stay without their id, and `by_partner` still says it was the partner.
- **Not recorded**: moving to or from "On the way", and anything before the migration. A tap on "Got it" by mistake leaves a `done` and an `again` seconds apart, which a recap should skip.

## 21. Live updates, password reset and the partner's craving buttons

- **Live updates**: `subscribeToTable()` in `lib/supabase.ts` joins realtime only once the session is read, and also reloads when the app returns to the front, after a reconnect, and on a timer (20 seconds by default).
- **Password reset** (`components/ForgotPassword.tsx`): `resetPasswordForEmail`, then `verifyOtp` with type `recovery`, then `updateUser`. The "Reset password" email template must contain `{{ .Token }}`. `lib/passwordReset.ts` holds back the root layout between checking the code and saving the password.
- **Craving status**: `set_craving_status()` refuses a partner who tries to mark a craving done or reopen one (migration `partner_craving_status`, deployed 2026-12-30).

## 22. Stopping pregnancy updates

- **Column**: `pregnancies.updates_off` (migration `pregnancy_updates_off`). A plain yes or no: no reason and no time are stored. It is on the pregnancy, not the profile, so a new pregnancy starts fresh (section 23). `pregnancies` also joins realtime.
- **`updatesState()`** in `lib/carePlan.ts` gives `on`, `stopped` (her choice) or `over` (past week 43, worked out from the date). `useUpdates()` in `lib/updates.ts` follows it in screens.
- **Closed apps**: `lib/widgetTask.tsx` refreshes the pregnancy and the scheduled reminders about every 30 minutes, only where the Android widget is on the home screen.

## 23. Starting a new pregnancy

An account can have any number of pregnancies. Migration `previous_pregnancies` and `notify-craving`, deployed 2026-12-30.

- **The current one is the newest**, by `created_at`. There is no "current" or "ended" column, because a partner reads the row they are linked to and it would say that a newer one exists.
- **Older rows are hidden from ordinary reads.** The owner's policies on `pregnancies` and `brain_dump_entries` cover the current pregnancy only, so app versions that expect one pregnancy keep working. She reads older ones through `previous_pregnancies()`, `previous_entries()` and `export_previous_pregnancies()`.
- **Notes and cravings** have `pregnancy_id`, set by a trigger whatever the app sends. A partner's access to them, and to note photos, is checked per pregnancy, not per account.
- **`start_new_pregnancy(previous_id, new_lmp, share)`** is safe to repeat after a lost answer. It also ends live contraction sharing and drops unused invite codes for the old pregnancy.
- **`share_current_pregnancy()`** moves the partner's membership in one step. Redeeming a new code does the same. `remove_partner()` removes it from every pregnancy.
- **`delete_previous_pregnancy()`** deletes the row, unless a partner is still linked. Then it empties the pregnancy, notes that in `emptied_pregnancies` (which no one can read), and the row goes once the partner moves on. Deleting it at once would send their phone to the "waiting" page.
- **Live updates no longer send deletions**, because realtime doesn't apply access rules to them. Screens pick deletions up on their timer.
- **`notify-craving`** looks up the partner of the craving's own pregnancy, so a private one sends nothing.
- **On the phone** (`lib/phonePregnancy.ts`): bump photos and contractions of the first pregnancy a phone knew keep their old names, so nothing is moved. Later ones add the pregnancy's id.

## 24. Review fixes (migrations and `notify-craving` deployed 2026-12-31)

- **Migration `write_only_own_pregnancy`**: only the owner adds or changes `care_items` and `birth_preferences`. It stops, changing nothing, if someone else's rows are already there.
- **Migration `tighten_access`**: 12-character invite codes, a code can be used once even by two people at the same moment, an owner can remove a member but not add one, size and type limits on profile photos, and a check on the last-period date. Codes already sent keep working.
- **`notify-craving`** gives the claim back when nothing went out, and the app asks once more.
- **Appointment dates** are stored in `care_items.scheduled_at` as midnight UTC of the calendar day. Rows saved by older versions aren't at midnight UTC and are still read in the phone's own time zone.
- **Appointments** save only the changed columns (`saveChange()` in `lib/carePlan.ts`).
- **Still open**: a partner's API access returns the whole row of a shared note and of her profile, more than the app shows. Closing that would break older installed versions, so it needs everyone on the new one first.

## 25. Before release (migrations applied 2026-12-31)

- **Migration `crash_reports`**: a table nobody can read through the API, filled by `report_crash()`. It keeps the error type, the place in the code, the app version and the phone system, never an account. Error text is kept only for the phone's own errors (`lib/crashReport.ts`). At most 200 reports a day; older than 90 days are deleted when a new one arrives. Read it in the Supabase dashboard.
- **Migration `connected_mom_name`**: a partner gets her name without reading her profile. If the call fails, the app reads the profile as before.
- **Later, once every phone has this version**, run `drop policy "profiles: accepted partner select" on profiles;` in a new migration. Older versions would then stop showing her name to a partner.
- **Shared notes** still reach a partner as whole rows: live updates and shared photos depend on that rule.
- **Test windows** run to the end of their last week: 11 to 13 means until 13+6.
- **Sign-in requests** give up after 20 seconds (`lib/timeLimit.ts`). Renewing a session doesn't, because losing that answer could sign her out.

## 26. Notifications list (phone only, no migration)

- `lib/alerts.ts` works the list out from the care plan, the cravings and the reminder settings each time. Nothing is stored about what was sent, so a handled thing can't linger.
- `lib/seenAlerts.ts` keeps the ids already shown, per account, on the phone. An id includes the reminder's time, so a moved appointment or the day-before reminder counts as new. A craving's id is forgotten once it moves on, so one asked for again is new too. That happens only when entries have just loaded: two screens with different data would otherwise undo each other in a loop.
- **Widget**: `widgetLines()` works out 14 days of the reminder line ahead, since an iPhone widget can't ask the app. After that it goes blank until the app is opened. Android works out the current line on each refresh.

## 27. Hospital bag (migration `checklist_items`, applied 2027-01-02)

- **Apply the migration before installing an app that has this.** Without the table the list says it couldn't load, and "Download my data" fails.
- `checklist_items` keeps only what differs from the suggestions in `lib/bagItems.ts`. Never reuse or rename a suggestion's id.
- It is the one table a partner can write to directly. A trigger sets `user_id` to the pregnancy's owner whoever makes the change, which the data download relies on.
- Two people changing the same item: the last one wins. Different items never overwrite each other.
- Deletions aren't sent live (see section 23), so the other phone notices one within 20 seconds.
- `list` allows only `'bag'` for now. The baby shopping list needs its own value there, and probably more statuses.
