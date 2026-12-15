# Surviving the Silk Road, 1338 CE

A free history game for 7th grade (California HSS 7.2.5 and 7.3). Students cross Asia in 1338 CE, question advisers about where their information comes from, and judge sources with claim, evidence, and reasoning.

**Play:** https://kevinkirk707.github.io/silk-road-1338/

- Runs in any modern browser, including school Chromebooks. No accounts, no network after it loads, and no student data leaves the device.
- A link that ends in `#quiet` starts with sound off.
- Teacher notes, the source list, and the travel-code reader are inside the game.

Made by Mr. Kirk with Claude. All pictures, sounds, and tunes are original and made by code.

## For developers

`source/` holds the game's source. From inside `source/`: `node test/check.js` runs the machine checks, `node build.js` writes `build/index.html`, and `NODE_PATH=$(npm root -g) node test/play.js` runs the browser checks (needs Playwright and Chrome). Copy `build/index.html` to the top folder to publish.
