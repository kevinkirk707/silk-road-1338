# Surviving the Silk Road, 1338 CE

A free history game for 7th grade (California HSS 7.2.5 and 7.3). Students cross Asia in 1338 CE, question advisers about where their information comes from, and judge sources with claim, evidence, and reasoning.

**Play:** https://kevinkirk707.github.io/silk-road-1338/

- Runs in any modern browser, including school Chromebooks. No accounts, no network after it loads, and no student data leaves the device.
- A link that ends in `#quiet` starts with sound off.
- Teacher notes, the source list, the trade key, and the travel-code reader are inside the game.
- Trading is optional. Every town sells silk, and two traders sell loads for the next stop. A clue in each market shows which load the next stop wants, and students have to infer it.
- Travel codes have 24 characters in six groups of four (older 16-character codes still work). To check codes in a Google Form, use response validation with this regular expression: `^([0-9A-Za-z]{4}-){3}[0-9A-Za-z]{4}(-[0-9A-Za-z]{4}-[0-9A-Za-z]{4})?$`

Made by Mr. Kirk with Claude. All pictures, sounds, and tunes are original and made by code.

## For developers

`source/` holds the game's source. From inside `source/`: `node test/check.js` runs the machine checks, `node test/econ.js` prints what each trading plan earns for each rank, `node test/report.js` refreshes the numbers in the teacher view, `node build.js` writes `build/index.html`, and `NODE_PATH=$(npm root -g) node test/play.js` runs the browser checks (needs Playwright and Chrome). `test/explore.js` and `test/personas.js` are slower bug hunts. Copy `build/index.html` to the top folder to publish.
