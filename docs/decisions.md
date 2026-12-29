# Product decisions

Agreed with the owner in December 2026.

## What the app does

- Create, rename and delete groups. Add, rename and remove people. Each can have payment info.
- Add, edit and delete expenses. Each has a title, amount, currency, date and time, one payer and a split.
- Split equally between chosen people, by exact amounts, or by percentage.
- Show each person's balance and who should pay whom, with the fewest payments possible.
- Keep logs of every change to a group and its expenses.

## What was decided, and why

| Decision | Reason |
| --- | --- |
| Groups are shared: friends see and edit the same data | This is the point of the app |
| No login and no passcode. Everyone who opens the app sees every group | The owner wants no barrier for friends. They chose this knowing that a stranger who finds the address could read or delete data |
| Debts are always simplified; there is no switch | The most important feature, and one clear answer is easier to follow |
| Several currencies per group, never converted | Exchange rates would add doubt. Totals and debts are listed per currency |
| Only people without expenses can be removed | Otherwise past balances would change. The bin icon only appears where removing is possible |
| If two people change the same thing, the second one is asked which version to keep | Nothing is overwritten by accident |
| Firebase keeps the shared data, not Supabase | Supabase's free projects pause after about a week without use |
| Without a connection you can look, but not change | Merging offline changes later would lead to confusing balances |
| Phone first, then tablet | That is how friends will use it. Desktop comes later |

## Left out on purpose

Do not add these unless the owner asks:

- Accounts, passwords and passcodes
- A share or invite button
- Recording that a debt was paid ("settle up")
- Currency conversion

## Details filled in where Figma leaves them open

- The first page shows the version and the date it went live. Tapping it opens the changelog: every version with its date and what changed, in plain words, newest first. (Owner's decision.)
- The balances page shows one row per person with what they owe or get back. All rows start closed; tapping one opens who pays whom and, at the bottom, what the person paid and their own share. Several rows can be open at once. (Owner's decision.)
- The bottom line of a person shows "Amount paid", what they paid out, and "Personal share", their **own share** of the expenses. If someone pays 50 € and their part is 10 €, it says 50 € and 10 €. The difference is what they get back or owe. (Owner's decision.)
- With several currencies, a row lists each amount, for example "gets back 42,54 € + 10,00 $, owes 5,00 £".
- The payer's own line on an expense reads "Anna's share", because nobody owes themselves.
- The split sheet shows a back button while nothing is changed, and Discard and Save once something is. (Owner's decision.) For a new expense without a split yet, Discard and Save are there from the start. Discard closes the sheet and keeps the split as it was.
- With changes in the split sheet, a tap outside, Escape or the phone's back button does nothing, so typed amounts are not lost by accident. Without changes, each of them closes it.
- On the expense page, Save is only shown when the expense can be saved: it has a name, a valid amount, a payer and people, and the split adds up to the amount. Until then only Discard changes is there. (Owner's decision.) Empty fields show their grey hint and no error. A split that does not add up, or an amount that is not valid, has a red message; the one for the amount waits until the field is left.
- Save in the split sheet stays off until the amounts match the total, or the percentages reach 100%.
- The date field includes a time, because the expense list shows one.
- Currencies: EUR, USD, GBP and VND. To add one, add a line to `CURRENCIES` in `src/lib/money.ts`.
- A new expense starts empty: the name, the amount, who paid and who shares it are all still to fill in. (Owner's decision.) Only the date (now) and the currency (that of the group's newest expense) are filled in.
- While nothing is filled in, the top shows "New expense" and the group name. With the first change, Discard changes slides in. Save follows once everything needed is filled in. Discard changes empties the form again and stays on the page; the back arrow leaves it.
- Going back from the expense page asks first as soon as anything is filled in or changed. (Owner's decision.) Nothing changed: it leaves at once. The question depends on whether the expense can be saved:
  - It can: "Save expense?" with "Save new expense" and "Discard expense" for a new one, "Save changes?" for an existing one.
  - It cannot, because something is missing or wrong: "Discard expense?" or "Discard changes?". The grey button leaves and drops what was filled in; "Go back" returns to the page.
- "Split with" is one box. (Owner's decision.) It shows how many people share the expense, and below that who owes what, once the amount, the payer and the people are known. If the split does not add up, a red message stands there instead. A tap anywhere in the box opens the split options.
- Opening "Split with" for the first time suggests everyone, split equally. Save is there right away to accept that. Going back without a change leaves it at "choose".
- A group needs at least two people, and two people cannot share a name. (Owner's decision.) The group pages say so in grey while there are fewer than two.
- Creating and editing a group works like the expense page. (Owner's decision.) An empty new group shows "New group" at the top; Discard slides in with the first change, and Save only when the group has a name, at least two people, no empty names and no double names. Discard goes back to the start and stays on the page. Going back asks in the same way too: "Save group?" or "Save changes?" when it can be saved, "Discard group?" or "Discard changes?" when it cannot. (Owner's decision.)
- Every change to a group or an expense is recorded and can be read under "Logs" at the end of the expense page and "Group logs" in the group settings. (Owner's decision.) The logs of a group also list everything that happened to its expenses, including deleted ones.
  - Newest first. One line per save, with the old and the new value: "Amount changed from 39,90 € to 54,32 €."
  - The logs do not say who made a change, because there is no login.
  - Nobody can edit or clear them. They disappear when the group is deleted.
  - Changes from before v1.3 were not recorded. The end of the list says so. Changes from a phone that still has an older version open are not recorded either, until the app is closed and opened again.
  - A new expense has no Logs button until it is saved. With unsaved changes, the button first asks the same question as going back.
- Each person can have payment info: a phone number, a user name or anything else that helps to pay them back. It is optional; a name is still required. (Owner's decision.) It is plain text, and the app does not check it or open another app.
  - On the balances page it stands in brackets after the name of the person who is owed, only in the list of someone who owes. If there is no room, it moves to a line of its own and is never cut.
  - Everyone who opens the app can read it, like everything else.
  - The logs say when it was added, changed or removed, and for whom, but not what it was. Logs cannot be erased, so a phone number that someone removes would otherwise stay there.
- "Add more" adds an empty row. After typing the name of a new person, Enter goes on to the next one, so a whole group can be typed in one go. Rows that stay empty do not count and are not saved. With payment info but no name, a grey note says that everyone needs a name.
- On the balances page, someone who is in no expense shows "no expense". (Owner's decision.) Someone who is in expenses but owes nothing and gets nothing back shows "all settled".
