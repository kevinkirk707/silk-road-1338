/* Economy check: plays the story with the strongest choices and tries every way to trade.
   Run: node test/econ.js   (also used by check.js) */
const STORY = require('../src/story.js'), E = require('../src/engine.js');
const SC = STORY.scenes, clone = o => JSON.parse(JSON.stringify(o));
const bestOf = (s, id) => E.choicesFor(STORY, s, id).find(c => c.kind === 'best');
/* policy(s, town) performs trades through the engine. Returns the final state, or null if the traveler ran out of strength. */
function run(role, route, policy, pickChoice) {
  const s = E.newState(STORY, role, 0, 1); let id = STORY.start, guard = 0; E.enter(STORY, s, id);
  while (guard++ < 60) {
    const sc = SC[id], town = E.townOf(STORY, id);
    if (sc.type === 'ending' || sc.type === 'relayEnd') return s;
    if (town && (sc.type === 'decision' || sc.type === 'fork')) policy(s, town);
    if (sc.choices) {
      const c = (pickChoice || bestOf)(s, id), o = E.choose(STORY, s, id, c.id);
      if (o.died) return null;
      id = o.next;
    } else if (sc.roads) { s.route = route; id = sc.roads.find(r => r.id === route).next; }
    else id = sc.next;
    E.enter(STORY, s, id);
  }
  return null;
}
const T = STORY.trade;
const policies = {
  none: () => {},
  silkOnly: (s) => { E.buySilk(STORY, s, 99); },
  dealsOnly: (s, t) => { E.takeDeal(STORY, s, T.deals[t].good); },
  wrongDeals: (s, t) => { E.takeDeal(STORY, s, T.deals[t].good === 'a' ? 'b' : 'a'); },
  sharp: (s, t) => { E.buyDye(STORY, s); E.takeDeal(STORY, s, T.deals[t].good); E.buySilk(STORY, s, 99); E.useDye(STORY, s); },
  sellsDye: (s, t) => { E.buyDye(STORY, s); E.sellDye(STORY, s); E.takeDeal(STORY, s, T.deals[t].good); E.buySilk(STORY, s, 99); },
  /* keeps enough silver to pay for the next strong choice, so no strength is spent */
  careful: (s, t) => {
    const id = s.scene === 'relay' ? 'fork' : s.scene, ch = SC[id].choices ? bestOf(s, id) : null, need = ch ? (E.costFor(ch, s.role) || 0) : 0;
    const keep = () => s.silver - need;
    if (E.dyeHere(STORY, s) === 'seller' && keep() >= T.dye.cost) E.buyDye(STORY, s);
    if (keep() >= T.deals[t].cost) E.takeDeal(STORY, s, T.deals[t].good);
    const p = E.silkPrice(STORY, s); E.buySilk(STORY, s, Math.max(0, Math.floor(keep() / p)));
    E.useDye(STORY, s);
  }
};
function table() {
  const rows = [];
  for (const role of E.ROLE_ORDER) for (const route of ['N', 'S']) {
    const row = { role, route };
    for (const [name, pol] of Object.entries(policies)) { const s = run(role, route, pol); row[name] = s ? E.wealth(STORY, s).total : 'dead'; if (s && name === 'sharp') row.hearts = s.hearts; }
    rows.push(row);
  }
  return rows;
}
/* the best wealth any trading plan can reach, by trying every plan (a search with memory) */
function bestPlan(role, route) {
  const memo = new Map();
  function go(s, id) {
    const sc = SC[id];
    if (sc.type === 'ending' || sc.type === 'relayEnd') return E.wealth(STORY, s).total;
    const key = id + '|' + s.silver + '|' + s.hearts + '|' + s.tr.silk + '|' + s.tr.purple + '|' + s.tr.dye + '|' + (s.tr.deal ? s.tr.deal.pick : '') + '|' + Object.keys(s.flags).filter(k => k[0] === 'w').length;
    if (memo.has(key)) return memo.get(key);
    let best = -1;
    const town = E.townOf(STORY, id), acts = [];
    if (town && (sc.type === 'decision' || sc.type === 'fork')) {
      for (const deal of [null, 'a', 'b']) for (const dye of [0, 1]) for (const dsell of [0, 1]) for (const duse of [0, 1]) {
        const base = clone(s);
        if (dye && !E.buyDye(STORY, base) && E.dyeHere(STORY, base) === 'seller') continue;
        if (dsell && !E.sellDye(STORY, base)) continue;
        if (deal && !E.takeDeal(STORY, base, deal)) continue;
        const max = E.silkMax(STORY, base);
        for (let n = 0; n <= max; n++) { const x = clone(base); E.buySilk(STORY, x, n); if (duse && !E.useDye(STORY, x)) { if (n < max) continue; } acts.push(x); }
      }
    } else acts.push(s);
    for (const x0 of acts) {
      const x = clone(x0); let next;
      if (sc.choices) { const o = E.choose(STORY, x, id, bestOf(x, id).id); if (o.died) continue; next = o.next; }
      else if (sc.roads) { x.route = route; next = sc.roads.find(r => r.id === route).next; }
      else next = sc.next;
      E.enter(STORY, x, next);
      best = Math.max(best, go(x, next));
    }
    memo.set(key, best); return best;
  }
  const s = E.newState(STORY, role, 0, 1); E.enter(STORY, s, STORY.start);
  return go(s, STORY.start);
}
module.exports = { run, policies, table, bestPlan };
if (require.main === module) {
  console.table(table());
  for (const role of E.ROLE_ORDER) console.log(role, 'best plan N', bestPlan(role, 'N'), 'S', bestPlan(role, 'S'));
}
