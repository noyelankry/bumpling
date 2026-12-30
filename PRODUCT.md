# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

## Users

Primary: the pregnant person using Bumpling to track their pregnancy day-to-day — their care plan, appointments, birth preferences, and free-form notes.

Secondary (confirmed direction, not yet fully built): a partner/co-parent as a genuine in-app user with their own access, not just a PDF/email recipient. Today, partner involvement is implemented as share-out only (appointment details sent to a partner's saved email); full partner in-app access is confirmed as the intended direction but is not yet implemented — see Capabilities and Constraints.

## Product Purpose

Bumpling turns the generic pregnancy timeline into a personal, trimester-by-trimester action list: it auto-schedules the tests, scans, and appointments relevant to the user's own stage of pregnancy and surfaces booking deadlines before they're missed, alongside free-form "brain dump" notes, and a guided flow for producing a shareable birth plan. Success means the user never misses a booking window and has one calm place for everything pregnancy-related, instead of juggling a generic timeline app, a notes app, and separate appointment reminders.

## Positioning

Care-plan automation is the mechanism competitors (BabyCenter, Ovia, What to Expect) don't have: Bumpling doesn't just show generic week-by-week content, it computes which tests/scans apply to the user's own LMP-derived gestational age, tracks each one's booking deadline and status (upcoming/scheduled/done), and turns that into a personal, trackable list rather than static reading material.

## Operating Context

- Onboarding opens with a 5-slide carousel (plan / today / bump photos / all-in-one / medical disclaimer) before account creation, then captures the LMP (last menstrual period) date to compute gestational age; separate flows exist for users who are mid-pregnancy and already have appointments booked ("booked") versus users who need to catch up on tracking from where they are ("catch-up").
- Daily/weekly use: checking the Today view (current week, next care item, weekly tip), writing in Brain dump, reviewing/updating the Plan (trimester care-item list).
- Appointment-specific flow: viewing an appointment, adding visit notes, sharing details with a partner via saved email/share sheet.
- Ongoing plan maintenance: a separate "catch-up review" screen (reachable from Plan, distinct from onboarding's one-time catch-up step) surfaces any care item whose booking window has since closed unactioned ("missed") and lets the user resolve the whole backlog in one pass — mark done or skip — rather than leaving it to linger.
- Later-pregnancy flow: "Prepare for birth" guided flow producing birth preferences, with a summary screen and a shareable PDF birth plan.
- Estimated size: from week 6, tapping the baby on Today opens an average baby drawn at true physical scale (weeks 6–13), then an average footprint (week 14 on, when the baby outgrows the screen), with a ruler, one playful everyday-object line per week, and last week's outline to compare. Weeks change with the arrows or a sideways swipe. It is always called estimated or average, never "actual", because every baby differs. Sources are in `lib/content/babySizes.json`; scale comes from the phone model (iPhones and the Pixel 6), and other screens are labelled approximate.
- Brain dump: each note is "For doctor" or "Personal". The tab shows the three latest, and "See all" adds filters and clearing. With more than three notes, a search icon opens a search over text, details, tags and the linked appointment. A note can carry one photo, kept only on the phone unless she turns on "Back up note photos" in Profile (off by default). The backup is private, restores photos on a new phone, and shows a partner only the photos in notes she shares; turning it off deletes the copies.
- Fruit of the week: a small card on Today for both of them (week 6 on), with a marker-coloured drawing that has a face. Matched by length before week 14 and by average weight after, and the text says which. Never shown as life-size. Can be hidden in Profile, on this phone only.

- iPhone widget (home screen small and medium, and lock screen): the week, days to go, and a footprint or the week's fruit; the medium one adds the estimated size. Profile → Widget picks the picture and can show the next appointment, which is off by default because anyone who sees the phone can read it. It moves to the next day by itself, and is emptied on log out and account deletion.
- Cravings: their own tab, separate from Brain dump. Each one is shared with the partner by default and is Waiting, On the way or Done; either of them can change the status, but only she can add, edit or delete. A line-drawn food icon is picked from the text, no photos. Clearing Brain dump leaves cravings alone.
- Reminders (native only): Today invites each person once; Profile → Reminders has a switch and a time for each kind. Time to book (a week before a booking deadline and the day before), appointments (the day before, and two hours before when a time was typed, never before 07:00), and a new week (off by default). Scheduled on the phone by `lib/reminders.ts`, so they work offline and need no push setup. Test names never appear in a notification. A partner has their own settings, with booking off by default; their phone only learns of changed appointments when they open the app.
- Bump photos (optional): Today invites her once from week 12 with "Start" / "Not for me"; Profile always has the way in. One photo a week with last week's photo as a faint guide, then side-by-side and play-through. Photos live only on the phone, are never uploaded, and a partner sees only what she sends.
- Weight and blood pressure: an optional log in Profile, shown without interpretation. There is deliberately no daily mood/symptom check-in and no Health tab.
- Labor: a contraction timer (Today from week 36, and "Prepare for birth"). It shows results next to the doctor's own instructions and gives **no timing thresholds of its own**; the only timing prompt is an optional reminder at numbers the doctor gave her. A fixed "Don't wait if…" list covers urgent signs and needs clinician review before release. A partner can be messaged with a prefilled summary (WhatsApp, or the share sheet without it); the app never dials. Works offline; stored on the phone only unless she turns on live sharing, which is off by default and shows a linked partner the current contractions, read-only.
- Backed by Supabase (auth + data); calendar integration via expo-calendar for adding appointments to the device calendar.
- Localized into English and Hebrew (full RTL layout), switchable from Profile; not just translated strings — layout, icons, and carousel direction all mirror for RTL.
- A public, no-backend web preview of the app is published to GitHub Pages only when the workflow is run by hand (see `.github/workflows/deploy-pages.yml`; the live snapshot is tagged `web-preview-2026-10-19`), with a persistent banner marking it as a preview build and a "skip sign-in" dev-bypass button (`lib/devBypass.ts`) so it's explorable without Supabase credentials. On wide (>700px) desktop browser widths it renders inside a phone-shaped frame (`components/DesktopWebFrame.tsx`) rather than stretching full-bleed.

## Capabilities and Constraints

- Confirmed: single pregnant-person account; appointment sharing with a partner today works via a stored partner name/email and the share sheet/email send — not a partner login or shared account.
- Confirmed direction, not yet implemented: partner/co-parent as a true secondary in-app user with their own access. Future work should treat this as a real multi-user/auth gap, not a UI-only add-on.
- Platform: built and shipping on iOS (native `ios/` project exists). `app.json` stages an Android package name and adaptive icon for a future build, but no Android native project exists yet and there is no OS-specific design divergence today.
- Birth preferences export to a shareable PDF birth plan (`expo-print` + `expo-sharing`).
- Terminology: "LMP" = last menstrual period (used to compute gestational age); "brain dump" = the free-form notes tab; "care items" / "care plan" = the trimester-based list of tests, scans, and appointments with booking deadlines; `lib/momContact.ts` ("mom contact") is **not** a separate person's contact — it's the pregnant user's own phone number, surfaced as the plain "Phone" field in Profile's Basic Info, as distinct from the `partner` contact (a different person's name + email).

## Account, Legal & Settings

- Signup requires three separate unticked consent checkboxes (Terms of Service + Privacy Policy, health-data processing, 18+ age attestation) before the account can be created; sign-in has no such gate.
- The onboarding carousel's final slide is a medical disclaimer ("A place to stay organized, not a doctor"), reinforced again as its own disclaimer block on the LMP entry screen.
- Profile is grouped into cards: your pregnancy (last period, bump photos, weight and blood pressure), your partner, app (reminders, language) and account (password, data export, about & legal, onboarding replay), with log out and delete account set apart at the bottom. Name, username and phone are edited on `app/edit-profile.tsx`; partner name and email on `app/edit-partner.tsx`, where changing a connected partner's email removes their access after a confirmation. Both warn before leaving with unsaved edits. Deleting the account cascades via a Postgres function per `BACKEND.md`.
- Legal pages (`app/legal.tsx`, `privacy-policy.tsx`, `terms-of-service.tsx`) are reachable both from the signup consent links and from Profile's "About & legal", and deliberately stay reachable even for a visitor with no account yet (an explicit root-layout carve-out) so tapping a consent link during signup never bounces them back to onboarding.

## Brand Commitments

- Name: Bumpling (bundle id `com.bumpling.app`). Custom illustrated brand marks: BabyMark, FetusIllustration, BumpGrowth.
- Voice: warm and calm, explicitly positioned against anxiety/overwhelm ("all in one calm, simple place"); onboarding copy avoids clinical tone.
- Confirmed palette in active use: warm peach/terracotta primary (`#E8927C` family) with sage and lavender accents on a cream background — see Evidence on Hand.

## Evidence on Hand

- `lib/theme.ts` holds the live color tokens (peach/sage/lavender/cream palette) and itself flags `protein`/`carbs`/`fat`/`fiber` tokens as "legacy nutrition-tracking accents" — orphaned from an earlier, unrelated version of this repo. Not current product.
- `SPECS.md` and the Supabase migrations `20260612000000_bonap_core.sql` / `20260612000001_food_logs.sql` describe an unrelated nutrition/macro-tracking app ("Bon Appétit"). Confirmed stale, left over from a prior pivot — do not treat as product truth or evidence for future design work.
- `README.md` is now a Bumpling-specific visual tour (real screenshots captured from the live GitHub Pages preview) plus setup instructions — previously generic Supabase starter boilerplate.
- `BACKEND.md` is the authoritative, current migration plan for moving off AsyncStorage onto Supabase (table-by-table, with the exact current `lib/*.ts` storage shapes) — treat it as more current/detailed than this file's own data-layer claims where the two overlap.
- App icon/splash/favicon exist in `assets/` but were not reviewed for brand fit in this session.

## Product Principles

- Automate the pregnancy timeline into a personal, deadline-aware action list — don't just display generic week-by-week content.
- Keep the tone calm and low-anxiety; reminders and health flags should inform, never alarm.
- One place for everything pregnancy-related (plan, notes, birth plan, labor) beats stitching together separate single-purpose apps.
- Treat partner involvement as a real product surface to grow into, not an afterthought bolted onto sharing.
