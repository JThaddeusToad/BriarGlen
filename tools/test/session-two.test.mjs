// node tools/test/session-two.test.mjs [packageDir]
// Exercises both installers against the mock and checks the upgrade-safety rules.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {installMock, log, runMacro} from "./mock-foundry.mjs";

const pkgDir = process.argv[2] ?? null;
const {mod} = installMock();
const {S2_LAYOUT} = await import("../../scripts/session-two.mjs");
await Hooks._run("init");
assert.equal(typeof mod.api.installAdventure, "function", "session-one installer still exposed");
assert.equal(typeof mod.api.installSessionTwo, "function", "session-two installer exposed");
await Hooks._run("ready");
assert.ok(game.macros.getName("Briar Glen - Install Adventure"));
assert.ok(game.macros.getName("BG2 - Install Session Two"));

const results = [];
const ok = (name, fn) => { fn(); results.push(name); };
const snap = docs => JSON.stringify(docs.map(d => d.toObject()));
const sceneNames = () => game.scenes.map(s => s.name);

// ---- a world that has played session one -------------------------------------------------
await mod.api.installAdventure();
const s1Scenes = ["01 - Briar Glen", "02 - Forest Trail", "03 - Crooked Fang Cave"].map(n => game.scenes.getName(n));
s1Scenes.forEach(s => assert.ok(s, "session-one scene exists"));
const pcs = game.actors.filter(a => a.type === "character");
assert.equal(pcs.length, 3, "three supplied PCs");
// simulate play: damage, spent slots, loot, a moved token, a revealed goblin, a hand-made fourth PC
await game.actors.getName("Lady Sunferia").update({"system.attributes.hp.value": 2, "system.spells.spell1.value": 0});
await game.actors.getName("Brash").update({"system.attributes.hp.value": 4});
await game.actors.getName("Gorbech").createEmbeddedDocuments("Item", [{name: "Goblin Knife", type: "weapon"}]);
const forest = game.scenes.getName("02 - Forest Trail");
const brashTok = forest.tokens.find(t => t.name === "Brash");
await forest.updateEmbeddedDocuments("Token", [{_id: brashTok.id, x: 2100, y: 1200}]);
const gob = forest.tokens.find(t => t.hidden);
await forest.updateEmbeddedDocuments("Token", [{_id: gob.id, hidden: false}]);
await Actor.create({name: "Fourth Hero", type: "character", system: {attributes: {hp: {value: 9, max: 9}}}});

const before = {
  characters: snap(game.actors.filter(a => a.type === "character")),
  party: snap(game.actors.filter(a => a.type === "group")),
  s1Actors: snap(game.actors.filter(a => a.type === "npc")),
  village: snap([s1Scenes[0]]), forest: snap([s1Scenes[1]]),
  caveNoNotes: JSON.stringify({...s1Scenes[2].toObject(), notes: null}),
  caveNotes: s1Scenes[2].notes.size,
  s1Journals: snap(game.journal.contents), s1Tables: snap(game.tables.contents),
  s1Macros: snap(game.macros.contents), playlists: snap(game.playlists.contents), items: snap(game.items.contents)
};

// ---- first run ---------------------------------------------------------------------------
log.writes.length = 0; log.activations.length = 0;
const report = await mod.api.installSessionTwo();

ok("PC actors untouched (HP, slots, inventory, ownership)", () =>
  assert.equal(snap(game.actors.filter(a => a.type === "character")), before.characters));
ok("party group actor untouched", () => assert.equal(snap(game.actors.filter(a => a.type === "group")), before.party));
ok("no write of any kind targets a character actor", () =>
  assert.equal(log.writes.filter(w => w.doc === "Actor" && pcs.some(p => p.name === w.name)).length, 0));
ok("scene 01 untouched", () => assert.equal(snap([s1Scenes[0]]), before.village));
ok("scene 02 untouched (moved token, revealed goblin kept)", () => assert.equal(snap([s1Scenes[1]]), before.forest));
ok("scene 03 unchanged apart from one added GM note", () => {
  assert.equal(JSON.stringify({...s1Scenes[2].toObject(), notes: null}), before.caveNoNotes);
  assert.equal(s1Scenes[2].notes.size, before.caveNotes + 1);
  assert.ok(s1Scenes[2].notes.some(n => n.text === S2_LAYOUT.caveArrival.text));
  assert.equal(report.caveNoteAdded, true);
});
ok("session-one NPC actors, journals, tables, macros, playlists, items untouched", () => {
  const s1 = JSON.parse(before.s1Actors).map(a => a._id);
  assert.equal(snap(game.actors.filter(a => s1.includes(a.id))), before.s1Actors);
  for (const [coll, key] of [["journal", "s1Journals"], ["tables", "s1Tables"], ["macros", "s1Macros"], ["playlists", "playlists"], ["items", "items"]]) {
    const ids = JSON.parse(before[key]).map(d => d._id);
    assert.equal(snap(game[coll].filter(d => ids.includes(d.id))), before[key], `${coll} changed`);
  }
});
ok("fog never reset, no scene activated by the installer", () => {
  assert.equal(log.fogResets, 0); assert.deepEqual(log.activations, []);
});
ok("nine new scenes with the specified settings", () => {
  for (const key of ["northwick", "stables", "watchtower"]) {
    const L = S2_LAYOUT[key], s = game.scenes.getName(L.scene);
    assert.ok(s, L.scene);
    assert.deepEqual([s.width, s.height, s.grid.size, s.grid.distance, s.tokenVision, s.fog.mode], [4000, 3000, 100, 5, true, 2]);
    assert.equal(s.environment.darknessLevel, L.darkness);
    assert.equal(s.environment.globalLight.enabled, 1);
  }
  for (const [name] of S2_LAYOUT.theater) {
    const s = game.scenes.getName(name);
    assert.deepEqual([s.width, s.height, s.grid.type, s.tokenVision, s.fog.mode], [1920, 1080, 0, false, 0]);
  }
  assert.deepEqual(report.scenesCreated, ["04 - Northwick", "05 - Northwick Stables", "06 - Northern Watchtower"]);
});
ok("seven new actors; Nibbik at 2 of 5 HP; rats and sentry reuse session-one actors", () => {
  for (const n of S2_LAYOUT.npcs) assert.ok(game.actors.getName(n.name), n.name);
  const nib = game.actors.getName("Nibbik");
  assert.deepEqual([nib.system.attributes.hp.value, nib.system.attributes.hp.max], [2, 5]);
  assert.equal(game.actors.filter(a => a.name === "Giant Rat - Briar Glen").length, 1);
  assert.equal(game.actors.filter(a => a.name === "Beginner Goblin").length, 1);
});
ok("five tables: 8, 12, 8, 8, 8 entries", () => {
  const want = {"BG2 - Copper Lantern Rumors": 8, "BG2 - Northwick Street Events": 12, "BG2 - Merchant Conversations": 8,
    "BG2 - Nibbik's Goblin Chatter": 8, "BG2 - Watchtower Discoveries": 8};
  for (const [n, c] of Object.entries(want)) { const t = game.tables.getName(n); assert.equal(t.results.size, c, n); assert.equal(t.formula, `1d${c}`); }
});
const SPEC_MACROS = ["BG2 - Morning at the Inn", "BG2 - Explore Northwick", "BG2 - Stable Attack", "BG2 - Optional Third Rat",
  "BG2 - Reveal Nibbik", "BG2 - Nibbik's Story", "BG2 - Journey to Watchtower", "BG2 - Discover Secret Passage",
  "BG2 - Return to Cave", "BG2 - Very Easy Boss", "BG2 - GM Dashboard"];
ok("eleven specified macros exist", () => SPEC_MACROS.forEach(n => assert.ok(game.macros.getName(n), n)));
ok("five handouts, GM-only by default; dashboard has five pages", () => {
  const h = game.journal.filter(j => j.getFlag("stolen-bell-briar-glen", "playerHandout") && j.getFlag("stolen-bell-briar-glen", "sessionTwo"));
  assert.equal(h.length, 5); h.forEach(j => assert.equal(j.ownership.default, 0));
  assert.equal(game.journal.getName("Briar Glen 2 - GM Dashboard").pages.size, 5);
});

// ---- geometry ----------------------------------------------------------------------------
const inRect = ([x, y], [x1, y1, x2, y2]) => x >= x1 && x < x2 && y >= y1 && y < y2;
ok("tokens, notes and walls are in bounds; tokens sit on the grid", () => {
  for (const key of ["northwick", "stables", "watchtower"]) {
    const s = game.scenes.getName(S2_LAYOUT[key].scene);
    for (const t of s.tokens) { assert.ok(t.x >= 0 && t.x <= 3900 && t.y >= 0 && t.y <= 2900, `${s.name} ${t.name}`); assert.equal(t.x % 100, 0); assert.equal(t.y % 100, 0); }
    for (const n of s.notes) assert.ok(n.x >= 0 && n.x <= 4000 && n.y >= 0 && n.y <= 3000);
    for (const w of s.walls) w.c.forEach((v, i) => assert.ok(v >= 0 && v <= (i % 2 ? 3000 : 4000)));
    assert.equal(new Set(s.tokens.map(t => `${t.x},${t.y}`)).size, s.tokens.size, `${s.name}: no stacked tokens`);
  }
});
ok("Northwick: nobody starts inside a building footprint", () => {
  const L = S2_LAYOUT.northwick, s = game.scenes.getName(L.scene);
  for (const t of s.tokens) for (const b of L.buildings) assert.ok(!inRect([t.x + 50, t.y + 50], b.rect), `${t.name} in ${b.label}`);
  assert.equal(s.tokens.filter(t => t.flags["stolen-bell-briar-glen"].bg2Role === "townsfolk").length, 5);
  assert.equal(s.tokens.filter(t => t.actorLink).length, 3, "three linked PC tokens");
});
ok("Stables: rats and Finn inside, Finn behind the partition, Nibbik and PCs outside; correct hidden states", () => {
  const L = S2_LAYOUT.stables, s = game.scenes.getName(L.scene), role = r => s.tokens.filter(t => t.flags["stolen-bell-briar-glen"].bg2Role === r);
  const c = t => [t.x + 50, t.y + 50];
  assert.equal(role("stable-rat").length, 2); assert.equal(role("third-rat").length, 1);
  [...role("stable-rat"), ...role("third-rat")].forEach(t => { assert.ok(inRect(c(t), L.building)); assert.equal(t.hidden, true); });
  const finn = role("finn")[0]; assert.ok(inRect(c(finn), [2400, 1100, 2600, 1300])); assert.equal(finn.hidden, false);
  role("stable-rat").forEach(t => assert.ok(!inRect(c(t), [2400, 1100, 2600, 1300])));
  const nib = role("nibbik")[0]; assert.ok(!inRect(c(nib), L.building)); assert.equal(nib.hidden, true);
  s.tokens.filter(t => t.actorLink).forEach(t => assert.ok(!inRect(c(t), L.building)));
  assert.ok(inRect(c(role("third-rat")[0]), [2300, 1600, 2600, 1800]), "third rat by the drain");
});
ok("Watchtower: one hidden sentry, a secret door, PCs start north of the tower", () => {
  const L = S2_LAYOUT.watchtower, s = game.scenes.getName(L.scene);
  const sentry = s.tokens.filter(t => t.flags["stolen-bell-briar-glen"].bg2Role === "sentry");
  assert.equal(sentry.length, 1); assert.equal(sentry[0].hidden, true);
  assert.equal(s.walls.filter(w => w.door === 2).length, 1);
  s.tokens.filter(t => t.actorLink).forEach(t => assert.ok(t.y < L.tower[1]));
  assert.equal(s.notes.size, L.notes.length);
});

// ---- macros ------------------------------------------------------------------------------
ok("every macro command parses", () => game.macros.forEach(m => new (Object.getPrototypeOf(async function () {}).constructor)(m.command)));
const stables = game.scenes.getName("05 - Northwick Stables");
const hiddenRoles = () => stables.tokens.filter(t => t.hidden).map(t => t.flags["stolen-bell-briar-glen"].bg2Role).sort();
log.activations.length = 0; log.chat.length = 0;
await runMacro("BG2 - Stable Attack");
ok("Stable Attack activates 05, reveals exactly the two rats, posts Finn's shout", () => {
  assert.deepEqual(log.activations, ["05 - Northwick Stables"]); assert.deepEqual(hiddenRoles(), ["nibbik", "third-rat"]);
  assert.match(log.chat.at(-1).content, /size of bloody dogs/);
});
await runMacro("BG2 - Optional Third Rat");
ok("Optional Third Rat reveals only the third rat", () => assert.deepEqual(hiddenRoles(), ["nibbik"]));
await runMacro("BG2 - Reveal Nibbik");
ok("Reveal Nibbik reveals Nibbik", () => assert.deepEqual(hiddenRoles(), []));
await runMacro("BG2 - Very Easy Boss");
ok("Very Easy Boss sets Scratch-Scratch to 16 HP", () => {
  const a = game.actors.getName("Scratch-Scratch"); assert.deepEqual([a.system.attributes.hp.value, a.system.attributes.hp.max], [16, 16]);
});
for (const [macro, totm] of [["BG2 - Morning at the Inn", "TOTM 09 - Copper Lantern Inn"], ["BG2 - Nibbik's Story", "TOTM 11 - The Goblin Prisoner"],
  ["BG2 - Journey to Watchtower", "TOTM 12 - Northern Watchtower"], ["BG2 - Discover Secret Passage", "TOTM 13 - Forgotten Passage"]]) {
  log.activations.length = 0; log.dialogs.length = 0; await runMacro(macro);
  ok(`${macro} activates ${totm} and offers the tactical map`, () => { assert.deepEqual(log.activations, [totm]); assert.equal(log.dialogs.length, 1); });
}
log.activations.length = 0; await runMacro("BG2 - Explore Northwick"); await runMacro("BG2 - Return to Cave");
ok("Explore Northwick and Return to Cave activate their scenes; fog still never reset", () => {
  assert.deepEqual(log.activations, ["04 - Northwick", "03 - Crooked Fang Cave"]); assert.equal(log.fogResets, 0);
});
await runMacro("BG2 - GM Dashboard");
ok("GM Dashboard opens the session-two journal", () => assert.equal(log.rendered.at(-1), "Briar Glen 2 - GM Dashboard"));
for (const m of ["BG2 - Roll Rumor", "BG2 - Roll Street Event", "BG2 - Roll Merchant Line", "BG2 - Roll Nibbik Chatter", "BG2 - Roll Watchtower Discovery"]) await runMacro(m);
ok("five roll macros draw from their tables", () => assert.equal(log.draws.length, 5));

// ---- second run: nothing the table has changed may be reset ------------------------------
await game.actors.getName("Nibbik").update({"system.attributes.hp.value": 5});
const handout = game.journal.getName("HANDOUT - Regional Map");
await handout.update({"ownership.default": 2});
const pcTok = stables.tokens.find(t => t.actorLink);
await stables.updateEmbeddedDocuments("Token", [{_id: pcTok.id, x: 1900, y: 1500}]);
const tower = game.scenes.getName("06 - Northern Watchtower");
const door = tower.walls.find(w => w.door === 2);
await tower.updateEmbeddedDocuments("Wall", [{_id: door.id, ds: 1}]);
const beforeSecond = {
  counts: ["scenes", "actors", "journal", "macros", "tables", "folders"].map(c => game[c].size),
  scenes: snap(game.scenes.contents), actors: snap(game.actors.contents),
  handouts: snap(game.journal.filter(j => j.getFlag("stolen-bell-briar-glen", "playerHandout")))
};
log.activations.length = 0;
const second = await mod.api.installSessionTwo();
ok("second run creates no documents", () =>
  assert.deepEqual(["scenes", "actors", "journal", "macros", "tables", "folders"].map(c => game[c].size), beforeSecond.counts));
ok("second run leaves every scene exactly as played (tokens, revealed rats, opened secret door, cave note not duplicated)", () =>
  assert.equal(snap(game.scenes.contents), beforeSecond.scenes));
ok("second run leaves every actor as played (PCs, healed Nibbik, 16 HP boss)", () => assert.equal(snap(game.actors.contents), beforeSecond.actors));
ok("second run keeps a shared handout shared", () => {
  assert.equal(snap(game.journal.filter(j => j.getFlag("stolen-bell-briar-glen", "playerHandout"))), beforeSecond.handouts);
  assert.equal(handout.ownership.default, 2);
});
ok("second run reports kept scenes and no cave note", () => {
  assert.deepEqual(second.scenesCreated, []); assert.equal(second.scenesKept.length, 3); assert.equal(second.caveNoteAdded, false);
  assert.deepEqual(log.activations, []); assert.equal(log.fogResets, 0);
});

// ---- packaged assets ---------------------------------------------------------------------
if (pkgDir) {
  const refs = new Set();
  const scan = v => { if (typeof v === "string") for (const m of v.matchAll(/modules\/stolen-bell-briar-glen\/([\w\-./]+\.(?:png|jpg|webp|mp3|pdf))/g)) refs.add(m[1]); else if (v && typeof v === "object") Object.values(v).forEach(scan); };
  for (const c of ["scenes", "actors", "journal", "items", "playlists", "macros"]) game[c].forEach(d => scan(d.toObject()));
  const missing = [...refs].filter(r => !fs.existsSync(path.join(pkgDir, r)));
  ok(`all ${refs.size} asset paths referenced by the installed world exist in the package`, () => assert.deepEqual(missing, []));
  const manifest = JSON.parse(fs.readFileSync(path.join(pkgDir, "module.json"), "utf8"));
  ok("module.json lists both scripts and they exist", () => {
    assert.deepEqual(manifest.esmodules, ["scripts/briar-glen.mjs", "scripts/session-two.mjs"]);
    manifest.esmodules.forEach(f => assert.ok(fs.existsSync(path.join(pkgDir, f))));
  });
}

console.log(results.map(r => `ok  ${r}`).join("\n"));
console.log(`\n${results.length} checks passed`);
