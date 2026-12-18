/* SURVIVING THE SILK ROAD: story data.
   Everything a player reads lives in this one object, so a new story is a new copy of this file.
   Inline markup: [[p|person]] [[l|place]] [[d|date]] [[v|shown word|glossary key]] [[t|Title of a real source]]
   Color code matches the classroom deck code: people, places, dates, vocabulary. */
const STORY = {
  meta: {
    title: 'Surviving the Silk Road',
    year: '1338 CE',
    question: 'To what extent was the Silk Road safe for travelers under Mongol rule?',
    objective: 'SWBAT evaluate how safe the Silk Road was under Mongol rule by judging the credibility of sources and corroborating them.',
    paperPrompt: 'To what extent was the Silk Road safe for travelers under Mongol rule? Write a paragraph with a claim, evidence, and reasoning. Use two pieces of evidence from two different sources. Name each source and who made it.',
    paperPromptPlus: 'Then add a counterclaim and a rebuttal.',
    cohorts: ['Badgers', 'Bears', 'Gators', 'Other']
  },

  skills: {
    F: { name: 'Basic facts', short: 'Facts', ask: 'What does the text or source actually say?' },
    C: { name: 'Credibility', short: 'Credibility', ask: 'Who is speaking, how do they know, and what do they gain?' },
    R: { name: 'Corroboration', short: 'Corroboration', ask: 'Do separate sources agree?' },
    X: { name: 'Contextualization', short: 'Context', ask: 'What else was happening in that time and place?' }
  },

  /* ---------- THE LOTTERY OF BIRTH ---------- */
  lottery: {
    // birth number = sum of the digits of the month and the day
    table: [
      { role: 'laborer',  numbers: [7, 8, 9, 10, 11, 12], label: '7 to 12' },
      { role: 'clerk',    numbers: [5, 6, 13, 14],        label: '5, 6, 13, or 14' },
      { role: 'merchant', numbers: [4, 15, 16, 17],       label: '4, 15, 16, or 17' },
      { role: 'envoy',    numbers: [2, 3, 18, 19, 20],    label: '2, 3, 18, 19, or 20' }
    ]
  },

  roles: {
    laborer: {
      title: 'Camel puller', rank: 4, rankName: 'Fourth rank: southern Chinese',
      story: `Your family came north on a grain boat to find work. You cannot read. You own a blanket, a knife, and a pair of sandals. You know camels better than you know people.`,
      start: `You start with 1 paper note, your pay for loading camels this morning. Master Yusuf pays you 1 more at each new place.`,
      strength: `You understand animals.`,
      weakness: `You cannot read, and you have almost nothing to trade but your work.`,
      silver: 1, wages: true
    },
    clerk: {
      title: "Clerk's apprentice", rank: 3, rankName: 'Third rank: northern Chinese',
      story: `Your father copies tax records in a Mongol office. He taught you to read, write, and count. The top government jobs go to people of higher rank, so you are looking for your chance on the road.`,
      start: `You start with 3 paper notes. Master Yusuf pays you 1 more at each new place.`,
      strength: `You can read and write.`,
      weakness: `You have very little money.`,
      silver: 3, wages: true
    },
    merchant: {
      title: "Merchant's heir", rank: 2, rankName: 'Second rank: Central Asian',
      story: `Your family are Muslim traders from Central Asia. The Mongols trust families like yours with business and taxes. Your mother has given you four [[v|bales|bale]] of silk and one piece of advice: sell them at the end of the road.`,
      start: `You start with 10 paper notes and 4 bales of silk.`,
      strength: `You can pay for safety.`,
      weakness: `Rich travelers pay more, and robbers notice silk.`,
      silver: 10, wages: false, bales: 4
    },
    envoy: {
      title: "Envoy's aide", rank: 1, rankName: 'First rank: Mongol',
      story: `Your father is a Mongol officer. He has sent you west with one of the Great Khan's letter carriers. You carry a [[v|paiza]], a metal pass that orders people to help you.`,
      start: `You start with 6 paper notes and a paiza.`,
      strength: `Inside the khan's lands, [[v|relay stations|relay station]] give you horses, food, and a bed.`,
      weakness: `Your pass is only as strong as the khan who gave it.`,
      silver: 6, wages: false
    }
  },

  intro: {
    world: [
      `The year is [[d|1338 CE]]. In the 1200s, Mongol armies built the largest land [[v|empire]] in history. Now that empire has split into four parts.`,
      `You live in [[l|Khanbaliq]], the capital of Mongol-ruled China. Today the city is called Beijing. The Great [[v|Khan|khan]] who rules here is [[p|Toghon Temür]]. He is about eighteen years old.`,
      `Roads lead west from your city across deserts, mountains, and grasslands. Today we call them the Silk Road. You are about to travel that road from one end to the other. Almost nobody in history has done that.`
    ],
    lottery: [
      `In Mongol-ruled China, the law sorts people into four [[v|ranks|rank]]. Mongols are first. Their allies from Central and West Asia are second. Northern Chinese are third. Southern Chinese are last.`,
      `Your rank changes your taxes, your punishments in court, and the jobs you may hold. You did not choose your rank. Nobody did.`,
      `In this game, your birthday chooses for you.`
    ],
    fair: `This was not fair. It was real.`,
    nuance: `Rank was not the same thing as money. Some Mongols were poor, and some southern Chinese were rich. This game gives each rank one common kind of life.`,
    realOdds: `In real Mongol-ruled China, about 8 of every 10 families were placed in the last rank.`,
    how: [
      `Your birthday decides who you are.`,
      `Read carefully, and check who is talking.`,
      `You will probably die. That is normal. Try again.`
    ]
  },

  /* ---------- PLACES ---------- */
  places: {
    khanbaliq:      { name: 'Khanbaliq',        say: 'kahn-bah-LEEK',        now: 'Beijing, China' },
    ganzhou:        { name: 'Ganzhou',          say: 'gahn-JOH',             now: 'Zhangye, China' },
    shazhou:        { name: 'Shazhou',          say: 'shah-JOH',             now: 'Dunhuang, China' },
    lop:            { name: 'Desert of Lop',    say: 'LAWP',                 now: 'eastern Taklamakan Desert, China' },
    kashgar:        { name: 'Kashgar',          say: 'KASH-gar',             now: 'Kashgar, China' },
    issykkul:       { name: 'Lake Issyk-Kul',   say: 'ISS-ik KOOL',          now: 'Kyrgyzstan' },
    urgench:        { name: 'Urgench',          say: 'oor-GENCH',            now: 'Turkmenistan' },
    sarai:          { name: 'Sarai',            say: 'sah-RYE',              now: 'southern Russia' },
    tana:           { name: 'Tana',             say: 'TAH-nah',              now: 'Azov, Russia' },
    pamir:          { name: 'Pamir Mountains',  say: 'pah-MEER',             now: 'Tajikistan and Afghanistan' },
    balkh:          { name: 'Balkh',            say: 'BAHLK',                now: 'northern Afghanistan' },
    persia:         { name: 'Persia',           say: 'PUR-zhuh',             now: 'Iran' },
    tabriz:         { name: 'Tabriz',           say: 'tah-BREEZ',            now: 'Tabriz, Iran' },
    trebizond:      { name: 'Trebizond',        say: 'TREB-ih-zond',         now: 'Trabzon, Turkey' },
    constantinople: { name: 'Constantinople',   say: 'kon-stan-tih-NO-pul',  now: 'Istanbul, Turkey' }
  },

  /* ---------- GLOSSARY (English, Spanish, Vietnamese). star = use in the exit ticket ---------- */
  glossary: {
    caravan:      { term: 'caravan', def: 'A group of traders and animals that travel together for safety.', es: 'caravana', vi: 'đoàn lữ hành', star: true },
    credible:     { term: 'credible', def: 'Believable. A credible source gives you good reasons to trust it.', es: 'creíble', vi: 'đáng tin cậy', star: true },
    corroborate:  { term: 'corroborate', def: 'To check one source against another. Sources corroborate each other when they agree.', es: 'corroborar', vi: 'chứng thực', star: true },
    merchant:     { term: 'merchant', def: 'A person who buys and sells goods to earn money.', es: 'comerciante', vi: 'thương nhân' },
    khan:         { term: 'khan', def: 'A Mongol ruler.', es: 'kan', vi: 'hãn' },
    empire:       { term: 'empire', def: 'A large area with many peoples under one ruler.', es: 'imperio', vi: 'đế quốc' },
    rank:         { term: 'rank', def: "A person's level in society. A higher rank brings more rights.", es: 'rango', vi: 'thứ bậc' },
    paiza:        { term: 'paiza', def: 'A metal pass from the khan. It orders people to help the traveler who carries it.', es: 'paiza (salvoconducto)', vi: 'thẻ bài thông hành' },
    'relay station': { term: 'relay station', def: "A stop on the khan's road where his riders get fresh horses, food, and a bed.", es: 'posta', vi: 'trạm dịch' },
    'paper money':{ term: 'paper money', def: 'Money printed on paper. It has value only where a ruler makes people accept it.', es: 'papel moneda', vi: 'tiền giấy' },
    bale:         { term: 'bale', def: 'A big bundle of goods, tied up tight for a long trip.', es: 'fardo', vi: 'kiện hàng' },
    inference:    { term: 'inference', def: 'An answer that you work out from evidence, because nobody tells it to you.', es: 'inferencia', vi: 'suy luận' },
    dye:          { term: 'dye', def: 'Something that gives cloth a new color.', es: 'tinte', vi: 'thuốc nhuộm' },
    profit:       { term: 'profit', def: 'The money a trader has left after paying all costs.', es: 'ganancia', vi: 'lợi nhuận' },
    bandit:       { term: 'bandit', def: 'A robber who attacks travelers.', es: 'bandido', vi: 'kẻ cướp' },
    source:       { term: 'source', def: 'Anything that gives information about the past, such as a book, a letter, or an object.', es: 'fuente', vi: 'nguồn sử liệu' },
    motive:       { term: 'motive', def: 'A reason for doing or saying something.', es: 'motivo', vi: 'động cơ' },
    firsthand:    { term: 'firsthand', def: 'Seen or done by the person who is telling you about it.', es: 'de primera mano', vi: 'trực tiếp' },
    felt:         { term: 'felt', def: 'Thick cloth made from pressed wool.', es: 'fieltro', vi: 'nỉ' },
    pestilence:   { term: 'pestilence', def: 'An old word for a deadly sickness that spreads quickly.', es: 'pestilencia', vi: 'dịch bệnh' },
    plague:       { term: 'plague', def: 'A deadly sickness spread by fleas that live on rats and other animals.', es: 'peste', vi: 'bệnh dịch hạch' },
    steppe:       { term: 'steppe', def: 'A huge, flat, grassy land with very few trees.', es: 'estepa', vi: 'thảo nguyên' },
    interpreter:  { term: 'interpreter', def: 'A person who turns words from one language into another, so that people can understand each other.', es: 'intérprete', vi: 'thông dịch viên' },
    contract:     { term: 'contract', def: 'A written promise between people. The law can force people to keep it.', es: 'contrato', vi: 'hợp đồng' },
    toll:         { term: 'toll', def: 'Money paid to use a road, a bridge, or a gate.', es: 'peaje', vi: 'phí qua đường' },
    customs:      { term: 'customs', def: 'The office at a border or a port that taxes goods.', es: 'aduana', vi: 'hải quan' },
    enslaved:     { term: 'enslaved', def: 'Forced to work for another person without freedom or pay. Enslaved people were bought and sold.', es: 'esclavizado', vi: 'bị bắt làm nô lệ' },
    outdated:     { term: 'outdated', def: 'No longer true, because the world has changed.', es: 'desactualizado', vi: 'lỗi thời' },
    claim:        { term: 'claim', def: 'A statement that takes a side and can be argued with evidence.', es: 'afirmación', vi: 'luận điểm' },
    evidence:     { term: 'evidence', def: 'Facts from a source that support a claim.', es: 'evidencia', vi: 'bằng chứng' },
    reasoning:    { term: 'reasoning', def: 'The explanation of how the evidence proves the claim.', es: 'razonamiento', vi: 'lập luận' }
  },

  /* ---------- REAL SOURCES ---------- */
  sources: {
    pegolotti: {
      who: `Francesco Pegolotti, who worked for an Italian trading company`, at: `About 1340 CE`, brief: `He collected reports from merchants. He may never have made the trip.`,
      title: 'The Practice of Commerce', maker: 'Francesco Pegolotti, who worked for the Bardi trading company of Florence, Italy',
      when: 'About 1340 CE', kind: 'A handbook of advice for merchants',
      how: 'Pegolotti gathered reports from merchants who had used the road. The handbook does not say that he made the trip himself.',
      potentials: 'It shows what working merchants believed and planned for around 1340. It gives practical details about costs, interpreters, and dangers.',
      limitations: 'It is secondhand. It was written to help merchants do business, so it may make the road sound easier than it was.',
      link: 'https://medieval.ucdavis.edu/20C/Cathay.html', linkLabel: 'Text in English (UC Davis)'
    },
    polo: {
      who: `Marco Polo, a merchant from Venice`, at: `About 1298 CE`, brief: `He crossed these lands in the 1270s. A writer wrote down his story later.`,
      title: 'The Travels of Marco Polo', maker: 'Marco Polo, a merchant from Venice, who told his story to Rustichello of Pisa, a writer of adventure tales',
      when: 'About 1298 CE, in a prison in Genoa, Italy', kind: 'A travel account',
      how: 'Polo crossed these lands in the 1270s. He described them about twenty-five years later, and another man wrote the words down.',
      potentials: 'Polo says that he made the journey himself. Later explorers confirmed many of his details about the deserts and mountains.',
      limitations: 'A writer of adventure tales shaped the book, many years after the trip. Many readers of his own time did not believe it.',
      link: 'https://www.gutenberg.org/ebooks/10636', linkLabel: 'Full text in English (Project Gutenberg)'
    },
    ma: {
      who: `Ma Duanlin, a Chinese historian`, at: `1317 CE`, brief: `He collected older Chinese reports. He did not cross the desert.`,
      title: 'Wenxian Tongkao', maker: 'Ma Duanlin, a Chinese historian',
      when: 'Finished in 1317 CE', kind: 'An encyclopedia built from older Chinese records',
      how: 'Ma Duanlin collected older Chinese reports. He did not cross the desert himself.',
      potentials: 'It was written in China by a scholar who had no connection to Marco Polo. It shows that Chinese travelers reported the same sounds.',
      limitations: 'It repeats older records, so it is secondhand. It tells us what travelers reported. It cannot tell us what caused the sounds.',
      link: 'https://dsr.nii.ac.jp/toyobunko/VIII-5-B2-9/V-2/page/0029.html.en', linkLabel: 'Passage quoted in English (Digital Silk Road Project)'
    },
    beishi: {
      who: `Li Yanshou, a Chinese court historian`, at: `659 CE`, brief: `He gathered reports about the desert. He did not travel there.`,
      title: 'History of the Northern Dynasties', maker: 'Li Yanshou, a Chinese court historian',
      when: '659 CE', kind: 'An official Chinese history',
      how: 'The historian gathered reports about the western deserts. He did not travel there himself.',
      potentials: 'It records what desert travelers had learned over many years of crossings.',
      limitations: 'It was almost 700 years old in 1338, and it is secondhand. It is still useful here, because camels and deserts had not changed.',
      link: 'https://books.google.com/books/about/The_Golden_Peaches_of_Samarkand.html?id=jqAGIL02BWQC', linkLabel: 'Translated in Schafer, The Golden Peaches of Samarkand (1963)'
    },
    stones: {
      who: `Christian traders who lived near the lake`, at: `1338 and 1339 CE`, brief: `They carved the stones at the time of the deaths.`,
      title: 'Gravestones near Lake Issyk-Kul', maker: 'A community of Christian traders in the Chu Valley, in what is now Kyrgyzstan',
      when: '1338 and 1339 CE', kind: 'Words carved in stone, tested by a DNA study in 2022',
      how: 'People who lived there carved the stones at the time of the deaths.',
      potentials: 'The stones were made on the spot, in the same years. The DNA study corroborates them.',
      limitations: 'The stones do not explain where the sickness came from or how far it spread.',
      link: 'https://doi.org/10.1038/s41586-022-04800-3', linkLabel: 'Spyrou and others, Nature (2022)'
    },
    battuta: {
      who: `Ibn Battuta, a Muslim judge from Morocco`, at: `1355 CE`, brief: `He crossed these lands in the early 1330s and told his story twenty years later.`,
      title: 'The Travels of Ibn Battuta', maker: 'Ibn Battuta, a Muslim judge from Morocco, who told his story to the writer Ibn Juzayy',
      when: '1355 CE', kind: 'A travel account',
      how: 'Ibn Battuta crossed the Black Sea and the steppe in the early 1330s. He described them about twenty years later.',
      potentials: 'He was there himself, only a few years before your journey.',
      limitations: 'He told the story from memory twenty years later, and his writer added to it.',
      link: 'https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/lands-golden-horde-chagatai-1332-1333', linkLabel: 'Summary with quotations (UC Berkeley ORIAS)'
    },
    paiza: {
      title: 'Safe Conduct Pass (Paiza)', maker: 'The government of Mongol-ruled China',
      when: 'Late 1200s CE', kind: 'An iron pass with silver writing, now in the Metropolitan Museum of Art',
      how: 'It is a real object from the time.',
      potentials: 'It proves that the pass system existed and shows the exact words on a pass.',
      limitations: 'One object cannot tell us how often people obeyed it, or what happened where the khan had no power.',
      link: 'https://www.metmuseum.org/art/collection/search/39624', linkLabel: 'The Metropolitan Museum of Art'
    },
    sauma: {
      title: 'The History of Rabban Sauma', maker: 'Rabban Sauma, a Christian monk who was born in Khanbaliq',
      when: 'Late 1200s CE', kind: 'A travel diary, later shortened by another writer',
      how: 'Sauma kept a diary of his own journey, which lasted from the 1270s to 1288.',
      potentials: 'It is a rare account by a traveler who started in China and went west.',
      limitations: 'The diary survives only in a shortened version made by someone else.',
      link: 'https://www.britannica.com/biography/Rabban-bar-Sauma', linkLabel: 'Encyclopaedia Britannica'
    }
  },

  /* ---------- "MEANWHILE" CARDS ---------- */
  meanwhile: {
    mexica: { where: 'Meanwhile, in Mesoamerica', text: `About thirteen years ago, around [[d|1325 CE]], the Mexica people founded [[l|Tenochtitlan]] on an island in Lake Texcoco. In 1338 it is still a small town. One day it will be the capital of the Aztec Empire.` },
    mali:   { where: 'Meanwhile, in West Africa', text: `Fourteen years ago, in [[d|1324 CE]], [[p|Mansa Musa]] of [[l|Mali]] crossed the Sahara with a caravan that carried a fortune in gold. Mali's gold moves by camel across a desert, from one trader to the next. Its road works the same way as yours.` },
    japan:  { where: 'Meanwhile, in Japan', text: `This year, [[d|1338 CE]], the samurai lord [[p|Ashikaga Takauji]] takes the title of shogun. His family will lead Japan's warriors for more than two hundred years.` },
    europe: { where: 'Meanwhile, in Western Europe', text: `England and France went to war in [[d|1337 CE]]. The fighting will go on for so long that people will call it the Hundred Years' War.` }
  },

  /* ---------- TRADE ----------
     Every town sells silk, and the price rises toward the west. Two traders in each town offer one load each
     for the next stop: one load is wanted there, and the other is already cheap there. Something in the same
     town shows which is which, but the traveler has to infer it. A rare root can turn silk purple.
     The goods and the directions they moved are real (see notes.js). The people, prices, and scenes are made for the game. */
  trade: {
    wage: 1,
    silk: { s1: 1, s2: 2, s3: 3, kashgar: 4, n2: 6, p2: 6, n3: 8, p3: 8 },
    at: { relay: 'kashgar', fork: 'kashgar' },
    cap: 12,
    end: { plain: 10, purple: 25, dye: 4 },
    dye: { at: 's3', cost: 2, offerAt: 'kashgar', offer: 6, dyers: ['n2', 'p2'] },
    text: {
      board: `>The silk merchant's board shows a [[v|bale]] of silk and a number.`,
      first: `Look around this market before you buy. Something here shows what the next stop needs.`,
      one: `You can carry one side load at a time. It is sold for you at the next stop.`,
      full: `Yusuf's spare camels have room for 12 bales from each traveler, and yours are all loaded.`,
      poor: `You do not have enough money for that.`,
      seen: `You have now seen the price of silk in more than one city. Your journal keeps the list.`,
      wage: `Yusuf pays you for this part of the road.`,
      palace: `A buyer from the emperor's palace takes your purple silk. In this city, purple is the color of the emperor's family, so he pays far more than any market would.`,
      endPlain: `Silk that cost 1 in Khanbaliq sells for 10 here. Every trader on the road added to the price.`,
      endDye: `A cloth dyer in the city buys your purple root.`,
      relayEnd: `You sell what you carry at Kashgar prices before you turn for home.`,
      robbed: `The stranger took your goods along with your silver.`
    },
    purple: {
      seller: `A root digger`,
      pitch: [`This is purple root. Dyers soak it to turn silk purple.`, `In the far west, only emperors and their families may wear purple.`],
      got: `>You tuck the bundle of purple root into your bag.`,
      buyer: `A cloth merchant`,
      offer: [`Is that purple root in your bag? I will give you 6 for it, right now.`],
      buyerIdle: [`I buy dyes of every color. Bring me something rare.`],
      sold: `>The cloth merchant counts out 6 and hurries away with your root. He looks very pleased.`,
      dyer: `A master dyer`,
      dyerIdle: [`I dye silk and wool. For purple I need a rare root from China, and almost nobody brings it now.`],
      dyerAsk: [`Purple root! I have not seen any in a year.`, `Give it to me, and I will dye every bale of silk you carry. I will keep the rest of the root as my pay.`],
      dyerNoSilk: [`Purple root! I have not seen any in a year.`, `Bring me silk, and I will dye it for you.`],
      dyed: `>The dyer soaks the root and dips your silk again and again. It comes out a deep purple.`,
      after: `You carry purple silk now. Think about who is allowed to wear purple.`,
      dyerDone: [`Your silk took the purple well. Keep it dry, and carry it with care.`],
      call: `>A cloth merchant waves at you from across the market. He is pointing at the purple root in your bag.`,
      market: `A market pays the same for purple silk as for plain silk.`
    },
    deals: {
      s1: { to: ['s2'], next: 'Ganzhou', cost: 1, pay: 3, scrap: 0, good: 'a',
        a: { name: 'brick tea', load: 'A load of brick tea', seller: 'A tea seller', pitch: `Brick tea, pressed as hard as wood! It keeps for years on the road.` },
        b: { name: 'rhubarb root', load: 'A load of rhubarb root', seller: 'A root seller', pitch: `Dried rhubarb root, the best medicine under heaven! Doctors in far lands pay gold for it.` },
        clueName: 'A driver from the west',
        clue: [`>A driver unloads camels that came in from Ganzhou this morning. Every sack is full of dried rhubarb root.`, `Out there, the horse herders drink tea all day. But no tea bush grows in that dry country.`],
        win: `>Herders crowd around your brick tea in Ganzhou. No tea grows in this dry country, so they pay well.`,
        lose: `>Nobody in Ganzhou wants your rhubarb root. It grows wild in the hills here, and every stall has a heap of it.`,
        why: `The clue was the driver from the west. His camels carried rhubarb out of Ganzhou, so rhubarb is cheap there. Tea is what the people there lack.` },
      s2: { to: ['s3'], next: 'Shazhou', cost: 2, pay: 5, scrap: 0, good: 'b',
        a: { name: 'fresh melons', load: 'A basket of fresh melons', seller: 'A melon seller', pitch: `Sweet melons, picked at dawn! Nothing tastes better on a hot road.` },
        b: { name: 'incense', load: 'A bundle of incense', seller: 'An incense seller', pitch: `Incense sticks, rolled by hand! One bundle burns for a month of prayers.` },
        clueName: 'A pilgrim',
        clue: [`I am walking to the cave temples near Shazhou. Hundreds of us go there to pray each summer.`, `The old name for that country means "the land of melons." I will eat well when I get there.`],
        win: `>Pilgrims at Shazhou buy every stick of your incense. They burn it in the cave temples outside the city.`,
        lose: `>Your melons went soft in the heat. Shazhou grows its own melons, and they are famous. Nobody buys yours.`,
        why: `The clue was the pilgrim. Many people pray at the caves near Shazhou, so they need incense. Melons already grow there.` },
      s3: { to: ['s4'], next: 'the desert', cost: 2, pay: 5, scrap: 0, good: 'a',
        a: { name: 'spare water skins', load: 'A stack of spare water skins', seller: 'A leather worker', pitch: `Spare water skins, sewn tight and rubbed with fat! Not one of them leaks.` },
        b: { name: 'salt', load: 'A load of salt blocks', seller: 'A salt seller', pitch: `Blocks of clean white salt! Everyone needs salt, and salt never spoils.` },
        clueName: 'A desert scout',
        clue: [`>A scout rests his camel. Its feet are cut, and white dust is caked on its legs.`, `The ground out there is hard white salt for days. The wells are far apart, and some are bitter.`],
        win: `>Deep in the desert, a caravan coming the other way has split its water skins. Its leader pays well for your spare ones.`,
        lose: `>The ground here is a crust of salt as far as you can see. Nobody in this desert will pay for salt.`,
        why: `The clue was the scout's camel. White salt was caked on its legs, so the desert is full of salt. Water is what the desert lacks.` },
      kashgar: { to: ['n1', 'p1'], next: 'the mountains', cost: 3, pay: 7, scrap: 1, good: 'b',
        a: { name: 'felt', load: 'A roll of thick felt', seller: 'A felt seller', pitch: `Thick felt, as warm as a stove! You will want it in the high passes.` },
        b: { name: 'cotton cloth', load: 'A bundle of cotton cloth', seller: 'A cotton weaver', pitch: `Cotton cloth from the fields of Kashgar! It is light, cool, and easy to wash.` },
        clueName: 'A herder from the mountains',
        clue: [`>A herder leads a yak down from the mountains. Rolls of felt that his family made are tied on its back.`, `We make felt from our own sheep. Nothing but grass grows up there. I came down to buy cloth for shirts.`],
        win: `>Herders in the mountains trade eagerly for your cotton cloth. Nothing but grass grows this high, so cloth has to come from below.`,
        lose: `>The herders smile at your felt. Every family up here makes its own from the wool of its sheep. One of them gives you 1 for it.`,
        why: `The clue was the herder with the yak. He carried felt down to sell and came to buy cloth. Felt is cheap in the mountains, and cotton is wanted.` },
      n2: { to: ['n3'], next: 'Tana', cost: 3, pay: 8, scrap: 1, good: 'a',
        a: { name: 'pepper', load: 'A bag of black pepper', seller: 'A spice seller', pitch: `Black pepper from India! A small bag is worth more than a big sack of grain.` },
        b: { name: 'dried fish', load: 'A load of dried fish', seller: 'A fish seller', pitch: `Dried fish from the great river! It feeds a traveler for weeks.` },
        clueName: 'A merchant back from Tana',
        clue: [`>A merchant from Venice warms his hands by a fire. He has just come from Tana, the port at the end of this road.`, `The river at Tana is thick with fish. But our ships wait there half empty, and every captain asks for pepper.`],
        win: `>Italian merchants at Tana buy your pepper at once. Their ships carry it home to Venice and Genoa.`,
        lose: `>Tana is a fishing town. Boats bring in great fish every day, and barrels of salt fish stand on every dock. You get 1 for yours.`,
        why: `The clue was the merchant from Venice. Tana has plenty of fish, so fish is cheap there. The ships there want pepper.` },
      n3: { to: ['end'], next: 'Constantinople', cost: 4, pay: 10, scrap: 1, good: 'b',
        a: { name: 'Greek wine', load: 'A barrel of Greek wine', seller: 'A wine seller', pitch: `Sweet Greek wine by the barrel! Every rich table wants it.` },
        b: { name: 'wheat', load: 'A load of wheat', seller: 'A grain seller', pitch: `Good wheat from the fields along the river! One sack makes bread for a month.` },
        clueName: 'Sailors at work',
        clue: [`>Sailors roll wine barrels off a ship from Constantinople. Then they fill the same ship with sacks of wheat.`, `The great city has more people than its fields can feed.`],
        win: `>Bakers in Constantinople buy your wheat before it leaves the dock. The great city eats more grain than its own land can grow.`,
        lose: `>Greek wine comes from the lands around Constantinople. It is cheap here, and you get 1 for your barrel.`,
        why: `The clue was the ship. It brought wine from Constantinople and took wheat back. Wine is cheap in the city, and wheat is wanted.` },
      p2: { to: ['p3'], next: 'Trebizond', cost: 3, pay: 8, scrap: 1, good: 'b',
        a: { name: 'hazelnuts', load: 'A sack of hazelnuts', seller: 'A nut seller', pitch: `Hazelnuts from the green coast in the north! You will not find these in the desert.` },
        b: { name: 'pepper', load: 'A bag of black pepper', seller: 'A spice seller', pitch: `Black pepper from India! It came by ship to the gulf and by camel to this market.` },
        clueName: 'A mule driver from Trebizond',
        clue: [`>A mule driver has just come from Trebizond, the port at the end of this road. His mules carry sacks of hazelnuts.`, `Hazelnut trees cover the hills behind my city. My mules will not go home empty. I am loading pepper.`],
        win: `>Merchants from Genoa buy your pepper on the dock at Trebizond. Spices from India reach their ships through this port.`,
        lose: `>Hazelnut trees cover the hills around Trebizond. Sacks of nuts stand on every corner, and you get 1 for yours.`,
        why: `The clue was the mule driver. He carried hazelnuts out of Trebizond and took pepper back. Nuts are cheap there, and pepper is wanted.` },
      p3: { to: ['end'], next: 'Constantinople', cost: 4, pay: 10, scrap: 1, good: 'a',
        a: { name: 'hazelnuts', load: 'A sack of hazelnuts', seller: 'A nut farmer', pitch: `Fresh hazelnuts from the hills above the city! They keep for a year in the shell.` },
        b: { name: 'wool cloth', load: 'A bolt of wool cloth from Italy', seller: 'A cloth seller', pitch: `Fine wool cloth from Italy! Feel how soft it is.` },
        clueName: 'Sailors from Genoa',
        clue: [`>A ship from Genoa has just come in. It stopped at Constantinople on the way here.`, `>Sailors carry wool cloth off the ship. Then they carry sacks of hazelnuts on board for the trip back.`],
        win: `>Cooks in Constantinople buy your hazelnuts at once. The nuts of Trebizond are famous in the great city.`,
        lose: `>Ships from Italy reach Constantinople before they reach Trebizond. Wool cloth is cheaper here than where you bought it. You get 1.`,
        why: `The clue was the ship from Genoa. It carried wool cloth to Trebizond and took hazelnuts away. Cloth is cheap in the west, and the nuts are wanted.` }
    }
  },

  /* ---------- THE ROAD ----------
     What a traveler hears before a decision lives in world-data.js (people, claims, answers).
     This file keeps the decision itself: the choices, what happens, and the feedback in CER form.
     cer = the strongest claim, evidence, and reasoning. miss = one line for each weaker choice. */
  start: 's1',
  scenes: {

    /* 1 */
    s1: {
      type: 'decision', place: 'khanbaliq', date: 'March 1338 CE', title: 'The Slow Caravan', skill: 'C',
      sources: [{ id: 'pegolotti', says: `Even on the most dangerous part of the road, a company of about sixty men travels as safely as people at home.` }],
      prompt: 'Which way do you travel?',
      choices: [
        { id: 'a', kind: 'best', text: `I join Yusuf's slow caravan.`, next: 's2',
          result: [`You walk beside the camels for weeks. At night, sixty people share the watch. Twice, riders count your campfires and turn away.`],
          roleResult: { envoy: `Your paiza gets you a bed at the khan's relay stations.` } },
        { id: 'b', kind: 'death', fate: 'bandits', text: `I ride ahead with Jamal and his friends, because speed is safer than numbers.` },
        { id: 'c', kind: 'death', fate: 'alone', text: `I travel alone, because robbers will not notice one quiet traveler.` }
      ],
      cer: {
        c: `Yusuf's caravan was the safe way.`,
        e: `Yusuf has walked this road nine times. A real handbook gives the same number, sixty.`,
        r: `Someone who has done it, backed by a separate source, is credible.`
      },
      miss: {
        b: `Jamal offered speed. He had never made the trip, and he gave no evidence that a small group was safe.`,
        c: `No source told you that one traveler was safe. You acted on no evidence at all.`
      },
      real: { text: `Travelers really did join big caravans for safety. A handbook for Italian merchants gives the number sixty.`, source: 'pegolotti' }
    },

    /* 2 */
    s2: {
      type: 'decision', place: 'ganzhou', date: 'May 1338 CE', title: 'Paper and Silver', skill: 'X',
      sources: [{ id: 'pegolotti', says: `The ruler of China takes the silver of foreign merchants and gives them stamped paper money. All the people of that country must accept it.` }],
      prompt: 'What do you do with your paper notes?',
      choices: [
        { id: 'a', kind: 'best', text: `I change my paper notes into silver before I leave China.`, next: 'cp1', effects: { flag: 'silverCoin' },
          result: [`Three weeks later, past the last guard post, a woman selling bread laughs at another traveler's paper note. She takes your silver without a word.`] },
        { id: 'b', kind: 'setback', text: `I keep my paper notes, because the Great Khan's seal makes them good everywhere.`, next: 'cp1', effects: { setSilver: 0 },
          result: [`Paper is light, and you feel clever for three weeks. Past the last guard post, a woman selling bread laughs at your note. You have no money.`] },
        { id: 'c', kind: 'setback', text: `I hide my paper notes in my boot, so that no border guard can tax them.`, next: 'cp1', effects: { setSilver: 0 },
          result: [`No guard finds your notes. That was never the danger. Past the border, nobody has to accept the khan's paper. You have no money.`] }
      ],
      cer: {
        c: `Paper money had to become silver before the border.`,
        e: `Yusuf saw paper money fail in Tabriz. The handbook says that the people of "that country" must accept it.`,
        r: `A ruler's paper has value only where that ruler has power.`
      },
      miss: {
        b: `Jamal's claim was old news. By 1338 the Mongol Empire had split into four parts, and the Great Khan's seal stopped at his border.`,
        c: `The cobbler solved the wrong problem. The danger was never a tax. Nobody outside China had to accept the paper.`
      },
      real: { text: `Paper money was real, and it amazed foreign visitors. In 1294, the Mongol ruler of Persia tried it in Tabriz. The markets closed within three days.`, source: 'pegolotti' }
    },

    /* stop 1 */
    cp1: {
      type: 'checkpoint', place: 'shazhou', date: 'June 1338 CE', title: 'The Last City', stop: 1, leg: 'Khanbaliq to Shazhou',
      text: [`In [[d|June 1338 CE]], the caravan reaches [[l|Shazhou]], the last city before the great desert. You rest for a week.`],
      meanwhile: 'mexica', next: 's3'
    },

    /* 3 */
    s3: {
      type: 'decision', place: 'shazhou', date: 'June 1338 CE', title: 'Three Voices at the Edge of the Desert', skill: 'C',
      sources: [{ id: 'polo', says: `This desert takes a month to cross. Travelers load food for a month. Water is found in about 28 places, and in a few places it is bitter.` }],
      prompt: 'Whose advice do you follow?',
      choices: [
        { id: 'a', kind: 'best', text: `I follow Qutlugh and load supplies for thirty days.`, next: 's4', cost: { default: 1 },
          result: [`You pay one piece of silver for food and waterskins. On the first evening in the desert, a well waits exactly where Qutlugh said.`],
          resultWork: [`You have no silver, so you carry water for others to earn your food. The work wears you down. A well waits exactly where Qutlugh said.`] },
        { id: 'b', kind: 'death', fate: 'thirst', text: `I follow the stranger, because a ten-day crossing needs far less water than a thirty-day crossing.` },
        { id: 'c', kind: 'setback', text: `I wait a month at the inn, because the innkeeper lives here and must know the desert best.`, next: 's4', effects: { payOrHeart: 2 },
          result: [`You wait a month. The innkeeper's bill eats your silver, and the desert is no cooler. Then you enter it on the main track.`],
          resultWork: [`You wait a month and scrub pots to pay your bill. The desert is no cooler. You enter it on the main track, already tired.`] }
      ],
      cer: {
        c: `Qutlugh was the credible one.`,
        e: `She crossed four days ago, and she gains nothing. A real account gives the same thirty days.`,
        r: `A source is credible when it knows firsthand, gains nothing, and matches another source.`
      },
      miss: {
        b: `The stranger wanted your silver first, and nobody could check his story.`,
        c: `Living near a place is not the same as knowing it. The innkeeper had never crossed, and he earned money while you waited.`
      },
      real: { text: `The Desert of Lop was real. Marco Polo reported that the crossing took a month and that water was found about once a day.`, source: 'polo' }
    },

    /* 4 */
    s4: {
      type: 'decision', place: 'lop', date: 'July 1338 CE', title: 'A Voice in the Dark', skill: 'R',
      sources: [
        { id: 'polo', says: `Travelers who fall behind at night hear voices that sound like their friends. The voices lead them off the road, and many have died. So travelers hang bells on their animals.` },
        { id: 'ma', says: `On the desert road, travelers hear sounds like singing and wailing. People who leave the track to look for the sounds have often been lost.` }
      ],
      prompt: 'What do you do?',
      choices: [
        { id: 'a', kind: 'best', text: `I follow the sound of the bells.`, next: 'cpd',
          result: [`You walk toward the bells. The voice calls three more times. Then you see the last camel, and Yusuf counting heads. He never called you.`] },
        { id: 'b', kind: 'death', fate: 'lost', text: `I follow the voice, because it knows my name and sounds like Yusuf.` },
        { id: 'c', kind: 'setback', text: `I sit down and wait for daylight, because walking in the dark is too dangerous.`, next: 'cpd', effects: { hearts: -1 },
          result: [`You sit alone until sunrise. Two riders find you after half a day without water in the July heat. You live, but it costs you.`] }
      ],
      cer: {
        c: `The bells were the sound to trust.`,
        e: `A source from Venice and a source from China both report voices that lead travelers off the road.`,
        r: `Sources that have no connection and still agree corroborate each other.`
      },
      miss: {
        b: `Nobody stood behind the dune, and nothing else agreed with the voice. Three sources pointed to the bells.`,
        c: `Waiting felt careful, but it ignored the evidence. Yusuf's rule and two real sources all pointed to the bells.`
      },
      real: { text: `Marco Polo and the historian Ma Duanlin both wrote about voices in this desert. Today, scientists know that some dunes hum and boom when the sand slides.`, source: 'polo', source2: 'ma' }
    },

    /* stop 2: a save point in the desert, with no rest */
    cpd: {
      type: 'checkpoint', rest: false, place: 'lop', date: 'July 1338 CE', title: 'A Well in the Desert', stop: 2, leg: 'Shazhou into the desert',
      text: [`At dawn, the caravan stops at a well deep in the [[l|Desert of Lop]]. Half of the crossing is behind you.`],
      next: 's5'
    },

    /* 5 */
    s5: {
      type: 'decision', place: 'lop', date: 'July 1338 CE', title: 'The Old Camels', skill: 'F',
      sources: [{ id: 'beishi', says: `Only the old camels know when the hot wind is coming. They snarl and bury their mouths in the sand. Then the men cover their own faces with felt.` }],
      prompt: 'What do you do?',
      choices: [
        { id: 'a', kind: 'best', text: `I wrap my face in felt and crouch beside the old camels.`, next: 'cp2',
          result: [`You wrap [[v|felt]] around your face and press against a camel. A wall of burning wind and sand hits the camp. Then it passes.`] },
        { id: 'b', kind: 'death', fate: 'wind', text: `I ride on with Jamal, because the sky is clear and the caravan is losing time.` },
        { id: 'c', kind: 'setback', text: `I climb the nearest dune to look for a storm before I decide.`, next: 'cp2', effects: { hearts: -1 },
          result: [`From the top of the dune, you see a brown wall racing toward you. The wind throws you down the slope. You crawl back, coughing.`] }
      ],
      cer: {
        c: `The old camels were warning of a hot wind.`,
        e: `A history from 659 CE says that old camels bury their mouths in the sand before the wind.`,
        r: `A detail in a source that matches what you see is strong evidence.`
      },
      miss: {
        b: `Jamal trusted a clear sky. He had never crossed a desert, and the source says that the old camels know first.`,
        c: `The source had already explained the sign. The top of a dune was the worst place to stand.`
      },
      real: { text: `This warning is real. A Chinese history from 659 CE says that only the old camels knew when the hot wind was coming.`, source: 'beishi' }
    },

    /* stop 3: Kashgar, the relay choice, and the fork */
    cp2: {
      type: 'checkpoint', place: 'kashgar', date: 'September 1338 CE', title: 'The Crossroads', stop: 3, leg: 'The desert to Kashgar',
      text: [`In [[d|September 1338 CE]], you walk out of the desert into [[l|Kashgar]], a market city full of fruit, wool, and travelers. Almost half of the road is behind you.`],
      meanwhile: 'mali', next: 'relay', resume: 'fork'
    },

    relay: {
      type: 'relay', place: 'kashgar', date: 'September 1338 CE', title: 'What Real Traders Did',
      text: [
        `In Kashgar, many merchants in your caravan sell their goods and turn for home. Most goods cross Asia this way. One trader carries them a few hundred miles and sells them to the next trader.`,
        `Yusuf is one of the few who go on. "You may come with me, or you may stop here, as sensible people do," he says.`
      ],
      stopText: `I stop here and go home, as most real traders did.`,
      goText: `I go on to Constantinople with Yusuf.`,
      next: 'fork'
    },

    fork: {
      type: 'fork', place: 'kashgar', date: 'September 1338 CE', title: 'Two Roads West',
      text: [`Two roads lead west from [[l|Kashgar]]. Yusuf has friends on both, and he lets the travelers choose.`],
      roads: [
        { id: 'N', name: 'The north road', next: 'n1', color: 'north',
          text: `The north road crosses high mountains to [[l|Lake Issyk-Kul]]. Then it crosses the cold [[v|steppe]] of the Golden Horde, where a strong khan named [[p|Özbeg]] rules. Travelers whisper about a sickness near the lake.` },
        { id: 'S', name: 'The south road', next: 'p1', color: 'south',
          text: `The south road climbs the [[l|Pamir Mountains]]. Then it crosses [[l|Persia]]. The khan of Persia died three years ago, and his generals are fighting over the land.` }
      ]
    },

    /* ---------- NORTH ---------- */
    n1: {
      type: 'decision', place: 'issykkul', date: 'October 1338 CE', title: 'The Village by the Lake', skill: 'R',
      sources: [{ id: 'stones', says: `Many gravestones near this lake carry the years 1338 and 1339. Some of them say that the person died of pestilence.` }],
      prompt: 'Where do you sleep tonight?',
      choices: [
        { id: 'a', kind: 'best', text: `I camp outside the village and leave at sunrise.`, next: 'cp3n',
          result: [`You sleep on the cold ground, far from the houses. At sunrise the caravan moves on. Behind you, a church bell rings for another burial.`] },
        { id: 'b', kind: 'death', fate: 'plague', text: `I stay the week at the inn, because the innkeeper lives here and has seen no sickness.` },
        { id: 'c', kind: 'setback', text: `I stay one night at the inn, because one night is a fair middle between the two stories.`, next: 'cp3n', effects: { hearts: -1 },
          result: [`The inn is warm and crowded. Three days later, you burn with fever. Yusuf ties you onto a camel. You are one of the lucky ones.`] }
      ],
      cer: {
        c: `The village was not safe.`,
        e: `The carver and the mother never met, and both described many deaths. Real gravestones agree.`,
        r: `Two witnesses who gain nothing outweigh one who earns money if you stay.`
      },
      miss: {
        b: `Only the innkeeper said the village was safe, and only he earned money if you stayed.`,
        c: `A middle choice is wise only when both sides are equally credible. Here it gave the weaker source half of your trust.`
      },
      real: { text: `Near Lake Issyk-Kul, many gravestones carry the dates 1338 and 1339. In 2022, scientists found [[v|plague]] DNA in teeth from those graves. They concluded that the Black Death began in this region.`, source: 'stones' }
    },

    cp3n: {
      type: 'checkpoint', place: 'urgench', date: 'December 1338 CE', title: 'The Winter Market', stop: 4, leg: 'Kashgar to Urgench',
      text: [`In [[d|December 1338 CE]], you reach [[l|Urgench]], a rich trading city south of the Aral Sea. Its market sells silk, furs, and silver.`],
      meanwhile: 'japan', next: 'n2'
    },

    n2: {
      type: 'decision', place: 'urgench', date: 'December 1338 CE', title: 'Three Fur Coats', skill: 'X',
      sources: [{ id: 'battuta', says: `Ibn Battuta crossed this steppe in winter. He wore three fur coats and three layers of boots. The water he washed with froze in his beard.` }],
      prompt: 'How do you get ready for the steppe?',
      choices: [
        { id: 'a', kind: 'best', text: `I get furs and felt boots before the wagons leave.`, next: 'n3', cost: { default: 2, envoy: 0 },
          result: [`You pay two pieces of silver for a sheepskin coat, a fur hat, and felt boots. On the steppe, your breath freezes. You keep all of your fingers.`],
          resultWork: [`You scrape sheepskins for a week to earn an old coat and boots. The work wears you down. On the steppe, you keep all of your fingers.`],
          roleResult: { envoy: `You show your paiza at the khan's relay station. The station master hands you a fur coat, a hat, and felt boots.` },
          resultFree: [`On the steppe, your breath freezes on your collar. You are cold for five weeks, but you keep all of your fingers.`] },
        { id: 'b', kind: 'death', fate: 'frozen', text: `I keep my wool cloak, because the merchant has thirty years of winter travel behind him.` },
        { id: 'c', kind: 'setback', text: `I stay in Urgench until spring, because no journey is worth freezing for.`, next: 'n3', effects: { payOrHeart: 3 },
          result: [`You wait four months for the thaw. Food and a bed cost three pieces of silver. In spring you hurry to catch up with Yusuf.`],
          resultWork: [`You wait four months and haul firewood all winter to pay for your bed. In spring you hurry to catch up with Yusuf.`] }
      ],
      cer: {
        c: `The winter steppe needed furs.`,
        e: `The driver was born on the steppe. Ibn Battuta crossed it in three fur coats.`,
        r: `A source is credible only about the places that it really knows.`
      },
      miss: {
        b: `The merchant had thirty years of experience, but none of it was on the steppe.`,
        c: `Waiting kept you alive, but it cost a whole season. The sources told you exactly what the steppe required.`
      },
      real: { text: `The cold was real. Ibn Battuta crossed this steppe in winter in the early 1330s. He traveled by wagon, as the people of the steppe did.`, source: 'battuta' }
    },

    n3: {
      type: 'decision', place: 'tana', date: 'April 1339 CE', title: 'The Friendly Captain', skill: 'C',
      sources: [{ id: 'battuta', says: `Ibn Battuta waited more than a month for good weather before he crossed the Black Sea. A storm still came close to sinking his ship.` }],
      prompt: 'How do you cross the Black Sea?',
      choices: [
        { id: 'a', kind: 'best', text: `I take the ship from Venice and have the interpreter explain the terms.`, next: 'end', cost: { default: 3, merchant: 4 },
          result: [`The interpreter reads you every line. You pay and wait nine days for a calm sky. On the sixth morning at sea, a huge city rises out of the mist.`],
          resultWork: [`You have too little silver, so you make an honest deal to work as a deckhand. On the sixth morning at sea, a huge city rises out of the mist.`] },
        { id: 'b', kind: 'death', fate: 'enslaved', text: `I put my mark on the smiling captain's contract, because free passage saves all of my silver.` },
        { id: 'c', kind: 'death', fate: 'wreck', text: `I pay for the small boat, because it leaves tonight and costs the least.` }
      ],
      cer: {
        c: `The ship from Venice was the one to trust.`,
        e: `The partner has used that captain for ten years, and the price is posted.`,
        r: `Honest offers can be checked. The smiling captain hid his contract.`
      },
      miss: {
        b: `The smiling captain would not let the interpreter read his contract. An offer that cannot be checked is not credible.`,
        c: `The boat owner was paid before sailing, and every other captain was waiting for calm weather.`
      },
      real: { text: `Storms on the Black Sea were a real danger. Ibn Battuta waited more than a month for good weather, and a storm still came close to sinking his ship.`, source: 'battuta' }
    },

    /* ---------- SOUTH ---------- */
    p1: {
      type: 'decision', place: 'pamir', date: 'October 1338 CE', title: 'The Roof of the World', skill: 'F',
      sources: [{ id: 'polo', says: `Crossing the Pamir takes twelve days. There are no houses, so travelers must carry everything they need. Fire burns weakly there, and it does not cook food well.` }],
      prompt: 'How do you cross the Pamirs?',
      choices: [
        { id: 'a', kind: 'best', text: `I hire the yaks, climb slowly, and carry dried food.`, next: 'cp3s', cost: { default: 2 },
          result: [`You pay two pieces of silver. For twelve days you climb a little, rest, and climb again. The fire is too weak to cook, so you eat dried meat.`],
          resultWork: [`You carry loads for the guides to pay your way. The thin air makes it twice as hard. For twelve days you climb a little, rest, and climb again.`] },
        { id: 'b', kind: 'death', fate: 'altitude', text: `I cross in four hard days with Daoud, because deep snow is the greatest danger on a mountain.` },
        { id: 'c', kind: 'setback', text: `I climb slowly but carry little food, because I can buy more in the villages on top.`, next: 'cp3s', effects: { hearts: -1, silver: -1 },
          result: [`There are no villages on top. By the sixth day, your food is gone. The guides sell you dried meat at a terrible price.`] }
      ],
      cer: {
        c: `The guide's slow plan was right.`,
        e: `Marco Polo's account gives twelve days, no houses, and weak fire. Every detail matches the guide.`,
        r: `A [[v|motive]] is a reason to check a source. It is not proof that the source is wrong.`
      },
      miss: {
        b: `Daoud had never crossed these mountains, and no detail in the source matched his plan.`,
        c: `You took half of the source's advice. It also said that nobody lives on the Pamir.`
      },
      real: { text: `Marco Polo was right about the fire, but he blamed the cold. The real cause is thin air, which also makes people sick when they climb too fast.`, source: 'polo' }
    },

    cp3s: {
      type: 'checkpoint', place: 'balkh', date: 'November 1338 CE', title: 'The Broken City', stop: 4, leg: 'Kashgar to Balkh',
      text: [`In [[d|November 1338 CE]], you come down from the mountains to [[l|Balkh]]. Mongol armies destroyed this great city more than a hundred years ago, and much of it still lies in ruins.`],
      meanwhile: 'japan', next: 'p2'
    },

    p2: {
      type: 'decision', place: 'persia', date: 'January 1339 CE', title: 'The Old Notice', skill: 'X',
      sources: [{ id: 'pegolotti', says: `When a ruler dies, the roads are not safe until a new ruler is named. In the time between, foreign travelers are sometimes robbed.` }],
      prompt: 'How do you travel to Tabriz?',
      choices: [
        { id: 'a', kind: 'best', text: `I pay to join the armed caravan.`, next: 'p3', cost: { default: 2, merchant: 3 },
          result: [`You travel with two hundred people and forty guards. Twice, riders count the guards and ride away. In three weeks, you see the walls of Tabriz.`],
          resultWork: [`You work as a camel hand at the back of the armed caravan. Twice, riders count the guards and ride away. In three weeks, you see the walls of Tabriz.`] },
        { id: 'b', kind: 'death', fate: 'raiders', text: `I travel on at once, because the notice says that the khan's soldiers guard the road.` },
        { id: 'c', kind: 'setback', notRoles: ['envoy'], text: `I buy a travel pass with the old khan's seal from the toll keeper.`, next: 'p3', effects: { silver: -2, hearts: -1 },
          result: [`At the first river, a general's soldiers laugh at the dead khan's seal. They take your pass, your food, and your coat. Yusuf finds you a place in the armed caravan.`] },
        { id: 'd', kind: 'setback', roles: ['envoy'], text: `I show my paiza to the nearest general and order him to give me guards.`, next: 'p3', effects: { setSilver: 0, hearts: -1, flag: 'paizaLost' },
          result: [`The general turns your paiza over. "This is the order of a khan in China," he says. "I do not see him here." His men keep it and empty your purse.`] }
      ],
      cer: {
        c: `The road to Tabriz was not safe in 1339.`,
        e: `The notice is from 1333, and the khan died in 1335. A family saw fighting three days ago.`,
        r: `A source can be true for its own time and [[v|outdated]] in yours.`
      },
      miss: {
        b: `The notice was six years old, and the khan who signed it was dead.`,
        c: `The pass had the same problem as the notice. A dead khan's seal has no power.`,
        d: `Your pass worked where a strong khan stood behind it. Here, no khan did.`
      },
      real: { text: `Persia really was this dangerous. The Mongol ruler Abu Sa'id died in 1335 without an heir, and his kingdom broke into pieces that fought each other for years.`, source: 'pegolotti' }
    },

    p3: {
      type: 'decision', place: 'trebizond', date: 'March 1339 CE', title: 'The Helpful Stranger', skill: 'R',
      sources: [{ id: 'pegolotti', says: `Hire an interpreter, and do not try to save money by choosing a bad one. A good interpreter saves you more than he costs.` }],
      prompt: 'Whom do you trust at the port?',
      choices: [
        { id: 'a', kind: 'best', text: `I hire Kosmas, the interpreter that two different people named.`, next: 'end', cost: { default: 2 },
          result: [`Kosmas listens to the officer. "He wants the harbor tax. Nothing has to stay overnight," he says. Five days later, a huge city rises out of the mist.`],
          resultWork: [`You carry letters for Kosmas for three days, and he finds you a place as a deckhand. Five days later, a huge city rises out of the mist.`] },
        { id: 'b', kind: 'setback', text: `I let the stranger translate, because free help saves my silver.`, next: 'end', effects: { setSilver: 0, flag: 'robbed', loseGoods: true },
          result: [`You leave your bags with the stranger for the night. In the morning he is gone, and so is everything you own. Yusuf pays for your ship.`] },
        { id: 'c', kind: 'death', fate: 'wreck', text: `I go with the man in the doorway, because skipping the tax saves time and silver.` }
      ],
      cer: {
        c: `Kosmas was the interpreter to trust.`,
        e: `A merchant from Persia and a captain from Genoa both named Kosmas. They had never met.`,
        r: `People who do not know each other and still agree corroborate each other.`
      },
      miss: {
        b: `Free help is not always help. The stranger was the only source for his story, and he would be holding your bags.`,
        c: `Nobody spoke for the man in the doorway, and his overloaded boat left in the dark.`
      },
      real: { text: `Merchants really did depend on interpreters. When Marco Polo's family came home through Trebizond in the 1290s, they were robbed of most of what they had earned.`, source: 'pegolotti', source2: 'polo' }
    },

    /* ---------- THE END OF THE ROAD ---------- */
    end: {
      type: 'ending', place: 'constantinople', date: 'Spring 1339 CE', title: 'Constantinople',
      picture: `This picture was made for the game. In [[d|1339 CE]], Hagia Sophia was a church. Its four tall towers were added after [[d|1453 CE]], so the picture leaves them out.`,
      text: [
        `You have reached [[l|Constantinople]]. The great dome of Hagia Sophia rises over the harbor.`,
        `You left Khanbaliq more than a year ago. Yusuf puts a hand on your shoulder. "Ten times now," he says. "You, only once. That is still more than almost anyone alive."`
      ],
      roleText: {
        laborer: `Yusuf counts the rest of your wages into your hands. Your family has never held this much silver at one time.`,
        clerk: `Yusuf pays your wages. A merchant from Genoa has watched you keep records in two kinds of money, and he offers you a job.`,
        merchant: `Your mother told you to sell at the end of the road, and now you see why. Every trader on the way adds to the price of silk. Whoever carries it the whole way keeps the whole [[v|profit]].`,
        merchantRobbed: `Your silk is gone, and you sell your coat to buy bread. You are alive, and you know the whole road. That knowledge is worth something.`,
        envoy: `The khan's letters are delivered. Nobody in this city can read your paiza, but everyone wants to hear your story.`,
        envoyLost: `The khan's letters are delivered. Your paiza is gone, and nobody here would have obeyed it. Everyone still wants to hear your story.`
      },
      rare: [
        `Almost nobody in history made this whole journey. Most goods crossed Asia in stages, from one trader to the next. Nobody in 1338 called these roads the Silk Road. That name is about 150 years old.`,
        `One real person who did cross Asia was [[p|Rabban Sauma]], a monk who was born in Khanbaliq. He set out in the 1270s. In 1287 and 1288, he visited Constantinople, Rome, and Paris.`
      ],
      epilogue: `Eight years from now, in [[d|1347 CE]], the sickness that began near Lake Issyk-Kul will reach the Mediterranean Sea on trading ships. The roads that carried silk carried sickness too.`,
      meanwhile: 'europe'
    },

    relayEnd: {
      type: 'relayEnd', place: 'kashgar', date: 'September 1338 CE', title: 'The Sensible Trader',
      text: [
        `You stop in [[l|Kashgar]]. You sell what you carried and join a caravan heading home.`,
        `This is what most real traders did. Goods crossed Asia in stages, and so did the people who carried them.`,
        `You did not finish the road. Yusuf is still in the market, and he has not left yet.`
      ]
    }
  },

  /* ---------- THE WAYS THE ROAD CAN END ---------- */
  fates: {
    bandits: {
      title: 'Bandits', line: 'You were killed by bandits.',
      text: [`You ride fast for nine days. In a narrow valley, twenty armed men block the road. Four riders cannot fight twenty.`],
      real: `Bandits were a real danger. A handbook for merchants says that a company of about sixty people could travel as safely as at home.`, source: 'pegolotti'
    },
    alone: {
      title: 'Alone on the road', line: 'You died alone on the road.',
      text: [`No robber notices you. On the sixth day, you fall sick at an empty well. Nobody is there to bring you water.`],
      real: `Travelers almost never crossed these lands alone. They joined caravans to share guards, guides, water, and help.`, source: 'pegolotti'
    },
    thirst: {
      title: 'Thirst', line: 'You died of thirst in the Desert of Lop.',
      text: [`The stranger leads you off the main track. On the fourth morning, he is gone. Your silver and the best camels are gone too. There is no well in any direction.`],
      real: `Marco Polo reported that water was found only about once a day. A traveler who left the line of wells had no second chance.`, source: 'polo'
    },
    lost: {
      title: 'The voices', line: 'You were lost in the Desert of Lop.',
      text: [`You climb the dune, and nobody is there. The voice calls again from the next dune, and then from the next. At sunrise, you cannot see a single footprint.`],
      real: `Marco Polo wrote that voices in this desert called travelers by name and led them away to die. A Chinese historian recorded the same danger.`, source: 'polo', source2: 'ma'
    },
    wind: {
      title: 'The hot wind', line: 'You died in the hot wind of the desert.',
      text: [`You ride on with Jamal. The burning wind catches you on open ground, with nothing to hide behind. Sand fills the air until you cannot breathe.`],
      real: `A Chinese history from 659 CE describes this wind. It says that travelers who did not cover their faces were in danger of sudden death.`, source: 'beishi'
    },
    plague: {
      title: 'Pestilence', line: 'You died of pestilence near Lake Issyk-Kul.',
      text: [`You sleep well for four nights. On the fifth day, painful lumps rise under your arms. A few days later, Giwargis carves one more stone.`],
      real: `Near Lake Issyk-Kul, many gravestones carry the dates 1338 and 1339. In 2022, scientists found plague DNA in teeth from those graves.`, source: 'stones'
    },
    frozen: {
      title: 'The winter steppe', line: 'You froze to death on the winter steppe.',
      text: [`On the eleventh night, the wind rises. Your wool cloak turns stiff with ice. You stop shivering and begin to feel warm and sleepy. That is the last thing you feel.`],
      real: `Ibn Battuta crossed this steppe in winter. He reported wearing three fur coats, two pairs of trousers, and three layers of boots.`, source: 'battuta'
    },
    enslaved: {
      title: 'Sold at Tana', line: 'You were enslaved at Tana.', grave: false,
      text: [`You make your mark, and the smile disappears. The paper says that you now belong to the captain. That night he chains you below the deck with thirty other young people.`],
      real: `This danger was real. In the middle of the 1300s, buying and selling [[v|enslaved]] people was the main business at Tana. Most of the people sold were between ten and eighteen years old.`, sourceText: 'Records kept by Venetian notaries at Tana, studied by the historian Lorenzo Pubblici (2017)'
    },
    wreck: {
      title: 'The Black Sea', line: 'You were lost in a storm on the Black Sea.',
      text: [`The small boat leaves at midnight with twice the load it should carry. On the second day, the sky turns black. One wave rolls over the low deck, and then another.`],
      real: `Ibn Battuta waited more than a month for good weather before he crossed this sea, and a storm still came close to sinking his ship.`, source: 'battuta'
    },
    altitude: {
      title: 'Mountain sickness', line: 'You died of mountain sickness in the Pamirs.',
      text: [`Daoud's group climbs fast. On the second night, your head feels ready to split. On the third morning, you cannot stand up, and the others are too sick to carry you.`],
      real: `Marco Polo reported that the Pamir was so high that no birds flew there. Thin air makes people sick when they climb too fast, and it can kill them.`, source: 'polo'
    },
    raiders: {
      title: 'A land with no khan', line: 'You were killed on the road to Tabriz.',
      text: [`In the next valley, soldiers with no flag block the road. They want your animals and your goods, and they leave no one to tell the story.`],
      real: `The ruler of Persia died in 1335 without an heir. A real handbook warned that when a ruler dies, the roads are not safe until a new one is named.`, source: 'pegolotti'
    },
    exhaustion: {
      title: 'Worn out', line: 'You died of exhaustion on the road.',
      text: [`You have worked too hard, eaten too little, and rested too rarely. One morning you cannot get up, and the caravan cannot wait.`],
      real: `No source counts the workers who died on these roads. Writers of the time recorded merchants and envoys. They rarely recorded camel pullers.`, sourceText: 'This note describes what the sources leave out.'
    }
  },

  /* ---------- EXIT TICKET, VERSION 1: one question in three dependent parts ---------- */
  exitTicket: {
    parts: [
      { key: 'claim', label: 'Part 1: Claim', ask: 'Which sentence is the strongest claim?',
        options: [
          { id: 'a', ok: false, text: `The Silk Road was completely safe under Mongol rule, because the khans guarded every mile of it.`, why: `This claim goes too far. The sources describe deserts, sickness, and lands with no khan at all.` },
          { id: 'b', ok: true,  text: `Mongol rule made the Silk Road safer for merchants, but the road stayed deadly wherever nature or weak rulers took over.`, why: `This claim takes a side, answers "to what extent," and can be argued with evidence.` },
          { id: 'c', ok: false, text: `The Silk Road was a group of trade routes that connected China, Central Asia, and Europe during the time of the Mongol khans.`, why: `This sentence is a fact. Nobody could argue against it, so it is not a claim.` },
          { id: 'd', ok: false, text: `Marco Polo wrote that the Desert of Lop took a month to cross and had water in about 28 places.`, why: `This sentence is evidence. It could support a claim, but it does not take a side.` }
        ] },
      { key: 'evidence', label: 'Part 2: Evidence', ask: 'Which evidence best supports that claim?',
        options: [
          { id: 'a', ok: false, text: `"The road ... is perfectly safe, whether by day or by night."`, why: `A quotation cannot stand alone. This one does not name the source or who made it, and it supports only half of the claim.` },
          { id: 'b', ok: true,  text: `In [[t|The Practice of Commerce]], the merchant Francesco Pegolotti reported that the road was safe by day and by night, yet he warned that roads turned unsafe when a ruler died.`, why: `This evidence names the source and its maker, and it supports both halves of the claim.` },
          { id: 'c', ok: false, text: `According to [[t|The Travels of Marco Polo]], which Marco Polo told to a writer in a prison in Genoa around 1298, the city of Lop belonged to the Great Khan and the people who lived there were Muslims.`, why: `This evidence is cited correctly, but it has nothing to do with how safe the road was.` },
          { id: 'd', ok: false, text: `I think the Silk Road was dangerous, because I died many times while I was playing this game.`, why: `This is an opinion about a game. Evidence must come from a source.` }
        ] },
      { key: 'reasoning', label: 'Part 3: Reasoning', ask: 'Which reasoning best connects that evidence to the claim?',
        options: [
          { id: 'a', ok: false, text: `This shows that Mongol rule made the Silk Road safer for merchants, but the road stayed deadly wherever nature or weak rulers took over.`, why: `This only repeats the claim. Reasoning has to explain how the evidence proves it.` },
          { id: 'b', ok: false, text: `This shows that Pegolotti said the road was safe by day and by night and that roads turned unsafe when a ruler died.`, why: `This only repeats the evidence. Reasoning has to explain what the evidence means.` },
          { id: 'c', ok: true,  text: `Pegolotti wanted merchants to make the trip, so his warning matters. Even a source that praised the road admitted that its safety depended on a living khan.`, why: `This explains why the evidence proves the claim, and it uses what we know about the source.` },
          { id: 'd', ok: false, text: `Pegolotti was a merchant from the city of Florence, and Florence is in Italy, so his handbook came from Europe and was written for people there to read at home.`, why: `These facts about the source are true, but they do not connect the evidence to the claim.` }
        ] }
    ]
  }
};

if (typeof module !== 'undefined') module.exports = STORY;

