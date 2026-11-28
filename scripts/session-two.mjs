// The Stolen Bell of Briar Glen — Session Two: Shadows Over Northwick (v0.10.0)
//
// Additive content for a campaign already in progress. Everything here is created by
// its own installer, `BG2 - Install Session Two`. That installer:
//   - never updates or deletes character Actors, the party group Actor, or fog;
//   - never changes scenes 01-03, apart from adding one GM map note to the cave;
//   - places tokens only on scenes it has just created;
//   - is safe to run more than once.
// Do NOT rerun `Briar Glen - Install Adventure` mid-campaign: it resets PC HP, spell
// slots and token positions to their session-one starting values.

import {
  MODULE_ID, FLAG, marked, makeFolder, cloneNPC, applyActorArt, makeCivilianNPC,
  wallSeg, polyWalls, caveMoveWall, caveMovePoly, makeMacro, makeRollTable,
  makeSceneChatMacro, createTheaterScene
} from "./briar-glen.mjs";

const VERSION = "0.10.0";
const S2 = "sessionTwo";
const s2flags = (extra={}) => ({[MODULE_ID]:{[FLAG]:true,[S2]:true,...extra}});

const SCENE_NORTHWICK = "04 - Northwick";
const SCENE_STABLES = "05 - Northwick Stables";
const SCENE_WATCHTOWER = "06 - Northern Watchtower";
const SCENE_CAVE = "03 - Crooked Fang Cave";
const DASHBOARD = "Briar Glen 2 - GM Dashboard";

/* -------------------------------------------------------------------------- */
/*  Layout — single source of truth for scene data AND the blocking-map art.   */
/*  tools/make_session_two_art.py reads this object; keep both in step by      */
/*  editing coordinates here only. All values are pixels on a 4000x3000 scene  */
/*  with a 100 px / 5 ft grid.                                                 */
/* -------------------------------------------------------------------------- */
export const S2_LAYOUT = {
  northwick: {
    scene: SCENE_NORTHWICK, map: "northwick.png", darkness: 0.10, globalLight: true,
    road: [1900, 0, 2100, 3000],
    square: [1500, 1250, 2500, 1850],
    buildings: [
      {key:"inn",        label:"The Copper Lantern Inn", npc:"Hilda Barleybrook",  rect:[600,400,1500,1000],   door:[1500,700],  npcAt:[1600,700],  purpose:"Rest, food and rumors"},
      {key:"guardhouse", label:"Town Guardhouse",        npc:"Captain Rowan Hale", rect:[2400,300,3000,750],   door:[2400,500],  npcAt:[2200,500],  purpose:"Intelligence and assistance"},
      {key:"smithy",     label:"Northwick Smithy",       npc:"Durgan Ironhand",    rect:[2800,1000,3500,1500], door:[2800,1250], npcAt:[2600,1200], purpose:"Weapons and armor"},
      {key:"supply",     label:"The Wayfarer's Supply",  npc:"Pella Quickstep",    rect:[500,1300,1200,1800],  door:[1200,1550], npcAt:[1300,1500], purpose:"Adventuring equipment"},
      {key:"chapel",     label:"Chapel of the Dawn",     npc:"Sister Elowen",      rect:[600,2100,1400,2700],  door:[1400,2400], npcAt:[1500,2400], purpose:"Healing and historical information"},
      {key:"stables",    label:"Northwick Stables",      npc:null,                 rect:[2700,2000,3500,2600], door:[2700,2300], npcAt:null,        purpose:"Run BG2 - Stable Attack when the party is ready"}
    ],
    pcStart: [[1600,800],[1700,800],[1600,900],[1700,900]],
    labels: [
      {text:"Market Square", at:[2000,1560]},
      {text:"Old Merchant Road", at:[2000,140]},
      {text:"To the Watchtower & Crow's Tooth", at:[2000,2900]}
    ]
  },

  stables: {
    scene: SCENE_STABLES, map: "northwick-stables.png", darkness: 0.10, globalLight: true,
    building: [1400, 1100, 2600, 1800],          // 12 x 7 squares
    doorGap: [1400, 1400, 1400, 1600],           // open double doors on the west wall
    stallStubs: [
      [1600,1100,1600,1250],[1800,1100,1800,1250],[2000,1100,2000,1250],[2200,1100,2200,1250],
      [1600,1800,1600,1650],[1800,1800,1800,1650],[2000,1800,2000,1650],[2200,1800,2200,1650],[2400,1800,2400,1650]
    ],
    partition: [[2400,1100,2400,1300],[2400,1300,2450,1300],[2550,1300,2600,1300]],
    partitionGate: [2450,1300,2550,1300],
    drain: [2500, 1700, 2600, 1800],
    rats: [[2200,1300],[2300,1400]],
    thirdRat: [2400,1700],
    finn: [2500,1100],
    nibbik: [2700,1400],
    pcStart: [[1100,1400],[1200,1400],[1100,1500],[1200,1500]],
    notes: [
      {x:1350,y:1500,text:"Stable doors — the party enters here",icon:"icons/svg/door-open-outline.svg"},
      {x:2500,y:1200,text:"Finn Ashwood — trapped behind the wooden partition",icon:"icons/svg/book.svg"},
      {x:2550,y:1750,text:"Damaged drain — the rats' way in and out; third rat emerges here (BG2 - Optional Third Rat)",icon:"icons/svg/hazard.svg"},
      {x:2800,y:1450,text:"Nibbik — wounded goblin hiding behind the stable (BG2 - Reveal Nibbik)",icon:"icons/svg/book.svg"}
    ]
  },

  watchtower: {
    scene: SCENE_WATCHTOWER, map: "northern-watchtower.png", darkness: 0.18, globalLight: true,
    tower: [1600, 1100, 2400, 1900],             // 8 x 8 squares
    towerWalls: [
      [1600,1100,1900,1100],[2100,1100,2400,1100],          // north wall, doorway 1900-2100
      [2400,1100,2400,1400],[2400,1600,2400,1900],          // east wall, collapsed 1400-1600
      [2400,1900,1600,1900],                                 // south wall
      [1600,1900,1600,1100]                                  // west wall
    ],
    stairChamber: [[1600,1600,1800,1600],[1800,1600,1800,1700],[1800,1800,1800,1900]],
    secretDoor: [1800,1700,1800,1800],
    cliff: [[0,2650],[1000,2550],[2000,2600],[3000,2520],[4000,2640]],
    sentry: [2100,2200],
    pcStart: [[1900,300],[2000,300],[1900,400],[2000,400]],
    notes: [
      {x:2000,y:250, text:"Approach from Northwick — about an hour's climb",icon:"icons/svg/book.svg"},
      {x:1750,y:1200,text:"Old shrine carvings — Religion DC 10; failure: meaning unclear until later",icon:"icons/svg/book.svg"},
      {x:2250,y:1250,text:"Damaged staircase — Acrobatics DC 10; failure: 1d4 bludgeoning",icon:"icons/svg/hazard.svg"},
      {x:1950,y:1750,text:"Loose masonry — Athletics DC 10; failure: noise alerts the sentry",icon:"icons/svg/hazard.svg"},
      {x:1700,y:1750,text:"Concealed stairway — Investigation DC 10; failure: takes additional time (secret door)",icon:"icons/svg/door-secret-outline.svg"},
      {x:2700,y:1500,text:"Supply cache — Perception DC 12: 12 gp, 2 torches, Potion of Healing, map fragment",icon:"icons/svg/chest.svg"},
      {x:2000,y:2400,text:"Overlook — the bridge and Crooked Fang Cave are visible below",icon:"icons/svg/book.svg"},
      {x:2150,y:2250,text:"Watchtower sentry — one Beginner Goblin (hidden); surrenders if wounded or surrounded",icon:"icons/svg/hazard.svg"}
    ]
  },

  // Room 4 (Old Tunnel) on the v0.7.4+ cave geometry. The map fragment says the
  // passage "leads directly into the old tunnels".
  caveArrival: {scene: SCENE_CAVE, x: 3400, y: 1250, text: "Watchtower passage arrival — Session Two"},

  theater: [
    ["TOTM 08 - Northwick Arrival",   "totm-northwick-arrival.jpg"],
    ["TOTM 09 - Copper Lantern Inn",  "totm-copper-lantern-inn.jpg"],
    ["TOTM 10 - Northwick Market",    "totm-northwick-market.jpg"],
    ["TOTM 11 - The Goblin Prisoner", "totm-goblin-prisoner.jpg"],
    ["TOTM 12 - Northern Watchtower", "totm-northern-watchtower.jpg"],
    ["TOTM 13 - Forgotten Passage",   "totm-forgotten-passage.jpg"]
  ],

  npcs: [
    {name:"Hilda Barleybrook",  slug:"hilda-barleybrook",  role:"Innkeeper"},
    {name:"Captain Rowan Hale", slug:"captain-rowan-hale", role:"Guard Captain"},
    {name:"Durgan Ironhand",    slug:"durgan-ironhand",    role:"Blacksmith"},
    {name:"Pella Quickstep",    slug:"pella-quickstep",    role:"Merchant"},
    {name:"Sister Elowen",      slug:"sister-elowen",      role:"Priestess"},
    {name:"Finn Ashwood",       slug:"finn-ashwood",       role:"Stable Hand"},
    {name:"Nibbik",             slug:"nibbik",             role:"Goblin Scout"}
  ]
};

/* -------------------------------------------------------------------------- */
/*  NPC biographies (GM-facing)                                                */
/* -------------------------------------------------------------------------- */
const NPC_BIOS = {
  "Hilda Barleybrook": `<p><b>Human innkeeper of the Copper Lantern.</b></p>
    <p><b>Personality:</b> motherly, curious, practical. <b>Motivation:</b> protect her guests and keep the town safe. <b>Voice:</b> warm, conversational, occasionally stern.</p>
    <p>Hilda knows goblin activity has increased during the past week and has heard travelers report strange noises from the hills.</p>
    <p><b>If the party describes their defeat:</b> “There's no shame in running from a fight you can't win. Shame would be going back without learning anything.”</p>
    <p>Breakfast is 3 cp each. Roll on <b>BG2 - Copper Lantern Rumors</b>.</p>`,
  "Captain Rowan Hale": `<p><b>Captain of Northwick's small town guard.</b></p>
    <p><b>Personality:</b> disciplined, skeptical, protective. <b>Motivation:</b> keep Northwick safe without wasting his limited guards. <b>Attitude:</b> respects adventurers who admit their mistakes.</p>
    <p>The goblins have historically been more nuisance than threat. Their recent aggression is unusual, and he asks the party to find out what has changed.</p>
    <p><b>Checks:</b> Persuasion DC 10, regional map. History DC 10, the watchtower predates the town. Insight DC 10, Hale suspects something is frightening the goblins. Persuasion DC 13, 10 gp for investigating.</p>
    <p><b>Fail forward:</b> Hale mentions the old watchtower even if every check fails.</p>`,
  "Durgan Ironhand": `<p><b>Dwarven blacksmith.</b></p>
    <p><b>Personality:</b> gruff, generous toward hardworking people. <b>Motivation:</b> keep travelers properly equipped.</p>
    <p><b>Prices:</b> javelin 5 sp, dagger 2 gp, handaxe 5 gp, shield 10 gp, leather armor 10 gp, warhammer 15 gp, greataxe 30 gp.</p>
    <p><b>Loan:</b> Durgan may lend Gorbech a greataxe or warhammer if the party agrees to help resolve the goblin trouble. The weapon remains a loan until paid for or earned.</p>`,
  "Pella Quickstep": `<p><b>Halfling merchant, the Wayfarer's Supply.</b></p>
    <p><b>Personality:</b> talkative, energetic, opportunistic. <b>Motivation:</b> sell supplies and keep the merchant roads open.</p>
    <p><b>Prices:</b> torch 1 cp, oil 1 sp, rations 5 sp, rope 1 gp, hooded lantern 5 gp, healer's kit 5 gp, Potion of Healing 50 gp.</p>
    <p><b>Discount:</b> Persuasion DC 12 takes 10% off mundane equipment.</p>`,
  "Sister Elowen": `<p><b>Elven priestess, Chapel of the Dawn.</b></p>
    <p><b>Personality:</b> calm, compassionate, scholarly. <b>Motivation:</b> preserve historical knowledge and help those in need.</p>
    <p>Elowen recognizes the name Saint Arlen: the saint was associated with protecting settlements from dangerous creatures. An old illustration depicts Saint Arlen holding a bell before a monstrous eight-legged creature. Share <b>HANDOUT - The Legend of Saint Arlen</b>.</p>
    <p>She may donate one Potion of Healing if the party explains their mission. She may also know stories of rivers affected by strange curses (Lady Sunferia).</p>`,
  "Finn Ashwood": `<p><b>Stable hand at Northwick Stables.</b></p>
    <p>Trapped behind a wooden partition when two giant rats come up through a damaged drain. “Rats! They're the size of bloody dogs! Someone help me!”</p>
    <p>After the rescue the stable owner pays the party 10 gp total and arranges a free night at the Copper Lantern.</p>`
};

const NIBBIK_NOTE = `<b>Nibbik, goblin scout. HP 2 of 5.</b> Nervous, hungry, surprisingly talkative. Wants to survive and save his goblin family. <b>Secret:</b> he deserted the cave because he fears Scratch-Scratch. He recognizes the party from the bridge and will not willingly fight the spider. Pass-phrase for the goblin guards: <b>“Bell rings, spider runs.”</b>`;

/* -------------------------------------------------------------------------- */
/*  Small helpers                                                              */
/* -------------------------------------------------------------------------- */
function rectWalls([x1,y1,x2,y2], geometry) {
  return polyWalls([[x1,y1],[x2,y1],[x2,y2],[x1,y2],[x1,y1]], geometry);
}

function moveOnly(seg, geometry, door=0) {
  const w = caveMoveWall(...seg, geometry);
  w.door = door;
  return w;
}

async function createTacticalScene(def, folder, journal) {
  let scene = game.scenes.find(s => s.name === def.scene && marked(s));
  if (scene) return {scene, created:false};
  scene = await Scene.create({
    name: def.scene, folder: folder.id, width: 4000, height: 3000, padding: 0,
    background: {src:`modules/${MODULE_ID}/assets/maps/${def.map}`, offsetX:0, offsetY:0},
    grid: {type:1, size:100, distance:5, units:"ft"},
    tokenVision: true,
    fog: {mode:2, colors:{explored:null, unexplored:null}},
    environment: {darknessLevel:def.darkness, darknessLevelLock:true, cycle:false,
      globalLight:{enabled:def.globalLight?1:0, bright:!!def.globalLight}},
    journal: journal?.id ?? null,
    flags: s2flags()
  });
  return {scene, created:true};
}

async function placeToken(scene, actor, [x,y], {hidden=true, role=null}={}) {
  if (!scene || !actor) return null;
  try {
    const td = await actor.getTokenDocument({x, y, hidden});
    const data = td.toObject();
    delete data._id;
    data.flags = foundry.utils.mergeObject(data.flags ?? {}, s2flags(role ? {bg2Role:role} : {}), {inplace:false});
    const [created] = await scene.createEmbeddedDocuments("Token", [data]);
    return created;
  } catch (err) {
    console.warn(`${MODULE_ID} | session two token placement failed for ${actor?.name}`, err);
    return null;
  }
}

// Create-only. Reads the PC Actors; never writes to them.
async function placePCTokens(scene, coords) {
  if (!scene) return 0;
  const pcs = game.actors
    .filter(a => a.type === "character" && a.getFlag(MODULE_ID, "playerCharacter") === true)
    .sort((a, b) => a.name.localeCompare(b.name));
  const data = [];
  pcs.forEach((actor, i) => {
    if (i >= coords.length) return;
    if (scene.tokens.some(t => t.actorId === actor.id)) return;
    data.push({
      name: actor.name, actorId: actor.id, actorLink: true,
      x: coords[i][0], y: coords[i][1], hidden: false,
      disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY,
      texture: {src: actor.prototypeToken.texture.src},
      sight: foundry.utils.deepClone(actor.prototypeToken.sight),
      bar1: {attribute: "attributes.hp"},
      flags: s2flags({playerCharacter:true})
    });
  });
  if (data.length) await scene.createEmbeddedDocuments("Token", data);
  return data.length;
}

async function addNotes(scene, journal, notes) {
  if (!scene || !notes?.length) return 0;
  const create = notes
    .filter(n => !scene.notes.some(x => x.text === n.text))
    .map(n => ({x:n.x, y:n.y, entryId:journal?.id ?? null, text:n.text, icon:n.icon ?? "icons/svg/book.svg", flags:s2flags()}));
  if (create.length) {
    try { await scene.createEmbeddedDocuments("Note", create); }
    catch (err) { console.warn(`${MODULE_ID} | session two note warning`, err); return 0; }
  }
  return create.length;
}

// GM guide journals: created once, then page text is kept in step with the module.
async function upsertGuideJournal(name, folder, pages) {
  let j = game.journal.find(x => x.name === name && marked(x));
  if (!j) {
    return JournalEntry.create({
      name, folder: folder.id,
      ownership: {default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE},
      pages: pages.map(([pname, content]) => ({name:pname, type:"text", text:{content, format:1}})),
      flags: s2flags()
    });
  }
  for (const [pname, content] of pages) {
    const page = j.pages?.find(p => p.name === pname);
    if (!page) await j.createEmbeddedDocuments("JournalEntryPage", [{name:pname, type:"text", text:{content, format:1}}]);
    else if (page.text?.content !== content) await page.update({"text.content": content});
  }
  return j;
}

// Player handouts: create-only, GM-only by default. An existing handout is never
// touched, so sharing a handout with the players survives a reinstall.
async function makeSessionTwoHandouts(folder) {
  const img = file => `<p><img src="modules/${MODULE_ID}/assets/handouts/${file}" style="max-width:100%;height:auto"></p>`;
  const defs = [
    ["HANDOUT - Regional Map", `
      <h1>Captain Hale's Regional Map</h1>
      <p>The hills south of Northwick, copied from the guardhouse wall. The old merchant road runs south past the ridge to the bridge below Crow's Tooth Hill.</p>
      ${img("regional-map.png")}
      <p>Captain Hale has marked the <b>Old Northern Watchtower</b> on the ridge, about an hour's walk from town.</p>`],
    ["HANDOUT - Captain Hale's Briefing", `
      <h1>Captain Hale's Briefing</h1>
      <p>“The goblins of Crow's Tooth have been a nuisance for years. Stolen chickens, a few scared travelers. Never a real threat.”</p>
      <p>“About a week ago that changed. They are bolder and hungrier. They take food and leave the coin box. Something up there is different, and I don't have the guards to go and look.”</p>
      <p><b>What Hale wants:</b> find out what has changed in the hills and report back.</p>
      <p><b>What Hale offers:</b> his map, and the knowledge that an old watchtower on the ridge once guarded a way through the hills.</p>`],
    ["HANDOUT - The Legend of Saint Arlen", `
      <h1>The Legend of Saint Arlen</h1>
      <p>Sister Elowen opens a brittle book in the Chapel of the Dawn.</p>
      <p>Saint Arlen walked the hill country long before Northwick had walls. Wherever dangerous creatures troubled a settlement, the saint came and the creatures left.</p>
      ${img("saint-arlen-illustration.png")}
      <p>The illustration shows Saint Arlen holding a small bell before a monstrous eight-legged creature. The creature is turning away.</p>`],
    ["HANDOUT - What Nibbik Told Us", `
      <h1>What Nibbik Told Us</h1>
      <ul>
        <li>Grikka ordered the Bell stolen to frighten something called <b>Scratch-Scratch</b>.</li>
        <li>Scratch-Scratch has killed goblins and taken over their old shrine. It is getting bigger and hungrier.</li>
        <li>The goblins at the bridge were defending their home.</li>
        <li>Grikka may bargain with anyone who offers to deal with the spider.</li>
        <li>There is another way into the cave, through the abandoned watchtower on the ridge.</li>
      </ul>
      <p>Words that may stop the goblin guards from attacking: <b>“Bell rings, spider runs.”</b></p>`],
    ["HANDOUT - Watchtower Map Fragment", `
      <h1>The Watchtower Map Fragment</h1>
      <p>A torn piece of an old map, found in a chest in the ruined tower. It shows the cave beneath Crow's Tooth as it was before the goblins came. A passage leads from the tower directly into the old tunnels.</p>
      ${img("watchtower-map-fragment.png")}
      <p>An inscription reads: <b>Let the faithful ring the Bell, and let the creatures of darkness flee before its sound.</b></p>`]
  ];
  const made = {created:0, kept:0};
  for (const [name, content] of defs) {
    const existing = game.journal.find(x => x.name === name && marked(x));
    if (existing) { made.kept++; continue; }
    await JournalEntry.create({
      name, folder: folder.id,
      ownership: {default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE},
      pages: [{name: name.replace("HANDOUT - ", ""), type:"text", text:{content, format:1}}],
      flags: s2flags({playerHandout:true})
    });
    made.created++;
  }
  return made;
}

/* -------------------------------------------------------------------------- */
/*  GM dashboard                                                               */
/* -------------------------------------------------------------------------- */
function dashboardPages() {
  return [
    ["Run the Session", `
      <h1>Shadows Over Northwick — GM Dashboard</h1>
      <div class="briar-glen-card"><p><b>Party:</b> four level-1 characters. <b>Length:</b> 3 h 45 min with a break. <b>Job of the session:</b> rebuild the players' confidence after the defeat at the bridge.</p></div>
      <table>
        <tr><th>Clock</th><th>Chapter</th><th>Activate</th><th>Press</th></tr>
        <tr><td>0:00</td><td>I. Morning at the inn (20)</td><td>TOTM 08 for the recap, then TOTM 09</td><td>BG2 - Morning at the Inn · Play BG - Village &amp; Festival</td></tr>
        <tr><td>0:20</td><td>II. Exploring Northwick (40)</td><td>04 - Northwick · TOTM 10 while shopping</td><td>BG2 - Explore Northwick</td></tr>
        <tr><td>1:00</td><td>III. Trouble at the stables (35)</td><td>05 - Northwick Stables</td><td>BG2 - Stable Attack · BG2 - Optional Third Rat · BG2 - Reveal Nibbik</td></tr>
        <tr><td>1:35</td><td>Break (10)</td><td></td><td>BG - Stop All Audio</td></tr>
        <tr><td>1:45</td><td>IV. The goblin prisoner (25)</td><td>TOTM 11</td><td>BG2 - Nibbik's Story</td></tr>
        <tr><td>2:10</td><td>V. The forgotten passage (35)</td><td>TOTM 12 · 06 - Northern Watchtower · TOTM 13</td><td>BG2 - Journey to Watchtower · BG2 - Discover Secret Passage · Play BG - Forest</td></tr>
        <tr><td>2:45</td><td>VI. Return to Crooked Fang Cave (45)</td><td>03 - Crooked Fang Cave · TOTM 04</td><td>BG2 - Return to Cave · BG - Grikka Parley · Play BG - Cave</td></tr>
        <tr><td>3:30</td><td>VII. Resolution or cliffhanger (15)</td><td>TOTM 05 · TOTM 06</td><td>BG - Shrine Reveal · BG - Scratch-Scratch Reveal · Play BG - Scratch-Scratch</td></tr>
      </table>
      <div class="briar-glen-warning"><p><b>The finale will not fit in fifteen minutes.</b> Default to the cliffhanger: stop on BG - Scratch-Scratch Reveal before initiative and open session three with the fight. Run the fight tonight only if the party is standing in the shrine by about 3:00.</p></div>
      <h2>Before the players arrive</h2>
      <ol>
        <li>Confirm the PCs kept their HP, inventory, spell slots and ownership after the update.</li>
        <li>Apply the long rest if session one ended with an uninterrupted night.</li>
        <li>Check the PC tokens on 04 - Northwick. Drag the fourth PC on by hand.</li>
        <li>On 02 - Forest Trail leave two Beginner Goblins at the bridge, hidden. Their orders are to sound the alarm and retreat.</li>
        <li>Press BG - Easy Boss (22 HP) in case the fight happens tonight.</li>
        <li>Keep every handout unshared until it is earned.</li>
      </ol>
      <div class="briar-glen-warning"><p><b>Do not run “Briar Glen - Install Adventure” or “BG - Reset Fog” tonight.</b> The first resets PC HP, spell slots and token positions. The second wipes explored fog.</p></div>`],

    ["Northwick & NPCs", `
      <h1>Northwick</h1>
      <p>A modest trading settlement on an old merchant road, used to travelers, hunters and occasional goblin raids. It has a small town guard and established merchants.</p>
      <h2>Chapter I — Morning at the Copper Lantern</h2>
      <p><b>Read aloud:</b> The smell of fresh bread and woodsmoke greets you as you awaken. Outside your windows, wagon wheels rattle over cobblestones, merchants call to passing customers, and somewhere a blacksmith's hammer rings against an anvil. For the first time since your encounter with the goblins, you feel reasonably safe. Downstairs, the innkeeper is setting out breakfast. As you approach, she looks up from her work. “You lot looked like you'd been through a war last night. Trouble down by Crow's Tooth, was it?”</p>
      <p><b>Recovery:</b> restore HP, spell slots and class resources after an uninterrupted long rest. Breakfast 3 cp each. Last night's lodging follows whatever session one established.</p>
      <p><b>Rumors:</b> roll BG2 - Copper Lantern Rumors. All eight are substantially true. Rumor 6 is misread: it is the spider that fears the Bell.</p>
      <h2>Chapter II — Exploring Northwick</h2>
      <p>Let the players choose where to go. No danger yet.</p>
      <table>
        <tr><th>Location</th><th>NPC</th><th>Use</th></tr>
        <tr><td>The Copper Lantern Inn</td><td>Hilda Barleybrook</td><td>Rest, food and rumors</td></tr>
        <tr><td>Town Guardhouse</td><td>Captain Rowan Hale</td><td>Persuasion 10 map · History 10 · Insight 10 · Persuasion 13 for 10 gp. Always mentions the watchtower.</td></tr>
        <tr><td>Northwick Smithy</td><td>Durgan Ironhand</td><td>Javelin 5 sp, dagger 2 gp, handaxe 5 gp, shield 10 gp, leather 10 gp, warhammer 15 gp, greataxe 30 gp. May loan Gorbech a weapon.</td></tr>
        <tr><td>The Wayfarer's Supply</td><td>Pella Quickstep</td><td>Torch 1 cp, oil 1 sp, rations 5 sp, rope 1 gp, lantern 5 gp, healer's kit 5 gp, Potion of Healing 50 gp. Persuasion 12 for 10% off mundane gear.</td></tr>
        <tr><td>Chapel of the Dawn</td><td>Sister Elowen</td><td>Legend of Saint Arlen. May donate one Potion of Healing.</td></tr>
      </table>
      <p><b>Tonight can pay out:</b> 32 gp (Hale 10, stable owner 10, watchtower cache 12), two free Potions of Healing (Elowen, cache), a loaned weapon and a free night's lodging.</p>
      <p><b>Tables:</b> BG2 - Northwick Street Events, BG2 - Merchant Conversations.</p>`],

    ["Stables & Nibbik", `
      <h1>Chapter III — Trouble at the Stables</h1>
      <p><b>Read aloud:</b> “Rats! They're the size of bloody dogs! Someone help me!”</p>
      <p>Two giant rats came in through a damaged drain. Finn Ashwood is trapped behind a wooden partition. <b>Objective:</b> drive off the rats and rescue Finn.</p>
      <div class="briar-glen-card"><p><b>Giant Rat</b> · AC 12 · HP 5 · Speed 30 ft. <b>Bite:</b> +4 to hit, 1d4 + 2 piercing. <b>Pack Tactics:</b> advantage when a qualifying ally is adjacent to the target.</p></div>
      <ul>
        <li>The rats threaten Finn first. They do not pile onto one PC.</li>
        <li>Encourage movement, ranged attacks, spells, cover and the Help action.</li>
        <li><b>Going badly:</b> a wounded rat escapes through the drain.</li>
        <li><b>Comfortably won:</b> BG2 - Optional Third Rat in round three.</li>
      </ul>
      <p><b>Rewards:</b> 10 gp total and a free night at the Copper Lantern. Then BG2 - Reveal Nibbik.</p>
      <h1>Chapter IV — The Goblin Prisoner</h1>
      <p>${NIBBIK_NOTE}</p>
      <p><b>Opening dialogue:</b> “You! Bridge people! No fight! Nibbik no fight!” · “Grikka say protect Bell. Bell keep Scratch-Scratch away. But Scratch-Scratch getting bigger. Getting hungry.” · “Nibbik not going back. Not without help.”</p>
      <table>
        <tr><th>Approach</th><th>DC</th><th>Result</th></tr>
        <tr><td>Medicine</td><td>10</td><td>Treat his injuries and gain his trust.</td></tr>
        <tr><td>Persuasion</td><td>10</td><td>Learn why the Bell was stolen.</td></tr>
        <tr><td>Insight</td><td>10</td><td>Confirm that his fear is genuine.</td></tr>
        <tr><td>Intimidation</td><td>10</td><td>Obtain information, but he remains distrustful.</td></tr>
        <tr><td>Offer food or healing</td><td>—</td><td>He becomes willing to cooperate.</td></tr>
      </table>
      <p>He can mark the alternate entrance on the party's map and, treated kindly, will guide them there. Share HANDOUT - What Nibbik Told Us once he talks.</p>
      <p><b>Not essential:</b> if the party refuses to help him, the watchtower route is still discoverable through Captain Hale and the regional map.</p>`],

    ["Watchtower & Cave", `
      <h1>Chapter V — The Forgotten Passage</h1>
      <p>The watchtower lies about an hour south of Northwick on a ridge overlooking the goblin cave. It was an observation post and emergency escape route.</p>
      <p><b>Read aloud:</b> The trees thin as you climb the ridge. Ahead, the remains of a stone tower rise above the hillside, its upper walls broken and covered with ivy. From here, you can see the bridge where the goblins overwhelmed you. But this time, you are approaching from above.</p>
      <table>
        <tr><th>Challenge</th><th>Check</th><th>DC</th><th>On a failure</th></tr>
        <tr><td>Find the concealed stairway</td><td>Investigation</td><td>10</td><td>Takes additional time.</td></tr>
        <tr><td>Move loose masonry</td><td>Athletics</td><td>10</td><td>Makes noise and alerts a nearby goblin.</td></tr>
        <tr><td>Cross a damaged staircase</td><td>Acrobatics</td><td>10</td><td>1d4 bludgeoning damage.</td></tr>
        <tr><td>Identify old shrine carvings</td><td>Religion</td><td>10</td><td>Meaning remains unclear until later.</td></tr>
        <tr><td>Locate a concealed supply cache</td><td>Perception</td><td>12</td><td>Optional treasure remains undiscovered.</td></tr>
      </table>
      <p>Let players propose alternatives. <b>Cache:</b> 12 gp, two torches, a Potion of Healing and the map fragment. <b>Sentry:</b> one Beginner Goblin; surrenders if wounded or surrounded (BG - Goblin Surrenders).</p>
      <p>The concealed stairway on the tactical map is a secret door. Open it when the party finds it.</p>
      <h1>Chapter VI — Return to Crooked Fang Cave</h1>
      <table>
        <tr><th>Approach</th><th>Advantage</th><th>Risk</th><th>In Foundry</th></tr>
        <tr><td>Return across the bridge</td><td>Familiar terrain</td><td>Goblins are expecting trouble</td><td>02 - Forest Trail, two goblins who sound the alarm and retreat</td></tr>
        <tr><td>Negotiate at the entrance</td><td>May avoid combat entirely</td><td>Requires establishing trust</td><td>Room 1 on the cave map; the pass-phrase helps</td></tr>
        <tr><td>Enter through the watchtower</td><td>Bypasses the bridge defenders</td><td>Unknown underground hazards</td><td>Place PCs at the “Watchtower passage arrival” pin in the Old Tunnel</td></tr>
      </table>
      <p><b>Changed defenses:</b> Grikka has recalled guards to hold the common room against Scratch-Scratch. Only two goblins remain near the bridge.</p>
      <p><b>Grikka's parley:</b> “Bridge people come back? Brave. Or stupid. Maybe both.” · “You want shiny Bell. Grikka wants goblins not eaten. Maybe we make deal.”</p>
      <p>Persuasion DC 10: Grikka lends the Bell for the fight. No check if Nibbik is with the party and trusts them. On a failure Grikka comes to the shrine and rings the Bell himself.</p>`],

    ["Boss, Bell & Endings", `
      <h1>Chapter VII — The Old Shrine</h1>
      <table>
        <tr><th>Setting</th><th>Scratch-Scratch</th><th>Macro</th></tr>
        <tr><td>Very easy</td><td>16 HP</td><td>BG2 - Very Easy Boss</td></tr>
        <tr><td>Recommended</td><td>22 HP</td><td>BG - Easy Boss</td></tr>
        <tr><td>Standard</td><td>30 HP</td><td>BG - Standard Boss</td></tr>
      </table>
      <p>Optional: one Giant Rat (5 HP). Recommended start for this party: 22 HP, no rat.</p>
      <h2>The Bell of Saint Arlen</h2>
      <p>One Action. Scratch-Scratch makes a DC 12 Wisdom save. Failure: Frightened of the bell-ringer until the end of its next turn. Success: no effect, and advantage on later Bell saves.</p>
      <p>Play Scratch-Scratch as a territorial predator. It can retreat into its webbing, hesitate when the Bell rings and change targets. Driving it out of the shrine satisfies Grikka's bargain.</p>
      <h2>Endings</h2>
      <ul>
        <li><b>A — Victory:</b> Bell recovered, return to Briar Glen. Shrine chest, 100 gp reward, level 2. BG - Finale.</li>
        <li><b>B — Cliffhanger (default):</b> the deal is struck, Scratch-Scratch descends. End before initiative.</li>
        <li><b>C — Partial success:</b> alliance made, the party rests or re-equips first. Leave tokens and fog as they are.</li>
      </ul>
      <h2>Character spotlights</h2>
      <ul>
        <li><b>Lady Sunferia:</b> research Saint Arlen, examine inscriptions, light dark passages, historical records. Elowen may know stories of cursed rivers.</li>
        <li><b>Gorbech:</b> help Durgan at the forge, acquire missing weapons, move rubble, rescue Finn, protect the others.</li>
        <li><b>Brash:</b> investigate the stables, negotiate with Nibbik, scout the watchtower, find concealed passages, disarm hazards.</li>
        <li><b>Fourth PC:</b> left open until the sheet is available.</li>
      </ul>`]
  ];
}

/* -------------------------------------------------------------------------- */
/*  Roll tables                                                                */
/* -------------------------------------------------------------------------- */
async function makeSessionTwoTables() {
  const rumors = [
    `Goblins have been stealing food rather than gold.`,
    `A hunter heard something enormous moving inside Crow's Tooth Hill.`,
    `Captain Hale has an old map of the surrounding hills.`,
    `Goblins used to trade occasionally with local hunters.`,
    `An abandoned watchtower once guarded a passage through the hills.`,
    `A merchant claims the goblins are afraid of bells.`,
    `Strange webbing has appeared near the southern road.`,
    `Someone spotted an injured goblin near the town stables.`
  ];

  const street = [
    `A wagon wheel has come off outside the Wayfarer's Supply. Pella is directing three volunteers and helping none of them.`,
    `Two off-duty guards argue over whether the noises from the hills are wolves, wind, or <b>“something with too many legs.”</b>`,
    `A hunter trades a brace of rabbits for lamp oil and mentions he no longer sets snares south of the ridge.`,
    `Children dare each other to touch the old milestone that points toward the watchtower.`,
    `Durgan's hammer stops mid-swing. He steps outside, squints south, shakes his head, and goes back in.`,
    `A tinker is selling small tin bells <b>“guaranteed to keep goblins away.”</b> He has sold eleven today.`,
    `A farm cart arrives with half its sacks slashed open. The farmer says the thieves took the turnips and left the coin box.`,
    `The chapel bell tolls the hour. A stray dog on the green flattens its ears and slinks under a cart.`,
    `A notice on the guardhouse door reads: <b>PATROLS DOUBLED ON THE SOUTH ROAD. TRAVEL IN DAYLIGHT.</b>`,
    `A trader from Briar Glen recognizes the party and asks, a little too loudly, whether the Bell has been found.`,
    `Hilda marches across the square with a basket of bread for the guardhouse and tells the party they look thin.`,
    `A strand of pale webbing drifts down the street on the wind and catches on a shop sign. Nobody wants to pull it off.`
  ];

  const merchants = [
    `<b>Pella:</b> “Rope's the thing. Nobody ever came back from a cave saying they'd brought too much rope.”`,
    `<b>Durgan:</b> “That axe has cut more firewood than goblins. Bring it back the same way.”`,
    `<b>Pella:</b> “I don't haggle before noon. After noon I haggle badly, so come back then.”`,
    `<b>Durgan:</b> “Goblins used to bring me scrap iron. Fair weights, too. Haven't seen one in two weeks.”`,
    `<b>Pella:</b> “Lamp oil's up a copper. Everyone's suddenly afraid of the dark.”`,
    `<b>Durgan:</b> “Shield first, sword second. A dead hero swings nothing.”`,
    `<b>Pella:</b> “A healer's kit is cheaper than a funeral. I checked.”`,
    `<b>Durgan:</b> “You ran? Good. Means you've got sense. Now buy something that means you won't have to.”`
  ];

  const nibbik = [
    `<b>“Nibbik count legs once. Nibbik stop at eight. Maybe more legs.”</b>`,
    `<b>“Grikka not bad boss. Grikka shares stew. Grikka just scared, same as Nibbik.”</b>`,
    `<b>“Big-people town smells like bread. Cave smells like spider now.”</b>`,
    `<b>“Bitey and other Bitey are good rats. Town rats are rude rats.”</b>`,
    `<b>“Old tower has stairs that go down, down, down. Goblins not use. Too many old carvings looking at you.”</b>`,
    `<b>“Bell goes ting, Scratch-Scratch goes back in hole. Bell stops, Scratch-Scratch comes out again.”</b>`,
    `<b>“Nibbik's cousin said spider only eats goblins who snore. Nibbik's cousin snored.”</b>`,
    `<b>“If bridge goblins shout at you, say the words. ‘Bell rings, spider runs.’ Then put hands up. Hands up is important.”</b>`
  ];

  const tower = [
    `A rusted helmet sits on a window ledge, set there carefully a long time ago and never collected.`,
    `Scratched tally marks cover one wall. Someone counted two hundred and twelve days on watch.`,
    `An old signal brazier still holds a crust of ash. A fire lit here would be visible from Northwick.`,
    `A weathered carving shows a robed figure raising a small bell. Its face has been worn smooth by hands.`,
    `Fresh goblin footprints circle the tower once and leave again. They never go near the stairs.`,
    `A thread of pale webbing hangs across the stairwell. It is dry and old, but as thick as twine.`,
    `A soldier's initials and the words <b>QUIET TONIGHT</b> are cut into the lintel above the door.`,
    `Through a gap in the south wall you can see the bridge, small as a toy, and two tiny figures pacing on it.`
  ];

  const defs = [
    ["BG2 - Copper Lantern Rumors", rumors, "Rumors heard over breakfast at the Copper Lantern. All are substantially true; rumor 6 is misread — it is the spider that fears the Bell.", "BG2 - Roll Rumor"],
    ["BG2 - Northwick Street Events", street, "Small incidents to make Northwick feel alive while the party explores.", "BG2 - Roll Street Event"],
    ["BG2 - Merchant Conversations", merchants, "Lines for Pella Quickstep and Durgan Ironhand while the party shops.", "BG2 - Roll Merchant Line"],
    ["BG2 - Nibbik's Goblin Chatter", nibbik, "Things Nibbik says once he trusts the party.", "BG2 - Roll Nibbik Chatter"],
    ["BG2 - Watchtower Discoveries", tower, "Optional details and clues while exploring the Old Northern Watchtower.", "BG2 - Roll Watchtower Discovery"]
  ];
  for (const [name, results, description, macro] of defs) {
    await makeRollTable(name, results, description);
    await makeMacro(macro,
      `const t=game.tables.getName(${JSON.stringify(name)}); if(!t)return ui.notifications.warn(${JSON.stringify(name + " table not found.")}); await t.draw({displayChat:true});`,
      "icons/svg/d20-black.svg");
  }
  return defs.length;
}

/* -------------------------------------------------------------------------- */
/*  Macros                                                                     */
/* -------------------------------------------------------------------------- */
function revealByRoleCommand(sceneName, role, foundMsg, missingMsg, {activate=false, chat=null}={}) {
  return `const s=game.scenes.getName(${JSON.stringify(sceneName)});
if(!s)return ui.notifications.warn(${JSON.stringify("Scene not found: " + sceneName)});
${activate ? "await s.activate();" : ""}
const hidden=s.tokens.filter(t=>t.hidden && t.flags?.[${JSON.stringify(MODULE_ID)}]?.bg2Role===${JSON.stringify(role)});
if(hidden.length){await s.updateEmbeddedDocuments("Token",hidden.map(t=>({_id:t.id,hidden:false}))); ui.notifications.info(${JSON.stringify(foundMsg)});}
else ui.notifications.info(${JSON.stringify(missingMsg)});
${chat ? `await ChatMessage.create({content:${JSON.stringify(chat)}});` : ""}`;
}

async function makeSessionTwoMacros() {
  await makeSceneChatMacro("BG2 - Morning at the Inn", "TOTM 09 - Copper Lantern Inn", SCENE_NORTHWICK,
    `<h2>Morning at the Copper Lantern</h2><p>The smell of fresh bread and woodsmoke greets you as you awaken. Outside your windows, wagon wheels rattle over cobblestones, merchants call to passing customers, and somewhere a blacksmith's hammer rings against an anvil.</p><p>For the first time since your encounter with the goblins, you feel reasonably safe.</p><p>Downstairs, the innkeeper is setting out breakfast. As you approach, she looks up from her work.</p><p><b>“You lot looked like you'd been through a war last night. Trouble down by Crow's Tooth, was it?”</b></p>`,
    "Play Hilda, resolve recovery and breakfast, and roll a rumor or two. Switch when the party steps out into town.");

  await makeMacro("BG2 - Explore Northwick",
    `const s=game.scenes.getName(${JSON.stringify(SCENE_NORTHWICK)}); if(!s)return ui.notifications.warn(${JSON.stringify("Scene not found: " + SCENE_NORTHWICK)}); await s.activate(); ui.notifications.info("Northwick is open. Let the players choose where to go.");`,
    "icons/svg/village.svg");

  await makeMacro("BG2 - Stable Attack",
    revealByRoleCommand(SCENE_STABLES, "stable-rat",
      "Two giant rats revealed. Roll initiative.", "No hidden stable rats found.",
      {activate:true, chat:`<h2>Trouble at the Stables</h2><p>A stable worker runs into the street shouting for help.</p><p><b>“Rats! They're the size of bloody dogs! Someone help me!”</b></p><p>Two giant rats have forced their way in through a damaged drain. A frightened stable hand is trapped behind a wooden partition.</p>`}),
    "icons/svg/combat.svg");

  await makeMacro("BG2 - Optional Third Rat",
    revealByRoleCommand(SCENE_STABLES, "third-rat",
      "Third rat revealed at the drain.", "No hidden third rat found.",
      {chat:`<h2>Something Else in the Drain</h2><p>Claws scrabble on wet stone. A third rat hauls itself out of the broken drain.</p>`}));

  await makeMacro("BG2 - Reveal Nibbik",
    revealByRoleCommand(SCENE_STABLES, "nibbik",
      "Nibbik revealed behind the stable.", "Nibbik's token is already visible or missing.",
      {chat:`<h2>Behind the Stable</h2><p>Something small shifts behind a stack of feed sacks. A wounded goblin presses itself against the wall, both hands raised.</p>`}));

  await makeSceneChatMacro("BG2 - Nibbik's Story", "TOTM 11 - The Goblin Prisoner", SCENE_STABLES,
    `<h2>Nibbik</h2><p><b>“You! Bridge people! No fight! Nibbik no fight!”</b></p><p><b>“Grikka say protect Bell. Bell keep Scratch-Scratch away. But Scratch-Scratch getting bigger. Getting hungry.”</b></p><p><b>“Nibbik not going back. Not without help.”</b></p>`,
    "Run the negotiation here. Food or healing wins his cooperation with no check. Switch back only if the players want tokens on the map.");

  await makeSceneChatMacro("BG2 - Journey to Watchtower", "TOTM 12 - Northern Watchtower", SCENE_WATCHTOWER,
    `<h2>The Old Northern Watchtower</h2><p>The trees thin as you climb the ridge. Ahead, the remains of a stone tower rise above the hillside, its upper walls broken and covered with ivy.</p><p>From here, you can see the bridge where the goblins overwhelmed you.</p><p>But this time, you are approaching from above.</p>`,
    "Let the view land. Switch when the party starts searching the ruin.");

  await makeSceneChatMacro("BG2 - Discover Secret Passage", "TOTM 13 - Forgotten Passage", SCENE_CAVE,
    `<h2>The Forgotten Passage</h2><p>Behind the fallen masonry, worn steps wind down into the hill. The air that rises from below is cold and smells of old stone.</p><p>Cut into the wall beside the first step: <b>Let the faithful ring the Bell, and let the creatures of darkness flee before its sound.</b></p>`,
    "Share HANDOUT - Watchtower Map Fragment if the party found the cache. Switch when they reach the bottom, and place their tokens at the “Watchtower passage arrival” pin in the Old Tunnel.");

  await makeMacro("BG2 - Return to Cave",
    `const s=game.scenes.getName(${JSON.stringify(SCENE_CAVE)}); if(!s)return ui.notifications.warn(${JSON.stringify("Scene not found: " + SCENE_CAVE)}); await s.activate(); ui.notifications.info("Crooked Fang Cave is active. Fog was not reset. Watchtower route: place PCs at the 'Watchtower passage arrival' pin.");`,
    "icons/svg/cave.svg");

  await makeMacro("BG2 - Very Easy Boss",
    `const a=game.actors.getName("Scratch-Scratch"); if(!a)return ui.notifications.warn("Scratch-Scratch not found."); await a.update({"system.attributes.hp.value":16,"system.attributes.hp.max":16}); ui.notifications.info("Scratch-Scratch set to 16 HP.");`);

  await makeMacro("BG2 - GM Dashboard",
    `const j=game.journal.getName(${JSON.stringify(DASHBOARD)}); if(!j)return ui.notifications.warn(${JSON.stringify(DASHBOARD + " not found. Run BG2 - Install Session Two.")}); j.sheet.render(true);`,
    "icons/svg/book.svg");
}

/* -------------------------------------------------------------------------- */
/*  Scenes                                                                     */
/* -------------------------------------------------------------------------- */
async function buildNorthwick(folder, journal, npcActors) {
  const L = S2_LAYOUT.northwick;
  const {scene, created} = await createTacticalScene(L, folder, journal);
  if (!created) return {scene, created};
  const G = "v0.10.0-northwick";
  const walls = L.buildings.flatMap(b => rectWalls(b.rect, G));
  await scene.createEmbeddedDocuments("Wall", walls);
  await addNotes(scene, journal, L.buildings.map(b => ({
    x: b.door[0], y: b.door[1],
    text: b.npc ? `${b.label} — ${b.npc}: ${b.purpose}` : `${b.label} — ${b.purpose}`
  })));
  for (const b of L.buildings) {
    if (b.npc && b.npcAt) await placeToken(scene, npcActors[b.npc], b.npcAt, {hidden:false, role:"townsfolk"});
  }
  await placePCTokens(scene, L.pcStart);
  return {scene, created};
}

async function buildStables(folder, journal, actors) {
  const L = S2_LAYOUT.stables;
  const {scene, created} = await createTacticalScene(L, folder, journal);
  if (!created) return {scene, created};
  const G = "v0.10.0-stables";
  const [x1,y1,x2,y2] = L.building;
  const walls = [
    wallSeg(x1,y1,x2,y1,0,G), wallSeg(x2,y1,x2,y2,0,G), wallSeg(x2,y2,x1,y2,0,G),
    wallSeg(x1,y2,x1,L.doorGap[3],0,G), wallSeg(x1,L.doorGap[1],x1,y1,0,G),
    ...L.stallStubs.map(s => moveOnly(s, G)),
    ...L.partition.map(s => moveOnly(s, G)),
    moveOnly(L.partitionGate, G, 1)
  ];
  await scene.createEmbeddedDocuments("Wall", walls);
  await addNotes(scene, journal, L.notes);
  for (const at of L.rats) await placeToken(scene, actors.rat, at, {hidden:true, role:"stable-rat"});
  await placeToken(scene, actors.rat, L.thirdRat, {hidden:true, role:"third-rat"});
  await placeToken(scene, actors.finn, L.finn, {hidden:false, role:"finn"});
  await placeToken(scene, actors.nibbik, L.nibbik, {hidden:true, role:"nibbik"});
  await placePCTokens(scene, L.pcStart);
  return {scene, created};
}

async function buildWatchtower(folder, journal, actors) {
  const L = S2_LAYOUT.watchtower;
  const {scene, created} = await createTacticalScene(L, folder, journal);
  if (!created) return {scene, created};
  const G = "v0.10.0-watchtower";
  const walls = [
    ...L.towerWalls.map(s => wallSeg(...s, 0, G)),
    ...L.stairChamber.map(s => wallSeg(...s, 0, G)),
    wallSeg(...L.secretDoor, 2, G),
    ...caveMovePoly(L.cliff, G)
  ];
  await scene.createEmbeddedDocuments("Wall", walls);
  await addNotes(scene, journal, L.notes);
  await placeToken(scene, actors.goblin, L.sentry, {hidden:true, role:"sentry"});
  await placePCTokens(scene, L.pcStart);
  return {scene, created};
}

/* -------------------------------------------------------------------------- */
/*  Installer                                                                  */
/* -------------------------------------------------------------------------- */
async function installSessionTwo() {
  if (!game.user.isGM) return ui.notifications.warn("Only a GM can install Briar Glen content.");
  if (game.system.id !== "dnd5e") return ui.notifications.error("This adventure requires D&D5e.");
  ui.notifications.info("Installing Briar Glen session two: Shadows Over Northwick...");

  const report = {version:VERSION, scenesCreated:[], scenesKept:[], caveNoteAdded:false, sessionOneFound:true};

  const cave = game.scenes.find(s => s.name === SCENE_CAVE && marked(s)) ?? null;
  if (!cave) {
    report.sessionOneFound = false;
    ui.notifications.warn("Briar Glen session-one content was not found. On a new world, run 'Briar Glen - Install Adventure' first.");
  }

  const sceneFolder = await makeFolder("Briar Glen - Scenes", "Scene");
  const actorFolder = await makeFolder("Briar Glen - NPCs & Monsters", "Actor");
  const journalFolder = await makeFolder("Briar Glen - Session Two", "JournalEntry");

  // GM guide, handouts, tables, macros.
  const dashboard = await upsertGuideJournal(DASHBOARD, journalFolder, dashboardPages());
  report.handouts = await makeSessionTwoHandouts(journalFolder);
  report.tables = await makeSessionTwoTables();
  await makeSessionTwoMacros();

  // Theater-of-the-mind scenes.
  for (const [name, file] of S2_LAYOUT.theater) await createTheaterScene(name, file);

  // Actors. Townsfolk follow the v0.3 civilian pattern.
  const npcActors = {};
  for (const npc of S2_LAYOUT.npcs) {
    if (npc.name === "Nibbik") continue;
    npcActors[npc.name] = await makeCivilianNPC(npc.name, npc.slug, actorFolder, NPC_BIOS[npc.name]);
  }

  // Nibbik: wounded goblin, 2 of 5 HP. HP is set once, when he is first created.
  let nibbik = game.actors.find(a => a.name === "Nibbik" && marked(a));
  if (!nibbik) {
    nibbik = await cloneNPC("Goblin", "Nibbik", 5, actorFolder, NIBBIK_NOTE);
    await applyActorArt(nibbik, "nibbik");
    try {
      await nibbik.update({
        "system.attributes.hp.value": 2,
        "prototypeToken.disposition": CONST.TOKEN_DISPOSITIONS.NEUTRAL
      });
    } catch (err) { console.warn(`${MODULE_ID} | Nibbik override warning`, err); }
  }

  // Reused session-one creatures. cloneNPC returns the existing Actor untouched.
  const rat = await cloneNPC("Giant Rat", "Giant Rat - Briar Glen", 5, actorFolder,
    "Use one in the final fight; reveal a second only if the party is doing well.");
  const goblin = await cloneNPC("Goblin", "Beginner Goblin", 5, actorFolder,
    "Beginner version: use imperfect tactics. Flee or surrender when appropriate.");

  // Tactical scenes. Walls, notes and tokens are placed only on a scene created just now.
  const built = [
    await buildNorthwick(sceneFolder, dashboard, npcActors),
    await buildStables(sceneFolder, dashboard, {rat, finn:npcActors["Finn Ashwood"], nibbik}),
    await buildWatchtower(sceneFolder, dashboard, {goblin})
  ];
  for (const {scene, created} of built) (created ? report.scenesCreated : report.scenesKept).push(scene.name);

  // The one change to a session-one scene: a GM pin where the watchtower passage comes out.
  if (cave) {
    const a = S2_LAYOUT.caveArrival;
    report.caveNoteAdded = (await addNotes(cave, dashboard, [{x:a.x, y:a.y, text:a.text, icon:"icons/svg/door-secret-outline.svg"}])) > 0;
  }

  ui.notifications.info(`Briar Glen v${VERSION}: Shadows Over Northwick is ready. Player characters, fog and scenes 01-03 were not changed. Open 'BG2 - GM Dashboard' to run the session.`);
  console.log(`${MODULE_ID} | session two install report`, report);
  return report;
}

Hooks.once("init", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = {...(mod.api ?? {}), installSessionTwo};
});

Hooks.once("ready", async () => {
  if (!game.user.isGM) return;
  if (!game.macros.find(m => m.name === "BG2 - Install Session Two")) {
    await Macro.create({
      name: "BG2 - Install Session Two", type: "script",
      command: `await game.modules.get("${MODULE_ID}").api.installSessionTwo();`,
      img: "icons/svg/house.svg",
      flags: s2flags()
    });
    ui.notifications.info("Briar Glen v0.10.0: run 'BG2 - Install Session Two' once to add Shadows Over Northwick. In a campaign in progress, do not rerun 'Briar Glen - Install Adventure'.");
  }
});

export { installSessionTwo };
