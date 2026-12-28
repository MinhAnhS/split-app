# Design

## Figma

The owner has the link to the Figma file. It is left out here because this repository is public. The numbers below are the frame ids in that file (`node-id` in a Figma link).

All data in the frames is placeholder text. Names and sums there are not real and do not add up.

| Screen | Frame |
| --- | --- |
| Home | 3118:58961 |
| Group page | 3118:59195 |
| Expense, viewing | 3118:59277 |
| Expense, editing | 3119:59843 |
| Delete expense dialog | 3119:61583 |
| Save changes dialog | 3119:61746 |
| Split window, top section: unchanged, changed (newest, replaces the top of the frames below) | 3127:62438, 3127:62292 |
| Split equally | 3118:59758 |
| Exact amount: correct, not enough, too much | 3119:60011, 3119:60646, 3119:60480 |
| Percentage: not enough, correct, too much | 3119:60237, 3119:60804, 3119:60960 |
| Individual balances | 3119:61116 |
| Create group, three steps | 3119:61284, 3119:61393, 3119:61425 |
| Group settings, and with changes | 3119:61530, 3119:61493 |
| Delete group dialog | 3119:61697 |
| Icons | 3118:59567 |

## Colour swatches

They live in `src/styles/tokens.css`. Use the variable, never the code. "Ours" means the colour is used in Figma but has no name there.

| Swatch | Code | Main use |
| --- | --- | --- |
| Tone 5 | `#F7F9FD` | Expense cards, rows, expense breakdown |
| Tone 30 | `#DFE6EF` | Outlines and dividers |
| Tone 40 | `#C7CDD6` | Empty amounts in the split sheet, connecting lines (inside the SVG) |
| Tone 50 | `#949AA3` | Icons, secondary text |
| Tone 60 | `#70767F` | Labels |
| Mint 5 | `#F2FBF9` | Filled-in split row |
| Mint 40 | `#6DD4BF` | Main buttons, ticks |
| Mint 60 (ours) | `#2FA08A` | "Gets back" amounts |
| Red 20 | `#FDC8C5` | Outline of the delete button |
| Red 40 | `#F26C69` | Delete buttons, error messages, "over" amounts |
| Red 60 (ours) | `#C91514` | "Owes" amounts |
| Grey 5 | `#F9F9F9` | Background of the switched-off Save button |
| Grey 30 | `#DCDCDC` | Text of the switched-off Save button |
| Grey 90 | `#333333` | Main text |
| White | `#FFFFFF` | Background |
| Black (ours) | `#000000` | "Split." title. At 30%, the layer behind dialogs |

## Type

**Inter 3.19**, weights 400, 500, 600 and 700, from the package `@fontsource/inter` 4.5.15. Newer releases of Inter have letters about 1% different in width, so lines no longer match Figma. The font is served with the app, not from Google.

Line heights are written in whole pixels, as Figma shows them: 10/12, 12/15, 14/17, 16/19, 18/22, 24/29, 32/39. Dialog text is 14/24.

## Icons

SVG files exported from Figma, in `src/assets/icons/`. The number in the name is the size. Each size is its own export because line thickness differs. The chevron points left in Figma and is rotated in code. To change an icon, export it again from Figma and replace the file.

## Sizes

Figma frames are 390px wide. Screen edge 16px; buttons and fields 40px high; corners 12px (fields and cards), 32px (header), 40px (dialogs and sheet), 100px (pills).

**Top of every page**: Figma has a fixed 68px. The app uses 16px in a browser and 40px full screen, when opened from the home screen (`--top` in `tokens.css`; owner's decision). On phones where the status bar lies over the app, the space grows to the status bar plus 12px, so nothing sits behind the clock. The home page has 32px above the "Split." title in a browser, and the same space as other pages in full screen (owner's decision).

**Tablet, from 600px wide**: there are no tablet frames. The same components sit in a centred 560px column, and the split sheet is 560px wide.

**Under 360px wide**: tighter gaps and slightly smaller option names in the split sheet.

## Movement

Speeds and curves are the `--slide` and `--ease-…` variables in `tokens.css`.

- **Split sheet**: slides up from the bottom edge when it opens (0.42 s) and down when it closes (0.3 s), while the dark layer fades.
- **Top of the split sheet**: with the first change, the back button slides out to the left, the title moves into its place, and Discard and Save slide in from the right. If the change is undone, it all moves back.
- **Split options**: the filled part slides to the chosen option. The thin line shows only between two options that are not chosen.
- **Reduce motion**: if this is on in the phone's settings, everything switches without moving.

## Where the app differs from Figma on purpose

- The space at the top of each page adapts instead of being 68px everywhere (see Sizes). (Owner's decision.)
- Amounts have a space before the symbol everywhere ("39,90 €"). Figma has both ways.
- With several currencies, the total on the group page grows to one line per currency.
- Long names are cut with "…". Amounts are never cut.
- States that Figma does not show were added in the same style: empty lists, field errors, "All settled", "No expense", the switched-off Save button in the split sheet, and the "Select all" tick when only some people are chosen.
- A few text-sized boxes differ by less than 1px, because browsers and Figma round text widths differently.
