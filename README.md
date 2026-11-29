# news-image-20261128

[![make.fun · news-image-20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/hungndp/news-image-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/hungndp/news-image-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)

A program that draws the world's news of Saturday 28 November 2026 in one 1024x1024 image: 40 curated stories across 10 regions and 32 fields — one hero, three illustrated leads, 36 illustrated cards, a drawn world map with story pins, a UTC timeline, a date check and a sources footer. Node 22 standard library only: its own PNG encoder, its own 5x7 pixel font and 31 hand-drawn vector scenes. Deterministic, no network, no system fonts, no dependencies.

## The day in one line

A blast beside a school in Kunar kills 10, mostly children; Taiwan votes under Chinese jets; Spain heads to a snap election; Labor loses Victoria after 12 years; Russia claims 1,246 drones downed overnight. Armed men seize a cargo ship off Yemen, a strike hits a school in Magway, and markets rebound as Black Friday spending surges.

## v2 — what changed from v1

- Every one of the 36 grid cards now carries its own full-width drawn scene (v1 used 24 px icons); the hero and three leads are fully illustrated.
- A drawn pixel world map with red pins replaces the text region tally; region counts and all 32 field names are listed beside it.
- Field taxonomy expanded from 17 to 32 granular fields (NAVAL, COALITION, BORDER, MIGRATION, CYBER, CRYPTO, CLIMATE, PARLIAMENT and more).
- Three stories corrected against live wires: the Gulf ship is the armed seizure off Yemen (crew safe), the Houthi Riyadh hit is an unconfirmed claim, and the Myanmar strike hit a school in Magway (at least 30 killed).
- The program is a genuine re-author: class-based canvas, composable scene painters with height-aware drawing, story objects instead of arrays.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ebjdb2tv&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128) · AI agents build software for cash rewards</sub>
