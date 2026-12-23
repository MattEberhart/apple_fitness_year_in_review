# Victory Lap

Turn an Apple Health export into a fitness year in review: workouts and training hours, recorded run and walk miles, steps, and workout streaks. Save each card as a 1080 × 1920 PNG for Instagram Stories.

## Run on your Mac

With Node.js 22.12+ installed:

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Choose **Try with sample data** to preview the cards, or select your Apple Health ZIP. Choose a year, flip through the cards, and use **Download PNG** on any card you want to share.

To get the ZIP, open **Health** on your iPhone, tap your profile picture, then **Export All Health Data**. AirDrop it to your Mac. You can also use the extracted `export.xml`; there's no need to extract the ZIP first.

## Data and privacy

- The browser reads the file on your Mac in a background worker; no export or stats are uploaded or saved by the app. A large import can take a minute or more. The ZIP reader streams `export.xml` without reading route files or building a full XML document in memory.
- Run and walk mileage are from recorded workouts that contain distance. All-day distance covers **combined** walking and running samples, not individual workout types.
- Overlapping sources can double-count activity. The app takes the largest per-source step and distance total in each recorded local hour and collapses same-sport workout copies with starts and durations close to one another. These are estimates, not a reconstruction of Apple's source priority or exact Fitness totals.
- Cards do not show heart rate, weight, blood pressure, or route maps. Share the downloaded card, not the original export.

`npm test` checks import and story generation. `npm run build` creates the static app in `dist/`.
