# Split.

A small web app for sharing expenses with friends. Create a group, add what everyone paid, choose how each expense is split, and see who owes whom with as few payments as possible.

There is no login. It is made for phones first, and also works on tablets.

## Where it stands

All screens work, and groups are saved in a shared online database, so every device that opens the app sees the same groups. The app is **not published yet**: for now it only opens on the computer it runs on. See [docs/roadmap.md](docs/roadmap.md).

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
| [docs/roadmap.md](docs/roadmap.md) | What is done and what comes next |
| [AGENTS.md](AGENTS.md) | Technical handover. Give this to any coding agent that continues the work |
