# Grade atlas and noise: licences

`grades.png` holds nine colour grades, rebuilt by `tools/luts/build_atlas.py`.

| Grade | Source | Licence |
|---|---|---|
| NEUTRAL, B&W, CROSS, RED SHADOW | generated for this project | same as the project |
| AMBER, FADE, NEON, FILM | slay, https://github.com/slaycamera/luts (slaycamera.com) | Creative Commons Attribution 4.0 (CC BY 4.0). Credit: "LUTs: slay (CC BY 4.0)". The grades were resampled into one PNG atlas. |
| DUSK | `DuskTide.cube` from https://github.com/t0saki/lumix-original-looks | MIT License, Copyright (c) 2026 Zhengxiao Wu (t0saki). Permission notice: https://raw.githubusercontent.com/t0saki/lumix-original-looks/main/LICENSE |

`../noise/blue64.png` is a 64 x 64 blue-noise texture by Christoph Peters (http://momentsingraphics.de/BlueNoise.html), CC0 1.0 Universal.

Full licence files and checksums: `docs/effect-library/luts-source/`.

Rows 9 to 15 (TEAL, SEPIA, COOL, ROSE, EMERALD, BLEACH, VIOLET) are generated for this project. Run `node scripts/add-grades.mjs` after `build_atlas.py`.
