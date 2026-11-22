# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/moonrise-builds/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/moonrise-builds/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar ranks pre-token protocols from a frozen DefiLlama snapshot by the value a token
would carry if each protocol's record stayed as it is — and gives every row a concrete farm plan.

## The model (radar-2)

Implied value is calibrated from the snapshot itself, not from a single flat multiple:

    implied = TVL x category multiple x momentum x maturity x breadth

- **Category multiple** — the median market-cap / TVL ratio of the snapshot's own live-token
  protocols in the same category (at least 3 peers, else the global live median of ~0.21x),
  clamped to 0.04x–1.25x. Lending peers trade near 0.13x TVL; Dexs near 0.34x; bridges higher.
  A pre-token protocol is valued like the tokens its category actually produced.
- **Momentum** — 1 + clamp(change_7d, -60, +120)% x 0.5: a week of TVL growth lifts the
  value, a bleed discounts it, extremes are capped so one wild week cannot dominate.
- **Maturity** — 0.6 + min(age_days, 1095)/1095 x 0.4: protocols DefiLlama has tracked
  longer earn up to the full multiple; unknown age counts as 365 days.
- **Breadth** — 1 + 0.02 x min(chains - 1, 10): every extra chain is distribution a token
  launch can reach, worth up to +20%.

The board covers the full 40-protocol watchlist plus the 160 largest rankable pre-token
protocols below the $50M floor (the early radar). No protocol name is ever special-cased:
one function scores every row, and the dashboard shows each row's full breakdown.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

Writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and
`out/dossier.json`. Open `out/dashboard/index.html` to use the radar: search, filter by
category / chain / TVL, sort, open any row for its score breakdown and farm plan.

---
<sub>Entered on [make.fun](https://make.fun/?ref=y9aqxzyh&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)</sub>
