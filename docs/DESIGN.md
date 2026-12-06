# MatchPlay design contract

Direction: **court markings**. The look comes from the courts: padel-court blue, white lines, an optic-yellow ball, clay and turf. Light, so it reads on a projector. Reuse these; do not invent one-off values.

## Colour (tokens in `app/globals.css`)
| Token | Hex | Job |
|---|---|---|
| paper / surface | #F3F6F9 / #FFFFFF | page / panels |
| ink / muted | #12233D / #4D5D76 | text |
| line | #D3DBE6 | dividers, court-line borders |
| court (deep, tint) | #1B55B8 | primary action, links, the court itself |
| ball | #DCEF3C | only for "this one is for you": fits your level, filled spot, your rank, the Pro offer. Always with ink text |
| turf | #1D7047 | paid, confirmed, won |
| clay | #B4451F | forfeit, cancel, lost, errors |
| sand | #855F00 | open, waiting, off-peak, assumption |

## Type
System faces only (works offline). Headings and figures: Avenir Next Condensed (fallbacks Roboto Condensed, Arial Narrow). Body: Avenir Next / Segoe UI. Sentence case everywhere; no all-caps labels.

## Shape and layout
- Radius 4px (tags), 6px (controls), 8px (panels). No drop shadows except the open demo menu.
- Figures sit in a `Scoreboard` strip divided by lines, not separate stat cards.
- Games read like a fixture list: time, match, court, price.
- One website shell (`AppShell`) for all roles: logo, role tag, role's own navigation. Content width 1152px.
- No emoji. No gradients.

## Signature
`components/Court.tsx`: a game's spots drawn on a court seen from above, one half per side. It is the only decorative element.
