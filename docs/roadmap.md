# Status and next steps

Last updated: 29 December 2026.

## Done

- Calculations, colours, type, icons and shared components
- All screens, for phone and tablet, checked in a desktop browser and measured against Figma
- Shared database (Firebase): connection, live updates, offline reading, and a question when two people change the same thing
- 66 automated tests
- Checked on the real Firebase project with two browser windows (28 December 2026): saving, live updates, editing the same expense, four saves at the same moment, removing people who have expenses, wrong data, no connection, deleting. The access rules refuse malformed groups and every other collection
- The new expense page that starts empty (29 December 2026): saving with Save and from the "Save expense?" question, and changing a saved expense. Creating and editing a group in the same way. Both checked in a copy that saves in the browser instead of the real database
- Version line on the first page and the changelog page (v1.2)
- Published on GitHub Pages (28 December 2026): <https://minhanhs.github.io/split-app/>. `.github/workflows/publish.yml` tests, builds and publishes after every push to `main`. The repository is public, so keep personal details and secret keys out, also out of commits

Groups made before the database was connected stay in that one browser and are not shown any more. They were only test data.

## Not checked yet

- The top spacing in full screen on a real phone. It was only simulated
- Saving from the published site
- The owner's review of the screens
- Real iPhones, iPads and Android phones: keyboard, date picker, currency picker and back gesture
- Screen readers

## Next

### 1. Owner reviews the screens

These have no Figma design yet and follow the existing style: the start of a new group, the "Save group?" question, the note that a group needs two people, the "Keep your changes?" question, the "No connection" note, "Loading…" and "Saving…".

Known gap: if a friend deletes the expense or group you are editing, the app goes back one screen without explaining why.

### 2. Install on the phone, and offline

- Add `vite-plugin-pwa` with a manifest. The owner needs to supply or approve an **app icon**, which is not in Figma yet.
- Looking at the last data offline already works. This step makes the app itself open without a connection.

### 3. Try it with two phones

One person adds an expense and the other sees it appear. Then try both editing the same one, and going offline.

### Later

- A desktop version, once it is designed
