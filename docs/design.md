# Design

## Figma

The owner has the link to the Figma file. It is left out here because this repository is public. The numbers below are the frame ids in that file (`node-id` in a Figma link).

All data in the frames is placeholder text. Names and sums there are not real and do not add up.

| Screen | Frame |
| --- | --- |
| Home | 3118:58961 |
| Changelog | 3138:63323 |
| Group page | 3118:59195 |
| Expense, viewing | 3139:63880 |
| New expense: empty, filled in (also for editing) | 3139:64017, 3139:64117 |
| Discard changes and discard expense dialogs | 3139:64291, 3139:64386 |
| Logs button: on an expense, in the group settings | 3139:64480, 3140:64682 |
| Logs: of an expense, of a group | 3140:64735, 3140:64898 |
| Delete expense dialog | 3119:61583 |
| Save changes dialog | 3119:61746 |
| Split window, top section: unchanged, changed (newest, replaces the top of the frames below) | 3127:62438, 3127:62292 |
| Split equally | 3118:59758 |
| Exact amount: correct, not enough, too much | 3119:60011, 3119:60646, 3119:60480 |
| Percentage: not enough, correct, too much | 3119:60237, 3119:60804, 3119:60960 |
| Individual balances: all closed, two people open | 3132:62614, 3132:62695 |
| Create group, three steps | 3119:61284, 3119:61393, 3119:61425 |
| Payment info: group settings, balances (newest for the rows with people and for opened balances) | 3145:64998, 3145:65150 |
| Group settings, and with changes | 3119:61530, 3119:61493 |
| Delete group dialog | 3119:61697 |
| Icons | 3118:59567 |

## Colours

They live in `src/styles/tokens.css`, named after what they are used for. Use the variable, never the code. Do not copy colour names from Figma into the code or these documents.

| Code | Main use |
| --- | --- |
| `#F7F9FD` | Expense cards, rows |
| `#DFE6EF` | Outlines and dividers |
| `#C7CDD6` | Empty amounts in the split sheet, connecting lines (inside the SVG) |
| `#949AA3` | Icons, secondary text |
| `#70767F` | Labels, discard button in dialogs |
| `#F2FBF9` | Filled-in split row |
| `#6DD4BF` | Main buttons, ticks |
| `#2FA08A` | "Gets back" amounts, amount and number of people on the expense page |
| `#FDC8C5` | Outline of the delete button |
| `#F26C69` | Delete buttons, error messages, "over" amounts |
| `#C91514` | "Owes" amounts |
| `#F9F9F9` | Background of the switched-off Save button |
| `#DCDCDC` | Text of the switched-off Save button |
| `#333333` | Main text |
| `#FFFFFF` | Background |
| `#000000` | "Split." title. At 30%, the layer behind dialogs |

## Type

**Inter 3.19**, weights 400, 500, 600 and 700, from the package `@fontsource/inter` 4.5.15. Newer releases of Inter have letters about 1% different in width, so lines no longer match Figma. The font is served with the app, not from Google.

Line heights are written in whole pixels, as Figma shows them: 10/12, 12/15, 14/17, 16/19, 18/22, 24/29, 28/34, 32/39. Dialog text is 14/24.

## Icons

SVG files exported from Figma, in `src/assets/icons/`. All except the two `link-…` files are from **Font Awesome Free**, whose licence asks for a credit: it is the comment at the top of each file and a line in the README. Keep both, and add the comment again after a new export. The number in the name is the size. Each size is its own export because line thickness differs. The chevron points left in Figma and is rotated in code. To change an icon, export it again from Figma and replace the file.

## App icon

Made by the owner, supplied as a picture (not in Figma) and redrawn as shapes: `#666666` on a see-through background. The files are in `public/`:

- `favicon.svg`: browser tabs. Cropped closer than the original, because tabs show it at 16px. On a dark browser it is `#DCDCDC`.
- `favicon.png`: the same at 48px, for browsers that cannot show the first one.
- `apple-touch-icon.png`: iPhone home screen, 180px, with the original space around it. It needs a solid background (white), because iPhones turn see-through parts black. The iPhone rounds the corners itself.

## Sizes

Figma frames are 390px wide. Screen edge 16px; buttons and fields 40px high, the amount field and the rows with people 60px; corners 12px (fields and cards), 32px (header), 40px (dialogs and sheet), 100px (pills).

**Top of every page**: Figma has a fixed 68px. The app uses 16px in a browser and 40px full screen, when opened from the home screen (`--top` in `tokens.css`; owner's decision). On phones where the status bar lies over the app, the space grows to the status bar plus 12px, so nothing sits behind the clock. The home page has 32px above the "Split." title in a browser, and the same space as other pages in full screen (owner's decision).

**Tablet, from 600px wide**: there are no tablet frames. The same components sit in a centred 560px column, and the split sheet is 560px wide.

**Under 360px wide**: tighter gaps and slightly smaller option names in the split sheet.

## Movement

Speeds and curves are the `--slide` and `--ease-…` variables in `tokens.css`.

- **Split sheet**: slides up from the bottom edge when it opens (0.42 s) and down when it closes (0.3 s), while the dark layer fades.
- **Top of the split sheet**: with the first change, the back button slides out to the left, the title moves into its place, and Discard and Save slide in from the right. If the change is undone, it all moves back. For a new expense without a split yet, Discard and Save are there from the start.
- **Top of the expense and group pages**, for new and existing ones: with the first change, the title and bin fade out while Discard and Save slide in from the right. Undoing or discarding the change plays it backwards. Save is only there when the expense or group can be saved. When it goes, it slides out to the right and Discard moves into its place; it comes back the same way.
- **Split options**: the filled part slides to the chosen option. The thin line shows only between two options that are not chosen.
- **Balances**: a person's details slide open under their row, and the arrow turns.
- **Reduce motion**: if this is on in the phone's settings, everything switches without moving.

## Where the app differs from Figma on purpose

- Amounts have a comma ("39,90"). The expense page in Figma has a point.
- The texts in the discard dialogs were written for the app. Figma has a first draft for expenses, and no version for groups.
- Long payment info in the balances moves to a second line, and the connecting line grows with it. Figma only shows short ones.
- With several currencies, "Amount paid" and "Personal share" stand on two lines when they do not fit on one.
- The texts in the logs were written for the app. Figma has sample text.
- On narrow phones the time takes the room it needs and the name of the payer gets shorter, instead of two equal halves.
- Creating a group starts with the title "New group" and no buttons, like a new expense. Figma only shows it filled in, with Discard and Save.
- The changelog shows the newest version first. Figma shows the oldest first. (Owner's decision.)
- The version line on the first page is small, so the area that reacts to a tap is larger than the text.
- The space at the top of each page adapts instead of being 68px everywhere (see Sizes). (Owner's decision.)
- Amounts have a space before the symbol everywhere ("39,90 €"). Figma has both ways.
- The total on the group page is labelled "Group total", not "Group total spending", so the amount fits beside it. (Owner's decision.)
- With several currencies, the total on the group page grows to one line per currency.
- Long names are cut with "…". Amounts are never cut.
- States that Figma does not show were added in the same style: empty lists, field errors, "all settled", "no expense", empty logs, "*Older changes were not recorded", the grey "*A group needs at least two people" and "*Everyone needs a name", the switched-off Save button in the split sheet, and the "Select all" tick when only some people are chosen.
- A few text-sized boxes differ by less than 1px, because browsers and Figma round text widths differently.
