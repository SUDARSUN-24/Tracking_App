# LevelUp Daily

[![Tests](https://github.com/SUDARSUN-24/Tracking_App/actions/workflows/tests.yml/badge.svg)](https://github.com/SUDARSUN-24/Tracking_App/actions/workflows/tests.yml)

**A habit tracker that plays like an RPG.** Your real-life habits are tasks. Finish one and you earn XP and gold, level up, keep a streak going and unlock achievements. Take one photo of your face and the app shows what your water, sleep, workouts and skincare do to it over the weeks.

**Live:** https://sudarsun-24.github.io/Tracking_App/

Free, no account, no tracking, and it works offline once loaded. Your progress and your photo stay in your own browser.

![Home: day score ring, level, streak and XP, the next tasks to tick off, and today's three brain games](docs/screenshots/desktop-home.webp)

| Focus: games instead of scrolling | On a phone | Focus on a phone |
|---|---|---|
| ![Focus tab: "Reaching for your feed?" button, today's brain workout and the brain rank card](docs/screenshots/desktop-focus.webp) | ![Home on a phone with the bottom dock](docs/screenshots/phone-home.webp) | ![Focus tab on a phone](docs/screenshots/phone-focus.webp) |

## What it does

- **A black, glowing design.** Six screens in a floating dock at the bottom: Home, Tasks, Focus, Goals, Journal and You. Dark glass cards over a slow aurora, glowing violet and cyan accents, gradient headings in Space Grotesk, and cards that rise in one after another when a screen opens. No cartoons.
- **Home.** A greeting, a day score ring (half your tasks, half your four body-care habits), your level, streak and XP today, the next four pending tasks to tick off right there, your daily habits, and a peek at your goals and today's journal entry.
- **Focus: games instead of scrolling.** Seven short games, each training one sense:
  - **Reflex** (reaction): tap the moment the pad glows; your score is the average of five taps, and early taps don't count.
  - **Pattern** (memory): repeat the tiles that flashed; each level adds a tile.
  - **Ink** (focus): tap the colour of the ink, not the word, for 30 seconds.
  - **Number hunt** (vision): find 1 to 25 in a shuffled grid.
  - **Spot it** (perception): find the one tile that is a slightly different shade while the grid grows.
  - **Pitch** (hearing): say whether the second note was higher or lower as they get closer together.
  - **Breathe** (calm): a minute of box breathing with a glowing circle.

  Three of them make up **today's brain workout** (they change every day): play all three for +30 XP and 2 Mind points. Each game's first play of the day pays +10 XP, and every game keeps your best score and a trend line of your last ten.
- **Stages that carry over.** Every game except Breathe has ten stages. Each stage starts harder (more tiles, faster rounds, closer notes, subtler shades) and has a target score. Hit it and the next stage unlocks, so tomorrow's game picks up where today's left off. The first clear of each stage pays bonus XP and 1 Mind. Miss the bar below your stage three times in a row and you drop back a stage.
- **Brain rank and a title check.** A brain rank (Rookie to Mastermind) counts the stages you hold right now, so it has to be kept up. On the You tab, "Are you worthy?" checks your last seven days (tasks done, active days, brain workouts) against what your level asks for, and says Earned, Close or Prove it.
- **"I was about to scroll."** Catch the urge and tap the button (on Home or Focus) for a one-minute reset: breathing or a quick game. Each urge you swap pays +5 XP (up to five a day) and is counted.
- **Tasks.** Switch between Pending, Done and All, each with a count, and filter by category. The add-task options only appear while you type.
- **Goals.** Bigger targets with a number, a unit and an optional deadline ("Read 12 books", "Run 100 km by 31 December"). Step them up or down; each shows a progress ring, a bar and the days left, or how overdue it is. Reaching one pays 100 XP and 30 gold.
- **Journal.** Pick how the day felt (Rough to Great), see a list of what you did today (finished tasks, habits and goal steps, filled in for you), and write a few lines. The first entry each day pays 15 XP. Past entries open and close below.
- **Your profile.** Pick a name and a class. Your photo is your profile picture, or your initial until you take one.
- **Your photo.** A short camera scan picks the sharpest straight-on frame with your eyes open and crops a level portrait. It also traces your face, jaw, eyes, brows, lips and nose (straightened in 3D and averaged over about 50 frames) so the drawn hero can match you too. It runs entirely in the browser with Google's MediaPipe Face Landmarker. The photo (about 40 KB) is saved only in this browser, is never uploaded, and can be deleted with one button.
- **Body care.** Log water (8 glasses), last night's sleep (7 h or more), workout minutes (30) and a morning and evening skincare routine. Each goal pays XP and gold once a day and keeps your streak alive.
- **A coach.** Tips change with the time of day and what you've logged: sunscreen in the morning, a glass of water every two hours, winding down at night. It stays honest: a sharper jawline comes from losing overall body fat and good posture, not from face exercises.
- **Glow-up.** Your habits show on your own photo as a real portrait retouch, done pixel by pixel in the browser:
  - skincare: edge-preserving smoothing that keeps pore texture, blemishes and dark spots lifted, an even tone and a soft glow;
  - workouts: a slimmer lower face along the face mesh, with contour shadow under the jaw and cheekbones;
  - sleep: no dark circles, clearer whites of the eyes, sharper irises and slightly more open eyes (or tired eyes when sleep is short);
  - water: a dewy glow and fresher, fuller lips;
  - all of them together: balanced warm colour, a soft key light, richer and more defined hair, sharper features, and a softly blurred, darker background.

  Skin tone is never lightened. Stop a habit and its effect fades again. Compare day 1 with today, and drag a slider to preview 60 days of steady habits. The drawing runs in a background worker, so the page never freezes.
- **Guided workout.** A 16-minute, no-equipment routine (warm-up, three rounds of five moves, a stretch) with a timer that keeps the screen awake and logs the minutes for you.
- **Daily quests.** Add your own habits with a category (Study, Workout, Skill, Read, Health), a difficulty (Easy 10 XP, Normal 25 XP, Hard 50 XP) and whether they repeat every day or just once. You can edit, delete, filter and undo.
- **Levels and stats.** XP fills the level bar (level 1 needs 100 XP, each level 20 more). Each category trains one of five stats, shown on a radar chart.
- **Class perk.** Your class earns +20% XP on its own quest type (a Warrior on Workout quests, a Scholar on Study, and so on).
- **Streaks.** Each day in a row with at least one quest done adds +2% XP, up to +20%. Finish every quest in a day (three or more) for a Perfect Day bonus of 25 gold.
- **25 achievements** (including reaching stage 5 in a game, earning the Mastermind rank, reaching a goal, journaling on 7 days, finishing the brain workout on 7 days and swapping 10 urges to scroll), an activity heatmap for the last 17 weeks, and a level-up screen with glowing sparks.
- **A new day starts at midnight.** Daily quests come back, finished one-time quests are cleared, and body-care goals start fresh.
- **Glow effects.** Glowing stars drift behind the app and lean toward your pointer, a soft light follows your cursor, and card edges light up under it. Every tap sends out a ring of light. The featured cards have a neon line that travels around their edge, the game cards tilt toward you, and each screen's title flares as it opens. Finishing a task sends a shockwave, a new best score or a level-up rolls out rings of light, and the XP bar surges. Turn it all off in Settings with "Glow effects".
- **Backups.** Save your progress as a file and load it on another device.

## Built with

Plain HTML, CSS and JavaScript (ES modules), no framework and no build step.

- SVG for the icons and the radar chart; a canvas for the particle effects.
- Web Audio API for the sound effects, made in code with no audio files.
- A service worker and a web app manifest, so it can be installed and used offline.
- `localStorage` for saving, with checks on everything it loads.
- Canvas 2D for the photo glow-up: a Delaunay mesh over the face landmarks, triangle-by-triangle warping and masked retouching.
- [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache 2.0), loaded from a CDN only when you start a scan, running on the CPU in your browser.
- [MediaPipe Image Segmenter](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) with the multiclass selfie model (Apache 2.0, about 16 MB, downloaded once) to tell hair, skin and background apart. The masks are kept with your photo in this browser.
- A module Web Worker with `OffscreenCanvas` for the retouch, falling back to the page on older browsers.

## Quality

- **40 unit tests** for the game rules (including the Focus games: daily picks, XP once a day, best scores, stages, drops, brain rank, the title check, saving): XP and levels, streaks and bonuses, the day rollover, perfect days, achievements, goals, the journal, body-care rewards, how habits build and fade on the portrait, face shapes, the scanned face mesh, input cleaning and loading old saves. Run them with `npm test` (Node 20+).
- **140 browser checks** run with Playwright. They cover:
  - creating a hero, completing tasks, undo and levelling up;
  - the dock, the Pending / Done / All switch, goals (adding, stepping, reaching, deleting and undo) and the journal (saving, updating and reloading);
  - the new-day reset;
  - body-care logging, the guided workout, and the camera scan with a test camera;
  - taking, showing, previewing, switching and deleting the photo;
  - playing all seven Focus games to the end, the brain workout bonus, the scroll swap, leaving a game early, and scores surviving a reload;
  - the glow layer (stars, lit card edges, tilt, the Glow effects switch surviving a reload), phone layouts and reduced motion;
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

- <kbd>N</kbd>: add a task
- <kbd>Ctrl</kbd> + <kbd>Z</kbd>: undo the last task, deletion or backup load
- <kbd>Esc</kbd>: close a dialog

## Files

```
index.html             page, icons and dialogs
css/styles.css         theme, layout and animations
js/logic.js            game rules (no DOM, unit-tested)
js/avatar.js           drawn SVG portrait (no longer shown on the main screens)
js/scan.js             face scan: 3D-straightened outlines and colours
js/photo.js            your photo: capture, storage, habit warp and the glow-up retouch
js/glow-worker.js      draws the glow-up off the main thread
js/games.js            the seven Focus games
js/fx.js               glowing particles, rings, shockwaves, floating text, sound
js/glow.js             starfield, pointer light, lit card edges, tap rings, tilt
js/app.js              rendering and interaction
sw.js                  offline cache
tests/logic.test.js    unit tests
```

Made by Sudasun ([SUDARSUN-24](https://github.com/SUDARSUN-24)).
