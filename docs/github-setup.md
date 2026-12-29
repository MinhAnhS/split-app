# GitHub: publishing and setup

The first part is for the owner, the second for the coding agent.

**GitHub is already set up.** The project is at <https://github.com/MinhAnhS/split-app>, and the app is live at <https://minhanhs.github.io/split-app/>. Every upload to the `main` branch is tested, built and put live by itself, in about a minute. If a test fails, the live app stays as it was.

## For the owner

### On a new computer, once

Ask your coding agent: *"Set up GitHub on this computer, following docs/github-setup.md."* It does the work and tells you when it is your turn. Your part is:

1. **Sign in to GitHub** in the browser page that opens, with the account that owns the project, and approve the access. Do this yourself. Never give an agent your password, a sign-in code or an access token in the chat.
2. **Agree** before anything is uploaded for the first time.

### Publishing an update

Ask: *"Publish the changes."* The agent checks the app, saves the changes with a short description, adds them to the changelog in the app, uploads them, and tells you when the new version is live. The first page of the app then shows the new version number and date. If you still see the old version, reload the page.

### Going back to an earlier version

Ask: *"The last update broke something, go back to the version before."* This brings back the earlier app. It does **not** bring back groups or expenses: those are in Firebase, which has no backups.

### If you would rather click than ask

[GitHub Desktop](https://desktop.github.com) does the same with buttons: sign in, clone `split-app`, and after a change write a summary, press **Commit to main**, then **Push origin**. It is a good fallback, but not needed when the agent can upload by itself.

### Good to know

- **The project is public.** Anyone can read the code and these documents, so names, email addresses and passwords must stay out. The free GitHub plan needs this for the website.
- **GitHub may warn about a "Google API key".** That is the Firebase `apiKey`, which is made to be public (see [firebase-setup.md](firebase-setup.md)). Do not replace or delete the key, or the app loses its connection. To close the warning, open the repository on GitHub, go to **Security > Secret scanning**, open it and choose **Close as > Won't fix**. A warning about anything else is serious: ask your coding agent to look at it first.

## For the coding agent

Prefer `git` with the GitHub CLI (`gh`), so you can upload and check the result yourself. Use GitHub Desktop only if the owner wants it or `gh` cannot be installed. Commit and push only after the owner agrees.

### Setting up a computer

1. Check for `git`, [Node.js](https://nodejs.org) (24, as in the workflow) and [`gh`](https://cli.github.com). Ask before installing anything.
2. Run `gh auth status`. If nobody is signed in, have the owner run this in their own terminal and finish in the browser. Choose GitHub.com, HTTPS, and yes to using it for Git:

   ```bash
   gh auth login --web
   ```

3. Get the project, or skip this if the folder is already there with its history:

   ```bash
   gh repo clone MinhAnhS/split-app
   ```

   In an existing folder, check that `git remote -v` shows that repository, then `git fetch` and `git status`. If both sides have new commits, look at them before merging. Never force-push.
4. Set the commit name and address **for this folder only**. Use the owner's private "noreply" address, shown at <https://github.com/settings/emails>, never a real one, because commits are public. Earlier commits show the right values: `git log -1 --format='%an <%ae>'`.

   ```bash
   git config user.name "<GitHub user name>"
   git config user.email "<noreply address>"
   ```

5. Run `npm install`, `npm test` and `npm run build`.

Firebase needs no setup on a new computer: its two public values are in `src/data/config.ts`. Remember that the development server uses the real database.

### Publishing

1. Run `npm test` and `npm run build`, and try the change in a browser (see [AGENTS.md](../AGENTS.md)).
2. Read `git status` and `git diff`. Look for personal details, secret keys and files that do not belong there.
3. Check the last entry in `src/changelog.ts`: it describes this update in plain words, and its date is **today** (see "Changelog" in [AGENTS.md](../AGENTS.md)).
4. Commit, then `git pull --rebase` and `git push origin main`.
5. Follow the run until it ends, then open the live site and check the change and the version number there:

   ```bash
   gh run list --workflow publish.yml --limit 1
   gh run watch <run id> --exit-status
   ```

6. If `firebase/firestore.rules` changed, the owner must also paste the rules into the Firebase console (step 3 of [firebase-setup.md](firebase-setup.md)). A push does not do that. Agree on the order first, so that the live app and the rules fit together.

### When something goes wrong

| What you see | What to do |
| --- | --- |
| The run failed | `gh run view <run id> --log-failed`. Fix the cause and push again. The live site is still the previous version |
| It failed without a clear cause in the code | Try once more: `gh run rerun <run id> --failed` |
| Push refused: "fetch first" | Someone pushed in between. `git pull --rebase`, test, push again |
| Push refused because of the workflow file | The sign-in lacks that permission. The owner runs `gh auth refresh -s workflow` |
| Push refused: no permission (403) | Wrong account. Check `gh auth status` |
| An update has to be undone | `git revert <commit>`, bring its changelog entry back and add a new one, test, push. This keeps the history. Do not reset or force-push |

### Setting up GitHub from scratch

Only needed for a new repository or another account. Ask the owner before creating anything.

1. Create an empty **public** repository, without a README or licence, for example with `gh repo create <name> --public`.
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**. Do this before the first push, or the first run fails.
3. Point the folder at it with `git remote set-url origin <address>` (or `git remote add origin <address>`), then push `main`.
4. When the run is finished, its page shows the address of the site. The app uses relative paths, so no code has to change for a new name.
5. Update the addresses in `README.md`, `AGENTS.md` and `docs/`.

No secrets have to be stored on GitHub. The workflow file, `.github/workflows/publish.yml`, has everything it needs.
