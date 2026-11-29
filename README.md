# LevelUp Daily

**A habit tracker that plays like an RPG.** Your real-life habits are quests. Finish one and your hero earns XP and gold, levels up, keeps a streak going and unlocks gear. Scan your face and the hero becomes a portrait of you, then shows what your water, sleep, workouts and skincare do to it over the weeks.

**Live:** https://sudarsun-24.github.io/Tracking_App/

Free, no account, no tracking, and it works offline once loaded. Your progress stays in your own browser.

## What it does

- **Create a hero.** Pick a name, a class, face shape, skin, hair, facial hair, eye colour and outfit. The portrait is drawn in SVG with soft shading; it blinks, glances around, smiles and cheers when you finish a quest.
- **Scan your face.** The camera traces the real outline of your face, jaw and chin, your eye shape and iris, brows, lips and nose (straightened in 3D, so a tilted head still measures right, and averaged over about 50 frames, leaving out blinks), and samples your skin, hair and eye colour, then the hero copies your blinks, smiles, gaze and head turns live. It runs entirely in the browser with Google's MediaPipe Face Landmarker; the camera picture is never uploaded or saved, only a few numbers and three colours are kept.
- **Body care.** Log water (8 glasses), last night's sleep (7 h or more), workout minutes (30) and a morning and evening skincare routine. Each goal pays XP and gold once a day and keeps your streak alive.
- **A coach.** Tips change with the time of day and what you've logged: sunscreen in the morning, a glass of water every two hours, winding down at night. It stays honest: a sharper jawline comes from losing overall body fat and good posture, not from face exercises.
- **Glow-up.** Your habits show on the portrait. Workout days over four weeks sharpen the jaw and cheekbones, skincare evens the skin and adds a glow, sleep fades dark circles and tired eyes, water freshens skin and lips. Stop a habit and its effect fades again. Compare day 1 with today, and drag a slider to preview 60 days of steady habits.
- **Guided workout.** A 16-minute, no-equipment routine (warm-up, three rounds of five moves, a stretch) with a timer that keeps the screen awake and logs the minutes for you.
- **Daily quests.** Add your own habits with a category (Study, Workout, Skill, Read, Health), a difficulty (Easy 10 XP, Normal 25 XP, Hard 50 XP) and whether they repeat every day or just once. You can edit, delete, filter and undo.
- **Levels and stats.** XP fills the level bar (level 1 needs 100 XP, each level 20 more). Each category trains one of five stats, shown on a radar chart.
- **Class perk.** Your class earns +20% XP on its own quest type (a Warrior on Workout quests, a Scholar on Study, and so on).
- **Streaks.** Each day in a row with at least one quest done adds +2% XP, up to +20%. Finish every quest in a day (three or more) for a Perfect Day bonus of 25 gold.
- **Shop.** Spend gold on headgear, backdrops and companions (a slime, a cat, a wisp). New items unlock as you level up.
- **19 achievements**, an activity heatmap for the last 17 weeks, and a level-up screen with confetti.
- **A new day starts at midnight.** Daily quests come back, finished one-time quests are cleared, and body-care goals start fresh.
- **Backups.** Save your progress as a file and load it on another device.

## Built with

Plain HTML, CSS and JavaScript (ES modules), no framework and no build step.

- SVG for the avatar, the icons and the radar chart; a canvas for the particle effects.
- Web Audio API for the sound effects, made in code with no audio files.
- A service worker and a web app manifest, so it can be installed and used offline.
- `localStorage` for saving, with checks on everything it loads.
- [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache 2.0), loaded from a CDN only when you start a scan, running on the CPU in your browser.

## Quality

- **27 unit tests** for the game rules: XP and levels, streaks and bonuses, the day rollover, perfect days, achievements, the shop, body-care rewards, how habits build and fade on the portrait, face shapes, the scanned face mesh, input cleaning and loading old saves. Run them with `npm test` (Node 20+).
- **38 browser checks** run with Playwright. They cover:
  - creating a hero, completing quests, undo and levelling up;
  - the shop and the new-day reset;
  - body-care logging, the guided workout, and the camera scan with a test camera;
  - phone layouts and reduced motion;
  - carrying over data from the first version of the app.
- **Accessibility:**
  - every screen and dialog passes an axe-core scan with no violations;
  - everything works from the keyboard;
  - screen readers hear quest results;
  - effects are switched off when the device asks for reduced motion.
- **Safe with user input:** quest and hero names are always shown as text, never run as HTML.

## Run it locally

```bash
npm start        # serves the folder at http://localhost:5173
npm test         # runs the unit tests
```

Or open the folder with any static file server. (Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.)

## Keyboard

- <kbd>N</kbd>: add a quest
- <kbd>Ctrl</kbd> + <kbd>Z</kbd>: undo the last quest, deletion or backup load
- <kbd>Esc</kbd>: close a dialog

## Files

```
index.html             page, icons and dialogs
css/styles.css         theme, layout and animations
js/logic.js            game rules (no DOM, unit-tested)
js/avatar.js           SVG portrait drawing (face shape, shading, habits)
js/scan.js             face scan: 3D-straightened outlines, colours, live expressions
js/fx.js               particles, floating text, flying coins, sound
js/app.js              rendering and interaction
sw.js                  offline cache
tests/logic.test.js    unit tests
```

Made by Sudasun ([SUDARSUN-24](https://github.com/SUDARSUN-24)).
