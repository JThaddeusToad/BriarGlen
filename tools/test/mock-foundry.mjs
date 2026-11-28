// Minimal Foundry VTT stand-in for exercising the Briar Glen installers under Node.
// It models only what the module scripts touch. It is not a substitute for a test
// in a real Foundry world.
let nextId = 1;
const newId = () => `id${String(nextId++).padStart(5, "0")}`;

function deepClone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
function expand(changes) {
  const out = {};
  for (const [k, v] of Object.entries(changes)) {
    if (!k.includes(".")) { out[k] = v; continue; }
    const parts = k.split("."); let cur = out;
    parts.forEach((p, i) => { if (i === parts.length - 1) cur[p] = v; else cur = (cur[p] ??= {}); });
  }
  return out;
}
function mergeObject(target, source, {inplace = true} = {}) {
  const t = inplace ? target : deepClone(target);
  for (const [k, v] of Object.entries(expand(source))) {
    if (isObj(v) && isObj(t[k])) mergeObject(t[k], v); else t[k] = isObj(v) ? deepClone(v) : v;
  }
  return t;
}

export class Coll {
  constructor() { this._a = []; }
  get size() { return this._a.length; }
  get contents() { return [...this._a]; }
  [Symbol.iterator]() { return this._a[Symbol.iterator](); }
  find(f) { return this._a.find(f); }
  filter(f) { return this._a.filter(f); }
  some(f) { return this._a.some(f); }
  map(f) { return this._a.map(f); }
  forEach(f) { return this._a.forEach(f); }
  get(id) { return this._a.find(d => d.id === id); }
  getName(n) { return this._a.find(d => d.name === n); }
  _add(d) { this._a.push(d); return d; }
  _remove(ids) { this._a = this._a.filter(d => !ids.includes(d.id)); }
}

const EMBED = {Token: "tokens", Wall: "walls", AmbientLight: "lights", Note: "notes",
  JournalEntryPage: "pages", TableResult: "results", PlaylistSound: "sounds", Item: "items"};

export const log = {writes: [], chat: [], notices: [], fogResets: 0, activations: [], rendered: [], draws: [], dialogs: []};

class Doc {
  constructor(data, embeds = [], parent = null) {
    const d = deepClone(data) ?? {};
    this.id = d._id ?? newId(); delete d._id;
    this.parent = parent;
    for (const e of embeds) {
      this[e] = new Coll();
      const kind = Object.keys(EMBED).find(k => EMBED[k] === e);
      for (const child of d[e] ?? []) this[e]._add(new Doc(child, kind === "Item" ? [] : [], this));
      delete d[e];
    }
    this._embeds = embeds;
    Object.assign(this, d);
    this.flags ??= {};
  }
  getFlag(scope, key) { return this.flags?.[scope]?.[key]; }
  async update(changes) {
    const c = deepClone(changes); delete c._id;
    log.writes.push({doc: this.documentName ?? "embedded", name: this.name, keys: Object.keys(c)});
    mergeObject(this, c);
    return this;
  }
  toObject() {
    const o = {};
    for (const [k, v] of Object.entries(this)) {
      if (k === "parent" || k === "_embeds" || k === "documentName" || typeof v === "function") continue;
      if (v instanceof Coll) o[k] = v.map(x => x.toObject());
      else if (k === "id") o._id = v;
      else o[k] = deepClone(v);
    }
    return o;
  }
  async createEmbeddedDocuments(kind, arr) {
    const coll = this[EMBED[kind]]; if (!coll) throw new Error(`no embedded ${kind} on ${this.documentName}`);
    log.writes.push({doc: this.documentName, name: this.name, embedded: kind, op: "create", n: arr.length});
    return arr.map(d => coll._add(new Doc(d, [], this)));
  }
  async updateEmbeddedDocuments(kind, arr) {
    const coll = this[EMBED[kind]];
    log.writes.push({doc: this.documentName, name: this.name, embedded: kind, op: "update", n: arr.length});
    return arr.map(u => { const d = coll.get(u._id); if (!d) throw new Error(`missing ${kind} ${u._id}`); const c = deepClone(u); delete c._id; mergeObject(d, c); return d; });
  }
  async deleteEmbeddedDocuments(kind, ids) {
    log.writes.push({doc: this.documentName, name: this.name, embedded: kind, op: "delete", n: ids.length});
    this[EMBED[kind]]._remove(ids);
  }
}

function docClass(documentName, collection, embeds, extra = {}) {
  const C = class extends Doc {
    constructor(data) { super(data, embeds); this.documentName = documentName; Object.assign(this, extra.instance?.(this) ?? {}); }
    static async create(data) {
      if (!data?.name) throw new Error(`${documentName}.create without a name`);
      log.writes.push({doc: documentName, name: data.name, op: "create"});
      return game[collection]._add(new C(data));
    }
  };
  return C;
}

export function installMock({users = ["Gamemaster", "zannapie", "gavineklund", "techiki"]} = {}) {
  nextId = 1;
  for (const k of Object.keys(log)) log[k] = Array.isArray(log[k]) ? [] : 0;
  const hooks = {init: [], ready: []};
  globalThis.Hooks = {once: (n, f) => hooks[n].push(f), _run: async n => { for (const f of hooks[n].splice(0)) await f(); }};
  globalThis.CONST = {
    DOCUMENT_OWNERSHIP_LEVELS: {NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3},
    TOKEN_DISPOSITIONS: {SECRET: -2, HOSTILE: -1, NEUTRAL: 0, FRIENDLY: 1},
    TOKEN_DISPLAY_MODES: {NONE: 0, CONTROL: 10, OWNER_HOVER: 20, HOVER: 30, OWNER: 40, ALWAYS: 50},
    TABLE_RESULT_TYPES: {TEXT: "text"}
  };
  globalThis.foundry = {utils: {mergeObject, deepClone},
    applications: {api: {DialogV2: class { constructor(cfg) { this.cfg = cfg; } render() { log.dialogs.push(this.cfg); return this; } }}}};
  globalThis.ui = {notifications: {
    info: m => log.notices.push(["info", m]), warn: m => log.notices.push(["warn", m]), error: m => log.notices.push(["error", m])}};
  globalThis.ChatMessage = {create: async d => { log.chat.push(d); return d; }};
  const mod = {};
  globalThis.game = {
    user: {isGM: true, targets: new Set()}, system: {id: "dnd5e"},
    modules: {get: () => mod}, packs: [],
    folders: new Coll(), actors: new Coll(), scenes: new Coll(), journal: new Coll(), macros: new Coll(),
    tables: new Coll(), playlists: new Coll(), items: new Coll(), users: new Coll()
  };
  users.forEach(n => game.users._add({id: newId(), name: n}));
  globalThis.Folder = docClass("Folder", "folders", []);
  globalThis.Item = docClass("Item", "items", []);
  globalThis.Macro = docClass("Macro", "macros", []);
  globalThis.Playlist = docClass("Playlist", "playlists", ["sounds"], {instance: d => ({playing: false, playAll: async () => {}, stopAll: async () => {}})});
  globalThis.RollTable = docClass("RollTable", "tables", ["results"], {instance: d => ({draw: async o => { log.draws.push(d.name); }})});
  globalThis.JournalEntry = docClass("JournalEntry", "journal", ["pages"], {instance: d => ({sheet: {render: f => log.rendered.push(d.name)}})});
  globalThis.Scene = docClass("Scene", "scenes", ["tokens", "walls", "lights", "notes"], {instance: d => ({
    activate: async () => { log.activations.push(d.name); },
    resetFog: async () => { log.fogResets++; }})});
  globalThis.Actor = docClass("Actor", "actors", ["items"], {instance: d => ({
    getTokenDocument: async over => ({toObject: () => ({...deepClone(d.prototypeToken ?? {}), name: d.prototypeToken?.name ?? d.name, actorId: d.id, ...over})})})});
  globalThis.canvas = {scene: null, tokens: {controlled: []}};
  return {mod, hooks};
}

export const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
export const runMacro = async name => {
  const m = game.macros.getName(name); if (!m) throw new Error(`macro not found: ${name}`);
  return new AsyncFunction(m.command)();
};
