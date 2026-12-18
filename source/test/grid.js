// Prints each town map with footprints, so that new people can be placed on free tiles.
const fs = require('fs'), vm = require('vm');
const ctx = { console, module: {} }; vm.createContext(ctx);
for (const f of ['story.js', 'world-data.js', 'world.js']) vm.runInContext(fs.readFileSync('src/' + f, 'utf8').replace(/^const (\w+) =/m, 'var $1 ='), ctx);
const { WORLD, World } = ctx;
const only = process.argv.slice(2);
for (const id of (only.length ? only : WORLD.towns)) {
  const m = WORLD.maps[id], g = m.rows.map(r => r.split(''));
  const all = m.ents.concat(m.rankEnts || []);
  for (const e of all) {
    const sz = World.size(WORLD, e);
    const ch = e.kind === 'gate' ? 'G' : e.kind === 'npc' ? (e.rank ? 'r' : e.claim ? 'A' : 'n') : e.kind === 'source' ? 'S' : e.kind === 'bld' ? 'B' : e.kind === 'animal' ? 'a' : 'p';
    for (let y = e.y; y < e.y + sz.h; y++) for (let x = e.x; x < e.x + sz.w; x++) if (g[y] && g[y][x] !== undefined) g[y][x] = ch;
  }
  g[m.start.y][m.start.x] = '@';
  console.log('\n' + id + '  ' + (m.title || '') + '   start ' + JSON.stringify(m.start));
  console.log('   ' + [...Array(20).keys()].map(i => i % 10).join(''));
  g.forEach((r, y) => console.log(String(y).padStart(2) + ' ' + r.join('')));
  console.log(all.filter(e => e.kind !== 'bld').map(e => `${e.id || '?'}(${e.x},${e.y})`).join(' '));
}
