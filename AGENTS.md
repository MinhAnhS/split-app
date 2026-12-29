# Handover for coding agents

Read this file first, then the document in `docs/` for the area you are changing.

## The project in short

"Split." is a personal expense-splitting web app for a group of friends. No login. It is hosted on GitHub Pages (<https://minhanhs.github.io/split-app/>) and will become a PWA, with a shared Firebase database (Cloud Firestore). The front end and the database are complete and connected (project `split-909eb`). If `src/data/config.ts` is emptied, the app saves to `localStorage` instead, which is handy for trying things out. The next piece of work is in [docs/roadmap.md](docs/roadmap.md).

## Working with the owner

- The owner is a **UX designer, not a developer**. Explain in plain words what changes for the people using the app. Avoid jargon, and say what you did not check.
- Discuss a plan before large changes. Ask only about product or design choices, and make technical choices yourself.
- Figma is the source for anything visual. Never invent a colour, size or icon when Figma has one.

## Rules

1. **Never mention any other expense-splitting product by name**: not in code, docs, file names, commits or pull requests. Describe the behaviour instead, for example "debt simplification".
2. Do not add or suggest what [docs/decisions.md](docs/decisions.md) lists as left out.
3. The repository is public. Keep out personal details (names, email addresses), secret keys, links to private files, and the names of employers, clients or their projects. Check this before every commit, also in file names and commit messages.
4. Before adding an icon, font, illustration or other asset, find out where it comes from and whether it may be used in a public project. Free ones that ask for a credit get one in the README.
5. Money is always a whole number of minor units (cents). Never use decimals for money.
6. Any change to `src/lib`, `src/data` or `firebase/firestore.rules` needs a test or a check on the real project. The debt calculation is the most important part of the app.
7. Phone first (390px wide), then tablet. Do not design a desktop layout until asked.
8. Update the docs in the same change as the code.
9. **Every update that goes live gets an entry in the changelog.** See "Changelog" below.

## Commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install packages |
| `npm run dev` | Start the app at http://localhost:5173 |
| `npm test` | Run all tests: calculations, and saving with two simulated phones |
| `npm run typecheck` | Check types |
| `npm run build` | Type check and build into `dist/` |

Before you call something done: run the tests and the build, then try the change in a browser at 390×844 and 768×1024.

## Technology

React 19, TypeScript (strict), Vite, Vitest, `firebase` (Firestore only, loaded in the background) and plain CSS. No UI library, state library or router package: the app is small enough without them. `@fontsource/inter` is **pinned to 4.5.15** because it contains Inter 3.19, the release Figma uses. Do not upgrade it (see [docs/design.md](docs/design.md)).

## Where things are

```
src/
  main.tsx            Start: fonts, styles, iPhone zoom setting
  changelog.ts        Versions, dates and what changed. Shown in the app
  App.tsx             List of routes; sends dead links one level up
  navigation.ts       Hash router, back behaviour, unsaved-changes guard
  lib/                Pure calculations, no React. Tests sit next to each file
    types.ts          Person, Group, Expense, Split
    money.ts          Currencies, formatting, reading typed amounts
    split.ts          Dividing one expense into shares
    balances.ts       Totals, balances and debt simplification
    logs.ts           Finds out what a save changed, and the texts in the logs
    dates.ts, id.ts   Small helpers
  data/
    config.ts         Firebase apiKey and projectId. Empty = save in this browser
    store.ts          The Store interface, failure reasons and their messages
    records.ts        Rules for every change: versions, people in use, at least two people, correct shares
    sharedStore.ts    Shared version: copy on the device, own changes, connection status
    firebase.ts       The connection sharedStore uses, and how groups are stored
    localStore.ts     Version that saves in this browser
    index.ts          Chooses the store; useData(), useStatus(), useGroup() and useLogs()
  components/         Header, Dialog, Icon, Tree (the "owes" lines)
  screens/            One file per screen. GroupForm serves both create and settings
  styles/
    tokens.css        Colours, radii, shadows, sizes
    base.css          Reset and text defaults
    components.css    Shared pieces
    screens.css       Per screen
    layout.css        Tablet and very small phones
  assets/icons/       SVG files exported from Figma, with the Font Awesome credit added
public/               App icon: browser tab (favicon) and iPhone home screen. Linked in index.html
firebase/
  firestore.rules     Access rules. The owner pastes them into the Firebase console
```

## Data

The exact shapes are in `src/lib/types.ts`.

- A **group** has a name and a list of people. People exist only inside their group. A person has a name and, if filled in, `payment`: free text that says how to pay them back.
- An **expense** stores both `split` (what the user chose, so the form can reopen as it was) and `shares` (the final amount per person). `shares` always adds up to `amount`. Balances use `shares` only.
- Shares are recalculated only when the amount, currency or split changes. Editing a title never moves a cent.
- `date` is the local date and time as typed (`YYYY-MM-DDTHH:mm`), without a time zone. `createdAt` and `updatedAt` are ISO timestamps.
- Saving or deleting an expense also moves the group's `updatedAt`, which orders the home screen.
- A **log entry** says what one save changed. It keeps facts (before and after), not a sentence, so better wording in `lib/logs.ts` also improves old entries. People are kept by name. When you add a field to a group or expense, add it to `Facts` and the texts there, or changes to it are not listed. Payment info is the exception: the logs say that it changed, never what it is, because logs cannot be erased.
- `version` goes up with every change and is used to notice conflicts. 0 means new. An expense does not change its group's version.

`localStorage` keys: `split-app/v1` holds all groups, expenses and logs of the browser-only version. `split-app/shared/v2` is the device's copy of the shared data.

## The shared database

Setup steps for the owner: [docs/firebase-setup.md](docs/firebase-setup.md). Supabase was built first and then replaced, because its free projects pause after a week without use.

- **Storage**: one Firestore document per group, `groups/<id>`, with fields `name`, `people`, `payments` (only if someone filled it in), `version`, `revision`, `createdAt`, `updatedAt` and `expenses`. `expenses` maps each expense id to the expense as JSON text. Opening the app then costs one read per group, and Firestore does not index every number.
- **Payment info** is kept in `payments`, person id → text, and joined with the people when reading. It is not inside `people`, because versions before v1.4 write that whole list with every save and would erase it. For the same reason, give new facts about a person their own field. The access rules list every field a group may have, so a new one is refused until they are changed and published.
- **Logs**: a second document per group, `logs/<same id>`, with one field `entries`: the group's `revision` → `{ at, text }`, where `text` is the entry as JSON and `at` the time of the server. It is written in the same transaction as the change, so neither is saved without the other, and deleted with the group. It is only read while a Logs page is open, and there is no copy on the device. The access rules let entries be added but never changed or removed. There is no login, so an entry cannot say who made the change. Versions before v1.3 save without an entry, so a phone that still has one open leaves gaps. The rules accept that on purpose.
- **Limit**: a document holds 1 MiB, roughly 1,000 expenses or more in one group, and about 4,000 log entries. If that is ever reached, start a second document per group.
- **Changes** run in a Firestore transaction, using the functions in `records.ts`. If someone else saved in between, Firestore runs the function again on the newest data. The browser-only store uses the same functions.
- **Two counters**: `version` belongs to one group or expense and is used to notice conflicts. `revision` counts every save of the document and tells the store which answer is newer. Do not check it in the access rules: that was tried, and two people saving at the same moment were then refused instead of retried.
- **Conflicts**: if `version` is outdated, saving fails with `conflict`, the store shows the newer version, and the screen asks "Keep your changes?".
- **Access rules** cannot check that shares add up, because they cannot loop. So `isExpenseOf` checks each expense before saving **and** after loading; wrong ones are left out. The rules check the shape of a group and allow one changed expense per save. They still accept a group with one person; the app itself asks for two.
- **Live updates** come from one listener on all groups. Data marked `fromCache` is ignored: it means there is no connection.
- **Offline**: the last data stays readable from our own copy in `localStorage`. Changes are refused, not queued, on purpose. Firestore's own offline storage is not used.
- **Tests** use a stand-in for the database. `firebase.ts` and the rules are not covered by automated tests; they were checked by hand on the real project (see docs/roadmap.md). The Firebase emulator could do that, but needs Java (JDK 25), which the owner's computer does not have.
- **The development server uses the real database.** Delete test groups afterwards, and never touch groups you did not create. To test saving safely, copy the project to a temporary folder, empty the two values in its `src/data/config.ts`, and run that copy on another port.
- After changing `firestore.rules`, the owner must publish them again in the console. Do this **before** the app that needs them goes live, and write the rules so that the version that is live keeps working.

## Changelog

The first page shows the current version and its date. Tapping it opens the changelog, for the people using the app. Both come from `src/changelog.ts`, the only place with a version number.

- **One entry per upload to `main`.** v1.0 and v1.1 are live since 28 December 2026, v1.2 and v1.3 since 29 December 2026. Never change an entry that is live, except to correct a mistake.
- **While working**: add each change people will notice to the entry that is not live yet. If the last entry is already live, start a new one. Check on the live site, or with `git fetch` and `git log origin/main`.
- **Number**: count the second number up (1.2, 1.3, … 1.10). The first number changes only when the owner says so.
- **Date**: the day it goes live. Set it again right before the last commit, because work often takes longer than a day.
- **Words**: write for someone who knows nothing about software. One line on what the version is about, then short points, each saying what they can do now or what looks different. No technical terms, file names or internal changes. Leave out what nobody notices, such as documentation or code clean-up.
  - Good: "Save only appears when everything needed is filled in."
  - Not: "Refactored form validation and added canSave."
- **Undoing an update** is an update too: keep the old entry and add a new one that says what was taken back. Otherwise the version number would go down.
- **Only what is true and new**: compare with the version before. Show the owner the text before publishing.
- **Public**: the rules about names and private details count here too.

A test checks the order, the numbers and the dates.

## Publishing

Steps, setup on a new computer and what to do when it fails: [docs/github-setup.md](docs/github-setup.md).

- Every push to `main` on GitHub runs `.github/workflows/publish.yml`: tests, build, then the live site. If a test fails, the live site stays as it was.
- The repository is public. Commits use GitHub's private "noreply" address, set in this folder's git settings. Check it before committing on another computer.

## Behaviour worth knowing

- **Routes** live after the `#`, because GitHub Pages cannot serve other addresses. The full list is in `App.tsx`.
- **Going back**: use `goBack(parent)`, not `navigate`. It uses the browser history when there is one, and otherwise opens the parent screen.
- **Unsaved changes**: `useLeaveGuard` catches the phone's back button and the screen asks "Save changes?". The back arrow does the same. For something new it asks "Save expense?" or "Save group?". While `canSave` is false, because something is missing or wrong, Save is hidden and the question is "Discard expense?", "Discard group?" or "Discard changes?". Guards stack: the one added last goes first, so an open split sheet handles the back button before the screen under it.
- **Logs buttons** also ask about unsaved changes first, and then open the logs instead of going back (`goOn` in both screens).
- **Dialogs and the split sheet** use the native `<dialog>` element through `components/Dialog.tsx`. To animate closing, set `closing`, style `.is-closing`, and remove the component in `onClosed`; removing it directly skips the animation.
- **Pickers**: currency, payer and date are native controls laid invisibly over the styled boxes, so every phone shows its own picker.
- **iPhone zoom**: Safari zooms into fields with text under 16px. The design uses 14px, so `main.tsx` turns this off on iPhone and iPad only.
- **iPhone links**: Safari turns phone numbers into blue links. `format-detection` in `index.html` stops that, so payment info looks as designed.
