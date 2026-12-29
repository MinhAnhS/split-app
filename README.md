# Split.

A small web app for sharing expenses with friends. Create a group, add what everyone paid, choose how each expense is split, and see who owes whom with as few payments as possible. People can add how to pay them back, and logs show what was changed, and when.

There is no login. It is made for phones first, and also works on tablets.

## Where it stands

All screens work, and groups are saved in a shared online database, so every device that opens the app sees the same groups. The app is live at <https://minhanhs.github.io/split-app/>. See [docs/roadmap.md](docs/roadmap.md).

The first page shows the version. Tap it to read what changed in each one.

## Opening it on your computer

You need [Node.js](https://nodejs.org) installed. In a terminal, in this folder, run this once:

```bash
npm install
```

Then, every time you want to open the app:

```bash
npm run dev
```

Open the address it shows, normally <http://localhost:5173>. Press `Ctrl + C` in the terminal to stop.

## Where to read more

| Document | What it covers |
| --- | --- |
| [docs/decisions.md](docs/decisions.md) | What the app does, what it leaves out on purpose, and why |
| [docs/design.md](docs/design.md) | Colours, type, icons, the Figma frames, and where the app differs from them |
| [docs/calculations.md](docs/calculations.md) | How splitting and "who owes whom" work, with an example |
| [docs/firebase-setup.md](docs/firebase-setup.md) | How the shared database was set up, and its limits |
| [docs/github-setup.md](docs/github-setup.md) | How updates go live, and how to set up GitHub on a new computer |
| [docs/roadmap.md](docs/roadmap.md) | What is done and what comes next |
| [AGENTS.md](AGENTS.md) | Technical handover. Give this to any coding agent that continues the work |

## Credits

- **Icons**: [Font Awesome Free](https://fontawesome.com) by Fonticons, Inc., under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) licence. They were resized and recoloured. The two connecting lines (`link-…`) are not from Font Awesome.
- **App icon**: made for Split. by its owner.
- **Font**: [Inter](https://rsms.me/inter/) by The Inter Project Authors, under the SIL Open Font License 1.1.
