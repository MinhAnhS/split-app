export interface Release {
  version: string;
  /** The day this version goes live, "YYYY-MM-DD". */
  date: string;
  /** One line: what this version is about. */
  summary: string;
  changes: string[];
}

/**
 * What changed in each version, oldest first: add new ones at the end. The changelog page shows
 * this list with the newest on top, and the last entry as the current version on the first page.
 *
 * It is written for the people using the app: plain words, no technical terms, only what they notice.
 * How and when to add to it: see "Changelog" in AGENTS.md.
 */
export const RELEASES: Release[] = [
  {
    version: '1.0',
    date: '2026-12-28',
    summary: 'The first version of Split.',
    changes: [
      'Create groups and add the people in them.',
      'Add what everyone paid, in euros, dollars, pounds or Vietnamese dong.',
      'Split an expense equally, by exact amounts or by percentage.',
      'See who owes whom, with as few payments as possible.',
      'Everyone who opens the app sees the same groups, always up to date.',
    ],
  },
  {
    version: '1.1',
    date: '2026-12-28',
    summary: 'A better fit on your screen.',
    changes: [
      'Less empty space at the top of every page.',
      'The top of the page adapts when you open Split. from your home screen.',
    ],
  },
  {
    version: '1.2',
    date: '2026-12-29',
    summary: 'Easier to add expenses and to read balances.',
    changes: [
      'A new expense starts empty, so you choose who paid and who shares it.',
      'Save only appears when everything needed is filled in, for expenses and for groups.',
      'Balances show one line per person. Tap a name to see who pays whom.',
      'Clearer questions when you leave a new expense or group without saving.',
      'Discard and Save slide in smoothly when you change something.',
      'See the version on the first page, and tap it to read what changed.',
    ],
  },
  {
    version: '1.3',
    date: '2026-12-29',
    summary: 'See what changed, and a clearer expense page.',
    changes: [
      'From now on, logs show every change to a group or an expense, with the old and the new value.',
      'Find them at the end of an expense and in the group settings.',
      'The amount is bigger and easier to read.',
      'Who shares an expense, and what each person owes, are now together in one place.',
      'Small icons show what each field is for.',
      'Going back from an unfinished expense or group asks first, so you don’t lose what you filled in by accident.',
    ],
  },
  {
    version: '1.4',
    date: '2026-12-29',
    summary: 'See how to pay your friends back.',
    changes: [
      'Add payment info to each person in a group, such as a phone number for MobilePay or a Revolut name. You can also leave it empty.',
      'When you owe someone, their payment info is right next to their name in the balances.',
      'The balances now also show how much each person paid, next to their own share.',
      'More space between the people in a group, so they are easier to tap.',
      'Split. has its own icon, in the browser and on your home screen. To see it there, remove Split. from your home screen and add it again.',
    ],
  },
];

export const CURRENT = RELEASES.at(-1)!;
