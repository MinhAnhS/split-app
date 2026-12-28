# Product decisions

Agreed with the owner in December 2026.

## What the app does

- Create, rename and delete groups. Add, rename and remove people.
- Add, edit and delete expenses. Each has a title, amount, currency, date and time, one payer and a split.
- Split equally between chosen people, by exact amounts, or by percentage.
- Show each person's balance and who should pay whom, with the fewest payments possible.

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

- "Spent … in total" is the person's **own share** of the expenses, not what they paid out. If someone pays 50 € and their part is 10 €, it says 10 €. (Owner's decision.)
- The payer's own line on an expense reads "Anna's share", because nobody owes themselves.
- The split sheet shows a back button while nothing is changed, and Discard and Save once something is. (Owner's decision.) Discard closes the sheet and keeps the split as it was.
- With changes in the split sheet, a tap outside, Escape or the phone's back button does nothing, so typed amounts are not lost by accident. Without changes, each of them closes it.
- Save in the split sheet stays off until the amounts match the total, or the percentages reach 100%.
- The date field includes a time, because the expense list shows one.
- Currencies: EUR, USD, GBP and VND. To add one, add a line to `CURRENCIES` in `src/lib/money.ts`.
- A new expense starts with today's date, the currency of the group's newest expense, the last payer on this device, and an equal split between everyone.
- A group needs at least two people, and two people cannot share a name.
- On the balances page, someone who is in no expense shows "No expense". (Owner's decision.) Someone who is in expenses but owes nothing and gets nothing back shows "All settled".
