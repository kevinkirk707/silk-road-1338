/* Notes behind the story: what is real, what is invented, where each fact comes from,
   and how to run the game in class. Student-facing parts use the same reading level as the story. */
const NOTES = {
  pin: 'ALMALIQ',

  /* ---------- student-facing: "What is real?" ---------- */
  realIntro: [
    `The traveler in this story is invented. So are Yusuf and every person who speaks to you.`,
    `The places are real. The dangers are real. Every card marked REAL SOURCE describes a real book or object that you can look up.`
  ],
  invented: [
    `You, Master Yusuf, and his caravan.`,
    `Every person who gives you advice, including Jamal, Qutlugh, Giwargis, Daoud, and Kosmas. In the game, each one carries the tag "Made for this game." Their answers to your questions are invented too.`,
    `The pass clerk and the birthday lottery. The four ranks were real. Nobody was sorted by birthday.`,
    `One caravan that walks the whole way from Khanbaliq to Constantinople. The stops are real, but this exact trip is our invention.`,
    `The prices in pieces of silver, the sign on the money changer's wall, the notice dated 1333, and the stone carver's count.`,
    `A fourteen-year-old who carries a paiza. The pass was real. Its young owner is not.`,
    `The stalls, the gate guards, and every small remark by a bystander. The facts on the ledger cards are real, and their sources are listed below.`,
    `The pictures and the sounds. The pictures were drawn for this game from what historians know about the clothes, animals, and buildings of the time. They are not evidence about the past. That includes the caravan on the title page and the view of Constantinople on the last page.`,
    `The people that only one rank can meet, and Bori the dog. They are made for this game. The facts they share are real: post stations for the khan's officials, taxes at city gates, and Persian as a written language of Mongol government.`,
    `The five curiosities. Four are real kinds of objects from the time: a pet cricket, a chess piece, a Venetian gold coin, and a blue stone. Where each one turns up in the game is invented. The fifth is a joke.`,
    `The lines you read when you look at an animal, a well, or a building. Some of them repeat real details from Marco Polo, William of Rubruck, a merchant's handbook, and books about animals. The moment around each detail is invented.`,
    `The music and the voices. The tunes were written for this game, and each one only suggests its region. Nobody knows exactly how the music of 1338 sounded. The voices are sounds, not words.`,
    `Where three real landmarks stand. The White Stupa, the cave temples, and the great minaret are real, but the game moved each one into view. Each "Look closer" card says where the real one is.`
  ],
  guesses: [
    { q: `Did people outside China refuse the khan's paper money?`, a: `We think so, but no source describes the bread seller. The handbook says that the khan forced people to accept paper. When a ruler in Persia tried the same thing in 1294, the markets shut down.` },
    { q: `Did the Golden Horde honor a pass from China?`, a: `The Mongol kingdoms were related and sent envoys to each other. We have no record of this exact case.` },
    { q: `Did silk really sell for many times its price?`, a: `The handbook shows that silk was cheap in China. The size of the profit in this story does not come from a source.` },
    { q: `How deadly was the real road?`, a: `Nobody knows. No source counted the dead. One source says that the road was perfectly safe. Others describe deserts, sickness, and war. This game kills you often so that you will read carefully. Your job as a historian is to weigh the sources.` }
  ],
  nameNote: `Nobody in 1338 called these roads the Silk Road. A German geographer made that name famous in 1877.`,

  /* ---------- every outside source used, with a link ---------- */
  bibliography: [
    { use: `Look-at lines: a two-humped camel carries more than 200 kilograms and can go days without water; its humps hold fat; a hungry camel eats rope`, cite: `Encyclopaedia Britannica, "Camel" and "Bactrian camel."`, url: `https://www.britannica.com/animal/Bactrian-camel` },
    { use: `Look-at lines: camels carried more than horses and needed less water; wide feet for sand`, cite: `American Museum of Natural History, "Traveling the Silk Road: Camels."`, url: `https://www.amnh.org/exhibitions/traveling-the-silk-road/take-a-journey/samarkand/camels` },
    { use: `Look-at lines: a camel can close its nostrils against sand`, cite: `Young People's Trust for the Environment, "Camel" fact sheet.`, url: `https://ypte.org.uk/factsheets/camel/print` },
    { use: `Look-at lines: a thirsty camel can drink about 30 gallons at once`, cite: `Henry Vilas Zoo, "Bactrian camel."`, url: `https://www.henryvilaszoo.gov/animal/bactrian-camel/` },
    { use: `Look-at lines: roadside inns about a day's journey apart, with room for animals`, cite: `UNESCO Silk Roads Programme, "Caravanserais: cross-roads of commerce and culture along the Silk Roads."`, url: `https://fr.unesco.org/silkroad/node/8325` },
    { use: `Look-at lines: caravanserais, their yards, and their spacing`, cite: `National Geographic Education, "Caravanserai."`, url: `https://education.nationalgeographic.org/resource/caravanserai/` },
    { use: `Look-at lines: 22 oxen pulling one tent on a cart; two months by ox cart; felt tents that come apart; fires of roots and dung`, cite: `William of Rubruck, The Journey of William of Rubruck (1253 to 1255), translated by W. W. Rockhill, University of Washington Silk Road texts.`, url: `https://depts.washington.edu/silkroad/texts/rubruck.html` },
    { use: `Look-at lines: post stations about every 25 miles, some with 400 horses; bells on every animal; a sign set up at night to show the way; salty water in the desert; horn bowls and no birds in the Pamir`, cite: `Marco Polo and Rustichello of Pisa, The Travels of Marco Polo, Yule and Cordier translation (the same book as above).`, url: `https://www.gutenberg.org/ebooks/10636` },
    { use: `Look-at lines: flour and salt fish for the road from Tana; ox, horse, and camel wagons; the goods of a merchant who dies; the weight of a bale of silk; linen sold for silver`, cite: `Francesco Pegolotti, The Practice of Commerce (the same handbook as above).`, url: `https://medieval.ucdavis.edu/20C/Cathay.html` },
    { use: `Curiosity in Khanbaliq: crickets kept in cages for their song since the Tang dynasty`, cite: `Taiwan Review, "Singing insects in Chinese culture"; China Daily, "Cricket fighting."`, url: `https://www.chinadaily.com.cn/a/201205/11/WS5a29f934a3101a51ddf8e08e.html` },
    { use: `Curiosity in Kashgar: chess began in India and spread west to Persia along the Silk Roads`, cite: `UNESCO Silk Roads Programme, "Traditional Strategy Games along the Silk Roads: Chess."`, url: `https://fr.unesco.org/silkroad/node/10994` },
    { use: `Curiosity in Tana: Venice first minted the gold ducat in 1284`, cite: `Deutsche Bundesbank, "The ducat of Venice"; National Gallery, London, "Ducat of Doge Giovanni Soranzo."`, url: `https://www.bundesbank.de/en/bundesbank/numismatics/selected-objects/let-this-be-given-to-you-o-christ-616358` },
    { use: `Rank scenes: the khan's post stations gave official travelers fresh horses, food, and a bed`, cite: `Hosung Shim, "Jam system," in The Mongol World (Routledge, 2022).`, url: `https://www.taylorfrancis.com/chapters/edit/10.4324/9781315165172-30/jam-system-hosung-shim` },
    { use: `Curiosity in the Pamir: lapis lazuli from Badakhshan, ground into blue paint (ultramarine)`, cite: `AramcoWorld, "The Celestial Stone," March/April 2013.`, url: `https://archive.aramcoworld.com/issue/201302/the.celestial.stone.htm` },
    { use: `The White Stupa of Khanbaliq: finished in 1279, designed by Araniko for Kublai Khan`, cite: `University of Wisconsin-Madison Libraries, Digital Collections, "White Stupa of Miaoying Temple."`, url: `https://search.library.wisc.edu/digital/A5BJFTIWN4LZPM8J` },
    { use: `The White Stupa and Araniko`, cite: `Himalayan Art Resources, "Miaoying Temple and the White Stupa."`, url: `https://himalayanart.org/news/post.cfm?postID=251` },
    { use: `The cave temples near Shazhou (Dunhuang): cut into cliffs, a treasure house of Buddhist art`, cite: `UNESCO Silk Roads Programme, "Mogao Caves."`, url: `https://en.unesco.org/silkroad/silk-road-themes/world-heritage-sites/mogao-caves` },
    { use: `The cave temples: 492 caves, about a thousand years of Buddhist art, first made in 366`, cite: `UNESCO World Heritage Centre, "Mogao Caves," list number 440.`, url: `https://whc.unesco.org/en/list/440` },
    { use: `The cave temples: about 25 kilometers from the town`, cite: `New World Encyclopedia, "Mogao Caves."`, url: `https://www.newworldencyclopedia.org/entry/Mogao_Caves` },
    { use: `The great minaret of Urgench: about 60 meters of brick, with a debated building date`, cite: `Archnet, "Kutlug Timur Minaret, Konye-Urgench."`, url: `https://www.archnet.org/sites/3957` },
    { use: `The great minaret: finished or repaired by the governor around 1320 to 1330`, cite: `Islamic Architectural Heritage, "Kutlug Timur Minaret."`, url: `https://www.islamicarchitecturalheritage.com/?p=1384` },
    { use: `Hagia Sophia had no minarets before 1453 (the ending picture)`, cite: `University of Notre Dame, Hesburgh Libraries, Architectural Lantern Slides of Turkey, "Hagia Sophia: Overall context view, showing minarets."`, url: `https://marble.nd.edu/item/vx021c21m14` },
    { use: `Hagia Sophia from 537 to 1453: a cathedral with a dome, half domes, and a cross`, cite: `Live Science, "Hagia Sophia: Facts, History and Architecture."`, url: `https://www.livescience.com/27574-hagia-sophia.html` },
    { use: `The nine-story front at the cave temples dates from 1935 (left out of the picture)`, cite: `Shanghai Daily, "Face to face with visions of ancients."`, url: `https://www.shine.cn/feature/art-culture/1707251102/` },
    { use: `The Id Kah mosque in Kashgar dates from 1442 (left out of the picture)`, cite: `Islamic Architectural Heritage, "Id Kah Mosque."`, url: `https://www.islamicarchitecturalheritage.com/?p=1223` },
    { use: `Wild sheep horns as waymarks in the Pamir`, cite: `The Book of Ser Marco Polo, Yule translation, book 1, as reproduced by the Digital Silk Road Project.`, url: `https://dsr.nii.ac.jp/toyobunko/T-VIII-5-A-a-3/V-2/page/0360.html.en` },
    { use: `Road safety, the company of sixty, interpreters, paper money, the death of a ruler`, cite: `Francesco Pegolotti, The Practice of Commerce (about 1340), translated by Henry Yule in Cathay and the Way Thither.`, url: `https://medieval.ucdavis.edu/20C/Cathay.html` },
    { use: `Desert of Lop, the voices, the bells, the Pamir`, cite: `Marco Polo and Rustichello of Pisa, The Travels of Marco Polo (about 1298), Yule and Cordier translation.`, url: `https://www.gutenberg.org/ebooks/10636` },
    { use: `Polo's desert passage as quoted by a later explorer`, cite: `Aurel Stein, Serindia, volume 2 (1921), Digital Silk Road Project.`, url: `https://dsr.nii.ac.jp/toyobunko/VIII-5-B2-9/V-2/page/0026.html.en` },
    { use: `Chinese report of sounds in the desert`, cite: `Ma Duanlin, Wenxian Tongkao (1317), quoted by Yule and reproduced in Stein, Serindia.`, url: `https://dsr.nii.ac.jp/toyobunko/VIII-5-B2-9/V-2/page/0029.html.en` },
    { use: `How Polo's book was made, and the robbery at Trebizond`, cite: `Encyclopaedia Britannica, "Marco Polo."`, url: `https://www.britannica.com/biography/Marco-Polo/Sojourn-in-China` },
    { use: `Old camels and the hot wind`, cite: `History of the Northern Dynasties (Bei shi), chapter 97, finished 659 CE; translated in Edward Schafer, The Golden Peaches of Samarkand (1963).`, url: `https://zh.wikisource.org/wiki/%E5%8C%97%E5%8F%B2/%E5%8D%B7097` },
    { use: `Gravestones of 1338 and 1339 and the plague DNA`, cite: `Maria Spyrou and others, "The source of the Black Death in fourteenth-century central Eurasia," Nature 606 (2022).`, url: `https://doi.org/10.1038/s41586-022-04800-3` },
    { use: `Plain-language summary of that study; plague reaches the Mediterranean in 1347`, cite: `University of Tübingen, "Origins of the Black Death identified" (2022).`, url: `https://uni-tuebingen.de/en/university/news-and-publications/press-releases/archive/archivfullview-press-releases/article/origins-of-the-black-death-identified/` },
    { use: `Winter clothing on the steppe, wagons, the Black Sea storm`, cite: `UC Berkeley ORIAS, "The Travels of Ibn Battuta: Lands of the Golden Horde and the Chagatai."`, url: `https://orias.berkeley.edu/resources-teachers/travels-ibn-battuta/journey/lands-golden-horde-chagatai-1332-1333` },
    { use: `How Ibn Battuta's book was made`, cite: `Encyclopaedia Britannica, "Ibn Battuta."`, url: `https://www.britannica.com/biography/Ibn-Battuta/Time-in-India-and-later-journeys` },
    { use: `Slave trade at Tana, ages of the people sold`, cite: `Lorenzo Pubblici, "Some Remarks on the Slave Trade in the Heart of the Golden Horde," Golden Horde Review 5 (2017).`, url: `https://doi.org/10.22378/2313-6197.2017-5-3.566-576` },
    { use: `Death of Abu Sa'id and the breakup of Mongol Persia`, cite: `Encyclopaedia Britannica, "Il-Khanid dynasty."`, url: `https://www.britannica.com/topic/Il-Khanid-dynasty` },
    { use: `Paper money fails in Tabriz, 1294`, cite: `Edward G. Browne, A History of Persian Literature under Tartar Dominion (1920), page 38.`, url: `https://www.columbia.edu/cu/lweb/digital/collections/cul/texts/ldpd_5779055_000/pages/ldpd_5779055_000_00000064.html` },
    { use: `The four ranks`, cite: `Encyclopaedia Britannica, "China: Changes under Kublai Khan and his successors."`, url: `https://www.britannica.com/place/China/Changes-under-Kublai-Khan-and-his-successors` },
    { use: `What rank changed (taxes, courts, offices)`, cite: `Mark Cartwright, "Yuan Dynasty," World History Encyclopedia.`, url: `https://www.worldhistory.org/Yuan_Dynasty/` },
    { use: `Share of households in each rank; the debate about the system`, cite: `Tatiana Frank, "The Four-Class System of Administration During the Yuan Dynasty," Journal of East Asian Cultures 17 (2025).`, url: `https://real.mtak.hu/212945/` },
    { use: `The paiza and its inscription`, cite: `The Metropolitan Museum of Art, Safe Conduct Pass (Paiza), object 1993.256.`, url: `https://www.metmuseum.org/art/collection/search/39624` },
    { use: `Four Mongol states; speed of the khan's envoys`, cite: `The Metropolitan Museum of Art, "The Legacy of Genghis Khan."`, url: `https://www.metmuseum.org/essays/the-legacy-of-genghis-khan` },
    { use: `Rabban Sauma`, cite: `Encyclopaedia Britannica, "Rabban bar Sauma."`, url: `https://www.britannica.com/biography/Rabban-bar-Sauma` },
    { use: `Few people traveled the whole route`, cite: `Encyclopaedia Britannica, "Silk Road."`, url: `https://www.britannica.com/topic/Silk-Road-trade-route` },
    { use: `The name "Silk Road" (1877)`, cite: `National Geographic Education, "The Silk Road."`, url: `https://education.nationalgeographic.org/resource/silk-road/` },
    { use: `Toghon Temür`, cite: `Encyclopaedia Britannica, "Togon-temür."`, url: `https://www.britannica.com/biography/Togon-temur` },
    { use: `Balkh in ruins`, cite: `UNESCO Silk Roads Programme, "Balkh."`, url: `https://fr.unesco.org/silkroad/content/balkh` },
    { use: `Meanwhile: Tenochtitlan`, cite: `Encyclopaedia Britannica, "Tenochtitlán."`, url: `https://www.britannica.com/place/Tenochtitlan` },
    { use: `Meanwhile: Ashikaga Takauji`, cite: `Encyclopaedia Britannica, "Ashikaga Takauji."`, url: `https://www.britannica.com/biography/Ashikaga-Takauji` },
    { use: `Meanwhile: Mansa Musa's pilgrimage`, cite: `Encyclopaedia Britannica, "Musa I of Mali."`, url: `https://www.britannica.com/biography/Musa-I-of-Mali` },
    { use: `Ledger: what China sold and bought (silk, tea, horses, pepper, cotton), and the routes`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: International Trade."`, url: `https://afe.easia.columbia.edu/songdynasty-module/outside-trade.html` },
    { use: `Ledger: fast rice from Champa`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: Rice Cultivation."`, url: `https://afe.easia.columbia.edu/songdynasty-module/tech-rice.html` },
    { use: `Ledger: paper money`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: Paper Money."`, url: `https://afe.easia.columbia.edu/songdynasty-module/econ-rev-money.html` },
    { use: `Ledger: iron and coal`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: Iron and Steel."`, url: `https://afe.easia.columbia.edu/songdynasty-module/econ-rev-iron-steel.html` },
    { use: `Ledger: gunpowder`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: Gunpowder."`, url: `https://afe.easia.columbia.edu/songdynasty-module/tech-gunpowder.html` },
    { use: `Ledger: the compass at sea`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: The Compass."`, url: `https://afe.easia.columbia.edu/songdynasty-module/tech-compass.html` },
    { use: `Ledger: tea as a crop grown to sell`, cite: `Asia for Educators, Columbia University, "The Song Dynasty in China: Commercialization."`, url: `https://afe.easia.columbia.edu/songdynasty-module/econ-rev-commercial.html` },
    { use: `Ledger: cobalt from Persia in Yuan porcelain`, cite: `The Cleveland Museum of Art, blue-and-white jar of the Yuan dynasty, object 1962.154.`, url: `https://www.clevelandart.org/print/art/1962.154` },
    { use: `Ledger: the oldest dated printed book`, cite: `University of Oxford, Cabinet, "The world's earliest dated printed book: The Diamond Sutra, 868 CE."`, url: `https://www.cabinet.ox.ac.uk/worlds-earliest-dated-printed-book-diamond-sutra-868-ce` },
    { use: `Ledger: paper from China to the Muslim lands`, cite: `Jonathan M. Bloom, "Revolution by the Ream: A History of Paper," Aramco World (1999).`, url: `https://archive.aramcoworld.com/issue/199903/revolution.by.the.ream-a.history.of.paper.htm` },
    { use: `Reading rate used for the time estimates`, cite: `Jan Hasbrouck and Gerald Tindal, oral reading fluency norms (2017), as published by Reading Rockets.`, url: `https://www.readingrockets.org/article/fluency-norms-chart-2017-update` },
    { use: `Wording of the California standards`, cite: `California Department of Education, History-Social Science Content Standards, grade 7.`, url: `https://www2.cde.ca.gov/cacs/history?page=24` },
    { use: `Base map`, cite: `Natural Earth land polygons (public domain), conic conformal projection. Lakes are drawn as plain ovals.`, url: `https://www.naturalearthdata.com/` }
  ],

  /* ---------- teacher view ---------- */
  teacher: {
    what: [
      `A history game about judging sources. Students are assigned a rank by birthday, then try to walk from Khanbaliq to Constantinople in 1338. The road is cut into five stops, and each stop is planned for one sitting of 10 to 20 minutes.`,
      `In every place, students question the people who give advice, stamp each one Trust or Doubt with a piece of evidence, and match each real source to the person it supports. Then they act. The stamps stay sealed until they act, and the feedback opens them in claim, evidence, and reasoning form.`,
      `Mashing and guessing do not work. The way out stays shut until every source is judged, a wrong match must be tried again, and after a death every wrong stamp has to be made again. The record keeps first tries only.`
    ],
    explore: [
      `Explore mode is the game: a small place to walk around with the arrow keys or by clicking. One press of Play starts it. A clerk a few steps away runs the birthday lottery and asks for cohort and number.`,
      `Read mode gives the same people, questions, stamps, matches, and choices as one page of text with menus. It is the version to use with a screen reader. The switch is in the tools under each place, and a class link that ends in #read starts there.`,
      `Sound is on at a low volume. The Sound button or the M key turns it off, and a link that ends in #quiet starts with sound off. The Listen button reads every line aloud.`,
      `Number keys pick answers. J opens the Journal, which holds every claim, answer, and stamp for the current place and the ledger of goods. B opens the Bag.`
    ],
    run: [
      `Give students the link or the file. They press Play, walk to the clerk, and enter month, day, cohort, and number. Give 30 seconds to compare ranks, then ask whether the lottery was fair.`,
      `Plan one stop per sitting. Each stop ends on a stop card with the student's stamps and a travel code. Students take a screenshot of the card or copy the code.`,
      `Paste the codes into the reader above to see who finished the stop, which sources each student misjudged on the first try, and class totals.`,
      `The next day, students press Continue. A student on a different Chromebook opens "I have a travel code" on the title screen and types the code from the last stop.`,
      `The fifth stop ends in Constantinople. Exit ticket version 1 follows (claim, evidence, reasoning as one three-part item) and takes about four minutes. Version 2, the CER paragraph on paper, is on the final screen.`,
      `Debrief: Which source fooled you, and what was the tell? How did your rank change what the same choice cost?`
    ],
    preview: `To preview each rank yourself, enter January 1 (envoy's aide), January 3 (merchant's heir), January 4 (clerk's apprentice), or March 14 (camel puller).`,
    homework: `A stop can also be assigned as homework. The travel code carries progress between home and school.`,
    standards: [
      { code: `CA HSS 7.2.5`, text: `The growth of cities and trade routes among Asia, Africa, and Europe, the products and inventions that traveled along these routes, and the role of merchants. Taught by the relay trade at Kashgar, the merchants in every place, and the ledger cards for silk, cotton, pepper, and paper.` },
      { code: `CA HSS 7.3.2`, text: `Agricultural, technological, and commercial developments during the Tang and Sung periods. Taught by the paper money decision and the ledger cards for fast rice, iron, and paper money.` },
      { code: `CA HSS 7.3.4`, text: `Overland trade between China and other civilizations in the Mongol Ascendancy. Taught by the whole journey, the paiza, and the ledger cards for horses and porcelain.` },
      { code: `CA HSS 7.3.5`, text: `The historic influence of tea, paper, wood-block printing, the compass, and gunpowder. Taught by five ledger cards.` },
      { code: `CA HSS 7.6.7`, text: `The spread of bubonic plague from Central Asia. Taught on the north road at Lake Issyk-Kul and in the ending.` },
      { code: `CA HSS 7.8.3`, text: `The reopening of the Silk Road, including Marco Polo's travels. Taught by four decisions that rest on Marco Polo's account.` },
      { code: `HSS Analysis Skills 6-8, REP 4 and 5`, text: `Assess the credibility of primary and secondary sources; determine the context in which statements were made. Practiced on every stamp.` },
      { code: `CCSS RH.6-8.1, 6, 8, 9`, text: `Cite textual evidence; identify purpose and point of view; separate fact from opinion; relate sources on the same topic. Practiced on every stamp and every match.` },
      { code: `CCSS WHST.6-8.1`, text: `Write arguments with claims, evidence, and reasoning. Modeled in the feedback after every decision and assessed by both exit tickets.` }
    ],
    limits: [
      `A stamp is a multiple-choice form of sourcing. It shows which question a student leaned on. It does not show a student's own words. The paper CER paragraph does that.`,
      `Travel codes hold first tries only: one mark for each source judged and each real source matched. A code restores the stop, silver, lives lost, and the record. It does not restore the Journal or which ledger cards were found, only how many.`,
      `The time for each stop is an estimate from word counts at 100 words a minute plus walking. It has not been timed with students.`,
      `Every adviser is invented, including every answer to "How do they know?" Only cards marked REAL SOURCE are evidence, and their words are retold in simpler language.`,
      `The ledger facts come from sources written for teachers and by museums. Dates such as 1012, 1044, and 1119 are the dates those sources give.`,
      `The four ranks are a simplification. Historians disagree about how rigid the system was, and rank did not equal wealth. The game says so in "Who you are."`,
      `The last rank in the game is the last rank in Yuan law: southern Chinese. The game calls the system unfair in so many words, but it is worth saying aloud before students draw.`,
      `Lottery odds are softer than history so that every rank shows up in a class of 30. Real share of households in the last rank: about 82 percent (Frank 2025, citing Endicott-West).`,
      `The through-route is a composite. Each stop is attested, but no source records one caravan making this exact trip in 1338 and 1339. Yusuf says at the first gate that most traders walk only part of the road.`,
      `Marco Polo's desert and mountain details date from the 1270s. They are used for 1338 on the grounds that terrain did not change.`,
      `The dating of Ibn Battuta's steppe crossing is debated (1332 to 1334). The game says "a few years before you."`,
      `The 2022 plague study is strong evidence for a Central Asian origin of the Black Death. How the disease moved west remains debated.`,
      `Death is far more frequent here than any source could support. No counts exist. The Sources panel tells students this directly.`,
      `Explore mode needs a keyboard, a mouse, or a touch screen, and it depends on sight. Read mode is the version to use with a screen reader.`,
      `The pixel art is original and was drawn by code. Revision 4 added period details: robes that close to the right, Mongol coats with fur trim, armor of small plates, two-humped camels, felt tents, a tent on a cart, three-cornered sails, and flags for Venice and Genoa. They are impressions. Tell students not to cite them as evidence.`,
      `Three real landmarks are drawn into places where they did not stand: the White Stupa (in the west of Khanbaliq, not a market), the cave temples (about 25 kilometers from Shazhou), and the great minaret of Urgench (drawn here in a market). Each "Look closer" card says so. The top of the minaret, the porches on the cave cliff, and the wall around the stupa are guesses.`,
      `Details that were left out on purpose because they are later than 1338: the Id Kah mosque in Kashgar (built in 1442), the nine-story front at the cave temples (rebuilt in 1935), and the four minarets of Hagia Sophia (added after 1453). The ending picture shows Hagia Sophia as a church with a cross on its dome. The look of the cross is a guess. Stalls show no chili, corn, tomatoes, or potatoes, which came from the Americas after 1492.`,
      `Sound has three levels on one button: off, sounds only, and sounds with music. A link that ends in #quiet starts with sound off. Music stops in Read mode, on the exit ticket, and after a death.`,
      `All sound is made by code. The tunes are original and were written by an AI model that cannot hear them. Each uses a scale chosen to suggest its region, such as a five-note scale for the Chinese cities. Treat them as mood, not as history, and listen before you use them with a class.`,
      `Each speaker has a voice made of short tones with its own pitch and pace. They are not words. With Listen on, the device voice reads each speaker at a different pitch instead.`,
      `About 50 animals, objects, and buildings now show a line when a student looks at them. The lines are optional and are not counted in the stop times. Real details in them are listed with their sources in "What is real?". None of them tells a student which choice to make, but the camel bell in Ganzhou does foreshadow the bells in the desert.`,
      `The Listen button uses the device's built-in voice. Quality varies by Chromebook, and it will mispronounce some names.`,
      `Spanish and Vietnamese glosses were written by an AI model and have not been checked by a fluent speaker. Have one checked before you rely on them with families.`,
      `The teacher PIN is a speed bump. The page is a single file, and a determined student can read its source.`,
      `Travel codes carry a checksum that catches typos and invented codes. They are not secure against a student who copies a classmate's code, which is why the code includes cohort and number.`
    ],
    reuse: `The decisions and feedback live in one data block (scenes, choices, fates, sources, glossary). The places live in a second one (maps drawn in text, people, claims, answers, items, gates, ledger cards). A new story is a new copy of those two blocks. The engine, the art code, the travel codes, and the tests carry over.`
  }
};

if (typeof module !== 'undefined') module.exports = NOTES;

