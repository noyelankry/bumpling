# Product

<!-- impeccable:product-schema 1 -->

The product spec: what Tiny Fist Bump does today, the rules behind it, and what is still open. Setup is in [README.md](README.md) and the database in [BACKEND.md](BACKEND.md). Update this file in the same commit as the feature it describes. Last full review: 2026-12-30.

## Platform

ios, android

- **iPhone**: built locally with Xcode. Signed with a free Apple account for now, so each install expires after 7 days.
- **Android**: an APK from Expo's cloud build, installed directly. No store release yet.
- **Web**: for development, plus a public preview that still shows the October 2026 version, before accounts. Photos, reminders and the widget need a phone app.
- `ios/` and `android/` are generated and not in git.

## Users

- **Primary**: the pregnant person, tracking their care plan, appointments, birth preferences, notes and cravings day to day.
- **Secondary**: a partner or co-parent with their own account, connected through an invite code.

## Product Purpose

Tiny Fist Bump turns the generic pregnancy timeline into a personal, deadline-aware action list. It works out the tests, scans and appointments for the user's own stage and surfaces booking deadlines before they're missed. Notes, cravings, a birth plan and a contraction timer sit beside it. Success means never missing a booking window, and one calm place instead of a timeline app, a notes app and separate reminders.

## Positioning

Care-plan automation is what BabyCenter, Ovia and What to Expect don't have. Tiny Fist Bump computes which tests and scans apply from the user's own dates, tracks each one's deadline and status, and makes that a list to act on rather than reading material.

## Product Principles

- Automate the timeline into a personal action list; don't just show week-by-week content.
- Stay calm. Reminders and health information inform, never alarm. No streaks, no guilt.
- One place beats several single-purpose apps.
- The partner is a real user, not an afterthought.
- Private by default. Anything sensitive stays on the phone, or is shared only when she turns that on.
- Never give medical thresholds or interpretation of our own.

## Terms

| Term | Meaning |
|---|---|
| LMP | First day of the last period; every week and window is computed from it |
| Care item / care plan | The trimester-based list of tests, scans and appointments with booking deadlines |
| Brain dump | The free-form notes tab |
| Mom contact (`lib/momContact.ts`) | The pregnant user's **own** phone number, not another person |

## Features

### Getting started

- A 5-slide carousel (plan, today, bump photos, all-in-one, medical disclaimer) comes before sign-up. It can be replayed from Profile, where it skips the welcome page and ends back in Profile.
- Sign-up needs three separate, unticked consents: terms and privacy, health data, and being 18 or over. Sign-in has no such gate.
- The LMP screen follows, with its own medical disclaimer. People joining mid-pregnancy can check off what's done ("catch-up") and enter appointments they already have ("booked").
- **Forgot password**: a code sent by email, typed in the app with a new password.
- A signed-in user stays signed in without a connection.

### Navigation

Four tabs: Today, Plan, Brain dump, Cravings. Profile opens from the header. Pressing the tab you are on scrolls it to the top.

### Today

- The current week, a weekly fact, the next care item, and recent notes. It moves to the new day by itself.
- While the app is open, changes the other person makes appear on their own on Today, Plan, Cravings and shared notes, usually at once and at most within a minute.
- **Estimated size** (from week 6): tapping the baby opens an average baby, drawn, with its length, weight and foot length. **Real size** shows it at true physical scale: the whole baby (weeks 6–13), then a footprint (from week 14, when the baby outgrows the screen) next to an everyday object. Weeks change by flicking through the row of weeks, tapping one, or swiping the picture. Sharing sends a picture of the week (text on the web).
  - Always called estimated or average, never "actual", because every baby differs.
  - Scale comes from the phone model (iPhones and the Pixel 6). Other screens are labelled approximate. Sources are in `lib/content/babySizes.json`.
- **Fruit of the week** (from week 6): a small card with a drawing that has a face. Matched by length before week 14 and by average weight after, and the text says which. Never shown as life-size. Can be hidden in Profile.

### Plan and appointments

- A bar with the three trimesters, the week, the due date and the time left.
- "What needs your attention" has up to two tests to book now. "Everything else can wait" shows only when there are no others.
- "What's ahead" is a path: how many are done, where she is, everything booked or due for booking, and later ones up to three. "View all" opens the full list. People can add their own items.
- Dates and times use native pickers. The time is optional; an untimed appointment goes to the phone's calendar as an all-day event.
- A booked appointment moves to Past once its day is over, and can be marked done. The first one on the Plan path is also "Next up" on Today.
- An appointment has visit notes and can be shared through the share sheet or a saved email.
- "Catch-up review" collects items whose window closed with no action, to mark done or skip in one pass.

### Brain dump

- Each note is "For doctor" or "Personal", and can have details, tags and a linked appointment. Notes are private unless shared one by one.
- The tab shows the three latest. "See all" adds filters and clearing, which leaves cravings alone.
- With more than three notes, a search icon slides open a search over text, details, tags and the linked appointment.
- **Photos**: one per note, kept only on the phone unless "Back up note photos" is on in Profile (off by default). The backup is private, restores photos on a new phone, and lets a partner see photos only in shared notes. Turning it off deletes the copies.

### Cravings

- Shared with the partner by default. Each is Waiting, On the way or Done. Only she decides when one is done or wanted again, and only she can add, edit or delete. Her partner can say "I'm on it", or take that back after a playful "are you sure?".
- A line-drawn food icon is picked from the text. No photos. The icon beside the field can be changed.
- While a shared craving is waiting, the partner sees a playful nudge. She sees that a notification was sent only if one really was; otherwise, that it shows up for the partner too.
- Done ones added more than three days ago fold into "Earlier cravings". Nothing is deleted.
- Each time one is marked done or asked for again is saved, with who did it and when, for a later recap. Nothing shows this yet. Deleting a craving deletes its history.

### Hospital bag

- A shared list in four parts: for her, for the baby, for her partner, and at the last minute. It opens from Prepare for birth; a partner opens it from Plan.
- The parts are four small cards, each with its own count, and only the chosen one's items show. What's ticked moves into a folded "Packed" group a moment later. Removing is behind Edit. When everything is packed, the fist bump appears.
- It starts with general suggestions and says to ask the hospital what it provides. No brands, prices or shops. Her partner can change everything she can.
- A suggestion can be marked "Not needed" and brought back. Their own additions can be deleted.
- From week 35 the notifications list says what's left, until everything but the last-minute things is packed. No notification is sent, and it's silent while updates are off.
- During contractions, the timer links to the list with the last-minute things first. It never says when to leave.

### Reminders (phones only)

- Three kinds, each with its own switch and time:
  - **Time to book**: a week before a booking deadline, and the day before.
  - **Appointments**: the day before, and two hours before if a time was set, never before 07:00.
  - **New week**: off by default.
- Scheduled on the phone, so they work offline and need no push setup. Test names never appear in a notification.
- A partner has separate settings, with booking off by default. Their phone learns of changed appointments only when they open the app.

### Notifications list

- A bell on Today opens it, with a dot until what's new has been seen there.
- It shows only what still matters, and each leaves by itself: tests to book (until booked, done, skipped or too late), an appointment (from the evening before until it starts), and the new week if that reminder is on. Turning a reminder off also takes it out of the list.
- Her partner also sees cravings that are waiting. She sees the ones her partner is on.
- It isn't a history of what was sent, and it works even when the phone blocks notifications. Test names do appear here, unlike on the lock screen.

### iPhone widget (iOS 17+)

- Home screen (small and medium) and lock screen: the week, days to go, and a footprint or the week's fruit. The medium one adds the estimated size.
- Profile → Widget picks the picture and can show the next appointment, which is off by default because anyone who sees the phone can read it.
- "Reminders", also off by default, adds one line: a visit today or tomorrow, or how many things there are to book. It never names a test, and leaves once seen in the notifications list. A visit comes first. Tapping the widget then opens the list. On the lock screen only the rectangular one shows it.
- The widget's picture and the fruit card on Today are separate settings.
- It moves to the next day by itself, and is emptied on log out and account deletion.

### Android widget

- Home screen, one widget that can be resized: the week's fruit (or a footprint), the week, days to go and the fruit comparison.
- On a partner's phone it also says how many cravings are waiting, never which ones. Tapping that opens Cravings. With none waiting it disappears, and her own phone never shows it.
- The same Profile settings as on iPhone, with the fruit as the default picture, and the next appointment and reminders off. Waiting cravings come before a reminder.
- It refreshes when the app is used and about every 30 minutes by itself, so a craving can show here later than its notification.
- It is emptied on log out and account deletion.

### Bump photos (optional, phones only)

- Today invites her once from week 12; Profile always has the way in.
- One photo a week with last week's as a faint guide, then side by side or played through.
- Photos she adds can be moved and zoomed in one shared 3:4 frame, with another week's photo as a faint guide. Any saved photo can be cropped again: the whole photo is kept.
- Never uploaded. A partner sees only what she sends.

### Birth and labor

- **Prepare for birth**: a guided flow that produces birth preferences, a summary, and a PDF to share. The whole card on Plan opens it.
- **Contraction timer**: on Today from week 36, and in Prepare for birth. It works offline.
  - It only shows what she timed, next to her own optional notes of what the doctor said and the ward's phone number. It **never says when to go in**, not even from the doctor's numbers: a mistyped number or a missed tap could keep her at home.
  - A fixed "Don't wait if…" list covers urgent signs, and says it isn't complete. It comes from a midwife's labor preparation class. **It needs a clinician's review before release.**
  - She can message a partner with a prefilled summary. The app never dials.
  - Live sharing is off by default, and shows one linked partner the current contractions, read-only. Before week 36 the partner's card shows only while there are contractions.

### Profile

- There is deliberately no weight, blood pressure, mood or symptom log, and no Health tab.
- Cards: your pregnancy, your partner, app settings, widget and account. Log out and delete account sit apart at the bottom.
- Personal details and the partner are edited on their own pages, which warn before leaving with unsaved changes.
- Data can be downloaded as a file. It doesn't include photos.
- Deleting the account removes everything, including stored photo copies.
- **Report a problem** opens an email with the app version and phone model filled in, to read and change before sending. The address is `SUPPORT_EMAIL` in `lib/support.ts`, also shown in the legal pages.
- Legal pages stay reachable without an account, so consent links work during sign-up.

### Pausing Tiny Fist Bump

- **Pause Tiny Fist Bump** in Profile, at any time. It never asks why, and the app never mentions birth or loss.
- It turns off the week count, sizes, facts, booking deadlines, the widget and every reminder. Notes, photos, cravings and booked appointments stay. The baby face leaves the headers.
- The partner's phone follows without a notification: at once if the app is open, otherwise on the widget's next refresh (Android) or when the app is opened. An iPhone partner who doesn't open the app can still get reminders already scheduled.
- From week 41 Today asks once whether to keep the weekly updates, with equal buttons.
- After week 43 updates turn off by themselves, but reminders for booked appointments continue, because she didn't choose to stop them.
- Only she can turn updates back on.

### Starting a new pregnancy

- Profile offers **Start a new pregnancy** only while updates are off. The "Tiny Fist Bump is paused" page never mentions it.
- One page says what starts fresh, then she picks the date and goes through the same first steps as at sign-up. Bump photos and the contraction timer start fresh too.
- **Private until she shares it.** The switch on that page is off, and she can share later from the partner page. Until then her partner's phone shows exactly what it showed before, and nothing on it hints at a new pregnancy.
- Sharing moves her partner from the previous pregnancy to the new one. They also see cravings she added while it was private, and she is told so first. Private notes stay private.
- **Previous pregnancies** open from Profile, any number of them, newest first. Notes, cravings, appointments, birth preferences and bump photos can be read but not changed. Empty rows are hidden.
- Until she shares the new one, the page says her partner can still see what she shared in the previous one. After that, only she can see it.
- Old contraction times aren't on that page. They stay on the phone and are in "Download my data".
- She can delete a previous pregnancy after a confirmation. If her partner is still linked to it, their phone keeps the "Updates are off" page, now empty.

### Languages

English and Hebrew, switchable in Profile. Hebrew mirrors the layout, icons and swipe direction, not only the text. Every string exists in both.

## Partner Access

| Area | What a connected partner can do |
|---|---|
| Today | See the week, estimated size, fruit card and waiting cravings; follow live contractions while she shares them |
| Plan and appointments | Read |
| Birth plan | Read the summary |
| Hospital bag | Everything she can: pack, add, remove |
| Brain dump | Read only the notes she shares, with their photos if her backup is on |
| Cravings | Read shared ones, and say they're on it |
| Reminders | Their own, on their own phone |
| Bump photos, private notes, craving history | Nothing |
| A new pregnancy she hasn't shared, or previous ones after she shares it | Nothing |

Changing the partner's email removes their access to every pregnancy after a confirmation. The database enforces these limits, not only the screens.

## Where Data Lives

| Data | Place |
|---|---|
| Profile, dates, care plan, notes, cravings and their history, birth preferences, the hospital bag, for the current and previous pregnancies | Supabase |
| Note photos | The phone, plus a private storage bucket if the backup is on |
| Bump photos | The phone only |
| Contraction history, the birth-day plan | The phone only; a copy of the current contractions is stored while live sharing is on |
| Reminder, fruit card and widget settings, which notifications were seen | The phone only |

Today and Plan open at once from the last copy seen on the phone. Brain dump and Cravings open with what Today already loaded, which is held only while the app is open.

If a screen crashes, a calm page offers to try again or report the problem, without technical details. The app also sends us a short technical report by itself: the type of error, where in the code, and the app and phone versions. It never includes who she is or anything she entered.

A change that the server refuses, or that never reaches it, says so and leaves the screen as it was. That includes logging out, which needs a connection so the phone stops getting notifications.

## Brand Commitments

- **Name**: Tiny Fist Bump (`com.tinyfistbump.app`), written in English in every language. Under the icon it is Tiny Fist, because the full name is cut off there.
- **Voice**: warm, calm, a little playful, never clinical.
- **Colour**: warm peach and terracotta (`#E8927C` family) with sage and lavender on cream. Tokens are in `lib/theme.ts`.
- **Icons**: one hand-drawn pen style, black line and no fill (`components/PenIcon.tsx`). The open tab has a marker scribble behind it.
- **Fruit drawings**: the coloured exception, with marker colour, a pen outline and a small face (`components/FruitArt.tsx`).
- **Brand marks**: `BabyMark`, `FistBumpIllustration`, `FetusIllustration` and `BumpGrowth`.

## Not Built Yet

| Item | Notes |
|---|---|
| Cravings Wrapped | A playful recap near the end of the pregnancy, built on the craving history, which starts on 2026-12-30 |
| Craving notifications on iPhone | They work on Android (first one arrived 2026-12-30). iPhone needs a paid Apple Developer account and an APNs key. |
| Newer web preview | Idea: today's app with browser storage standing in for the database |
| Sign in with Apple or Google | See `BACKEND.md` section 13 |
| Water row on Today | Suggested, not decided: small, off by default, no streaks |

## Evidence on Hand

- `README.md` screenshots come from the October preview and predate the current design.
- `BACKEND.md` sections 0–12 are the original migration plan; `supabase/migrations/` is the truth for the schema.
- The two `bonap` / `food_logs` migrations describe an unrelated nutrition app from an earlier life of this repo. The unused `protein`, `carbs`, `fat` and `fiber` colours in `lib/theme.ts` are from it too. Ignore them.
