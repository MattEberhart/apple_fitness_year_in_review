# Victory Lap

Turn an Apple Health export into a fitness year in review: workouts and training hours, recorded run and walk miles, steps, workout streaks, and a few extra cards picked to suit your data. Choose from 12 themes and save each card as a 1080 × 1920 PNG for Instagram Stories.

## Run on your Mac

With Node.js 22.12+ installed:

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Choose **Try with sample data** to preview the cards, or select your Apple Health ZIP. Choose a year and a theme, flip through the cards, and use **Share** to download one card or all of them.

To get the ZIP, open **Health** on your iPhone, tap your profile picture, then **Export All Health Data**. AirDrop it to your Mac. You can also use the extracted `export.xml`; there's no need to extract the ZIP first.

## iPhone app

The app in `ios/` shows the same cards but reads Apple Health directly, so there is no export or ZIP. Tap **Connect Apple Health**, allow access, swipe through the cards, then tap **Share** for a vertical slideshow video (Stories, Reels, TikTok), one card, or every card as an image. On iPhones with Apple Intelligence, the on-device model writes the nickname on the last card; it never supplies a number. It needs iOS 17 or later and Xcode 26 or later.

```sh
npm ci
npm run build:ios
open ios/VictoryLap.xcodeproj
```

It runs in the simulator as is. To install it on a phone, copy `ios/Local.example.xcconfig` to `ios/Local.xcconfig` and add your own team and bundle identifier. Git ignores that file. Run `npm run build:ios` again after changing anything in `src/` or `index.html`.

To upload a build to TestFlight, run `ios/release.sh` with an App Store Connect API key; the script lists what it needs.

The **iPhone app** workflow in GitHub Actions runs the simulator tests and builds an unsigned archive without any signing keys.

Xcode Cloud works too: `ios/ci_scripts/ci_post_clone.sh` prepares the build.

The app is a small Swift wrapper: `HealthReader.swift` reads Health into the same data shape as `src/fitness.js`, and `RecapView.swift` shows the bundled web app and opens the share sheet. It makes no network requests. Step and distance totals come from HealthKit, which removes overlap between iPhone and Apple Watch, so they can differ slightly from a ZIP import.

## Data and privacy

- On the web, the browser reads the file on your Mac in a background worker; no export or stats are uploaded or saved by the app. A large import can take a minute or more. The ZIP reader streams `export.xml` without reading route files or building a full XML document in memory.
- Run and walk mileage are from recorded workouts that contain distance. All-day distance covers **combined** walking and running samples, not individual workout types.
- Overlapping sources in an export can double-count activity. The ZIP import takes the largest per-source step and distance total in each recorded local hour and collapses same-sport workout copies with starts and durations close to one another. These are estimates, not a reconstruction of Apple's source priority or exact Fitness totals.
- Cards do not show heart rate, weight, blood pressure, or route maps. Share the downloaded card, not the original export.

`npm test` checks import and story generation. `npm run build` creates the static app in `dist/`.
