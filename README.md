# LevelUp Daily

**A habit tracker that plays like an RPG.** Your real-life habits are quests. Finish one and your hero earns XP and gold, levels up, keeps a streak going and unlocks gear.

**Live:** https://sudarsun-24.github.io/Tracking_App/

Free, no account, no tracking, and it works offline once loaded. Your progress stays in your own browser.

## What it does

- **Create a hero.** Pick a name, a class, skin, hair, eyes and outfit. The avatar is drawn in SVG; it breathes, blinks and cheers when you finish a quest.
- **Daily quests.** Add your own habits with a category (Study, Workout, Skill, Read, Health), a difficulty (Easy 10 XP, Normal 25 XP, Hard 50 XP) and whether they repeat every day or just once. You can edit, delete, filter and undo.
- **Levels and stats.** XP fills the level bar (level 1 needs 100 XP, each level 20 more). Each category trains one of five stats, shown on a radar chart.
- **Class perk.** Your class earns +20% XP on its own quest type (a Warrior on Workout quests, a Scholar on Study, and so on).
- **Streaks.** Each day in a row with at least one quest done adds +2% XP, up to +20%. Finish every quest in a day (three or more) for a Perfect Day bonus of 25 gold.
- **Shop.** Spend gold on headgear, backdrops and companions (a slime, a cat, a wisp). New items unlock as you level up.
- **15 achievements**, an activity heatmap for the last 17 weeks, and a level-up screen with confetti.
- **A new day starts at midnight.** Daily quests come back, and finished one-time quests are cleared.
- **Backups.** Save your progress as a file and load it on another device.

## Built with

Plain HTML, CSS and JavaScript (ES modules), no framework and no build step.

- SVG for the avatar, the icons and the radar chart; a canvas for the particle effects.
- Web Audio API for the sound effects, made in code with no audio files.
- A service worker and a web app manifest, so it can be installed and used offline.
- `localStorage` for saving, with checks on everything it loads.

## Quality

- **19 unit tests** for the game rules: XP and levels, streaks and bonuses, the day rollover, perfect days, achievements, the shop, input cleaning and loading old saves. Run them with `npm test` (Node 20+).
- **38 browser checks** run with Playwright. They cover:
  - creating a hero, completing quests, undo and levelling up;
  - the shop and the new-day reset;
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
js/avatar.js           SVG hero drawing
js/fx.js               particles, floating text, flying coins, sound
js/app.js              rendering and interaction
sw.js                  offline cache
tests/logic.test.js    unit tests
```

Made by Sudasun ([SUDARSUN-24](https://github.com/SUDARSUN-24)).
