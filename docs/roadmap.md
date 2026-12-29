# Status and next steps

Last updated: 29 December 2026.

## Done

- Calculations, colours, type, icons and shared components
- All screens, for phone and tablet, checked in a desktop browser and measured against Figma
- Shared database (Firebase): connection, live updates, offline reading, and a question when two people change the same thing
- 77 automated tests
- Checked on the real Firebase project with two browser windows (28 December 2026): saving, live updates, editing the same expense, four saves at the same moment, removing people who have expenses, wrong data, no connection, deleting. The access rules refuse malformed groups and every other collection
- The new expense page that starts empty (29 December 2026): saving with Save and from the "Save expense?" question, and changing a saved expense. Creating and editing a group in the same way. Both checked in a copy that saves in the browser instead of the real database
- Version line on the first page and the changelog page (v1.2)
- The new layout of the expense page, and the discard questions for expenses and groups (v1.3), checked in a copy without the database
- Logs for groups and expenses (v1.3). Checked on the real Firebase project with a test group (29 December 2026): creating, changing and deleting are listed, an open Logs page updates by itself, and the logs go when the group is deleted. The access rules refuse changing, adding or deleting entries without a save. The published v1.2 still saves with the new rules
- Payment info for each person, and what each person paid on the balances page (v1.4). Checked on the real Firebase project with test groups (29 December 2026): adding, changing and removing payment info. The published v1.3 still saves people and expenses with the new rules, and does not erase payment info
- Published on GitHub Pages (28 December 2026): <https://minhanhs.github.io/split-app/>. `.github/workflows/publish.yml` tests, builds and publishes after every push to `main`. The repository is public, so keep personal details and secret keys out, also out of commits

Groups made before the database was connected stay in that one browser and are not shown any more. They were only test data.

## Not checked yet

- The top spacing in full screen on a real phone. It was only simulated
- The owner's review of the screens
- Real iPhones, iPads and Android phones: keyboard, date picker, currency picker, back gesture, the payment info fields and the app icon on the home screen
- Screen readers

## Next

### 1. Owner reviews the screens

These have no Figma design yet and follow the existing style: the start of a new group, the "Save group?" and "Discard group?" questions, the notes that a group needs two people and that everyone needs a name, long payment info on the balances page, the "Keep your changes?" question, the "No connection" note, "Loading…" and "Saving…", and the messages on a Logs page that is empty or has no connection. The wording of the logs and of the discard questions was also written for the app, so read those too.

Known gap: if a friend deletes the expense or group you are editing, the app goes back one screen without explaining why.

### 2. Install on the phone, and offline

- Add `vite-plugin-pwa` with a manifest. The app icon exists (see "App icon" in [design.md](design.md)); Android needs it in 192px and 512px as well.
- Looking at the last data offline already works. This step makes the app itself open without a connection.

### 3. Try it with two phones

One person adds an expense and the other sees it appear. Then try both editing the same one, and going offline.

### Later

- A desktop version, once it is designed
