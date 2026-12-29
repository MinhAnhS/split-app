# Calculations

Code: `src/lib/`. Tests: the `.test.ts` files next to it, run with `npm test`.

## 1. Amounts

Money is stored in the smallest unit: 39,90 € is `3990`, and 50.000 ₫ is `50000` because dong has no decimals. This avoids rounding errors.

People can type `39,90`, `39.90`, `1.234,50` or `1,234.50`. Anything unclear is refused rather than guessed.

## 2. Splitting one expense

- **Equally**: between the chosen people.
- **Exact amount**: must add up to the expense.
- **Percentage**: must add up to 100%, with up to two decimals.

Shares always add up exactly. Everyone's share is first rounded down. The leftover cents then go, one each, to those who lost most in the rounding. If that is a tie, the starting person depends on the expense, so the same person does not always pay the extra cent. The same expense always gives the same result.

Example: 10,00 € between three people gives 3,34 + 3,33 + 3,33.

## 3. Balances

For each currency separately: **balance = what you paid − your shares**. Above zero you get money back; below zero you owe. All balances in a currency add up to zero.

The balances page shows both parts: "Amount paid" is everything you paid, for yourself and for others, and "Personal share" is the sum of your shares, whoever paid. In each currency, everyone's amounts paid together equal the group total, and so do the personal shares.

## 4. Who pays whom: the fewest payments

### Example

| Expense | Paid by | Split between |
| --- | --- | --- |
| Hotel 100 € | Mia | Mia, Dan, Vic, Leo, Bo |
| Dinner 60 € | Dan | Dan, Vic, Leo |
| Taxi 30 € | Vic | Mia, Vic |
| Museum 20 € | Leo | Leo, Bo |

Paid back one by one, that is 7 payments. The balances are:

| Mia | Dan | Vic | Leo | Bo |
| --- | --- | --- | --- | --- |
| +65 € | +20 € | −25 € | −30 € | −30 € |

Simplified, it is 4 payments:

- Leo pays Mia 30 €
- Bo pays Mia 30 €
- Vic pays Dan 20 €
- Vic pays Mia 5 €

### Guarantees

1. Nobody pays or receives a different total than their balance.
2. Someone who owes only pays. Someone who is owed only receives.
3. The number of payments is the lowest possible, for up to 16 people with an open balance in one currency.
4. The same balances always give the same payments, on every phone.

After simplification, you may owe someone you never shared an expense with. That is expected.

### How it works

A circle of people whose balances cancel out can settle among themselves with one payment fewer than there are people. So the fewest payments come from **dividing the group into as many such circles as possible**.

`simplifyDebts` in `balances.ts` tries every combination to find that division. Inside each circle, the biggest debtor pays the biggest creditor until everything is zero.

The common shortcut, largest-first over the whole group without looking for circles, sometimes needs more payments than necessary. Do not replace the search with it. A test guards this: +6, +5, −5, −3, −3 needs 3 payments, and the shortcut gives 4.

The work doubles with each person, so above 16 open balances (`EXACT_LIMIT`) the app first pairs equal and opposite balances and, if there are still too many, settles the rest largest-first. The result is still correct, but may not be the absolute fewest.

The tests compare the result with a separate, slower search on many random groups.
