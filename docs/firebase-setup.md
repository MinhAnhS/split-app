# Setting up the shared database

Written for the owner. No coding needed. You do this once.

**This is done.** The project `split-909eb` was set up on 28 December 2026: free plan, Standard edition, stored in Europe (`eur3`). The steps are kept in case a new project is ever needed. Step 3 must be repeated whenever `firestore.rules` changes. Last published on 29 December 2026, for payment info (v1.4).

Firebase is an online service from Google. It keeps the groups, so all friends see the same ones. The free plan ("Spark") is enough and asks for no payment card.

The buttons may have slightly different names, because Google changes the site now and then.

1. **Create a project.** Open <https://console.firebase.google.com>, sign in with your Google account and add a project.
   - Name: anything, for example `split`.
   - Google Analytics: switch it **off**. The app does not use it.
2. **Create the database.** In the menu, open **Databases & Storage**, then **Firestore**, and press **Create database**.
   - Edition, if asked: **Standard**.
   - Location: one close to you and your friends. It cannot be changed later.
   - Mode: **production mode**.
3. **Paste the rules.** In Firestore, open the **Rules** tab. Replace everything there with the text from [firebase/firestore.rules](../firebase/firestore.rules) and press **Publish**.
4. **Register the app.** On the project's overview page, press the web icon **`</>`**. Give it any name and leave Firebase Hosting off.
5. **Copy two values** from the text that appears: `apiKey` and `projectId`. You can find them again under **Project settings > General > Your apps > Config**.
6. **Put them in the app**, in [src/data/config.ts](../src/data/config.ts), or give them to your coding agent.

These two values are made to be public. Nobody needs your Google password, and you should never share a file called "service account" or "private key".

## Good to know

- **Free limits**: 50,000 reads and 20,000 saves a day. Opening the app uses one read per group, opening a Logs page uses one more, and every change uses two saves (the change and its log entry), a few reads to check it, and one read for each phone that has the app open. A group of friends stays far below this. If it is ever used up, the app shows "No connection" until the limit resets.
- **No pausing**: Firebase's documentation mentions no pause for projects that are not used.
- **There are no backups on the free plan.** What a friend deletes is gone.
- **Anyone with the app's address can see and change everything**, including payment info such as phone numbers. Tell friends this before they fill it in. That is the choice made in [decisions.md](decisions.md).
