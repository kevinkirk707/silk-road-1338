/* SURVIVING THE SILK ROAD: the walkable places.
   One small map per decision. People, real-source markers, items, and gates turn each choice in
   story.js into something the player does with their feet. The rules stay in engine.js.

   Map rows (20 x 12 tiles):  . ground   , path   ~ water   # wall   ^ mountain   T tree
                              D dune ridge   d dune slope (walkable)   f fence   * ground detail
                              = wooden planks   + gate floor   g grass patch
   Lines that start with ">" are narration. "@role" pulls the line for the player's rank.
   An offer with "now" commits its choice at once. An offer with "item" hands over an item,
   and the gate of that place decides the choice from what the player carries. */
const WORLD = {
  tile: 16, cols: 20, rows: 12,
  solid: { '~': 1, '#': 1, '^': 1, 'T': 1, 'D': 1, 'f': 1 },
  sizes: { camel: [2, 1], horse: [2, 1], yak: [2, 1], huddle: [4, 2] },

  help: {
    keys: `Arrow keys: walk. Space bar: talk.`,
    touch: `Tap a place to walk there. Tap a person to talk.`
  },
  locked: `You are not ready to leave. Finish the steps under GOAL first.`,
  talkFirst: `Judge every source here before you choose.`,
  readyLine: `Every source is judged. Now choose, and act on it.`,
  askFirst: `Ask at least one question before you stamp.`,
  pre: `See the pass clerk first. An arrow points to him.`,
  wrongMatch: `That is not a match. Read the source again, and look for the same detail in what someone told you.`,

  /* ---------- judging a source: four questions, and the evidence each one can give ---------- */
  judge: {
    q: { know: 'How do they know?', gain: 'What do they gain?', when: 'When and where is this true?', else: 'Who else says so?' },
    yes: { know: 'This source saw it or did it.', gain: 'This source gains nothing from my choice.', when: 'This fits the time and the place.', else: 'Another source agrees.' },
    no: { know: 'This source did not see it.', gain: 'This source gains if I listen.', when: 'This is out of date or from far away.', else: 'Nobody else agrees.' },
    skill: { know: 'C', gain: 'C', when: 'X', else: 'R' }
  },

  /* ---------- the ledger: goods and inventions that moved along these roads. Every fact is cited in notes.js. ---------- */
  cards: {
    silk: { name: 'Silk', std: '7.2.5', text: `Yusuf's camels carry silk. In the Song dynasty, China sold silk, tea, porcelain, paper, and printed books to other lands.` },
    rice: { name: 'Fast rice', std: '7.3.2', text: `A fast-growing rice came to China from Champa, in what is now Vietnam, by 1012 CE. Some farmers could then harvest two or three crops a year.` },
    horses: { name: 'Horses', std: '7.3.4', text: `China bought horses, camels, and silver from other lands. Many of these goods came through markets on the northern border.` },
    iron: { name: 'Iron', std: '7.3.2', text: `By 1078 CE, China made about six times as much iron as it had in 800 CE. Workers burned coal to make it.` },
    papermoney: { name: 'Paper money', std: '7.3.2', text: `Around 900 CE, Chinese merchants began to trade paper receipts in place of heavy coins. In the 1020s, the Song government made the first state paper money.` },
    porcelain: { name: 'Porcelain', std: '7.3.4', text: `Chinese potters painted this white porcelain with blue made from cobalt. In Mongol times, the cobalt came from Persia.` },
    gunpowder: { name: 'Gunpowder', std: '7.3.5', text: `The oldest known recipe for gunpowder is in a Chinese army handbook from 1044 CE. Song and Mongol armies both used gunpowder weapons.` },
    tea: { name: 'Tea', std: '7.3.5', text: `In the Song dynasty, farmers bought tea at local markets, and some grew it to sell. China also sold tea to other lands.` },
    book: { name: 'A printed book', std: '7.3.5', text: `The oldest printed book with a date was printed in China in 868 CE. It is a Buddhist text, and it was found in a cave near this city.` },
    paper: { name: 'Paper', std: '7.2.5', text: `Paper was invented in China more than 2,000 years ago. In the 700s, people in Muslim lands learned to make it, and the skill spread west.` },
    pepper: { name: 'Pepper', std: '7.2.5', text: `China bought pepper, incense, perfumes, and pearls from other lands. Merchants carried them by land and by sea.` },
    cotton: { name: 'Cotton cloth', std: '7.2.5', text: `Cotton cloth from India and Persia was sold in China. Silk went out, and cotton came in.` },
    compass: { name: 'Compass', std: '7.3.5', text: `The first reports of sailors using a compass at sea come from China in 1119 CE.` }
  },

  /* ---------- sights: real places and things, drawn into the picture. Every fact is cited in notes.js. ---------- */
  sights: {
    faiths: { name: 'Many faiths, one empire', art: 'building:minaret', text: `Mongol rulers let Buddhists, Christians, and Muslims pray in their own ways. In [[d|1254 CE]], the khan held a debate in [[l|Karakorum]]. Christians, Muslims, and Buddhists argued in front of a big crowd.`, where: `The debate happened in Karakorum, far to the northeast. This board in Kashgar is made for the game.`, src: `William of Rubruck's account, Silk Road Seattle (University of Washington)` },
    stupa: { name: 'The White Stupa', art: 'building:stupa', text: `This white tower is a Buddhist shrine. [[p|Araniko]], a builder from Nepal, designed it for [[p|Kublai Khan]]. Workers finished it in [[d|1279 CE]]. It still stands in Beijing, where [[l|Khanbaliq]] once stood.`,
      where: `The real tower stood in the west of the city. The game moved it into this market so you can see it.`, src: 'Himalayan Art Resources; University of Wisconsin Digital Collections' },
    caves: { name: 'The cave temples', art: 'building:caves', text: `People cut hundreds of cave temples into a cliff near [[l|Shazhou]]. The first one was made around [[d|366 CE]]. The work went on for about 1,000 years, and painters covered the walls with Buddhist art.`,
      where: `The real cliff is about 25 kilometers from the town. The game moved it closer so you can see it.`, src: 'UNESCO World Heritage Centre; UNESCO Silk Roads Programme' },
    minaret: { name: 'The great minaret', art: 'building:minaret', text: `This brick tower is a minaret. People are called to prayer from a tower like this one. It is about 60 meters tall, and it still stands in Turkmenistan. The governor here built or repaired it around [[d|1330 CE]].`,
      where: `Historians do not agree about when the tower was first built. The top of the tower in this picture is a guess.`, src: 'Archnet; Islamic Architectural Heritage' },
    horns: { name: 'A heap of horns', art: 'sprite:cairn', text: `[[p|Marco Polo]] wrote about these mountains. He said that the wild sheep here had huge horns. Travelers piled up horns and bones beside the road, and in deep snow the heaps showed the way.`,
      where: `This heap was drawn for the game from his words. The big sheep of these mountains is now called the Marco Polo sheep.`, src: 'The Book of Ser Marco Polo, translated by Henry Yule' }
  },

  /* ---------- items ---------- */
  /* Trade: the prices, the side loads, and the purple root live in story.js under "trade". Here are only the people who stand in the markets. */
  /* the sorting game: what to ask yourself about each kind of fact when you sort it wrong */
  sortHint: {
    know: `Ask yourself: did this person see it, or did they only hear about it?`,
    gain: `Ask yourself: does this person get money or help if you believe them?`,
    when: `Ask yourself: is this news fresh, or is it old?`,
    else: `Ask yourself: can someone else back this up, or must you take one person's word?`
  },
  /* things you overhear: [speaker id or null for a voice in the crowd, words] */
  chatter: {
    s1: [['tradeA', `Brick tea! Brick tea for the long road!`], ['rider2', `Make way! Make way for the khan's post!`], [null, `The khan's riders came in from the west last night.`], [null, `Paper notes only here. Keep your copper.`]],
    s2: [['changer', `Silver for paper! Paper for silver!`], ['guard', `Show your pass at the gate.`], [null, `Caravans leave at dawn, before the heat.`]],
    s3: [['supplier', `Water skins! You will need every one of them in the desert.`], [null, `The pilgrims are going up to the caves to pray.`]],
    kashgar: [['fruit', `Dried apricots and melons, sweet as honey!`], [null, `Traders from India came in over the mountains today.`], ['homer', `Some of us sell here and turn back east.`], ['dyebuyer', `I pay well for rare dyes!`]],
    n2: [['furtrader', `Furs from the far north! Warm for the winter road!`], ['keeper', `Hot soup by the fire!`], ['dyer', `Fine colors for fine cloth! Red, blue, and green today.`]],
    n3: [['venetian', `The ships sail for Venice when the ice is gone.`], ['interp', `I speak Italian, Persian, and Turkic. Who needs me?`]],
    p1: [['foodman', `Hot bread and yak butter!`]],
    p2: [['sold1', `Keep your eyes on the hills. There has been fighting since the old khan died.`], ['master', `We leave at first light.`], ['dyer', `Fine colors for fine cloth! Red, blue, and green today.`]],
    p3: [['officer', `Every bale pays its tax!`], [null, `Greek, Italian, Persian. Every language is spoken in this port.`]]
  },
  towns: ['s1', 's2', 's3', 'kashgar', 'n2', 'n3', 'p2', 'p3'],
  faithText: {
    gong: `A temple gong sounds from a Buddhist shrine.`,
    call: `A call to prayer drifts over the roofs from a mosque.`,
    bell: `A church bell rings in the Italian part of the town.`,
    board: `A monk knocks on a long wooden board. It calls Greek Christians to church.`
  },
  items: {
    blanket:  { name: 'Blanket and knife', desc: `Everything you own.` },
    brush:    { name: 'Brush and ink', desc: `Your tools for reading, writing, and counting.` },
    silk:     { name: `Your family's seal`, desc: `A small stone seal for marking bales. Your mother's advice was to sell your silk at the end of the road.` },
    paiza:    { name: 'Paiza', desc: `A metal pass from the Great Khan. It orders people to help you.` },
    rope:     { name: 'Camel rope', the: 'the camel rope', keep: true, desc: `A lead rope from Yusuf's caravan.`, back: `>You hand the camel rope back to Yusuf.` },
    horse:    { name: 'Spare horse', the: 'the spare horse', desc: `A fast horse from the three riders.`, back: `>You hand the reins back to the riders.` },
    silver:   { name: 'Silver', the: 'the silver', desc: `Small pieces of silver from the money changer.`, undo: `I change my silver back into paper notes.`, back: `>The money changer takes the silver and gives your paper notes back.` },
    hidden:   { name: 'Hidden notes', the: 'the hidden notes', desc: `Your paper notes, sewn into the heel of your boot.`, undo: `I take my notes out of my boot again.`, back: `>You pull the paper notes out of your boot again.` },
    supplies: { name: 'Supplies', the: 'the supplies', desc: `Dried meat, flour, and waterskins for thirty days. The seller is holding them for you.`, back: `>You tell the seller to put the supplies back.` },
    shortcut: { name: 'Shortcut map', the: 'the shortcut map', desc: `A rough map of the stranger's secret road.`, back: `>You hand the shortcut map back to the stranger.` },
    felt:     { name: 'Felt', the: 'the felt', keep: true, desc: `A wide strip of thick wool felt.`, back: `>You put the strip of felt back on the pack.` },
    furs:     { name: 'Furs', the: 'the furs', keep: true, desc: `A sheepskin coat, a fur hat, and felt boots.`, back: `>You hand back the coat, the hat, and the boots.` },
    light:    { name: 'Light pack', the: 'the light pack', desc: `A small pack for a fast climb.`, back: `>You hand the light pack back to Daoud.` },
    yaks:     { name: 'Hired yak', the: 'the hired yak', desc: `A strong yak with a lead rope.`, back: `>You hand the yak's rope back to the guide.` },
    food:     { name: 'Dried food', the: 'the dried food', desc: `Dried meat and hard bread for twelve days.`, back: `>You give the dried food back to the seller.` },
    place:    { name: 'Caravan cord', the: 'the caravan cord', desc: `A red cord that marks your place in the armed caravan.`, back: `>You untie the red cord and hand it back.` },
    oldpass:  { name: 'Travel pass', the: 'the travel pass', desc: `A pass with the seal of the old khan of Persia.`, back: `>You hand the travel pass back to the toll keeper.` }
  },
  roleItem: { laborer: 'blanket', clerk: 'brush', merchant: 'silk', envoy: 'paiza' },
  /* an animal you are leading walks behind you, in the place where you took its rope */
  follows: { rope: 'camel', horse: 'horse', yaks: 'yak' },

  /* ---------- who people are: hat, colors, skin (a light to d dark), beard ---------- */
  cast: {
    clerkman:  { hat: 'cap', hatC: '#2a2d5a', cloth: '#8a8fd0', skin: 'b' },
    persian:   { hat: 'turban', hatC: '#f1faee', cloth: '#457b9d', skin: 'c', beard: '#2b2118' },
    genoese:   { hat: 'cap', hatC: '#e63946', cloth: '#f1c453', skin: 'a', beard: '#7a5230', style: 'tunic', hose: '#7a2a2a' },
    yusuf:     { hat: 'turban', hatC: '#f4f1e6', cloth: '#7b3fa0', skin: 'c', beard: '#f0f0f0' },
    rider2:    { hat: 'furcap', hatC: '#4a3520', cloth: '#2e8b57', skin: 'b' },
    rider3:    { hat: 'furcap', hatC: '#7a5a36', cloth: '#2c6fbb', skin: 'a' },
    guard:     { hat: 'helmet', hatC: '#9aa3ad', cloth: '#3d5a80', skin: 'b' },
    changer:   { hat: 'cap', hatC: '#22252b', cloth: '#1f8a8a', skin: 'a' },
    cobbler:   { hat: 'band', hatC: '#b5651d', cloth: '#8a5a2b', skin: 'b' },
    stranger:  { hat: 'turban', hatC: '#f2c14e', cloth: '#d9603a', skin: 'b' },
    innkeeper: { hat: 'cap', hatC: '#7a3b2e', cloth: '#c98b3a', skin: 'a' },
    qutlugh:   { hat: 'scarf', hatC: '#e2572b', cloth: '#2c5fa8', skin: 'c' },
    supplier:  { hat: 'cap', hatC: '#35506b', cloth: '#a8733c', skin: 'b' },
    jamal:     { hat: 'turban', hatC: '#2e8b57', cloth: '#d4a017', skin: 'c' },
    homer:     { hat: 'turban', hatC: '#2c6fbb', cloth: '#b8875a', skin: 'c' },
    fruit:     { hat: 'scarf', hatC: '#d9a441', cloth: '#7a9a3a', skin: 'c', voice: 'high' },
    nguide:    { hat: 'furcap', hatC: '#5a4630', cloth: '#7a4a2b', skin: 'b' },
    sguide:    { hat: 'turban', hatC: '#efe6c8', cloth: '#2e7d4f', skin: 'c' },
    keeper2:   { hat: 'furcap', hatC: '#3d3020', cloth: '#9c4a2f', skin: 'a' },
    giwargis:  { hat: 'hair', hatC: '#c9c9c9', cloth: '#5d6b7a', skin: 'b', beard: '#d8d8d8' },
    mother:    { hat: 'scarf', hatC: '#c9a227', cloth: '#8e3b46', skin: 'b', voice: 'high' },
    child:     { hat: 'hair', hatC: '#2b1d14', cloth: '#4f8a8b', skin: 'b', small: true },
    baghdad:   { hat: 'turban', hatC: '#d94f30', cloth: '#e9d8a6', skin: 'c', beard: '#3b2a1e' },
    driver:    { hat: 'furhat', hatC: '#8a6a45', cloth: '#6e4f2f', skin: 'b' },
    furtrader: { hat: 'furhat', hatC: '#4a3520', cloth: '#99582a', skin: 'a' },
    station:   { hat: 'helmet', hatC: '#c9a227', cloth: '#1d3557', skin: 'b' },
    keeper3:   { hat: 'cap', hatC: '#5a2d2d', cloth: '#3f6b5a', skin: 'c' },
    partner:   { hat: 'turban', hatC: '#e9c46a', cloth: '#264653', skin: 'c' },
    interp:    { hat: 'cap', hatC: '#6d597a', cloth: '#b56576', skin: 'a' },
    venetian:  { hat: 'cap', hatC: '#b5202a', cloth: '#1d3f72', skin: 'a', beard: '#5a3d24', style: 'tunic', hose: '#8a8a92' },
    smiler:    { hat: 'wide', hatC: '#3a2a4d', cloth: '#7f5539', skin: 'a', style: 'tunic' },
    boatman:   { hat: 'band', hatC: '#1b4965', cloth: '#5e6472', skin: 'b' },
    daoud:     { hat: 'turban', hatC: '#bc4749', cloth: '#386641', skin: 'c' },
    pguide:    { hat: 'furhat', hatC: '#7f4f24', cloth: '#a4161a', skin: 'b' },
    foodman:   { hat: 'cap', hatC: '#414833', cloth: '#936639', skin: 'b' },
    toll:      { hat: 'turban', hatC: '#606c38', cloth: '#dda15e', skin: 'c' },
    father:    { hat: 'band', hatC: '#6c584c', cloth: '#a98467', skin: 'c' },
    mother2:   { hat: 'scarf', hatC: '#5f7a8a', cloth: '#7a5c61', skin: 'c', voice: 'high' },
    master:    { hat: 'helmet', hatC: '#8d99ae', cloth: '#6a040f', skin: 'c', beard: '#22190f' },
    general:   { hat: 'plume', hatC: '#adb5bd', cloth: '#9d0208', skin: 'b', beard: '#1c140c' },
    soldier:   { hat: 'helmet', hatC: '#8d99ae', cloth: '#495057', skin: 'b' },
    officer:   { hat: 'helmet', hatC: '#d4af37', cloth: '#5a189a', skin: 'a' },
    helper:    { hat: 'wide', hatC: '#7b2cbf', cloth: '#c77dff', skin: 'a' },
    kosmas:    { hat: 'cap', hatC: '#003049', cloth: '#669bbc', skin: 'a', beard: '#6b4f3a' },
    smuggler:  { hat: 'hood', hatC: '#343a40', cloth: '#343a40', skin: 'b' }
  },
  /* the player, one look per rank */
  heroes: {
    laborer:  { hat: 'band', hatC: '#e8dcc0', cloth: '#b08d57', skin: 'b' },
    clerk:    { hat: 'cap', hatC: '#1d1f24', cloth: '#3a6ea5', skin: 'a' },
    merchant: { hat: 'turban', hatC: '#f2e8cf', cloth: '#bc4749', skin: 'c' },
    envoy:    { hat: 'furhat', hatC: '#7f5539', cloth: '#1d3557', skin: 'b' }
  },

  /* ---------- the places ---------- */
  maps: {

    /* 1. Khanbaliq */
    s1: {
      faith: 'gong',
      look: { base: 'plaza', path: 'stone', wall: 'stone', tree: 'round', light: 'warm' },
      rows: [
        '####################',
        '#..................#',
        '#..................#',
        '#..................#',
        '#....*.............#',
        '+,,,,,,,,,,,,,,,,,.#',
        '+,,,,,,,,,,,,,,,,,.#',
        '#........,,....*...#',
        '#T.......,,........#',
        '#........,,......T.#',
        '#........,,........#',
        '####################'
      ],
      start: { x: 9, y: 10, dir: 'up' },
      goal: `Choose who to travel with.`,
      intro: [],
      rankEnts: [
        { id: 'yamrider', kind: 'npc', look: 'rider2', name: `A post rider`, x: 5, y: 5, face: 'down', rank: 'envoy', lines: [`I carry the khan's letters. Your master's tablet lets his people use the khan's post stations.`, `Riders like me change horses at every station. No merchant may do that.`], gift: { silver: 2 }, giftLine: `#The khan's office gives travel money to an envoy's people. You gain 2.` }
      ],
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'supplier', name: `A tea seller`, x: 7, y: 4, face: 'down', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'cobbler', name: `A root seller`, x: 9, y: 4, face: 'down', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'homer', name: `A driver from the west`, x: 17, y: 7, face: 'left', trade: 'clue' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 11, y: 5, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'stray', kind: 'prop', sprite: 'dog', x: 14, y: 6, w: 1, h: 1, name: 'A stray dog', stray: true },
        { id: 'hallA', kind: 'bld', type: 'china', x: 1, y: 1, w: 5, h: 3, name: `A market hall`, see: [`>Red posts hold up a roof of gray tiles. The corners of the roof curve up, as roofs in China often do.`] },
        { id: 'hallB', kind: 'bld', type: 'china', x: 7, y: 1, w: 4, h: 3, roof: 'blue', name: `A counting house`, see: [`>Clerks inside count goods and write lists. Every bale gets a mark before it leaves the city.`] },
        { id: 'stallA', kind: 'bld', type: 'stall', x: 14, y: 1, w: 2, h: 2, color: 'red', goods: 'rice', name: 'A grain stall', card: 'rice' },
        { id: 'stallB', kind: 'bld', type: 'stall', x: 17, y: 1, w: 2, h: 2, color: 'blue', goods: 'cloth', name: `A silk stall`, see: [`>Bolts of silk lie on the counter. Silk is light and worth a lot, so it is a good load for a long road.`], egg: `>Under the counter, a cricket sings in a tiny cage. People in China had kept crickets as pets for hundreds of years, just to hear them sing.` },
        { id: 'src', kind: 'source', x: 16, y: 4, idx: 0, agrees: ['yusuf'], hint: `Look for the number of people.` },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', x: 14, y: 9, face: 'left',
          hello: '@role',
          roleLines: {
            laborer: `I am Yusuf. I am taking silk west, and I need someone to lead my camels. The job is yours.`,
            clerk: `I am Yusuf. I am taking silk west, and I need someone to keep my records. The job is yours.`,
            merchant: `I am Yusuf. Your mother paid me to carry your four bales of silk west. Walk beside them.`,
            envoy: `I am Yusuf. The Great Khan's letter carrier rides beside my caravan. You may ride with him.`
          },
          sway: { know: 1, else: 1 }, claim: `Sixty of us will walk together. A small group is a meal for [[v|bandits|bandit]].`,
          asks: {
            know: `I have walked this road nine times.`,
            else: `Ask the old traders here. Most of them walk only part of the road, and all of them walk in big groups.`
          },
          trust: true, best: ['know', 'else'],
          note: `Yusuf has walked the road nine times, and a real handbook gives his number.`,
          offers: [{ item: 'rope', drops: ['horse'], label: `I join Yusuf's slow caravan.`, say: `>Yusuf hands you a camel rope. "Meet us at the west gate," he says.` }] },
        { id: 'camel1', kind: 'animal', sprite: 'camel', x: 12, y: 8, name: 'A camel', lines: [`>The camel chews slowly and looks right past you.`] },
        { id: 'camel2', kind: 'animal', sprite: 'camel', x: 15, y: 8, flip: true, name: `A camel`, see: [`>This camel has two humps. A camel like this can carry more than 200 kilograms, which is more than a horse can carry.`] },
        { id: 'camel3', kind: 'animal', sprite: 'camel', x: 12, y: 10, name: `A camel`, see: [`>The humps hold fat, not water. Even so, a camel can walk for days without a drink.`] },
        { id: 'crates', kind: 'prop', sprite: 'crates', x: 16, y: 10, name: 'Bales of silk', card: 'silk' },
        { id: 'rider', kind: 'npc', look: 'jamal', name: 'Jamal', x: 3, y: 7, face: 'right',
          hello: `I am Jamal. My friends and I have three fast horses.`,
          sway: { know: -1, gain: -1 }, claim: `Ride with us. We will reach the desert in half the time.`,
          asks: {
            know: `This is our first trip west. A fast horse needs no experience.`,
            gain: `A fourth rider can carry our bags and take a turn on watch.`
          },
          trust: false, best: ['know', 'gain'],
          note: `Jamal has never made the trip, and he gains a helper if you join.`,
          offers: [{ item: 'horse', drops: ['rope'], label: `I ride ahead with Jamal and his friends.`, say: `>Jamal tosses you the reins of a spare horse. "Meet us at the west gate," he says.` }] },
        { id: 'rider2', kind: 'npc', look: 'rider2', name: 'A second rider', x: 5, y: 8, face: 'left', lines: [`The old man's camels are slower than my grandmother.`] },
        { id: 'rider3', kind: 'npc', look: 'rider3', name: 'A third rider', x: 2, y: 9, face: 'right', lines: [`Three riders and three fast horses are all that anyone needs.`] },
        { id: 'horse1', kind: 'animal', sprite: 'horse', x: 4, y: 10, name: 'A horse from the north', card: 'horses' },
        { id: 'horse2', kind: 'animal', sprite: 'horse', x: 6, y: 7, flip: true, name: `A rider's horse`, see: [`>[[p|Marco Polo]] wrote that the khan's messengers found a post station with fresh horses about every 25 miles.`] },
        { rankLine: { envoy: `>The guard bows low when he sees your master's tablet.`, merchant: `>The guard smiles at your fine clothes and waits for a gift.`, clerk: `>The guard asks you to read a paper for him. Then he waves you on.`, laborer: `>The guard shoves you aside to let a rich man pass.` }, id: 'guard', kind: 'npc', look: 'guard', name: 'A gate guard', x: 1, y: 4, face: 'down', lines: [`This is the west gate. The road to the desert starts here.`], card: 'iron' },
        { id: 'well', kind: 'prop', sprite: 'well', x: 7, y: 9, name: `The well`, see: [`>The water is cold and clear. The drivers fill every water skin before the caravan leaves the city.`, `>You drop a pebble into the well. The splash takes a moment to come back.`] },
        { id: 'gate', kind: 'gate', x: 0, y: 5, w: 1, h: 2, name: 'The west gate',
          rules: [
            { has: ['rope'], choice: 'a', ask: `Do you leave Khanbaliq with Yusuf's caravan of sixty people?` },
            { has: ['horse'], choice: 'b', ask: `Do you ride out with the three fast riders?` },
            { has: [], choice: 'c', ask: `Do you walk out of the city alone?` }
          ] },
        { id: 'clerk', kind: 'npc', look: 'clerkman', name: 'The pass clerk', x: 11, y: 8, face: 'left', lottery: true,
          lines: [`Your pass is stamped. Go and find a caravan.`] },
        { id: 'stupa', kind: 'bld', type: 'stupa', x: 11, y: 1, w: 3, h: 3, name: 'The White Stupa', sight: 'stupa' }
      ]
    },

    /* 2. Ganzhou */
    s2: {
      faith: 'gong',
      look: { base: 'dirt', path: 'dirt', wall: 'mud', tree: 'round' },
      rows: [
        '####################',
        '#..................#',
        '#..................#',
        '#..................#',
        '#..................#',
        '+,,,,,,,,,,,,,,,,,.#',
        '+,,,,,,,,,,,,,,,,,.#',
        '#.....,............#',
        '#.....,..........T.#',
        '#.....,............#',
        '#..*..,............#',
        '####################'
      ],
      start: { x: 17, y: 6, dir: 'left' },
      goal: `Decide what to do with your paper money.`,
      intro: [
        `It is [[d|May 1338 CE]]. The caravan reaches [[l|Ganzhou]], near the western edge of China.`,
        '@role'
      ],
      introRole: {
        laborer: `You have walked two months for Yusuf, and he pays you a little at each new place.`,
        clerk: `You have kept Yusuf's records for two months, and he pays you a little at each new place.`,
        merchant: `Your paper notes are folded inside your coat.`,
        envoy: `Your paper notes are folded inside your coat.`
      },
      rankEnts: [
        { id: 'buyer', kind: 'npc', look: 'furtrader', name: `A silk buyer`, x: 4, y: 6, face: 'down', rank: 'merchant', lines: [`I will buy one bale of your family's silk right now. I pay 3, and that is more than the market pays here.`, `Merchants lived on deals like this, one town at a time.`], buys: 3, giftLine: `#You sell one bale of silk for 3. You have one bale less to sell farther west.` }
      ],
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'fruit', name: `A melon seller`, x: 16, y: 4, face: 'down', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'innkeeper', name: `An incense seller`, x: 18, y: 4, face: 'down', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'giwargis', name: `A pilgrim`, x: 6, y: 4, face: 'down', trade: 'clue' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 13, y: 6, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'house', kind: 'bld', type: 'china', x: 2, y: 1, w: 4, h: 3, name: `A house`, see: [`>A family lives here. Every caravan to the west passes their door.`] },
        { id: 'shop', kind: 'bld', type: 'china', x: 8, y: 1, w: 4, h: 3, roof: 'blue', name: 'The money shop', card: 'papermoney' },
        { id: 'sign', kind: 'sign', sprite: 'sign', x: 12, y: 3, name: `The money changer's sign`,
          lines: ['@role'],
          roleLines: {
            laborer: `>A small sign hangs beside the shop. You cannot read.`,
            clerk: `>A small sign hangs beside the shop. You read it easily. It says that paper notes are not accepted beyond [[l|Shazhou]].`,
            merchant: `>A small sign hangs beside the shop. It is written in Chinese, and you cannot read it.`,
            envoy: `>A small sign hangs beside the shop. It is written in Chinese, and you cannot read it.`
          } },
        { rankLine: { envoy: `>The money changer gives you his best rate. He wants no trouble with the khan.`, merchant: `>The money changer greets you by your family's name.`, clerk: `>The money changer checks your sums twice. You were right both times.`, laborer: `>The money changer looks at your rough hands and does not get up.` }, id: 'changer', kind: 'npc', look: 'changer', name: 'The money changer', x: 9, y: 4, face: 'down',
          lines: [
            `In China, the law is [[v|paper money]]. Every shop here must take it.`,
            `I can change your paper notes into silver.`
          ],
          offers: [{ item: 'silver', drops: ['hidden'], label: `I change my paper notes into silver.`, say: `>The money changer counts your notes and slides a small pile of silver across the table.` }] },
        { id: 'stall', kind: 'bld', type: 'stall', x: 14, y: 2, w: 2, h: 2, color: 'green', goods: 'pots', name: 'A porcelain stall', card: 'porcelain' },
        { id: 'cobbler', kind: 'npc', look: 'cobbler', name: 'A cobbler', x: 14, y: 4, face: 'down',
          sway: { know: -1, gain: -1 }, claim: `Border guards love to tax paper money. I can sew your notes into your boot.`,
          asks: {
            know: `I have never crossed the border. Travelers tell me these things.`,
            gain: `I charge a small fee for the sewing.`
          },
          trust: false, best: ['know', 'gain'],
          note: `The cobbler has never crossed the border, and he earns a fee.`,
          offers: [{ item: 'hidden', lacks: ['silver'], label: `I hide my paper notes in my boot.`, say: `>The cobbler sews your notes into your boot heel and pats the leather flat.` }] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', x: 11, y: 8, face: 'left',
          sway: { know: 1, when: 1 }, claim: `Change your paper into silver here. Past the border, the khan's paper buys nothing.`,
          asks: {
            know: `When I was a boy in [[l|Tabriz]], a khan of Persia copied this paper money. In three days, every shop had closed.`,
            when: `It is true now. The Great Khan rules China. He does not rule the lands west of it.`
          },
          trust: true, best: ['know', 'when'],
          note: `Yusuf saw paper money fail in Tabriz, and he knows where the Great Khan's power ends.` },
        { id: 'camel1', kind: 'animal', sprite: 'camel', x: 12, y: 9, name: `A camel`, see: [`>This camel wears a bell. [[p|Marco Polo]] wrote that every animal in a desert caravan had one, so that none got lost.`] },
        { id: 'camel2', kind: 'animal', sprite: 'camel', x: 8, y: 9, flip: true, name: `A camel`, see: [`>The camel kneels so that the drivers can tie on its load. It groans, but it does not move.`, `>The camel turns its head and spits. The drivers know to stand to one side.`] },
        { id: 'traveler', kind: 'npc', look: 'jamal', name: 'Jamal', x: 4, y: 8, face: 'right',
          hello: `Bandits took one of our horses on the way here. We were unlucky.`,
          sway: { know: -1, when: -1 }, claim: `Keep your paper. The Great Khan rules the world, so his seal is good everywhere.`,
          asks: {
            know: `My grandfather told me so. I have never left China before.`,
            when: `My grandfather said it long ago, when one khan ruled every land.`
          },
          trust: false, best: ['know', 'when'],
          note: `Jamal repeats old news. By 1338, the empire had split into four parts.` },
        { id: 'src', kind: 'source', x: 16, y: 8, idx: 0, agrees: ['yusuf'], hint: `The source says "that country." Find the person who says where the paper works.` },
        { id: 'guard', kind: 'npc', look: 'guard', name: 'A gate guard', x: 1, y: 7, face: 'up', lines: [`Beyond this gate, the road runs west to Shazhou and the desert.`], card: 'gunpowder' },
        { id: 'gate', kind: 'gate', x: 0, y: 5, w: 1, h: 2, name: 'The west gate',
          rules: [
            { has: ['silver'], choice: 'a', ask: `Do you leave China with silver in your belt?` },
            { has: ['hidden'], choice: 'c', ask: `Do you leave China with your paper notes hidden in your boot?` },
            { has: [], choice: 'b', ask: `Do you leave China with your paper notes folded in your coat?` }
          ] }
      ]
    },

    /* 3. Shazhou */
    s3: {
      faith: 'gong',
      look: { base: 'sand', path: 'dirt', wall: 'mud', tree: 'poplar', light: 'gold' },
      rows: [
        '####################',
        '#..............DDDD#',
        '#...............DDD#',
        '#..................#',
        '#..................#',
        '+,,,,,,,,,,,,,,,,..#',
        '+,,,,,,,,,,,,,,,,..#',
        '#...gg......g......#',
        '#..gTg.....gTg.....#',
        '#...g.......g......#',
        '#..................#',
        '####################'
      ],
      start: { x: 17, y: 6, dir: 'left' },
      goal: `Choose whose advice to follow across the desert.`,
      intro: [
        `It is [[d|June 1338 CE]]. West of [[l|Shazhou]] lies the [[l|Desert of Lop]]. Three people give advice about the crossing.`
      ],
      rankEnts: [
        { id: 'letterman', kind: 'npc', look: 'driver', name: `A worried driver`, x: 3, y: 6, face: 'down', rank: 'clerk', lines: [`I cannot read. Will you read my wife's letter to me?`, `Most people on this road cannot read. A person who can is worth a lot.`], gift: { silver: 1 }, giftLine: `#You read the letter aloud. The driver pays you 1.` },
        { id: 'olddriver', kind: 'npc', look: 'supplier', name: `An old camel puller`, x: 3, y: 6, face: 'down', rank: 'laborer', lines: [`Let me show you how to check a camel's feet for cracks.`, `Nobody writes this down. Pullers learn it by doing it, and they teach it to each other.`], gift: { hearts: 1 }, giftLine: `#Your camels walk easier, and so do you. You gain 1 strength.` }
      ],
      ents: [
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 11, y: 5, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'tradeA', kind: 'npc', look: 'cobbler', name: `A leather worker`, x: 16, y: 4, face: 'down', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'foodman', name: `A salt seller`, x: 18, y: 4, face: 'down', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'nguide', name: `A desert scout`, x: 10, y: 10, face: 'up', trade: 'clue' },
        { id: 'dyeman', kind: 'npc', look: 'mother', name: `A root digger`, x: 2, y: 4, face: 'down', trade: 'dye' },
        { id: 'calf', kind: 'animal', sprite: 'camel', small: true, x: 6, y: 8, w: 1, h: 1, name: 'A camel calf', see: [`>A camel calf stays close to its mother. Bactrian camels, the kind with two humps, carried most loads on this road.`] },
        { id: 'inn', kind: 'bld', type: 'china', x: 2, y: 1, w: 5, h: 3, sign: true, name: `The inn`, see: [`>Roadside inns stand about a day's journey apart on the busy trade roads. Travelers and their animals rest inside the walls.`] },
        { id: 'keeper', kind: 'npc', look: 'innkeeper', name: 'The innkeeper', x: 4, y: 4, face: 'down',
          sway: { know: -1, gain: -1 }, claim: `The desert is deadly this month. Stay another month in my inn.`,
          asks: {
            know: `I have never left Shazhou. My guests tell me things.`,
            gain: `My rooms are cheap. You pay me every night that you stay.`
          },
          trust: false, best: ['know', 'gain'],
          note: `The innkeeper has never crossed the desert, and he earns money each night that you stay.`,
          offers: [{ now: true, choice: 'c', label: `I wait a month at the inn.` }] },
        { id: 'stall', kind: 'bld', type: 'stall', x: 9, y: 1, w: 2, h: 2, color: 'red', goods: 'tea', name: 'A tea stall', card: 'tea' },
        { id: 'supplier', kind: 'npc', look: 'supplier', name: 'A supply seller', x: 9, y: 3, face: 'down',
          lines: [`A month of food and water costs one piece of silver. With no silver, you can carry water to earn a share.`],
          offers: [{ item: 'supplies', drops: ['shortcut'], label: `I load supplies for thirty days.`, say: `>The seller sets aside a month of food and extra waterskins for you.` }] },
        { id: 'stranger', kind: 'npc', look: 'stranger', name: 'A smiling stranger', x: 13, y: 4, face: 'down',
          sway: { gain: -1, else: -1 }, claim: `I know a secret shortcut. I can take you across the desert in ten days.`,
          asks: {
            gain: `Pay me one piece of silver now, before we leave.`,
            else: `Nobody else knows my road, so nobody else can tell you about it.`
          },
          trust: false, best: ['gain', 'else'],
          note: `The stranger wants your silver first, and nobody can check his story.`,
          offers: [{ item: 'shortcut', drops: ['supplies'], label: `I follow the stranger's shortcut.`, say: `>The stranger grins and presses a rough map into your hand. "Meet me at the desert gate," he says.` }] },
        { id: 'qutlugh', kind: 'npc', look: 'qutlugh', name: 'Qutlugh', x: 8, y: 8, face: 'right',
          sway: { know: 1, gain: 1 }, claim: `I am Qutlugh, a guide. The crossing takes thirty days. Carry food for a month.`,
          asks: {
            know: `I led a caravan out of that desert four days ago.`,
            gain: `I gain nothing. I go home tomorrow.`
          },
          trust: true, best: ['know', 'gain'],
          note: `Qutlugh crossed four days ago, she gains nothing, and a real account gives the same thirty days.` },
        { id: 'qcamel', kind: 'animal', sprite: 'camel', x: 8, y: 9, name: `Qutlugh's camel`, see: [`>Wide, soft feet keep this camel from sinking into the sand.`] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', recall: { 's2.a': `You changed your paper notes for silver back in Ganzhou. That was smart. Out here, silver talks and paper does not.`, 's2.b': `I hear the bread seller laughed at your paper notes. The khan's paper does not travel. From now on, trust silver.`, 's2.c': `You hid your notes in your boot, and nobody even wanted them. The khan's paper does not travel. From now on, trust silver.` }, x: 15, y: 8, face: 'left', lines: [`I let every traveler choose whose advice to follow. Choose well.`] },
        { id: 'ycamel', kind: 'animal', sprite: 'camel', x: 15, y: 9, flip: true, name: `Yusuf's camel`, see: [`>The camel shuts its nose against the blowing dust. It can do that whenever the wind rises.`] },
        { id: 'well', kind: 'prop', sprite: 'well', x: 4, y: 9, name: `The last well`, see: [`>Fill your water skins here. [[p|Marco Polo]] wrote that some of the water in the desert ahead tastes of salt.`] },
        { id: 'sand', kind: 'sign', sprite: 'sign', x: 14, y: 2, name: 'A wooden sign', card: 'book',
          lines: [`>The sign points to two places: the Mountain of Singing Sand and the cave temples.`] },
        { id: 'src', kind: 'source', x: 17, y: 3, idx: 0, agrees: ['qutlugh'], hint: `Look for the number of days.` },
        { id: 'gate', kind: 'gate', x: 0, y: 5, w: 1, h: 2, name: 'The desert gate',
          rules: [
            { has: ['supplies'], choice: 'a', ask: `Do you enter the desert on the main track with thirty days of supplies?` },
            { has: ['shortcut'], choice: 'b', ask: `Do you leave the caravan and follow the stranger's shortcut?` },
            { has: [], msg: `You cannot enter the desert with empty hands. Decide whose advice to follow first.` }
          ] },
        { id: 'caves', kind: 'bld', type: 'caves', x: 11, y: 1, w: 3, h: 2, name: 'The cave temples', sight: 'caves' }
      ]
    },

    /* 4. The desert at night: bells far to the west, a voice close by in the east */
    s4: {
      look: { base: 'sand', path: 'dirt', wall: 'mud', tree: 'round', night: true },
      rows: [
        'DDDDDDDDDDDDDDDDDDDD',
        'D....d.......d.....D',
        'D..................D',
        'DDD.............DDDD',
        '...d...........DD...',
        '................D...',
        '....................',
        '.d..............D...',
        'DD.............DDDDD',
        'D......d...........D',
        'D..................D',
        'DDDDDDDDDDDDDDDDDDDD'
      ],
      start: { x: 12, y: 6, dir: 'down' },
      goal: `Choose which sound to follow.`,
      intro: [
        `It is [[d|July 1338 CE]]. The caravan walks at night. You stopped to tie a rope, and now it is gone.`,
        `Camel bells ring far to the west. Close by in the east, a voice calls your name. It sounds like Yusuf.`
      ],
      ents: [
        { id: 'camel', kind: 'animal', sprite: 'camel', x: 13, y: 6, name: 'Your camel', as: `Yusuf's rule`,
          sway: { know: 1, else: 1 }, claim: `>You remember what Yusuf told everyone: "If you fall behind, follow the bells and nothing else."`,
          asks: {
            know: `>Yusuf has crossed this desert nine times.`,
            else: `>Two writers from far apart describe this desert. Find the two diamonds.`
          },
          trust: true, best: ['know', 'else'],
          note: `Yusuf's rule comes from nine crossings, and two separate real sources agree with it.` },
        { id: 'srcA', kind: 'source', x: 6, y: 2, idx: 0, agrees: ['camel'], hint: `Look for what this source says about bells and voices.` },
        { id: 'srcB', kind: 'source', x: 10, y: 9, idx: 1, agrees: ['camel'], hint: `Look for what happens to people who follow the sounds.` },
        { id: 'rock', kind: 'prop', sprite: 'rock', x: 4, y: 9, name: 'A flat rock',
          lines: [`>A flat rock sticks out of the sand. You could sit here until the sun comes up.`],
          offers: [{ now: true, choice: 'c', label: `I sit down and wait for daylight.` }] },
        { id: 'bells', kind: 'gate', x: 0, y: 4, w: 1, h: 4, name: 'The bells in the west', fx: 'bells',
          rules: [{ has: [], choice: 'a', ask: `The bells are faint, but they keep ringing in the same place. Do you follow the sound of the bells?` }] },
        { id: 'voice', kind: 'gate', x: 19, y: 4, w: 1, h: 4, name: 'The voice in the east', fx: 'voice',
          rules: [{ has: [], choice: 'b', ask: `The voice calls your name again, and it sounds exactly like Yusuf. Do you follow the voice?` }] },
        { id: 'echo', kind: 'prop', sprite: 'rock', x: 17, y: 5, name: 'The dark dune', as: 'The voice',
          sway: { know: -1, else: -1 }, claim: `>A voice calls from behind the dune. "Come here! It is Yusuf! This way!"`,
          asks: {
            know: `>You look behind the dune. Nobody is there.`,
            else: `>No bells ring on this side. No camel answers.`
          },
          trust: false, best: ['know', 'else'],
          note: `Nobody stood behind the dune, and nothing else agreed with the voice.` },
      ]
    },

    /* 5. The desert by day */
    s5: {
      look: { base: 'sand', path: 'dirt', wall: 'mud', tree: 'round', light: 'gold' },
      rows: [
        'DDDDDDDDDDDDDDDDDDDD',
        'D........dddd......D',
        'D........dddd......D',
        'D..................D',
        'D..................D',
        'D..................D',
        'D..................D',
        'D..d...............D',
        'D..................D',
        'D...........d......D',
        'D..................D',
        'DDDDDDDDDDDDDDDDDDDD'
      ],
      start: { x: 10, y: 8, dir: 'up' },
      goal: `Decide what to do before the caravan moves.`,
      intro: [
        `The next afternoon, the sky is clear and blue. The caravan rests through the hottest hours.`,
        `Suddenly the three oldest camels stand up and push their mouths into the sand.`
      ],
      ents: [
        { id: 'camels', kind: 'animal', sprite: 'huddle', x: 4, y: 5, name: 'The old camels',
          hello: '@role',
          roleLines: { laborer: `>You grew up with camels. An old camel does not hide its face for no reason.`, clerk: '', merchant: '', envoy: '' },
          sway: { know: 1, gain: 1 }, claim: `>The three oldest camels press together. They snarl and push their mouths into the sand.`,
          asks: {
            know: `>These camels have crossed this desert many times. The young camels have not.`,
            gain: `>A camel gains nothing by fooling you.`
          },
          trust: true, best: ['know', 'gain'],
          note: `The old camels have crossed before, and a real history from 659 CE explains the sign.`,
          offers: [{ now: true, choice: 'a', needs: 'felt', lack: `>You have nothing to cover your face with.`, label: `I wrap my face in felt and crouch beside the old camels.` }] },
        { id: 'jamal', kind: 'npc', look: 'jamal', name: 'Jamal', x: 14, y: 4, face: 'left',
          sway: { know: -1, else: -1 }, claim: `Those lazy camels waste our time. The sky is clear, so I am riding on.`,
          asks: {
            know: `This is my first desert. A clear sky is a clear sky.`,
            else: `The old drivers are all hiding beside the camels. They are cowards.`
          },
          trust: false, best: ['know', 'else'],
          note: `Jamal has never crossed a desert, and every experienced driver disagrees with him.`,
          offers: [{ now: true, choice: 'b', label: `I ride on with Jamal.` }] },
        { id: 'jhorse', kind: 'animal', sprite: 'horse', x: 15, y: 5, flip: true, name: `Jamal's horse`, see: [`>A horse needs more water than a camel. That is one reason desert caravans use camels.`] },
        { id: 'felt', kind: 'prop', sprite: 'bundle', x: 9, y: 10, name: 'A pack of felt',
          lines: [`>Rolls of thick [[v|felt]] are tied to this pack. Travelers use felt for tents, blankets, and boots.`],
          offers: [{ item: 'felt', label: `I cut a strip of felt.`, say: `>You cut a wide strip of felt and tuck it into your belt.` }] },
        { id: 'tentA', kind: 'bld', type: 'tent', x: 13, y: 8, w: 2, h: 2, name: `A tent`, see: [`>A stick stands in the sand by the tent. It points the way for the next march, as [[p|Marco Polo]] wrote that travelers did.`] },
        { id: 'tentB', kind: 'bld', type: 'tent', x: 16, y: 8, w: 2, h: 2, color: 'blue', name: `A tent`, see: [`>Inside the tent are blankets, a cooking pot, and a bag of flour.`] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', x: 11, y: 9, face: 'left', lines: [`We rest through the hottest hours. Watch the animals while you wait.`] },
        { id: 'camelB', kind: 'animal', sprite: 'camel', x: 17, y: 6, name: `A camel`, see: [`>This camel is chewing a piece of old rope. A hungry camel will eat almost anything.`] },
        { id: 'src', kind: 'source', x: 3, y: 3, idx: 0, agrees: ['camels'], hint: `Look for what the old camels do before the wind.` },
        { id: 'dune', kind: 'gate', x: 10, y: 1, w: 2, h: 1, name: 'The top of the dune',
          rules: [{ has: [], choice: 'c', ask: `From the top of this dune, you could see for miles. Do you climb up and look for a storm?` }] }
      ]
    },

    /* Kashgar: go home, or choose a road */
    kashgar: {
      faith: 'call',
      look: { base: 'dirt', path: 'dirt', wall: 'mud', tree: 'poplar', light: 'warm' },
      rows: [
        '#########++#########',
        '#........,,........#',
        '#........,,........#',
        '#........,,........#',
        '#........,,........#',
        '#,,,,,,,,,,,,,,,,,,#',
        '#,,,,,,,,,,,,,,,,,,#',
        '#........,,........#',
        '#........,,........#',
        '#........,,........#',
        '#........,,........#',
        '#########++#########'
      ],
      title: 'Two Roads West',
      start: { x: 17, y: 5, dir: 'left' },
      goal: `Look around the market. Then pick a road west.`,
      intro: [
        `It is [[d|September 1338 CE]]. You walk out of the desert into [[l|Kashgar]], a busy market city.`
      ],
      rankEnts: [
        { id: 'taxman', kind: 'npc', look: 'officer', name: `A tax collector`, x: 3, y: 5, face: 'down', rank: 'merchant', lines: [`Every merchant pays a tax on goods at this gate. Pay up.`, `Cities on this road took a tax at almost every gate. Prices rose with every stop.`], gift: { silver: -2 }, giftLine: `#You pay a tax of 2.` },
        { id: 'yardman', kind: 'npc', look: 'homer', name: `A puller in the yard`, x: 3, y: 5, face: 'down', rank: 'laborer', lines: [`The merchants sleep inside the inn. We sleep out here with the camels.`, `We take turns guarding the loads all night. Nobody pays us extra for it.`] }
      ],
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'keeper2', name: `A felt seller`, x: 15, y: 4, face: 'down', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'mother2', name: `A cotton weaver`, x: 17, y: 4, face: 'down', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'pguide', name: `A herder from the mountains`, x: 1, y: 7, face: 'right', trade: 'clue' },
        { id: 'cyak', kind: 'animal', sprite: 'yak', x: 2, y: 7, name: `The herder's yak`, see: [`>Rolls of thick felt are tied on the yak's back. The yak smells of smoke and grass.`] },
        { id: 'dyebuyer', kind: 'npc', look: 'partner', name: `A cloth merchant`, x: 6, y: 4, face: 'down', trade: 'dyebuy' },
        { id: 'faiths', kind: 'prop', sprite: 'notice', x: 8, y: 6, w: 1, h: 1, name: 'A board of prayer times', sight: 'faiths' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 13, y: 5, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'dome', kind: 'bld', type: 'mud', x: 2, y: 1, w: 4, h: 3, dome: true, name: 'A book shop', card: 'paper' },
        { id: 'houseB', kind: 'bld', type: 'mud', x: 13, y: 1, w: 5, h: 3, name: `A mud brick house`, see: [`>The walls are made of mud bricks that dried in the sun. A ladder leads to the flat roof.`], egg: `>A carved chess piece lies on the doorstep. Chess began in India and spread to Persia and beyond, carried by traders on these roads.` },
        { id: 'fruitstall', kind: 'bld', type: 'stall', x: 2, y: 8, w: 2, h: 2, color: 'green', goods: 'spice', name: 'A spice stall', card: 'pepper' },
        { id: 'wool', kind: 'bld', type: 'stall', x: 15, y: 8, w: 2, h: 2, color: 'red', goods: 'cotton', name: 'A cloth stall', card: 'cotton' },
        { rankLine: { envoy: `>The spice seller offers you a free taste of dried apricots.`, merchant: `>The spice seller names a price. When you frown, he cuts it in half.`, clerk: `>The spice seller asks you to write a price list for his stall.`, laborer: `>The spice seller lets you smell the pepper, but he watches your hands.` }, id: 'fruit', kind: 'npc', look: 'fruit', name: 'A spice seller', x: 4, y: 9, face: 'right', lines: [`I sell pepper from the south and sweet melons from the gardens of Kashgar.`] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', recall: { 's5.a': `In the storm, you pressed yourself against the old camels. Jamal laughed at you then. He is not laughing now.`, 's5.c': `You climbed a dune in a sandstorm. I thought the sand had taken you. Next time, get down and stay down.` }, x: 12, y: 7, face: 'left',
          lines: [
            `Most goods cross Asia in short steps. One trader sells to the next. Few people walk the whole road.`,
            `I go on to [[l|Constantinople]]. Come with me by the north gate or by the south gate.`
          ] },
        { id: 'ycamel', kind: 'animal', sprite: 'camel', x: 12, y: 8, name: `Yusuf's camel`, see: [`>After the desert, this camel's humps lean to one side. The fat inside them was its food for the crossing.`] },
        { id: 'homer', kind: 'npc', look: 'homer', name: 'A merchant going home', x: 5, y: 7, face: 'right',
          lines: [
            `I sold all of my silk this morning. A trader from the west carries it on from here.`,
            `My caravan turns for home tomorrow.`
          ],
          offers: [{ now: true, relay: 'stop', label: `I stop here and go home, as most real traders did.` }] },
        { id: 'hcamel', kind: 'animal', sprite: 'camel', x: 6, y: 9, flip: true, name: `A merchant's camel`, see: [`>This camel is loaded for the road home. Its owner sold his goods here and will not go farther west.`] },
        { id: 'nguide', kind: 'npc', look: 'nguide', name: 'The guide for the north road', x: 11, y: 2, face: 'left',
          lines: [
            `The north road crosses high mountains to [[l|Lake Issyk-Kul]]. Then it crosses the cold [[v|steppe]].`,
            `A strong khan named [[p|Özbeg]] rules there. Travelers whisper about a sickness near the lake.`
          ] },
        { id: 'sguide', kind: 'npc', look: 'sguide', name: 'The guide for the south road', x: 11, y: 9, face: 'left',
          lines: [
            `The south road climbs the [[l|Pamir Mountains]]. Then it crosses [[l|Persia]].`,
            `The khan of Persia died three years ago. His generals are fighting over the land.`
          ] },
        { id: 'signN', kind: 'sign', sprite: 'sign', x: 8, y: 2, name: 'A signpost', lines: [`>The sign points north, toward the mountains and Lake Issyk-Kul.`] },
        { id: 'signS', kind: 'sign', sprite: 'sign', x: 8, y: 9, name: 'A signpost', lines: [`>The sign points south, toward the Pamir Mountains and Persia.`] },
        { id: 'gateN', kind: 'gate', x: 9, y: 0, w: 2, h: 1, name: 'The north gate', rules: [{ has: [], road: 'N', ask: `Do you take the north road with Yusuf?` }] },
        { id: 'gateS', kind: 'gate', x: 9, y: 11, w: 2, h: 1, name: 'The south gate', rules: [{ has: [], road: 'S', ask: `Do you take the south road with Yusuf?` }] },
        { id: 'jamal', kind: 'npc', look: 'jamal', name: 'Jamal', x: 14, y: 7, face: 'left', lines: [`The hot wind took my horse and my silk. I am walking home.`] },
      ]
    },

    /* North 1. The village by the lake */
    n1: {
      look: { base: 'grass', path: 'dirt', wall: 'stone', tree: 'pine', light: 'cold' },
      rows: [
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~..TT....',
        '....................',
        '....................',
        '...............f....',
        ',,,,,,,,,,,,,,,,,,,,',
        '...............f....',
        '...............f..*.',
        '..T............f....',
        '...............f.T..',
        '....................',
        'TTTTTTTTTTTTTTTTTTTT'
      ],
      start: { x: 1, y: 5, dir: 'right' },
      goal: `Choose where to sleep tonight.`,
      intro: [
        `It is [[d|October 1338 CE]]. The caravan reaches a village near [[l|Lake Issyk-Kul]]. You are cold, and the inn has a warm fire.`
      ],
      ents: [
        { id: 'inn', kind: 'bld', type: 'wood', x: 1, y: 2, w: 4, h: 3, sign: true, name: `The inn`, see: [`>Warm light shines in the windows. The inn smells of smoke and fresh bread.`] },
        { id: 'keeper', kind: 'npc', look: 'keeper2', name: 'The innkeeper', x: 5, y: 4, face: 'down',
          sway: { gain: -1, else: -1 }, claim: `There is no sickness here. Stay a week. My beds are the best on the north road.`,
          asks: {
            gain: `A week in my inn costs silver. That is how I eat.`,
            else: `The others tell stories. Only I tell the truth.`
          },
          trust: false, best: ['gain', 'else'],
          note: `Only the innkeeper said the village was safe, and only he earned money if you stayed.`,
          offers: [
            { now: true, choice: 'b', label: `I stay the week at the inn.` },
            { now: true, choice: 'c', label: `I stay one night at the inn.` }
          ] },
        { id: 'church', kind: 'bld', type: 'church', x: 7, y: 2, w: 3, h: 3, name: `The church`, see: [`>A cross stands on the roof. The people of this village are Christians of the Church of the East.`] },
        { id: 'src', kind: 'source', x: 11, y: 2, idx: 0, agrees: ['giwargis', 'mother'], hint: `Look for the years on the stones.` },
        { id: 'g2', kind: 'prop', sprite: 'grave', x: 13, y: 2, name: 'A gravestone', lines: [`>The letters on this stone are freshly cut.`] },
        { id: 'g3', kind: 'prop', sprite: 'grave', x: 11, y: 4, name: 'A gravestone', lines: [`>The earth around this stone is still soft.`] },
        { id: 'g4', kind: 'prop', sprite: 'grave', x: 13, y: 4, name: 'A gravestone', lines: [`>The earth around this stone is still soft.`] },
        { id: 'giwargis', kind: 'npc', look: 'giwargis', name: 'Giwargis', x: 12, y: 3, face: 'down',
          sway: { know: 1, else: 1 }, claim: `I am Giwargis, the stone carver. This is my ninth gravestone this month. In a normal year, I carve nine.`,
          asks: {
            know: `I cut every stone with my own hands.`,
            else: `Ask the family on the road. I have never spoken with them.`
          },
          trust: true, best: ['know', 'else'],
          note: `Giwargis carved the stones himself, and a family he never met tells the same story.` },
        { id: 'wagon', kind: 'bld', type: 'wagon', x: 7, y: 8, w: 2, h: 2, name: `A wagon`, see: [`>Ox carts are slow. [[p|William of Rubruck]] spent two months in a cart on a road that he said riders could finish in one.`] },
        { id: 'mother', kind: 'npc', look: 'mother', name: 'A mother', x: 10, y: 8, face: 'left',
          sway: { know: 1, gain: 1 }, claim: `Our neighbors on both sides are dead. We are leaving today.`,
          asks: {
            know: `I helped to bury them.`,
            gain: `I gain nothing. We will never see you again.`
          },
          trust: true, best: ['know', 'gain'],
          note: `The mother buried her neighbors herself, and she gains nothing by warning you.` },
        { id: 'child', kind: 'npc', look: 'child', name: 'A child', x: 10, y: 9, face: 'left', lines: [`My mother says that we cannot play at the inn anymore.`] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', recall: { 's4.a': `In the dark desert, you followed the bells. I tied those bells on myself. Real sounds keep a caravan alive.`, 's4.c': `In the dark desert, you sat down and waited for daylight. You were safe, but we lost a day looking for you.` }, x: 4, y: 7, face: 'right', lines: [`Sleep where you like tonight. We leave at sunrise.`] },
        { id: 'ycamel', kind: 'animal', sprite: 'camel', x: 4, y: 8, name: `Yusuf's camel`, see: [`>Yusuf's camel drinks for a long time at the stream. A thirsty camel can drink more than 100 liters at once.`] },
        { id: 'fire', kind: 'prop', sprite: 'firepit', x: 18, y: 6, name: `A camp fire`, see: [`>This fire burns roots and dry cattle dung. On the grasslands, people burn what the animals leave behind.`] },
        { id: 'camp', kind: 'gate', x: 17, y: 7, w: 2, h: 2, name: 'The meadow outside the village',
          rules: [{ has: [], choice: 'a', ask: `This meadow is far from the houses, and nobody else is here. Do you camp here and leave at sunrise?` }] },
        { id: 'yurt', kind: 'bld', type: 'yurt', x: 17, y: 2, w: 2, h: 2, name: `A herder's tent`, see: [`>This round tent has a wooden frame and a cover of felt. A family can take it down and move it.`] }
      ]
    },

    /* North 2. Urgench */
    n2: {
      faith: 'call',
      look: { base: 'snow', path: 'dirt', wall: 'mud', tree: 'bare', snow: true, light: 'cold', weather: 'snow' },
      rows: [
        '#########++#########',
        '#........,,........#',
        '#........,,........#',
        '#........,,........#',
        '#........,,........#',
        '#,,,,,,,,,,,,,,,,,,#',
        '#,,,,,,,,,,,,,,,,,,#',
        '#..................#',
        '#..................#',
        '#..................#',
        '#..................#',
        '####################'
      ],
      start: { x: 9, y: 10, dir: 'up' },
      goal: `Get ready for the winter steppe.`,
      intro: [
        `It is [[d|December 1338 CE]]. North of [[l|Urgench]] lies the open [[v|steppe]]. Winter came early, and wagons will carry the caravan across it.`
      ],
      rankEnts: [
        { id: 'stationman', kind: 'npc', look: 'station', name: `A station master`, x: 3, y: 6, face: 'down', rank: 'envoy', lines: [`Your master's tablet is good here. Sleep inside by the fire tonight.`, `The khan's stations fed and housed his officials for free.`], gift: { hearts: 1 }, giftLine: `#You sleep warm for once. You gain 1 strength.` },
        { id: 'puller2', kind: 'npc', look: 'driver', name: `A tired puller`, x: 3, y: 6, face: 'down', rank: 'laborer', lines: [`In winter, the merchants ride in the wagons. We walk beside them all day.`, `My feet have walked from China. My name will not be in any book.`] }
      ],
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'persian', name: `A spice seller`, x: 13, y: 4, face: 'down', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'boatman', name: `A fish seller`, x: 11, y: 4, face: 'down', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'venetian', name: `A merchant back from Tana`, x: 6, y: 7, face: 'down', trade: 'clue' },
        { id: 'dyer', kind: 'npc', look: 'daoud', name: `A master dyer`, x: 17, y: 4, face: 'down', trade: 'dyer' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 12, y: 5, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'furs', kind: 'bld', type: 'stall', x: 2, y: 2, w: 2, h: 2, color: 'red', goods: 'furs', name: `A fur stall`, see: [`>Thick furs hang in rows. The seller shakes the snow off them every few minutes.`] },
        { id: 'furtrader', kind: 'npc', look: 'furtrader', name: 'The fur trader', x: 3, y: 4, face: 'down',
          lines: [`Furs and felt boots cost two pieces of silver.`, '@role'],
          roleLines: {
            laborer: `If you have no silver, you can scrape sheepskins for me for a week.`,
            clerk: `If you have no silver, you can scrape sheepskins for me for a week.`,
            merchant: `If you have no silver, you can scrape sheepskins for me for a week.`,
            envoy: `You carry a khan's pass, so the relay station across the market will dress you for free.`
          },
          offers: [{ item: 'furs', notRoles: ['envoy'], label: `I get furs and felt boots.`, say: `>The fur trader sets aside a sheepskin coat, a fur hat, and felt boots for you.` }] },
        { id: 'cart', kind: 'bld', type: 'cart', x: 5, y: 1, w: 2, h: 2, name: `A tent on a cart`, see: [`>A felt tent rides on this cart. [[p|William of Rubruck]] once counted 22 oxen pulling one great tent across the grasslands.`] },
        { id: 'carthorse', kind: 'animal', sprite: 'horse', x: 5, y: 3, name: `A cart horse`, see: [`>One horse pulls a small wagon on this road. A handbook for merchants says that a camel wagon needs three camels.`] },
        { id: 'driver', kind: 'npc', look: 'driver', name: 'A wagon driver', x: 7, y: 3, face: 'down',
          sway: { know: 1, gain: 1 }, claim: `>The driver wears so many furs that he can hardly bend his arms. "Wool freezes out there," he says.`,
          asks: {
            know: `I was born on the steppe. I drive it every winter.`,
            gain: `I gain nothing. I do not sell furs.`
          },
          trust: true, best: ['know', 'gain'],
          note: `The driver was born on the steppe, and he sells nothing.` },
        { id: 'post', kind: 'bld', type: 'mud', x: 14, y: 1, w: 4, h: 3, flag: true, name: `A post station`, see: [`>Riders with messages change horses at stations like this one. In China, [[p|Marco Polo]] wrote, some stations kept 400 horses ready.`] },
        { id: 'station', kind: 'npc', look: 'station', name: 'The station master', x: 15, y: 4, face: 'down',
          lines: ['@role'],
          roleLines: {
            laborer: `This station serves riders who carry a khan's pass. You carry none.`,
            clerk: `This station serves riders who carry a khan's pass. You carry none.`,
            merchant: `This station serves riders who carry a khan's pass. You carry none.`,
            envoy: `This is the land of [[p|Özbeg]] Khan. His [[v|relay stations|relay station]] still honor the Great Khan's pass.`
          },
          offers: [{ item: 'furs', roles: ['envoy'], label: `I show my paiza and ask for winter clothes.`, say: `>The station master sets out a fur coat, a hat, and felt boots, and he does not ask for payment.` }] },
        { id: 'cloth', kind: 'bld', type: 'stall', x: 3, y: 8, w: 2, h: 2, color: 'blue', goods: 'cloth', name: `A cloth stall`, see: [`>Cloth from many lands is folded on the counter. Merchants sell it here for silver to spend on the road east.`] },
        { id: 'baghdad', kind: 'npc', look: 'baghdad', name: 'A cloth merchant from Baghdad', x: 5, y: 8, face: 'right',
          sway: { know: 1, when: -1 }, claim: `I am a cloth merchant from [[l|Baghdad]]. A good wool cloak is enough for winter.`,
          asks: {
            know: `I have traveled in winter for thirty years.`,
            when: `I trade in the south. I have never been north of Urgench.`
          },
          trust: false, best: ['when', 'know'],
          note: `The merchant knows winter in the south. He has never seen the steppe.` },
        { id: 'inn', kind: 'bld', type: 'mud', x: 13, y: 7, w: 5, h: 3, sign: true, name: `The inn`, see: [`>Animals sleep in the yard, and people sleep in the rooms around it. An inn like this is called a caravanserai.`] },
        { rankLine: { envoy: `>The innkeeper gives you the warm room by the fire.`, merchant: `>The innkeeper gives you a clean room and a very high bill.`, clerk: `>The innkeeper asks you to check his account book.`, laborer: `>The innkeeper points you to the stable. Camel pullers sleep there.` }, id: 'keeper', kind: 'npc', look: 'keeper3', name: 'The innkeeper', x: 12, y: 9, face: 'left',
          lines: [`No journey is worth freezing for. Food and a bed until spring cost three pieces of silver.`],
          offers: [{ now: true, choice: 'c', label: `I stay in Urgench until spring.` }] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', x: 11, y: 7, face: 'left', lines: [`The wagons leave by the north gate when you are ready.`] },
        { id: 'src', kind: 'source', x: 8, y: 8, idx: 0, agrees: ['driver'], hint: `Look for what the traveler wore.` },
        { id: 'gate', kind: 'gate', x: 9, y: 0, w: 2, h: 1, name: 'The north gate',
          rules: [
            { has: ['furs'], choice: 'a', ask: `Do you leave for the steppe in furs and felt boots?` },
            { has: [], choice: 'b', ask: `Do you leave for the steppe in your wool cloak?` }
          ] },
        { id: 'minaret', kind: 'bld', type: 'minaret', x: 12, y: 3, w: 1, h: 1, name: 'The great minaret', sight: 'minaret' }
      ]
    },

    /* North 3. Tana */
    n3: {
      faith: 'bell',
      look: { base: 'plaza', path: 'stone', wall: 'stone', tree: 'round' },
      rows: [
        '####################',
        '#..................#',
        '#..................#',
        '#..................#',
        '#..................#',
        '....................',
        '....................',
        '====================',
        '~==~~~~~==~~~~~==~~~',
        '~==~~~~~==~~~~~==~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~'
      ],
      start: { x: 18, y: 5, dir: 'left' },
      goal: `Choose a ship to cross the Black Sea.`,
      intro: [
        `It is [[d|April 1339 CE]]. You reach [[l|Tana]], a port on the Black Sea. Merchants from Venice and Genoa run the trade here.`,
        '@role'
      ],
      introRole: {
        laborer: '', merchant: '',
        clerk: `You can read and write, but not in Latin.`,
        envoy: `Among the Italian merchants, nobody even looks at your paiza.`
      },
      rankEnts: [
        { id: 'notary', kind: 'npc', look: 'interp', name: `A ship notary`, x: 7, y: 2, face: 'down', rank: 'clerk', lines: [`Can you read this contract for the shipping of your master's bales?`, `You find a hidden fee for every bale, and the captain crosses it out.`], gift: { silver: 2 }, giftLine: `#You save your master money. He gives you 2.` }
      ],
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'kosmas', name: `A wine seller`, x: 14, y: 4, face: 'down', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'driver', name: `A grain seller`, x: 16, y: 4, face: 'down', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'boatman', name: `Sailors at work`, x: 11, y: 6, face: 'down', trade: 'clue' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 10, y: 4, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'houseA', kind: 'bld', type: 'stone', x: 1, y: 1, w: 4, h: 3, name: `A merchant's house`, see: [`>Merchants from Italy live upstairs. They keep their goods in the room below.`] },
        { id: 'houseB', kind: 'bld', type: 'stone', x: 14, y: 1, w: 5, h: 3, roof: 'blue', name: `A warehouse`, see: [`>Bales and sacks are stacked to the roof. A clerk at the door writes down every one.`] },
        { id: 'src', kind: 'source', x: 11, y: 2, idx: 0, agrees: ['partner'], hint: `Look for what the traveler did before he sailed.` },
        { id: 'partner', kind: 'npc', look: 'partner', name: `Yusuf's trading partner`, x: 6, y: 4, face: 'down',
          sway: { know: 1, else: 1 }, claim: `Take the big ship from Venice. The price is posted, and the captain waits for good weather.`,
          asks: {
            know: `I have sent goods with him for ten years.`,
            else: `Read the price board. Ask the [[v|interpreter]]. Anyone can check it.`
          },
          trust: true, best: ['know', 'else'],
          note: `The partner has ten years with this captain, and his facts can be checked.` },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', recall: { 'n2.a': `Your felt boots saved your toes on the steppe. Two drivers in the other wagons were not so lucky.`, 'n2.c': `You waited all winter in Urgench and still caught up with us. That cost you silver, but it did not cost your fingers.` }, x: 8, y: 4, face: 'down', lines: [`Choose your ship with care. I will meet you on the other side.`] },
        { id: 'interp', kind: 'npc', look: 'interp', name: 'An interpreter', x: 12, y: 4, face: 'down',
          lines: [`I am an [[v|interpreter]]. I read Latin. Bring me any [[v|contract]] before you put your mark on it.`] },
        { id: 'shipA', kind: 'bld', type: 'ship', x: 3, y: 9, w: 5, h: 3, flag: 'venice', name: 'The ship from Venice', card: 'compass' },
        { id: 'price', kind: 'sign', sprite: 'sign', x: 4, y: 6, name: 'A price board', lines: [`>A board shows three small circles. Anyone can count them: three pieces of silver.`] },
        { rankLine: { envoy: `>The captain takes off his hat. Even Venice wants to stay friends with the khans.`, merchant: `>The captain asks what you carry and how much it is worth.`, clerk: `>The captain asks if you can read Latin. You cannot, but you can count.`, laborer: `>The captain asks if you can carry crates. He always needs strong backs.` }, id: 'venetian', kind: 'npc', look: 'venetian', name: 'The captain from Venice', x: 2, y: 6, face: 'down',
          lines: [`My price is posted: three pieces of silver. With no silver, you can work as a deckhand.`, '@role', `I sail when the sky is calm, and not one day sooner.`],
          roleLines: { laborer: '', clerk: '', envoy: '', merchant: `A merchant's goods take up room. For you, the price is four pieces of silver.` },
          offers: [{ now: true, choice: 'a', label: `I take the ship from Venice and have the interpreter explain the terms.` }] },
        { id: 'shipB', kind: 'bld', type: 'ship', x: 10, y: 9, w: 5, h: 3, sail: 'gold', flag: 'genoa', name: `The ship from Genoa`, see: [`>This ship flies a white flag with a red cross. That is the flag of the city of Genoa.`] },
        { id: 'smiler', kind: 'npc', look: 'smiler', name: 'A smiling captain', x: 9, y: 6, face: 'down',
          sway: { gain: -1, else: -1 }, claim: `Strong young workers sail free with me. Just put your mark on this [[v|contract]].`,
          asks: {
            gain: `I get a strong worker, and you get a free trip.`,
            else: `>The contract is in Latin. He folds it shut when the interpreter steps closer.`
          },
          trust: false, best: ['gain', 'else'],
          note: `The smiling captain hid his contract from the one person who could read it.`,
          offers: [{ now: true, choice: 'b', label: `I put my mark on the smiling captain's contract.` }] },
        { id: 'boat', kind: 'bld', type: 'boat', x: 17, y: 8, w: 3, h: 2, name: `A small boat`, see: [`>The small boat has one mast and room for a few bales.`] },
        { id: 'boatman', kind: 'npc', look: 'boatman', name: 'A boat owner', x: 16, y: 6, face: 'down',
          sway: { gain: -1, else: -1 }, claim: `One piece of silver, and we sail tonight. Sailors who fear storms are cowards.`,
          asks: {
            gain: `You pay me before we sail.`,
            else: `The other captains wait for calm skies. I do not.`
          },
          trust: false, best: ['gain', 'else'],
          note: `The boat owner is paid first, and every other captain waits for calm weather.`,
          offers: [{ now: true, choice: 'c', label: `I pay for the small boat that leaves tonight.` }] },
        { id: 'barrels', kind: 'prop', sprite: 'barrel', x: 13, y: 6, name: `Barrels`, see: [`>Salted fish fills these barrels. A handbook for merchants says to carry flour and salt fish on the road east from here.`], egg: `>A gold coin is stuck between two barrels. It is a ducat from Venice. Venice began making this coin in [[d|1284 CE]], and traders trusted it everywhere.` },
        { id: 'crates', kind: 'prop', sprite: 'crates', x: 6, y: 6, name: `Bales with no owner`, see: [`>A merchant died on the road and left these bales. The local lord keeps such goods unless the dead man's brother comes for them.`] }
      ]
    },

    /* South 1. The last village below the Pamir */
    p1: {
      look: { base: 'snow', path: 'dirt', wall: 'stone', tree: 'pine', snow: true, light: 'cold', weather: 'snow', decor: [{ sprite: 'argali', x: 14.1, y: 1.95 }, { sprite: 'argali', x: 3.3, y: 1.9, flip: true }] },
      rows: [
        '^^^^^^^^^,,^^^^^^^^^',
        '^^^^^^^..,,..^^^^^^^',
        '^^^......,,......^^^',
        '^........,,........^',
        '.........,,.........',
        '....................',
        '....................',
        '....................',
        '....................',
        '...T............T...',
        '....................',
        '^^^^^^^^^^^^^^^^^^^^'
      ],
      start: { x: 10, y: 10, dir: 'up' },
      goal: `Choose how to cross the mountains.`,
      intro: [
        `It is [[d|October 1338 CE]]. The south road climbs toward the [[l|Pamir Mountains]]. The air already feels thin.`
      ],
      rankEnts: [
        { id: 'pherder', kind: 'npc', look: 'pguide', name: `A mountain herder`, x: 6, y: 6, face: 'down', rank: 'envoy', lines: [`A khan's tablet? Up here, nobody has heard of your khan.`, `A ruler's power is strong near his palace. Out here, it is only a piece of metal.`] }
      ],
      ents: [
        { id: 'hutA', kind: 'bld', type: 'hut', x: 1, y: 5, w: 3, h: 3, name: `A stone house`, see: [`>A bowl made from a sheep's horn sits by the door. [[p|Marco Polo]] wrote that shepherds here ate from bowls like it.`] },
        { id: 'hutB', kind: 'bld', type: 'hut', x: 16, y: 5, w: 3, h: 3, name: `A stone house`, see: [`>The sky above the roof is empty. [[p|Marco Polo]] wrote that he saw no birds flying this high.`], egg: `>A small blue stone sits on the windowsill. It is lapis lazuli from the mountains of Badakhshan, to the south. Painters grind it into the finest blue paint.` },
        { id: 'yakA', kind: 'animal', sprite: 'yak', x: 3, y: 3, name: 'A yak', lines: [`>The yak breathes slowly. The thin air does not seem to trouble it.`] },
        { id: 'yakB', kind: 'animal', sprite: 'yak', x: 5, y: 2, flip: true, name: `A yak`, see: [`>The yak's long hair hangs almost to the ground. Snow sits on its back and does not melt.`] },
        { id: 'pguide', kind: 'npc', look: 'pguide', name: 'A village guide', x: 6, y: 4, face: 'right',
          sway: { know: 1, gain: -1, else: 1 }, claim: `The crossing takes twelve days, and nobody lives up there. Hire our yaks and climb slowly.`,
          asks: {
            know: `I cross these mountains every summer and every fall.`,
            gain: `The yaks cost two pieces of silver. That is my living.`,
            else: `Ask anyone in this village. We all count twelve days.`
          },
          trust: true, best: ['know', 'else'],
          note: `The guide does earn your silver. Her details still match a real account, so the check held.`,
          offers: [{ item: 'yaks', drops: ['light'], label: `I hire the yaks and climb slowly.`, say: `>The guide puts a yak's lead rope in your hand. "We climb a little each day," she says.` }] },
        { id: 'daoud', kind: 'npc', look: 'daoud', name: 'Daoud', x: 13, y: 4, face: 'left',
          sway: { know: -1, else: -1 }, claim: `I am Daoud. We can cross in four hard days and buy hot food in the villages on top.`,
          asks: {
            know: `I have never crossed these mountains. All mountains are the same.`,
            else: `The guides disagree with me. They only want to rent their yaks.`
          },
          trust: false, best: ['know', 'else'],
          note: `Daoud has never crossed these mountains, and nobody in the village agrees with him.`,
          offers: [{ item: 'light', drops: ['yaks', 'food'], label: `I cross fast with Daoud and a light pack.`, say: `>Daoud nods and helps you strap on a small, light pack.` }] },
        { id: 'dhorse', kind: 'animal', sprite: 'horse', x: 14, y: 3, flip: true, name: `Daoud's horse`, see: [`>Daoud's horse wears a blanket of thick felt. Its breath makes small clouds in the cold air.`] },
        { id: 'stall', kind: 'bld', type: 'stall', x: 6, y: 8, w: 2, h: 2, color: 'green', goods: 'bread', name: `A bread stall`, see: [`>Flat bread is stacked on the counter. The seller wraps each piece in cloth to keep it from freezing.`] },
        { id: 'foodman', kind: 'npc', look: 'foodman', name: 'A food seller', x: 8, y: 9, face: 'right',
          lines: [`I sell dried meat and hard bread. They need no fire. Yusuf pays for the caravan's food.`],
          offers: [{ item: 'food', drops: ['light'], label: `I pack dried food for twelve days.`, say: `>The seller fills two heavy bags with dried meat and hard bread.` }] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', recall: { 's4.a': `In the dark desert, you followed the bells. I tied those bells on myself. Real sounds keep a caravan alive.`, 's4.c': `In the dark desert, you sat down and waited for daylight. You were safe, but we lost a day looking for you.` }, x: 12, y: 7, face: 'left', lines: [`I have friends in this village. Listen to them before you climb.`] },
        { id: 'ycamel', kind: 'animal', sprite: 'camel', x: 12, y: 8, name: `Yusuf's camel`, see: [`>Frost covers the camel's coat. It stands with its back to the wind.`] },
        { id: 'src', kind: 'source', x: 17, y: 9, idx: 0, agrees: ['pguide'], hint: `Look for the number of days.` },
        { id: 'pass', kind: 'gate', x: 9, y: 0, w: 2, h: 1, name: 'The road to the pass',
          rules: [
            { has: ['yaks', 'food'], choice: 'a', ask: `Do you start the slow climb with yaks and twelve days of dried food?` },
            { has: ['yaks'], choice: 'c', ask: `Do you start the slow climb with yaks and only a little food?` },
            { has: ['light'], choice: 'b', ask: `Do you start the fast climb with Daoud?` },
            { has: ['food'], msg: `You have food, but you have no plan for the climb. Decide how you will cross first.` },
            { has: [], msg: `You are not ready to climb. Decide how you will cross first.` }
          ] },
        { id: 'cairn', kind: 'prop', sprite: 'cairn', x: 11, y: 3, name: 'A heap of horns', sight: 'horns' }
      ]
    },

    /* South 2. A mountain town in Persia */
    p2: {
      faith: 'call',
      look: { base: 'dirt', path: 'dirt', wall: 'mud', tree: 'bare', light: 'cold' },
      rows: [
        '^^^^^^^^^^^^^^^^^^^^',
        '^..................^',
        '^..................^',
        '...................^',
        '...................^',
        ',,,,,,,,,,,,,,,,,,,^',
        ',,,,,,,,,,,,,,,,,,,^',
        '...................^',
        '^..................^',
        '^..................^',
        '^..................^',
        '^^^^^^^^^^^^^^^^^^^^'
      ],
      start: { x: 17, y: 6, dir: 'left' },
      goal: `Choose how to travel to Tabriz.`,
      intro: [
        `It is [[d|January 1339 CE]] in [[l|Persia]]. The last strong khan here, [[p|Abu Sa'id]], died in [[d|1335 CE]]. His generals now fight.`,
        '@role'
      ],
      introRole: { laborer: '', clerk: '', merchant: '', envoy: `You touch the paiza under your coat. It carries the order of a khan.` },
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'father', name: `A nut seller`, x: 5, y: 7, face: 'up', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'persian', name: `A spice seller`, x: 7, y: 7, face: 'up', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'kosmas', name: `A mule driver from Trebizond`, x: 5, y: 9, face: 'right', trade: 'clue' },
        { id: 'cmule', kind: 'animal', sprite: 'donkey', x: 6, y: 9, name: 'A loaded mule', see: [`>Sacks of hazelnuts hang on both sides of the mule. It has walked a long way.`] },
        { id: 'dyer', kind: 'npc', look: 'daoud', name: `A master dyer`, x: 9, y: 4, face: 'down', trade: 'dyer' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 13, y: 5, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'tollhouse', kind: 'bld', type: 'mud', x: 3, y: 1, w: 4, h: 3, name: `The toll house`, see: [`>Travelers stop here to pay a toll before they use the road.`] },
        { id: 'notice', kind: 'sign', sprite: 'notice', x: 7, y: 3, name: 'The notice',
          lines: ['@role'],
          roleLines: {
            laborer: `>A notice is nailed to a post. You cannot read it, but the paper is yellow and cracked with age.`,
            clerk: `>A notice is nailed to a post. You read the date at the bottom for yourself. The notice is five years old.`,
            merchant: `>A notice is nailed to a post. The paper is yellow and cracked with age.`,
            envoy: `>A notice is nailed to a post. The paper is yellow and cracked with age.`
          } },
        { id: 'toll', kind: 'npc', look: 'toll', name: 'The toll keeper', x: 4, y: 4, face: 'down',
          sway: { when: -1, gain: -1 }, claim: `I keep the [[v|toll]] house. The road to [[l|Tabriz]] is safe. The khan's soldiers guard every mile.`,
          asks: {
            when: `The notice has hung here since [[d|1333 CE]].`,
            gain: `I sell travel passes with the khan's seal. They cost two pieces of silver.`
          },
          trust: false, best: ['when', 'gain'],
          note: `The notice is from 1333, and the khan who signed it died in 1335.`,
          offers: [{ item: 'oldpass', drops: ['place'], notRoles: ['envoy'], label: `I buy a travel pass with the old khan's seal.`, say: `>The toll keeper holds out a pass with the old khan's seal.` }] },
        { id: 'father', kind: 'npc', look: 'father', name: 'A father on the road', x: 2, y: 7, face: 'right',
          sway: { know: 1, when: 1 }, claim: `Two generals are fighting over the next valley. Their soldiers rob everyone they meet.`,
          asks: {
            know: `We lived in that valley. We saw the soldiers.`,
            when: `We ran three days ago.`
          },
          trust: true, best: ['know', 'when'],
          note: `The father saw the fighting three days ago, and a real handbook warns of the same danger.` },
        { id: 'mother2', kind: 'npc', look: 'mother2', name: 'A mother on the road', x: 1, y: 8, face: 'right', lines: [`We walked for three days to get away from the fighting.`] },
        { id: 'donkey', kind: 'animal', sprite: 'donkey', x: 2, y: 8, name: 'A donkey', lines: [`>The donkey carries everything that the family owns.`] },
        { id: 'master', kind: 'npc', look: 'master', name: 'The caravan master', x: 11, y: 8, face: 'left',
          lines: [`This caravan has two hundred people and forty armed guards. We leave for Tabriz today.`, '@role'],
          roleLines: {
            laborer: `A place costs two pieces of silver. A traveler with no silver can work as a camel hand.`,
            clerk: `A place costs two pieces of silver. A traveler with no silver can work as a camel hand.`,
            merchant: `A place costs three pieces of silver for you, because silk needs more guards.`,
            envoy: `A place costs two pieces of silver. A traveler with no silver can work as a camel hand.`
          },
          offers: [{ item: 'place', drops: ['oldpass'], label: `I join the armed caravan.`, say: `>The caravan master ties a red cord around your wrist. "Fall in at the west road," he says.` }] },
        { id: 'mcamel', kind: 'animal', sprite: 'camel', x: 12, y: 9, name: `The caravan master's camel`, see: [`>This camel leads the line. The others are tied nose to tail behind it.`] },
        { id: 'sold1', kind: 'npc', look: 'soldier', name: 'A caravan guard', x: 14, y: 8, face: 'left', lines: [`We count every traveler in, and we count every traveler out.`] },
        { id: 'sold2', kind: 'npc', look: 'soldier', name: 'A caravan guard', x: 15, y: 9, face: 'left', lines: [`Riders on the ridges leave big caravans alone.`] },
        { id: 'tentA', kind: 'bld', type: 'tent', x: 13, y: 1, w: 2, h: 2, color: 'red', name: `A soldier's tent`, see: [`>Spears lean against the tent. The soldiers inside do not come out to talk.`] },
        { id: 'tentB', kind: 'bld', type: 'tent', x: 16, y: 1, w: 2, h: 2, color: 'red', name: `A soldier's tent`, see: [`>A cooking pot hangs over cold ashes. The soldiers are ready to leave at any time.`] },
        { id: 'general', kind: 'npc', look: 'general', name: 'A general', x: 15, y: 3, face: 'down',
          lines: ['@role'],
          roleLines: {
            laborer: `>A general's soldiers watch the road from their camp. They carry no khan's flag, and they do not speak to you.`,
            clerk: `>A general's soldiers watch the road from their camp. They carry no khan's flag, and they do not speak to you.`,
            merchant: `>A general's soldiers watch the road from their camp. They carry no khan's flag, and they do not speak to you.`,
            envoy: `>A general sits outside his tent. His soldiers carry no khan's flag.`
          },
          offers: [{ now: true, choice: 'd', roles: ['envoy'], label: `I show my paiza and order him to give me guards.` }] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', x: 9, y: 7, face: 'left', lines: [`I last walked this road when Abu Sa'id was still alive.`] },
        { id: 'src', kind: 'source', x: 10, y: 2, idx: 0, agrees: ['father'], hint: `Look for what happens when a ruler dies.` },
        { id: 'gate', kind: 'gate', x: 0, y: 5, w: 1, h: 2, name: 'The west road',
          rules: [
            { has: ['place'], choice: 'a', ask: `Do you leave for Tabriz with the armed caravan?` },
            { has: ['oldpass'], choice: 'c', ask: `Do you leave for Tabriz with the old khan's travel pass?` },
            { has: [], choice: 'b', ask: `The notice says that the khan's soldiers guard the road. Do you travel on at once?` }
          ] }
      ]
    },

    /* South 3. Trebizond, on the south shore of the Black Sea */
    p3: {
      faith: 'board',
      look: { base: 'plaza', path: 'stone', wall: 'stone', tree: 'round' },
      rows: [
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~~~~~~',
        '~~~~~~~~==~~~~~~~~~~',
        '====================',
        '....................',
        '....................',
        '....................',
        ',,,,,,,,,,,,,,,,,,,,',
        ',,,,,,,,,,,,,,,,,,,,',
        '....................',
        '####################'
      ],
      start: { x: 18, y: 8, dir: 'left' },
      goal: `Choose whom to trust at the port.`,
      intro: [
        `It is [[d|March 1339 CE]]. You reach [[l|Trebizond]], a port on the Black Sea. The people here speak Greek, and you do not.`
      ],
      rankEnts: [
        { id: 'taxlist', kind: 'npc', look: 'helper', name: `A customs scribe`, x: 15, y: 9, face: 'down', rank: 'clerk', lines: [`The tax list is written in Persian. Many clerks across the Mongol lands used it.`, `You read the list yourself and pay only the fair rate.`], gift: { silver: 2 }, giftLine: `#You keep 2 that you would have overpaid.` }
      ],
      ents: [
        { id: 'tradeA', kind: 'npc', look: 'father', name: `A nut farmer`, x: 16, y: 10, face: 'up', trade: 'a' },
        { id: 'tradeB', kind: 'npc', look: 'venetian', name: `A cloth seller`, x: 18, y: 10, face: 'up', trade: 'b' },
        { id: 'clue', kind: 'npc', look: 'boatman', name: `Sailors from Genoa`, x: 9, y: 4, face: 'down', trade: 'clue' },
        { id: 'silkboard', kind: 'prop', sprite: 'sign', x: 9, y: 9, w: 1, h: 1, name: 'The silk market', silkboard: true },
        { id: 'ship', kind: 'bld', type: 'ship', x: 10, y: 1, w: 5, h: 3, flag: 'genoa', name: 'A ship from Genoa', card: 'compass' },
        { id: 'barrels', kind: 'prop', sprite: 'barrel', x: 3, y: 4, name: `Barrels`, see: [`>These barrels came off a ship this morning. Each one has a mark that shows its owner.`] },
        { id: 'crates', kind: 'prop', sprite: 'crates', x: 16, y: 4, name: `Bales of silk`, see: [`>Bales of silk wait for a ship. A handbook for merchants says that one bale weighs about 110 pounds of Genoa.`] },
        { id: 'customs', kind: 'bld', type: 'stone', x: 2, y: 5, w: 5, h: 3, flag: true, name: `The customs house`, see: [`>Every trader stops here. Officers count the goods and take a tax for the emperor of Trebizond.`] },
        { rankLine: { envoy: `>The customs officer reads your tablet twice. Then he lets you go first.`, merchant: `>The customs officer looks through your goods very, very slowly.`, clerk: `>The customs officer hands you his ink so you can fill out your own form.`, laborer: `>The customs officer does not look at you. He talks to your master.` }, id: 'officer', kind: 'npc', look: 'officer', name: 'The customs officer', x: 4, y: 8, face: 'down',
          lines: [`>The [[v|customs]] officer shouts at you in Greek and points at your bags. You do not understand a word.`] },
        { id: 'helper', kind: 'npc', look: 'helper', name: 'A well-dressed stranger', x: 6, y: 9, face: 'left',
          sway: { gain: -1, else: -1 }, claim: `The officer says that your goods must stay overnight with a local helper. I will be your helper, for free.`,
          asks: {
            gain: `I ask no fee. I only keep your bags in my house tonight.`,
            else: `The officer speaks only Greek. You must take my word for it.`
          },
          trust: false, best: ['gain', 'else'],
          note: `The stranger was the only source for his story, and he would be holding your bags.`,
          offers: [{ now: true, choice: 'b', label: `I let the stranger translate for free.` }] },
        { id: 'yusuf', kind: 'npc', look: 'yusuf', name: 'Yusuf', recall: { 'p2.a': `The armed caravan was slow and cost silver, but nobody died. That is a good trade.`, 'p2.c': `Soldiers took your coat over that old seal. A seal is only as strong as the ruler behind it, and that khan is dead.`, 'p2.d': `You showed your paiza to a general. Out here, an order from a faraway khan is only a piece of metal.` }, x: 8, y: 7, face: 'down', lines: [`Ask around before you trust anyone here. I will watch the bags.`] },
        { id: 'table', kind: 'prop', sprite: 'table', x: 11, y: 7, name: `A writing table`, see: [`>Paper, ink, and a small scale sit on the table. Here, silver is weighed, not counted.`] },
        { id: 'kosmas', kind: 'npc', look: 'kosmas', name: 'Kosmas', x: 10, y: 7, face: 'down',
          lines: [
            `I am Kosmas, the [[v|interpreter]]. My fee, the harbor tax, and an honest ship cost two pieces of silver.`,
            `With no silver, you can carry my letters for three days.`
          ],
          offers: [{ now: true, choice: 'a', label: `I hire Kosmas, the interpreter.` }] },
        { id: 'houseB', kind: 'bld', type: 'stone', x: 13, y: 5, w: 4, h: 3, roof: 'blue', name: `A house`, see: [`>Greek voices come from the window. You do not know a single word.`] },
        { id: 'smuggler', kind: 'npc', look: 'smuggler', name: 'A man in a doorway', x: 17, y: 6, face: 'down',
          lines: [`Forget the tax. My boat leaves tonight from the beach, and nobody asks questions.`],
          offers: [{ now: true, choice: 'c', label: `I go with the man in the doorway.` }] },
        { id: 'src', kind: 'source', x: 12, y: 10, idx: 0, agrees: ['persian', 'genoese'], hint: `Look for the kind of helper that the handbook tells merchants to hire.` },
        { id: 'persian', kind: 'npc', look: 'persian', name: 'A merchant from Persia', x: 8, y: 5, face: 'down',
          sway: { know: 1, else: 1 }, claim: `Hire the [[v|interpreter]] Kosmas. He is honest.`,
          asks: {
            know: `He has worked for me on three trips.`,
            else: `I do not know the captain from Genoa. Ask him yourself.`
          },
          trust: true, best: ['know', 'else'],
          note: `The merchant has used Kosmas himself, and a captain he never met says the same.` },
        { id: 'genoese', kind: 'npc', look: 'genoese', name: 'A captain from Genoa', x: 11, y: 5, face: 'down',
          sway: { know: 1, else: 1 }, claim: `You need Kosmas. He knows the officers of this port.`,
          asks: {
            know: `I have hired him for years.`,
            else: `I have never met that merchant from Persia.`
          },
          trust: true, best: ['know', 'else'],
          note: `Two people who do not know each other named the same interpreter.` },
      ]
    }
  }
};

if (typeof module !== 'undefined') module.exports = WORLD;

