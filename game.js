/* 四季の覇王 / Seasons of Supremacy
   A small, dependency-free historical strategy game set in China's Warring States era.
   Strategy and tactics intentionally live in separate screens and state machines. */
(function () {
  "use strict";

  const I18N = window.SOV_I18N;
  const SAVE_KEY = "seasonsOfSupremacy.save.v1";
  const PROFILE_KEY = "seasonsOfSupremacy.profile.v1";
  const FACTION_IDS = ["qin", "chu", "qi", "yan", "han", "zhao", "wei"];
  const FACTIONS = {
    qin: { color: "#58b0f0", dark: "#224a6e", name: "faction_qin", bonus: "bonus_qin" },
    chu: { color: "#e65b52", dark: "#7a2626", name: "faction_chu", bonus: "bonus_chu" },
    qi: { color: "#e8bd5c", dark: "#7d5b23", name: "faction_qi", bonus: "bonus_qi" },
    yan: { color: "#b194e8", dark: "#533f7a", name: "faction_yan", bonus: "bonus_yan" },
    han: { color: "#6cc782", dark: "#2c5c3a", name: "faction_han", bonus: "bonus_han" },
    zhao: { color: "#f09950", dark: "#7d461f", name: "faction_zhao", bonus: "bonus_zhao" },
    wei: { color: "#58c9be", dark: "#245e5b", name: "faction_wei", bonus: "bonus_wei" },
    neutral: { color: "#c2b69f", dark: "#595044", name: "faction_neutral" }
  };

  /* Historically positioned across Mainland China (640x360 strategy canvas):
     West (Guanzhong): Yongcheng, Xianyang
     Central Plains: Luoyang, Xinzheng, Daliang
     North & Northeast: Handan, Ji (Beijing)
     East (Shandong Peninsula): Linzi
     South (Yangtze Valley): Ying, Jiangling */
  const CITY_DEFS = [
    { id: "xianyang", x: 176, y: 168, owner: "qin", farm: 2, market: 1, wall: 2, troops: 6, morale: 90, drill: 0 },
    { id: "luoyang", x: 272, y: 176, owner: "neutral", farm: 1, market: 1, wall: 1, troops: 3, morale: 75, drill: 0 },
    { id: "changan", x: 84, y: 182, owner: "qin", farm: 1, market: 2, wall: 1, troops: 4, morale: 82, drill: 0 },
    { id: "xuchang", x: 332, y: 232, owner: "han", farm: 2, market: 1, wall: 2, troops: 5, morale: 86, drill: 0 },
    { id: "jiangling", x: 392, y: 296, owner: "chu", farm: 1, market: 1, wall: 2, troops: 5, morale: 88, drill: 0 },
    { id: "ying", x: 258, y: 294, owner: "chu", farm: 1, market: 2, wall: 2, troops: 6, morale: 90, drill: 0 },
    { id: "linzi", x: 496, y: 146, owner: "qi", farm: 2, market: 1, wall: 1, troops: 5, morale: 86, drill: 0 },
    { id: "ji", x: 466, y: 56, owner: "yan", farm: 1, market: 2, wall: 3, troops: 4, morale: 82, drill: 0 },
    { id: "handan", x: 368, y: 96, owner: "zhao", farm: 2, market: 1, wall: 2, troops: 6, morale: 88, drill: 0 },
    { id: "daliang", x: 396, y: 174, owner: "wei", farm: 1, market: 2, wall: 1, troops: 4, morale: 84, drill: 0 }
  ];
  const CITY_BY_ID = {};
  CITY_DEFS.forEach((c) => { CITY_BY_ID[c.id] = c; });

  /* Planar Mainland China highway network linking neighboring regions */
  const EDGES = [
    ["changan", "xianyang"], ["changan", "ying"],
    ["xianyang", "luoyang"], ["xianyang", "handan"], ["xianyang", "ying"],
    ["luoyang", "handan"], ["luoyang", "daliang"], ["luoyang", "xuchang"], ["luoyang", "ying"],
    ["handan", "ji"], ["handan", "daliang"], ["handan", "linzi"],
    ["ji", "linzi"],
    ["daliang", "linzi"], ["daliang", "xuchang"], ["daliang", "jiangling"],
    ["linzi", "jiangling"],
    ["xuchang", "ying"], ["xuchang", "jiangling"],
    ["ying", "jiangling"]
  ];

  const SEASONS = ["spring", "summer", "autumn", "winter"];
  const UNIT_TYPES = {
    inf: { hp: 30, atk: 8, range: 1, move: 2 },
    arc: { hp: 24, atk: 7, range: 2, move: 2 },
    cav: { hp: 36, atk: 10, range: 1, move: 3, noMountain: true },
    spc: { hp: 40, atk: 7, range: 1, move: 2 }
  };

  /* Four region-themed tactical battlefields (12x8):
     . plain, f bamboo/pine forest (+3 def, 2 mov), m mountain (+4 def, 2 mov, no cav),
     r river (impassable), b wooden bridge, v Chinese village/pavilion (+2 def) */
  const BATTLE_MAPS = {
    guanzhong: [
      "...mm..mm...",
      "..f..v...f..",
      "....m..m....",
      ".....v......",
      "......v.....",
      "....m..m....",
      "..f...v..f..",
      "...mm..mm..."
    ],
    central: [
      ".....r......",
      "..f..r..v...",
      ".....b......",
      "...v.r..v...",
      ".....r......",
      ".....b..f...",
      "..f..r..m...",
      ".....r......"
    ],
    north: [
      "..mm....mm..",
      "...f..v..f..",
      ".....m......",
      "....v..f....",
      "....f..v....",
      "......m.....",
      "..f..v...f..",
      "..mm....mm.."
    ],
    south: [
      "....r..f....",
      "..f.b....f..",
      "....r..v....",
      "....b.......",
      ".......r....",
      "...v...b....",
      "..f....r.f..",
      "....f..r...."
    ]
  };
  const CITY_REGION = {
    changan: "guanzhong", xianyang: "guanzhong",
    luoyang: "central", daliang: "central", xuchang: "central",
    handan: "north", ji: "north",
    ying: "south", jiangling: "south", linzi: "south"
  };

  const GRID_X = 80, GRID_Y = 20, TILE = 40, COLS = 12, ROWS = 8;
  const ACTIONS = {
    farm: { gold: 8, food: 0, people: 0, cost: "cost_gold" },
    market: { gold: 8, food: 0, people: 0, cost: "cost_gold" },
    wall: { gold: 10, food: 0, people: 0, cost: "cost_gold" },
    recruit: { gold: 6, food: 4, people: 4, cost: "cost_gold_food_people" },
    train: { gold: 4, food: 0, people: 0, cost: "cost_gold" }
  };

  const $ = (id) => document.getElementById(id);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const num = (n, fallback) => Number.isFinite(Number(n)) ? Number(n) : fallback;
  const keyOf = (x, y) => x + "," + y;
  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const hash = (x, y) => {
    let h = Math.imul(Math.floor(x) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.floor(y) ^ 0xc2b2ae35, 0x27d4eb2d);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    return ((h ^ (h >>> 12)) >>> 0) % 97;
  };
  const detectLang = () => {
    const language = (navigator.language || "ja").toLowerCase();
    return language.indexOf("zh") === 0 ? "zh" : language.indexOf("en") === 0 ? "en" : "ja";
  };
  const readProfile = () => {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}") || {}; }
    catch (e) { return {}; }
  };
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const profile = readProfile();
  let state = {
    version: 1, lang: I18N[profile.lang] ? profile.lang : detectLang(), sound: profile.sound !== false,
    screen: "title", faction: "qin", year: 1, season: 0, orders: 2,
    gold: 35, food: 35, people: 60, cities: [], selectedCity: "xianyang",
    log: [], battle: null, result: null
  };
  let selectedFaction = FACTION_IDS.indexOf(profile.faction) >= 0 ? profile.faction : "qin";
  let savedGame = null, hasSave = false;
  let toastTimer = null;

  /* Visual animation & particle state (ephemeral, never serialized) */
  const mapCache = {};
  let animFrameId = null;
  let animTime = 0;
  let lastFrameTs = 0;
  let battleFx = [];

  function t(key, vars) {
    const dictionary = I18N[state.lang] || I18N.en;
    let text = dictionary[key] || I18N.en[key] || key;
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, (match, name) => vars[name] === undefined ? match : String(vars[name]));
    }
    return text;
  }
  function cityName(id) { return t("city_" + id); }
  function factionName(id) { return t((FACTIONS[id] || FACTIONS.neutral).name); }
  function unitName(type) { return t("unit_" + type); }
  function getCity(id) { return state.cities.find((c) => c.id === id); }
  function adjacent(a, b) { return EDGES.some((e) => (e[0] === a && e[1] === b) || (e[1] === a && e[0] === b)); }
  function neighbors(id) {
    const result = [];
    EDGES.forEach((e) => { if (e[0] === id) result.push(e[1]); if (e[1] === id) result.push(e[0]); });
    return result;
  }
  function formatLog(entry) {
    const params = Object.assign({}, entry.params || {});
    ["city", "from", "to"].forEach((k) => {
      if (params[k] && CITY_BY_ID[params[k]]) params[k] = cityName(params[k]);
    });
    ["faction", "attacker", "defender", "unit"].forEach((k) => {
      const value = params[k];
      if (!value) return;
      if (UNIT_TYPES[value]) params[k] = unitName(value);
      else if (FACTIONS[value]) params[k] = factionName(value);
    });
    const dict = I18N[state.lang] || I18N.en;
    if (params.camp && dict[params.camp]) params.camp = t(params.camp);
    return t(entry.key, params);
  }
  function addLog(key, params) {
    state.log.unshift({ key: key, params: params || {} });
    state.log = state.log.slice(0, 30);
  }
  function addBattleLog(key, params) {
    if (!state.battle) return;
    state.battle.log.unshift({ key: key, params: params || {} });
    state.battle.log = state.battle.log.slice(0, 12);
  }

  /* ---------- local storage ---------- */
  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ lang: state.lang, sound: state.sound, faction: selectedFaction }));
    } catch (e) { /* The game remains playable without storage. */ }
  }
  function readSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.cities) ? parsed : null;
    } catch (e) { return null; }
  }
  function normalizeBattle(rawBattle) {
    if (!rawBattle || !Array.isArray(rawBattle.units) || !rawBattle.camps) return null;
    if (!CITY_BY_ID[rawBattle.sourceCity] || !CITY_BY_ID[rawBattle.targetCity]) return null;
    if (!rawBattle.camps.player || !rawBattle.camps.enemy) return null;
    const region = CITY_REGION[rawBattle.targetCity] || "central";
    const validTerrain = Array.isArray(rawBattle.terrain) && rawBattle.terrain.length === ROWS &&
      rawBattle.terrain.every((row) => Array.isArray(row) && row.length === COLS);
    const terrain = validTerrain ? rawBattle.terrain : BATTLE_MAPS[region].map((row) => row.split(""));
    const units = rawBattle.units.filter((u) => u && UNIT_TYPES[u.type]).map((u, idx) => ({
      id: typeof u.id === "string" ? u.id : (u.side === "enemy" ? "enemy-" : "player-") + idx,
      side: u.side === "enemy" ? "enemy" : "player",
      type: u.type,
      x: clamp(num(u.x, 1), 0, COLS - 1),
      y: clamp(num(u.y, 1), 0, ROWS - 1),
      hp: clamp(num(u.hp, 1), 0, 999),
      maxHp: clamp(num(u.maxHp, UNIT_TYPES[u.type].hp), 1, 999),
      atk: clamp(num(u.atk, UNIT_TYPES[u.type].atk), 1, 99),
      moved: !!u.moved,
      acted: !!u.acted
    }));
    const normCamp = (c, defX, defY) => {
      const maxHp = clamp(num(c.maxHp, 36), 1, 999);
      return { x: clamp(num(c.x, defX), 0, COLS - 1), y: clamp(num(c.y, defY), 0, ROWS - 1), hp: clamp(num(c.hp, maxHp), 0, maxHp), maxHp: maxHp };
    };
    return {
      sourceCity: rawBattle.sourceCity,
      targetCity: rawBattle.targetCity,
      region: rawBattle.region && BATTLE_MAPS[rawBattle.region] ? rawBattle.region : region,
      playerSide: FACTIONS[rawBattle.playerSide] ? rawBattle.playerSide : "qin",
      enemySide: FACTIONS[rawBattle.enemySide] ? rawBattle.enemySide : "neutral",
      attackerTroops: clamp(num(rawBattle.attackerTroops, 2), 1, 99),
      defenderTroops: clamp(num(rawBattle.defenderTroops, 2), 1, 99),
      turn: clamp(num(rawBattle.turn, 1), 1, 999),
      phase: rawBattle.phase === "enemy" || rawBattle.phase === "over" ? rawBattle.phase : "player",
      winner: rawBattle.winner === "player" || rawBattle.winner === "enemy" ? rawBattle.winner : null,
      retreat: !!rawBattle.retreat,
      selected: typeof rawBattle.selected === "string" ? rawBattle.selected : null,
      inspect: typeof rawBattle.inspect === "string" ? rawBattle.inspect : null,
      terrain: terrain,
      units: units,
      log: Array.isArray(rawBattle.log) ? rawBattle.log.slice(0, 12) : [],
      camps: {
        player: normCamp(rawBattle.camps.player, 0, 3),
        enemy: normCamp(rawBattle.camps.enemy, 11, 4)
      }
    };
  }
  function normalizeSave(raw) {
    if (!raw || !Array.isArray(raw.cities)) return null;
    const cities = CITY_DEFS.map((def) => {
      const old = raw.cities.find((c) => c.id === def.id) || {};
      const owner = FACTIONS[old.owner] ? old.owner : def.owner;
      return Object.assign({}, def, old, {
        id: def.id, x: def.x, y: def.y, owner: owner,
        farm: clamp(num(old.farm, def.farm), 0, 9), market: clamp(num(old.market, def.market), 0, 9),
        wall: clamp(num(old.wall, def.wall), 0, 9), troops: clamp(num(old.troops, def.troops), 0, 99),
        morale: clamp(num(old.morale, def.morale), 0, 100), drill: clamp(num(old.drill, 0), 0, 3)
      });
    });
    const normalized = Object.assign({}, raw, { cities: cities });
    normalized.lang = I18N[raw.lang] ? raw.lang : state.lang;
    normalized.sound = raw.sound !== false;
    normalized.year = clamp(num(raw.year, 1), 1, 9999);
    normalized.season = clamp(num(raw.season, 0), 0, 3);
    normalized.orders = clamp(num(raw.orders, 2), 0, 2);
    normalized.gold = clamp(num(raw.gold, 35), 0, 9999);
    normalized.food = clamp(num(raw.food, 35), 0, 9999);
    normalized.people = clamp(num(raw.people, 60), 0, 9999);
    normalized.log = Array.isArray(raw.log) ? raw.log.slice(0, 30) : [];
    normalized.battle = normalizeBattle(raw.battle);
    normalized.faction = FACTION_IDS.indexOf(raw.faction) >= 0 ? raw.faction : "qin";
    normalized.selectedCity = CITY_BY_ID[raw.selectedCity] ? raw.selectedCity : (cities.find((c) => c.owner === normalized.faction)?.id || cities[0].id);
    normalized.result = raw.result === "victory" || raw.result === "defeat" ? raw.result : null;
    normalized.screen = raw.screen === "battle" && normalized.battle ? "battle" : "strategy";
    return normalized;
  }
  function saveGame() {
    if (state.screen === "title") return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      saveProfile();
      savedGame = JSON.parse(JSON.stringify(state));
      hasSave = true;
    } catch (e) { toast(t("save_unavailable")); }
  }

  /* ---------- Chinese traditional Web Audio synthesizer ----------
     Pentatonic modes (Gong & Yu), Guzheng, Dizi bamboo flute, Pipa,
     Bianzhong bronze bells, Zhangu war drums, woodblocks, and bronze gong. */
  let audioCtx = null, masterGain = null, noiseBuf = null;
  let bgmTimer = null, bgmStep = 0, bgmMode = null;

  const SCALE_GONG = [
    146.83, 164.81, 185.00, 220.00, 246.94, // 0..4: D3 E3 F#3 A3 B3
    293.66, 329.63, 369.99, 440.00, 493.88, // 5..9: D4 E4 F#4 A4 B4
    587.33, 659.25, 739.99, 880.00, 987.77  // 10..14: D5 E5 F#5 A5 B5
  ];
  const SCALE_YU = [
    146.83, 174.61, 196.00, 220.00, 261.63, // 0..4: D3 F3 G3 A3 C4
    293.66, 349.23, 392.00, 440.00, 523.25, // 5..9: D4 F4 G4 A4 C5
    587.33, 698.46, 783.99, 880.00, 1046.50 // 10..14: D5 F5 G5 A5 C6
  ];

  function ensureAudio() {
    if (!state.sound) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioCtor();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.72;
        if (audioCtx.createDynamicsCompressor) {
          const comp = audioCtx.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.ratio.value = 4;
          masterGain.connect(comp);
          comp.connect(audioCtx.destination);
        } else {
          masterGain.connect(audioCtx.destination);
        }
        const len = Math.floor(audioCtx.sampleRate * 0.6);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (masterGain) masterGain.gain.setTargetAtTime(0.72, audioCtx.currentTime, 0.03);
      if (audioCtx.state === "suspended") audioCtx.resume();
      syncBgm();
    } catch (e) { /* autoplay policy / unsupported audio is harmless */ }
  }
  function audioOut() { return masterGain || (audioCtx && audioCtx.destination); }

  /* Guzheng (plucked silk-string zither) with harmonic & optional pitch bend */
  function playGuzheng(freq, dur, vol, delay, slideFrom) {
    if (!state.sound || !audioCtx || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.min(6000, freq * 5.8), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.45), now + Math.min(0.28, dur * 0.6));
      filter.Q.value = 1.6;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.06, now + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const osc1 = audioCtx.createOscillator();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(slideFrom || freq, now);
      if (slideFrom) osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.065);

      const osc2 = audioCtx.createOscillator();
      const g2 = audioCtx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime((slideFrom || freq) * 2, now);
      if (slideFrom) osc2.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.065);
      g2.gain.value = 0.28;

      osc1.connect(filter);
      osc2.connect(g2); g2.connect(filter);
      filter.connect(gain); gain.connect(out);
      osc1.start(now); osc2.start(now);
      osc1.stop(now + dur + 0.02); osc2.stop(now + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  /* Dizi (Chinese bamboo flute) with warm vibrato and breathy air */
  function playDizi(freq, dur, vol, delay) {
    if (!state.sound || !audioCtx || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const v = vol || 0.045;
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(v, now + Math.min(0.075, dur * 0.25));
      gain.gain.setValueAtTime(v * 0.88, now + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = Math.min(4800, freq * 3.1);

      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * 0.992, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.05);

      const over = audioCtx.createOscillator();
      const gOver = audioCtx.createGain();
      over.type = "triangle";
      over.frequency.setValueAtTime(freq, now);
      gOver.gain.value = 0.24;

      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.value = 5.4;
      lfoGain.gain.value = freq * 0.011;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfoGain.connect(over.frequency);

      osc.connect(filter); over.connect(gOver); gOver.connect(filter);
      filter.connect(gain); gain.connect(out);

      if (noiseBuf) {
        const breath = audioCtx.createBufferSource();
        breath.buffer = noiseBuf;
        breath.loop = true;
        const bp = audioCtx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = Math.min(5000, freq * 2.0);
        bp.Q.value = 5.5;
        const bg = audioCtx.createGain();
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(v * 0.14, now + 0.05);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        breath.connect(bp); bp.connect(bg); bg.connect(out);
        breath.start(now); breath.stop(now + dur + 0.02);
      }

      osc.start(now); over.start(now); lfo.start(now);
      osc.stop(now + dur + 0.02); over.stop(now + dur + 0.02); lfo.stop(now + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  /* Pipa (crisp Chinese four-stringed lute) */
  function playPipa(freq, dur, vol, delay) {
    if (!state.sound || !audioCtx || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(Math.min(4200, freq * 3.4), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.3), now + 0.09);
      filter.Q.value = 1.4;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.05, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const osc = audioCtx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter); filter.connect(gain); gain.connect(out);
      osc.start(now); osc.stop(now + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  /* Bianzhong (Warring States bronze chime bell) */
  function playBell(freq, dur, vol, delay) {
    if (!state.sound || !audioCtx || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const ratios = [[1, 1], [2.012, 0.38], [3.008, 0.14]];
      ratios.forEach(([r, amp]) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * r, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime((vol || 0.045) * amp, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur / (r > 1 ? r * 0.75 : 1));
        osc.connect(gain); gain.connect(out);
        osc.start(now); osc.stop(now + dur + 0.02);
      });
    } catch (e) { /* ignore */ }
  }

  /* Zhangu (Chinese war drum) */
  function playDrum(pitch, dur, vol, delay) {
    if (!state.sound || !audioCtx) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const p = pitch || 118;
      const d = dur || 0.24;
      const v = vol || 0.11;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(p, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(36, p * 0.4), now + Math.min(0.14, d * 0.65));
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(v, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + d);
      osc.connect(gain); gain.connect(out);
      osc.start(now); osc.stop(now + d + 0.02);

      if (noiseBuf) {
        const slap = audioCtx.createBufferSource();
        slap.buffer = noiseBuf;
        const lp = audioCtx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 380;
        const sg = audioCtx.createGain();
        sg.gain.setValueAtTime(v * 0.35, now);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        slap.connect(lp); lp.connect(sg); sg.connect(out);
        slap.start(now); slap.stop(now + 0.07);
      }
    } catch (e) { /* ignore */ }
  }

  /* Woodblock / clapper (拍板 / 木魚) */
  function playWoodblock(freq, vol, delay) {
    if (!state.sound || !audioCtx) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const f = freq || 860;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f * 1.18, now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.022);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.045, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain); gain.connect(out);
      osc.start(now); osc.stop(now + 0.08);
    } catch (e) { /* ignore */ }
  }

  /* Bronze Gong (大鑼) */
  function playGong(vol, delay, dur) {
    if (!state.sound || !audioCtx) return;
    try {
      const now = audioCtx.currentTime + (delay || 0);
      const out = audioOut();
      const d = dur || 1.5;
      const v = vol || 0.06;
      [132, 189, 247, 318, 462].forEach((f, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + d);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(v / (1 + idx * 0.45), now + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + d);
        osc.connect(gain); gain.connect(out);
        osc.start(now); osc.stop(now + d + 0.03);
      });
      if (noiseBuf) {
        const wash = audioCtx.createBufferSource();
        wash.buffer = noiseBuf;
        wash.loop = true;
        const bp = audioCtx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 680;
        bp.Q.value = 1.6;
        const ng = audioCtx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.linearRampToValueAtTime(v * 0.45, now + 0.025);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + d * 0.85);
        wash.connect(bp); bp.connect(ng); ng.connect(out);
        wash.start(now); wash.stop(now + d);
      }
    } catch (e) { /* ignore */ }
  }

  /* 32-step pentatonic patterns for Title, Strategy, and Battle */
  const TITLE_ARP = [5, 8, 10, 8, 7, 8, 6, 8, 5, 7, 9, 10, 8, 7, 6, 5, 3, 5, 8, 10, 11, 10, 8, 7, 6, 7, 8, 10, 8, 6, 5, 3];
  const TITLE_DIZI = [10, -1, -1, 11, 12, -1, 10, -1, 8, -1, 9, -1, 8, -1, -1, -1, 13, -1, 12, 11, 10, -1, 8, -1, 7, -1, 6, 7, 5, -1, -1, -1];
  const TITLE_BASS = [0, 0, 0, 0, 3, 3, 3, 3, 4, 4, 4, 4, 3, 3, 1, 1, 0, 0, 0, 0, 2, 2, 2, 2, 1, 1, 3, 3, 0, 0, 0, 0];

  const STRAT_MEL = [5, 7, 8, -1, 10, 8, 7, 6, 5, -1, 8, 9, 10, -1, 8, -1, 11, 10, 8, 7, 6, 7, 8, -1, 9, 8, 7, 6, 5, -1, -1, -1];
  const STRAT_ACC = [0, 3, 5, 3, 2, 5, 7, 5, 4, 7, 9, 7, 3, 5, 8, 5, 1, 5, 6, 5, 2, 5, 7, 5, 3, 6, 8, 6, 0, 3, 5, 3];
  const STRAT_BASS = [0, -1, -1, -1, 2, -1, -1, -1, 4, -1, -1, -1, 3, -1, -1, -1, 1, -1, -1, -1, 2, -1, -1, -1, 3, -1, -1, -1, 0, -1, 3, -1];

  const BATTLE_PIPA = [5, 8, 5, 7, 5, 8, 9, 8, 5, 8, 6, 7, 8, 7, 6, 5, 3, 5, 8, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3];
  const BATTLE_DIZI = [10, -1, 10, 11, 12, -1, 10, -1, 8, 9, 10, -1, 8, -1, -1, -1, 13, -1, 12, 11, 10, -1, 9, 8, 7, -1, 8, 9, 10, -1, -1, -1];
  const BATTLE_DRUM = [2, 0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 1, 2, 0, 2, 1, 2, 0, 1, 0, 2, 1, 0, 1, 2, 1, 2, 0, 2, 1, 1, 0];

  function bgmTick() {
    if (!state.sound || !audioCtx || audioCtx.state !== "running" || document.hidden) return;
    const mode = state.screen;
    const step = bgmStep % 32;

    if (mode === "title") {
      const arpIdx = TITLE_ARP[step];
      if (arpIdx >= 0 && arpIdx < SCALE_GONG.length) {
        playGuzheng(SCALE_GONG[arpIdx], 0.95, 0.032, 0, step % 8 === 0 ? SCALE_GONG[Math.max(0, arpIdx - 1)] : 0);
      }
      const diziIdx = TITLE_DIZI[step];
      if (diziIdx >= 0 && diziIdx < SCALE_GONG.length) {
        playDizi(SCALE_GONG[diziIdx], 0.92, 0.028, 0.02);
      }
      if (step % 8 === 0) {
        const bIdx = TITLE_BASS[step];
        playGuzheng(SCALE_GONG[bIdx] * 0.5, 1.8, 0.036, 0);
      }
      if (step === 0 || step === 16) {
        playBell(SCALE_GONG[step === 0 ? 10 : 8], 1.5, 0.02, 0.04);
      }
    } else if (mode === "strategy") {
      const season = state.season || 0;
      const melIdx = STRAT_MEL[step];
      const accIdx = STRAT_ACC[step];
      const bassIdx = STRAT_BASS[step];
      if (accIdx >= 0 && accIdx < SCALE_GONG.length) {
        const vol = season === 1 ? 0.028 : 0.024;
        if (season === 1 && step % 2 === 1) playPipa(SCALE_GONG[accIdx], 0.25, 0.02, 0);
        else playGuzheng(SCALE_GONG[accIdx], 0.72, vol, 0);
      }
      if (melIdx >= 0 && melIdx < SCALE_GONG.length) {
        if (step < 16) {
          playGuzheng(SCALE_GONG[melIdx], 0.85, 0.036, 0, step === 4 ? SCALE_GONG[melIdx - 1] : 0);
        } else {
          playDizi(SCALE_GONG[melIdx], 0.78, season === 2 ? 0.032 : 0.026, 0.02);
        }
      }
      if (bassIdx >= 0 && bassIdx < SCALE_GONG.length) {
        playGuzheng(SCALE_GONG[bassIdx] * 0.5, 1.3, 0.034, 0);
      }
      if (season === 3 && (step === 0 || step === 12 || step === 24)) {
        playBell(SCALE_GONG[10 + (step % 3)], 1.3, 0.022, 0.03);
      }
      if (step % 8 === 4) playWoodblock(season === 0 ? 920 : 800, 0.014, 0);
      if (step % 16 === 0) playDrum(96, 0.24, 0.032, 0);
    } else if (mode === "battle") {
      const pipaIdx = BATTLE_PIPA[step];
      const diziIdx = BATTLE_DIZI[step];
      const drumHit = BATTLE_DRUM[step];
      if (pipaIdx >= 0 && pipaIdx < SCALE_YU.length) {
        playPipa(SCALE_YU[pipaIdx], 0.22, 0.032, 0);
      }
      if (diziIdx >= 0 && diziIdx < SCALE_YU.length) {
        playDizi(SCALE_YU[diziIdx], 0.52, 0.036, 0.01);
      }
      if (drumHit === 2) playDrum(124, 0.24, 0.095, 0);
      else if (drumHit === 1) playDrum(168, 0.14, 0.048, 0);
      if (step % 4 === 2) playWoodblock(1040, 0.018, 0);
      if (step === 0) playGong(0.026, 0, 1.25);
    }
    bgmStep++;
  }

  function syncBgm() {
    if (!state.sound || !audioCtx) { stopBgm(); return; }
    const mode = state.screen;
    const tempo = mode === "battle" ? 190 : mode === "strategy" ? 290 : 345;
    if (bgmTimer && bgmMode === mode) return;
    stopBgm();
    bgmMode = mode;
    bgmStep = 0;
    bgmTimer = setInterval(bgmTick, tempo);
  }
  function stopBgm() {
    if (bgmTimer) clearInterval(bgmTimer);
    bgmTimer = null;
    bgmMode = null;
  }

  function sfx(name) {
    if (!state.sound) return;
    ensureAudio();
    if (!audioCtx) return;
    switch (name) {
      case "select":
        playWoodblock(960, 0.04, 0);
        playGuzheng(SCALE_GONG[10], 0.28, 0.042, 0.015);
        break;
      case "move":
        playDrum(145, 0.11, 0.055, 0);
        playWoodblock(780, 0.035, 0.065);
        break;
      case "attack":
        playDrum(130, 0.2, 0.09, 0);
        playPipa(SCALE_YU[8], 0.16, 0.055, 0.02);
        playPipa(SCALE_YU[5], 0.2, 0.05, 0.08);
        break;
      case "bow":
        playPipa(SCALE_YU[11], 0.14, 0.05, 0);
        playGuzheng(SCALE_YU[13], 0.2, 0.04, 0.04, SCALE_YU[10]);
        break;
      case "hit":
        playDrum(102, 0.22, 0.1, 0);
        playWoodblock(540, 0.045, 0.03);
        break;
      case "camp_hit":
        playDrum(88, 0.3, 0.12, 0);
        playGong(0.05, 0.03, 0.75);
        break;
      case "defeat_enemy":
        playDrum(118, 0.24, 0.1, 0);
        playBell(SCALE_GONG[10], 0.65, 0.045, 0.05);
        playBell(SCALE_GONG[13], 0.8, 0.042, 0.14);
        break;
      case "defeat_player":
        playDrum(86, 0.32, 0.1, 0);
        playBell(SCALE_YU[5], 0.7, 0.04, 0.06);
        playBell(SCALE_YU[2], 0.9, 0.04, 0.2);
        break;
      case "battle_start":
        playGong(0.075, 0, 1.45);
        playDrum(112, 0.25, 0.11, 0.04);
        playDrum(128, 0.2, 0.09, 0.2);
        playDrum(112, 0.3, 0.12, 0.34);
        break;
      case "victory":
        playGong(0.075, 0, 1.8);
        [5, 7, 8, 10, 12, 13].forEach((idx, i) => playGuzheng(SCALE_GONG[idx], 0.95, 0.048, i * 0.055));
        playBell(SCALE_GONG[10], 1.5, 0.045, 0.32);
        break;
      case "good":
        [5, 8, 10, 12].forEach((idx, i) => playGuzheng(SCALE_GONG[idx], 0.62, 0.045, i * 0.055));
        playBell(SCALE_GONG[10], 0.75, 0.03, 0.2);
        break;
      case "bad":
        playGong(0.055, 0, 1.15);
        playGuzheng(SCALE_YU[7], 0.5, 0.042, 0.04);
        playGuzheng(SCALE_YU[5], 0.75, 0.045, 0.18);
        break;
      case "turn":
        playDrum(106, 0.22, 0.08, 0);
        playBell(SCALE_GONG[8], 0.85, 0.04, 0.06);
        playBell(SCALE_GONG[10], 0.95, 0.038, 0.16);
        break;
      default:
        playWoodblock(880, 0.035, 0);
    }
  }

  /* ---------- campaign setup ---------- */
  function freshCampaign(faction) {
    /* Base resources: gold 35, food 35, people 60, plus exact faction bonus shown in UI */
    const resources = {
      qin: { gold: 45, food: 35, people: 60 },
      chu: { gold: 35, food: 45, people: 60 },
      qi: { gold: 35, food: 35, people: 75 },
      yan: { gold: 35, food: 35, people: 70 },
      han: { gold: 43, food: 35, people: 60 },
      zhao: { gold: 35, food: 43, people: 60 },
      wei: { gold: 47, food: 35, people: 60 }
    }[faction] || { gold: 35, food: 35, people: 60 };
    const cities = CITY_DEFS.map((def) => Object.assign({}, def));
    const capital = { qin: "xianyang", chu: "ying", qi: "linzi", yan: "ji", han: "xuchang", zhao: "handan", wei: "daliang" }[faction] || "xianyang";
    state = {
      version: 1, lang: state.lang, sound: state.sound, screen: "strategy", faction: faction,
      year: 1, season: 0, orders: 2, gold: resources.gold, food: resources.food, people: resources.people,
      cities: cities, selectedCity: capital, log: [], battle: null, result: null
    };
    selectedFaction = faction;
    addLog("log_campaign_start", { faction: faction });
    closeModal();
    saveGame();
    showScreen("strategy");
    sfx("victory");
  }
  function continueGame() {
    const raw = readSave();
    const loaded = normalizeSave(raw);
    if (!loaded) { toast(t("no_save_toast")); hasSave = false; renderTitle(); return; }
    state = loaded;
    const latestProfile = readProfile();
    state.lang = I18N[latestProfile.lang] ? latestProfile.lang : state.lang;
    state.sound = latestProfile.sound === undefined ? state.sound !== false : latestProfile.sound !== false;
    selectedFaction = state.faction;
    closeModal();
    showScreen(state.screen);
    if (state.battle && state.battle.phase === "enemy") runEnemyTurn();
    if (state.result && state.screen === "strategy") showCampaignResult();
    if (state.battle && state.battle.phase === "over") showBattleResult();
  }
  function goTitle() {
    if (state.screen !== "title") saveGame();
    state.screen = "title";
    closeModal();
    showScreen("title");
  }
  function checkCampaignEnd() {
    if (state.result) return;
    const owned = state.cities.filter((c) => c.owner === state.faction).length;
    if (owned === state.cities.length) {
      state.result = "victory";
      addLog("log_victory", {});
    } else if (owned === 0) {
      state.result = "defeat";
      addLog("log_defeat", {});
    }
  }

  /* ---------- translation and common rendering ---------- */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.title = t("title_main") + " — " + t("title_subtitle");
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAriaLabel)); });
    $("gameTitle").textContent = t("title_main");
    $("gameSubtitle").textContent = t("title_subtitle");
  }
  function renderGlobal() {
    document.querySelectorAll(".lang-select").forEach((select) => { select.value = state.lang; });
    document.querySelectorAll(".sound-toggle").forEach((button) => {
      button.textContent = t(state.sound ? "sound_on" : "sound_off");
      button.classList.toggle("off", !state.sound);
      button.setAttribute("aria-pressed", state.sound ? "true" : "false");
    });
  }
  function renderLog(id, entries) {
    const box = $(id);
    if (!box) return;
    box.innerHTML = "";
    (entries || []).forEach((entry) => {
      const line = document.createElement("div");
      line.className = "log-entry";
      line.textContent = formatLog(entry);
      box.appendChild(line);
    });
  }
  function renderAll() {
    applyI18n();
    renderTitle();
    if (state.screen === "strategy") renderStrategy();
    if (state.screen === "battle") renderBattle();
    renderGlobal();
  }
  function showScreen(name) {
    state.screen = name;
    $("titleScreen").classList.toggle("active", name === "title");
    $("strategyScreen").classList.toggle("active", name === "strategy");
    $("battleScreen").classList.toggle("active", name === "battle");
    battleFx = [];
    renderAll();
    if (state.sound && audioCtx) syncBgm();
  }
  function toast(message) {
    const box = $("toast");
    box.textContent = message;
    box.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add("hidden"), 2200);
  }
  function showModal(title, body, buttons) {
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = body;
    const box = $("modalButtons");
    box.innerHTML = "";
    (buttons || []).forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pixel-button" + (item.primary ? " primary" : "");
      button.textContent = item.label;
      button.addEventListener("click", item.action);
      box.appendChild(button);
    });
    $("modal").classList.remove("hidden");
  }
  function closeModal() { $("modal").classList.add("hidden"); }
  function showHelp() {
    const body = "<h3>" + t("help_strategy") + "</h3><p>" + t("help_strategy_body") + "</p>" +
      "<h3>" + t("help_tactics") + "</h3><p>" + t("help_tactics_body") + "</p>" +
      "<h3>" + t("help_controls") + "</h3><p>" + t("help_controls_body") + "</p>" +
      "<h3>" + t("help_save") + "</h3><p>" + t("help_save_body") + "</p>";
    showModal(t("help_title"), body, [
      { label: t("close"), action: closeModal, primary: true },
      { label: t("reset_save"), action: () => {
        if (window.confirm(t("reset_confirm"))) {
          try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
          hasSave = false; savedGame = null;
          if (state.screen === "title") { state.cities = []; state.log = []; }
          toast(t("reset_done")); renderTitle();
        }
      } }
    ]);
  }
  function showCampaignResult() {
    if (!state.result) return;
    const win = state.result === "victory";
    showModal(t(win ? "result_victory" : "result_defeat"), "<p>" + t(win ? "result_victory_body" : "result_defeat_body") + "</p>", [
      { label: t("play_again"), action: () => freshCampaign(selectedFaction), primary: true },
      { label: t("return_title"), action: goTitle }
    ]);
  }

  /* ---------- pixel drawing helpers ---------- */
  function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  function drawChineseCloud(ctx, x, y, scale, color, rim) {
    const s = scale || 1;
    rect(ctx, x, y, 36 * s, 8 * s, color);
    rect(ctx, x + 8 * s, y - 6 * s, 22 * s, 8 * s, color);
    rect(ctx, x + 16 * s, y - 10 * s, 10 * s, 6 * s, color);
    rect(ctx, x - 8 * s, y + 4 * s, 52 * s, 5 * s, color);
    if (rim) {
      rect(ctx, x + 8 * s, y - 6 * s, 22 * s, 2 * s, rim);
      rect(ctx, x + 16 * s, y - 10 * s, 10 * s, 2 * s, rim);
    }
  }

  /* ---------- title artwork (Chinese mountain-water scroll, Great Wall & Palace) ---------- */
  function renderTitle() {
    const choices = $("factionChoices");
    choices.innerHTML = FACTION_IDS.map((id) => {
      const f = FACTIONS[id];
      return '<button type="button" class="faction-card' + (selectedFaction === id ? " selected" : "") + '" data-faction="' + id + '">' +
        '<span class="faction-name"><i class="color-swatch" style="background:' + f.color + '"></i>' + factionName(id) + '</span>' +
        '<span class="faction-bonus">' + t("bonus_" + id) + '</span></button>';
    }).join("");
    $("continueBtn").disabled = !hasSave;
    $("saveHint").textContent = t(hasSave ? "save_found" : "save_hint");
    drawTitle(animTime);
  }

  function drawTitle(time) {
    const canvas = $("titleCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const tSec = time || 0;
    ctx.imageSmoothingEnabled = false;

    // Dusk crimson-to-indigo Chinese ink sky bands
    rect(ctx, 0, 0, 960, 80, "#14101c");
    rect(ctx, 0, 80, 960, 72, "#231726");
    rect(ctx, 0, 152, 960, 68, "#3e2029");
    rect(ctx, 0, 220, 960, 64, "#68302d");
    rect(ctx, 0, 284, 960, 56, "#8e4633");
    rect(ctx, 0, 340, 960, 200, "#1d1a18");

    // Subtle stars in the upper twilight
    for (let i = 0; i < 24; i++) {
      const sx = (i * 97 + 42) % 940;
      const sy = 16 + (i * 37) % 105;
      const bright = Math.sin(tSec * 2 + i) > 0.25;
      rect(ctx, sx, sy, 2, 2, bright ? "#f6dfb0" : "#8c7482");
    }

    // Glowing imperial harvest moon/sun with pixel-rounded halo
    const sunX = 772, sunY = 126;
    rect(ctx, sunX - 48, sunY - 34, 96, 68, "#d46a3c26");
    rect(ctx, sunX - 34, sunY - 48, 68, 96, "#d46a3c26");
    rect(ctx, sunX - 42, sunY - 42, 84, 84, "#d46a3c22");
    rect(ctx, sunX - 38, sunY - 26, 76, 52, "#e8985244");
    rect(ctx, sunX - 26, sunY - 38, 52, 76, "#e8985244");
    rect(ctx, sunX - 30, sunY - 30, 60, 60, "#f2c16b");
    rect(ctx, sunX - 24, sunY - 36, 48, 72, "#f2c16b");
    rect(ctx, sunX - 36, sunY - 24, 72, 48, "#f2c16b");
    rect(ctx, sunX - 20, sunY - 22, 40, 44, "#ffeaad");
    rect(ctx, sunX - 24, sunY - 16, 48, 32, "#ffeaad");

    // Drifting Chinese auspicious clouds (祥雲)
    const drift1 = ((tSec * 6) % 340) - 80;
    const drift2 = ((tSec * 4) % 420) - 100;
    drawChineseCloud(ctx, 628 + drift1 * 0.45, 92, 1.4, "#542a2e", "#d48955");
    drawChineseCloud(ctx, 818 - drift2 * 0.25, 166, 1.2, "#462328", "#c9794c");
    drawChineseCloud(ctx, 496 + drift2 * 0.3, 188, 1.0, "#3a1e25", "#a85c43");

    // Layered Shan-Shui (山水) misty mountain silhouettes
    ctx.fillStyle = "#2b1b24";
    ctx.beginPath();
    ctx.moveTo(350, 340); ctx.lineTo(465, 206); ctx.lineTo(530, 242); ctx.lineTo(622, 158);
    ctx.lineTo(715, 232); ctx.lineTo(822, 174); ctx.lineTo(920, 244); ctx.lineTo(960, 210); ctx.lineTo(960, 340);
    ctx.closePath(); ctx.fill();

    // Mist veil between mountain layers
    rect(ctx, 350, 254, 610, 24, "#944e393a");
    rect(ctx, 410, 274, 550, 22, "#c2764f2c");

    // Mid-ground craggy ridge with Great Wall snaking along it
    ctx.fillStyle = "#1f1519";
    ctx.beginPath();
    ctx.moveTo(415, 355); ctx.lineTo(525, 248); ctx.lineTo(632, 286); ctx.lineTo(745, 222);
    ctx.lineTo(875, 284); ctx.lineTo(960, 256); ctx.lineTo(960, 355);
    ctx.closePath(); ctx.fill();

    // Great Wall ramparts + glowing beacon towers (烽火台)
    const wallPts = [[472, 294], [524, 248], [574, 264], [622, 278], [672, 258], [716, 234]];
    for (let i = 0; i < wallPts.length - 1; i++) {
      const a = wallPts[i], b = wallPts[i + 1];
      const steps = 11;
      for (let s = 0; s <= steps; s++) {
        const wx = a[0] + (b[0] - a[0]) * (s / steps);
        const wy = a[1] + (b[1] - a[1]) * (s / steps);
        rect(ctx, wx, wy, 6, 8, "#826b56");
        rect(ctx, wx, wy - 2, 4, 2, "#bda182");
      }
    }
    [[524, 238], [622, 268], [716, 224]].forEach(([bx, by], idx) => {
      rect(ctx, bx - 6, by, 14, 16, "#5e4c3d");
      rect(ctx, bx - 8, by - 3, 18, 4, "#a68c70");
      const flicker = Math.sin(tSec * 7 + idx * 2.1) > 0;
      rect(ctx, bx - 1, by - 9, 4, 6, flicker ? "#ffbe4f" : "#ef6634");
      rect(ctx, bx, by - 13, 2, 4, "#ffe99e");
    });

    // Dusk moat/river & stone courtyard terrace in foreground
    rect(ctx, 0, 340, 960, 200, "#151212");
    rect(ctx, 0, 340, 960, 62, "#1c1f24");
    for (let y = 344; y < 400; y += 6) {
      for (let x = 440; x < 950; x += 24) {
        const h = hash(x / 24, y / 6);
        if (h % 3 === 0) rect(ctx, x + (h % 10), y, 14, 2, y < 370 ? "#a45c3e44" : "#6c483833");
      }
    }
    // Reflected golden sun shimmer on water
    for (let i = 0; i < 6; i++) {
      const rw = 44 - i * 5;
      rect(ctx, sunX - rw / 2 + Math.round(Math.sin(tSec * 2 + i) * 3), 348 + i * 7, rw, 3, "#e8a85a48");
    }
    // Stone embankment & terraced steps
    rect(ctx, 0, 400, 960, 6, "#3b302a");
    rect(ctx, 0, 406, 960, 134, "#181513");
    for (let y = 412; y < 540; y += 16) {
      for (let x = 0; x < 960; x += 32) {
        const h = hash(x / 32, y / 16);
        rect(ctx, x, y, 30, 14, h % 4 === 0 ? "#221c18" : h % 3 === 0 ? "#1d1815" : "#181412");
      }
    }

    // Grand Chinese Warring States Palace / Imperial Gatehouse (城楼・宮殿) on the right
    const px = 778, py = 366;
    // Stone citadel base & staircase
    rect(ctx, px - 106, py - 18, 212, 84, "#241d1a");
    rect(ctx, px - 98, py - 14, 196, 76, "#463a33");
    for (let i = -94; i < 94; i += 14) rect(ctx, px + i, py - 18, 8, 6, "#6b5a4d");
    // Arched palace gate
    rect(ctx, px - 20, py + 12, 40, 50, "#120c0b");
    rect(ctx, px - 14, py + 18, 28, 44, "#2b1210");
    rect(ctx, px - 10, py + 24, 20, 38, "#6e1f1a");
    rect(ctx, px - 2, py + 24, 4, 38, "#1c0b0a");
    // Gold door studs
    for (let dy = 30; dy <= 52; dy += 8) {
      rect(ctx, px - 7, py + dy, 2, 2, "#e8bf6a");
      rect(ctx, px + 5, py + dy, 2, 2, "#e8bf6a");
    }
    // Palace entrance stone steps & glowing courtyard braziers in foreground
    rect(ctx, px - 28, py + 62, 56, 6, "#584a40");
    rect(ctx, px - 36, py + 68, 72, 6, "#463a33");
    [px - 48, px + 48].forEach((fx, idx) => {
      rect(ctx, fx - 4, py + 58, 8, 14, "#4a3b32");
      rect(ctx, fx - 6, py + 54, 12, 5, "#6b5444");
      const fl = Math.sin(tSec * 8 + idx * 3) > 0;
      rect(ctx, fx - 3, py + 46, 6, 8, fl ? "#ffae42" : "#e85c2e");
      rect(ctx, fx - 1, py + 42, 3, 5, "#ffe896");
      rect(ctx, fx - 14, py + 38, 28, 28, "#ff993b22");
    });

    // First-tier vermilion pavilion hall
    rect(ctx, px - 78, py - 56, 156, 38, "#7e221b");
    for (let c = -70; c <= 70; c += 20) rect(ctx, px + c, py - 56, 6, 38, "#b8382b");
    // Warm glowing interior windows
    for (let w = -54; w <= 46; w += 20) rect(ctx, px + w, py - 44, 8, 16, "#f2b85c");
    // First-tier sweeping upturned tile roof (飛檐)
    rect(ctx, px - 98, py - 64, 196, 10, "#242c33");
    rect(ctx, px - 86, py - 74, 172, 12, "#2e3942");
    rect(ctx, px - 108, py - 68, 16, 6, "#3c4a54");
    rect(ctx, px + 92, py - 68, 16, 6, "#3c4a54");
    rect(ctx, px - 104, py - 70, 8, 4, "#e8bf6a");
    rect(ctx, px + 96, py - 70, 8, 4, "#e8bf6a");
    rect(ctx, px - 86, py - 76, 172, 3, "#c49849");

    // Second-tier imperial hall
    rect(ctx, px - 52, py - 108, 104, 32, "#8f271f");
    for (let c = -46; c <= 46; c += 18) rect(ctx, px + c, py - 108, 5, 32, "#c63e30");
    rect(ctx, px - 12, py - 100, 24, 18, "#f7c76e");
    rect(ctx, px - 8, py - 96, 16, 10, "#9c2a21");
    // Second-tier sweeping curved roof + golden ridge ornaments (鴟尾)
    rect(ctx, px - 72, py - 116, 144, 10, "#242c33");
    rect(ctx, px - 58, py - 128, 116, 12, "#323f49");
    rect(ctx, px - 40, py - 138, 80, 10, "#3b4a56");
    rect(ctx, px - 82, py - 120, 16, 6, "#3b4a56");
    rect(ctx, px + 66, py - 120, 16, 6, "#3b4a56");
    rect(ctx, px - 78, py - 122, 8, 4, "#e8bf6a");
    rect(ctx, px + 70, py - 122, 8, 4, "#e8bf6a");
    rect(ctx, px - 42, py - 142, 84, 4, "#e8bf6a");
    rect(ctx, px - 44, py - 148, 8, 8, "#f5d078");
    rect(ctx, px + 36, py - 148, 8, 8, "#f5d078");

    // Hanging glowing red palace lanterns
    const sway = Math.round(Math.sin(tSec * 2.4));
    [px - 88, px + 84, px - 62, px + 58].forEach((lx, idx) => {
      const ly = idx < 2 ? py - 56 : py - 108;
      rect(ctx, lx + sway, ly, 2, 6, "#e8bf6a");
      rect(ctx, lx - 3 + sway, ly + 6, 8, 10, "#d93629");
      rect(ctx, lx - 1 + sway, ly + 8, 4, 6, "#ffcb6b");
      rect(ctx, lx + sway, ly + 16, 2, 4, "#e8bf6a");
    });

    // Fluttering faction war banner beside the palace
    const selF = FACTIONS[selectedFaction] || FACTIONS.qin;
    const wave = Math.round(Math.sin(tSec * 4) * 2);
    rect(ctx, px - 122, py - 132, 4, 116, "#d9be86");
    rect(ctx, px - 124, py - 136, 8, 6, "#f0c869");
    rect(ctx, px - 118, py - 128, 34, 24, selF.color);
    rect(ctx, px - 92, py - 126 + wave, 18, 22, selF.dark);
    rect(ctx, px - 114, py - 124, 22, 3, "#fff0c4");
    rect(ctx, px - 114, py - 110, 22, 3, "#fff0c4");

    // Foreground bamboo silhouettes framing the right & bottom edges
    [[918, 540, 220], [936, 540, 260], [898, 540, 175]].forEach(([bx, by, h], i) => {
      for (let seg = 0; seg < h; seg += 24) {
        rect(ctx, bx + Math.round(Math.sin(seg * 0.02 + i) * 2), by - seg - 22, 5, 20, "#121b14");
        rect(ctx, bx - 1 + Math.round(Math.sin(seg * 0.02 + i) * 2), by - seg - 24, 7, 2, "#243627");
        if (seg > 40 && seg % 48 === 0) {
          rect(ctx, bx - 16, by - seg - 16, 16, 4, "#1a2b1d");
          rect(ctx, bx + 5, by - seg - 22, 16, 4, "#1a2b1d");
        }
      }
    });

    // Drifting golden embers / blossom petals
    for (let i = 0; i < 16; i++) {
      const ex = (960 - ((tSec * (18 + (i % 4) * 6) + i * 73) % 980));
      const ey = (40 + i * 31 + Math.sin(tSec * 1.6 + i) * 18) % 520;
      rect(ctx, ex, ey, 3, 3, i % 3 === 0 ? "#ffd88a" : "#eb8d6e");
    }
  }

  /* ---------- Mainland China procedural pixel map (cached per season) ---------- */
  const YELLOW_RIVER = [
    [0, 32], [14, 30], [26, 26], [34, 14], [45, 9], [58, 10],
    [61, 19], [59, 32], [57, 42], [69, 41], [85, 39], [100, 37], [113, 30], [126, 24]
  ];
  const WEI_RIVER = [[10, 46], [24, 46], [44, 44], [57, 42]];
  const YANGTZE_RIVER = [
    [0, 74], [15, 78], [30, 74], [46, 75], [64, 77], [81, 79],
    [98, 76], [114, 68], [128, 61], [140, 60]
  ];
  const HUAI_RIVER = [[84, 63], [102, 59], [119, 55], [131, 53]];
  const GREAT_WALL = [[20, 14], [38, 12], [58, 11], [82, 11], [106, 9], [128, 11]];

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const u = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + u * dx), py - (y1 + u * dy));
  }
  function distToPolyline(px, py, pts) {
    let best = 999;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < best) best = d;
    }
    return best;
  }

  /* Mainland China coastline function in 160x90 virtual pixel space */
  function chinaCoastX(gy) {
    const anchors = [
      [0, 137], [6, 134], [11, 128], [15, 125], [20, 123], [24, 125],
      [28, 130], [31, 143], [35, 146], [39, 141], [43, 133], [47, 129],
      [53, 133], [60, 140], [64, 133], [70, 136], [76, 131], [82, 123], [90, 112]
    ];
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i], b = anchors[i + 1];
      if (gy >= a[0] && gy <= b[0]) {
        const f = (gy - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * f;
      }
    }
    return 112;
  }
  function isChinaLand(gx, gy) {
    const coast = chinaCoastX(gy) + (hash(gx * 0.5, gy) % 3 - 1) * 0.7;
    if (gx <= coast) return true;
    // Liaodong Peninsula framing the Bohai Sea (top-right)
    if (gy <= 22) {
      const lLeft = 143 - (22 - gy) * 0.25;
      const lRight = 158 - Math.max(0, gy - 8) * 0.75;
      if (gx >= lLeft && gx <= lRight) return true;
    }
    // Taiwan island silhouette in the Southeast Sea
    const twDx = (gx - 147) / 3.4, twDy = (gy - 81) / 6.2;
    if (twDx * twDx + twDy * twDy <= 1) return true;
    return false;
  }

  function buildChinaMapCanvas(season) {
    if (mapCache[season]) return mapCache[season];
    const off = document.createElement("canvas");
    off.width = 640; off.height = 360;
    const ctx = off.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const W = 160, H = 90, S = 4;
    const landGrid = [];
    for (let y = 0; y < H; y++) {
      const row = new Uint8Array(W);
      for (let x = 0; x < W; x++) row[x] = isChinaLand(x, y) ? 1 : 0;
      landGrid.push(row);
    }

    // Seasonal palettes for Mainland China biomes
    const palettes = [
      { // Spring (春): Fresh jade plains, plum blossom tints
        seaDeep: "#143040", seaMid: "#1b4052", seaShallow: "#2b5e6e", foam: "#7db2b4",
        loess: ["#88734d", "#7b6643"], plain: ["#3c6641", "#335a39", "#467047"],
        south: ["#2a543c", "#234a35"], steppe: ["#6a6f47", "#5c6240"],
        yellowRiver: "#c29952", yellowHighlight: "#dec078", river: "#2d6d82", riverHi: "#5da0b0"
      },
      { // Summer (夏): Rich lush emerald & deep azure sea
        seaDeep: "#112c42", seaMid: "#183e58", seaShallow: "#266075", foam: "#82b9be",
        loess: ["#856d44", "#765f3a"], plain: ["#2e5d38", "#275231", "#37693e"],
        south: ["#1f4b34", "#193f2b"], steppe: ["#5a693d", "#4f5d35"],
        yellowRiver: "#bd9149", yellowHighlight: "#d8b46b", river: "#256982", riverHi: "#549cb0"
      },
      { // Autumn (秋): Golden Central Plains harvests & amber foliage
        seaDeep: "#162d3c", seaMid: "#1f3c4c", seaShallow: "#2f5866", foam: "#88aeb0",
        loess: ["#8e6d43", "#7e5e38"], plain: ["#6e6237", "#615530", "#7c6d3d"],
        south: ["#475736", "#3d4d2f"], steppe: ["#7c643c", "#6c5634"],
        yellowRiver: "#c8994d", yellowHighlight: "#e3be74", river: "#2d6478", riverHi: "#5d96a6"
      },
      { // Winter (冬): Frosted northern plains, slate seas, snow-dusted highlands
        seaDeep: "#122331", seaMid: "#193042", seaShallow: "#29495c", foam: "#9ab5bf",
        loess: ["#7c7468", "#6d655b"], plain: ["#4c5b53", "#43514b", "#57665e"],
        south: ["#344d42", "#2c4339"], steppe: ["#7c8686", "#6d7878"],
        yellowRiver: "#9e8860", yellowHighlight: "#bfae88", river: "#315b70", riverHi: "#6b99ab"
      }
    ];
    const pal = palettes[season] || palettes[0];

    // Render land, coastline shallows, sea waves, and great rivers on 160x90 pixel grid
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const h = hash(x, y);
        const land = landGrid[y][x] === 1;
        if (!land) {
          // Measure proximity to land for coastal shallows & foam
          let near1 = false, near3 = false;
          for (let dy = -1; dy <= 1 && !near1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && ny >= 0 && nx < W && ny < H && landGrid[ny][nx]) { near1 = true; break; }
            }
          }
          if (!near1) {
            for (let dy = -3; dy <= 3 && !near3; dy += 2) {
              for (let dx = -3; dx <= 3; dx += 2) {
                const nx = x + dx, ny = y + dy;
                if (nx >= 0 && ny >= 0 && nx < W && ny < H && landGrid[ny][nx]) { near3 = true; break; }
              }
            }
          }
          let col = near1 ? pal.foam : near3 ? pal.seaShallow : (x + y) % 5 === 0 ? pal.seaMid : pal.seaDeep;
          rect(ctx, x * S, y * S, S, S, col);
          // Stylized Chinese sea wave crests (青海波風ドット)
          if (!near1 && y % 5 === 0 && (x + Math.floor(y / 5) * 4) % 9 === 0) {
            rect(ctx, x * S, y * S + 1, S * 2, 1, "#5c92a455");
          }
          continue;
        }

        // Organic biome selection across Mainland China (softened boundaries, no hard grid lines)
        const n1 = Math.sin(x * 0.11 + y * 0.08) * 3.5 + (h % 5 - 2) * 1.1;
        const n2 = Math.cos(y * 0.12 - x * 0.06) * 3.8 + (h % 7 - 3) * 0.9;
        let col;
        if (y + n1 < 19 && x + n2 < 90) {
          col = pal.steppe[h % 2];
        } else if (x + n2 < 54 && y + n1 < 54) {
          col = pal.loess[h % 2];
        } else if (y + n1 > 59) {
          col = pal.south[h % 2];
        } else {
          col = pal.plain[h % 3];
        }
        // Subtle coastal sand/cliff border
        const eastSea = x + 1 < W && !landGrid[y][x + 1];
        if (eastSea) col = "#8a7b5c";

        rect(ctx, x * S, y * S, S, S, col);

        // Seasonal pixel flora accents (plum blossoms in spring, maple in autumn, snow flecks in winter)
        if (season === 0 && h < 3 && y > 34 && x > 44 && x < 126) {
          rect(ctx, x * S + 1, y * S + 1, 2, 2, "#eba4b0");
        } else if (season === 2 && h < 4 && y > 22 && y < 74 && x > 55) {
          rect(ctx, x * S + 1, y * S + 1, 2, 2, "#c85b38");
        } else if (season === 3 && h < 8 && y + n1 < 42) {
          rect(ctx, x * S + 1, y * S + 1, 2, 2, "#d8e3e8");
        }

        // Rivers & Chinese lakes
        const dYellow = distToPolyline(x, y, YELLOW_RIVER);
        const dWei = distToPolyline(x, y, WEI_RIVER);
        const dYangtze = distToPolyline(x, y, YANGTZE_RIVER);
        const dHuai = distToPolyline(x, y, HUAI_RIVER);
        const inDongting = ((x - 78) / 5.5) ** 2 + ((y - 82) / 2.8) ** 2 <= 1;
        const inPoyang = ((x - 110) / 3.4) ** 2 + ((y - 76) / 3.2) ** 2 <= 1;

        if (dYellow < 1.35) {
          rect(ctx, x * S, y * S, S, S, dYellow < 0.65 && h % 2 === 0 ? pal.yellowHighlight : pal.yellowRiver);
        } else if (dYangtze < 1.5 || inDongting || inPoyang) {
          rect(ctx, x * S, y * S, S, S, (dYangtze < 0.65 || inDongting) && h % 2 === 0 ? pal.riverHi : pal.river);
        } else if (dWei < 0.9 || dHuai < 0.85) {
          rect(ctx, x * S, y * S, S, S, pal.river);
        }
      }
    }

    // Great Wall along the northern frontier (万里の長城)
    for (let i = 0; i < GREAT_WALL.length - 1; i++) {
      const a = GREAT_WALL[i], b = GREAT_WALL[i + 1];
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        const wx = (a[0] + (b[0] - a[0]) * (s / steps)) * S;
        const wy = (a[1] + (b[1] - a[1]) * (s / steps)) * S;
        rect(ctx, wx, wy, 4, 4, "#9e886c");
        if (s % 2 === 0) rect(ctx, wx, wy - 2, 3, 2, "#cbb594");
      }
      rect(ctx, a[0] * S - 2, a[1] * S - 4, 6, 7, "#b59d7e");
    }

    // Mountain ranges (Chinese Shan-Shui ink-style pixel peaks)
    const snow = season === 3;
    const mountains = [
      // Western Plateau & Qilian / Bashu
      [26, 98], [52, 118], [32, 232], [58, 258], [34, 306], [88, 326], [134, 316],
      // Qinling Mountains (between Qin and Chu)
      [112, 224], [148, 232], [186, 224], [218, 236],
      // Taihang Mountains (west of Handan)
      [288, 92], [312, 114], [296, 134],
      // Yanshan Mountains (north of Ji)
      [424, 24], [462, 20], [500, 26],
      // Southern / Wuyi hills
      [464, 294], [492, 266], [442, 330], [186, 336]
    ];
    mountains.forEach(([mx, my]) => drawInkMountain(ctx, mx, my, snow));

    // Scattered Chinese bamboo & pine clusters
    const trees = [
      [124, 130], [220, 116], [336, 152], [438, 116], [452, 214],
      [204, 276], [312, 286], [346, 326], [444, 246], [534, 156]
    ];
    trees.forEach(([tx, ty]) => drawPineOrBamboo(ctx, tx, ty, ty > 235, season));

    // Imperial antique scroll corner frame ornaments
    ctx.strokeStyle = "#c89b4f88";
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, 630, 350);
    [[8, 8], [620, 8], [8, 340], [620, 340]].forEach(([cx, cy]) => {
      rect(ctx, cx, cy, 12, 3, "#e8bf6a99");
      rect(ctx, cx, cy, 3, 12, "#e8bf6a99");
    });

    mapCache[season] = off;
    return off;
  }

  function drawInkMountain(ctx, x, y, snow) {
    const base = snow ? "#5c686e" : "#4e5652";
    const shade = snow ? "#3e4950" : "#343b39";
    const peak = snow ? "#dce6ea" : "#8d948a";
    // Pixel-stepped mountain silhouette
    rect(ctx, x - 18, y + 6, 36, 6, shade);
    rect(ctx, x - 14, y, 28, 8, base);
    rect(ctx, x - 10, y - 6, 20, 8, base);
    rect(ctx, x - 6, y - 12, 12, 8, base);
    rect(ctx, x - 3, y - 16, 6, 5, peak);
    rect(ctx, x - 5, y - 11, 5, 4, peak);
    // Secondary shoulder peak
    rect(ctx, x + 6, y - 4, 10, 12, shade);
    rect(ctx, x + 9, y - 8, 5, 5, peak);
  }

  function drawPineOrBamboo(ctx, x, y, isBamboo, season) {
    if (isBamboo) {
      const col = season === 2 ? "#7a8646" : season === 3 ? "#4c6c5a" : "#3c7c4e";
      const hi = season === 2 ? "#9aa656" : "#62a36a";
      [-4, 0, 4].forEach((ox, i) => {
        rect(ctx, x + ox, y - 10 - i * 2, 2, 16 + i * 2, col);
        rect(ctx, x + ox - 3, y - 8 - i * 2, 6, 2, hi);
        rect(ctx, x + ox + 1, y - 3 - i, 4, 2, hi);
      });
    } else {
      const leaf = season === 2 ? "#8c5733" : season === 3 ? "#4c6358" : "#2e5c3c";
      const hi = season === 2 ? "#b8743c" : season === 3 ? "#89a39a" : "#4b8250";
      rect(ctx, x - 2, y + 2, 4, 8, "#573d2b");
      rect(ctx, x - 10, y - 4, 20, 6, leaf);
      rect(ctx, x - 8, y - 9, 16, 6, leaf);
      rect(ctx, x - 5, y - 13, 10, 5, hi);
    }
  }

  /* ---------- strategy map ---------- */
  function renderStrategy() {
    if (!state.cities.length) return;
    if (!getCity(state.selectedCity)) state.selectedCity = state.cities.find((c) => c.owner === state.faction)?.id || state.cities[0].id;
    const city = getCity(state.selectedCity);
    $("hudFaction").textContent = factionName(state.faction);
    $("hudDate").textContent = state.year + " / " + t("season_" + SEASONS[state.season]);
    $("hudGold").textContent = state.gold; $("hudFood").textContent = state.food; $("hudPeople").textContent = state.people;
    $("hudOrders").textContent = state.orders;
    $("selectedCityName").textContent = cityName(city.id);
    const owner = FACTIONS[city.owner] || FACTIONS.neutral;
    $("selectedCityOwner").textContent = factionName(city.owner);
    $("selectedCityOwner").style.color = owner.color;
    const stats = [
      [t("stat_farm"), city.farm], [t("stat_market"), city.market], [t("stat_wall"), city.wall],
      [t("stat_troops"), city.troops], [t("stat_morale"), city.morale], [t("stat_drill"), city.drill]
    ];
    $("cityStats").innerHTML = stats.map((s) => '<div class="stat"><span>' + s[0] + '</span><b>' + s[1] + '</b></div>').join("");
    const own = city.owner === state.faction;
    document.querySelectorAll("[data-city-action]").forEach((button) => {
      const action = button.dataset.cityAction, def = ACTIONS[action];
      const maxed = actionMaxed(city, action);
      button.disabled = !own || maxed || state.orders <= 0 || state.gold < def.gold || state.food < def.food || state.people < def.people;
      const cost = def.cost === "cost_gold" ? t("cost_gold", { n: def.gold }) : def.cost === "cost_gold_food" ? t("cost_gold_food", def) : t("cost_gold_food_people", def);
      const small = button.querySelector("small");
      if (small) small.textContent = maxed ? t("max_level") : cost;
    });
    $("panelHint").textContent = !own ? t("select_own_city") : state.orders <= 0 ? t("no_orders") : t("panel_own_hint");
    renderMarchTargets(city);
    renderLog("strategyLog", state.log);
    drawMap(animTime);
  }
  function renderMarchTargets(city) {
    const box = $("marchTargets");
    box.innerHTML = "";
    if (city.owner !== state.faction) return;
    neighbors(city.id).forEach((id) => {
      const target = getCity(id);
      const ownTarget = target.owner === state.faction;
      const amount = marchAmount(city, target);
      const button = document.createElement("button");
      button.type = "button"; button.className = "march-button"; button.dataset.march = id;
      button.disabled = state.orders <= 0 || city.troops < 2 || (ownTarget && amount === 0);
      const full = ownTarget && amount === 0;
      const action = full ? t("target_full") : ownTarget ? t("log_reinforce", { n: amount, from: cityName(city.id), to: cityName(id) }) : t("log_player_attack", { n: amount, from: cityName(city.id), to: cityName(id) });
      const amountLabel = full ? t("city_full") : ownTarget ? "+" + amount : "⚔" + amount;
      button.innerHTML = '<span>' + cityName(id) + ' · ' + factionName(target.owner) + ' · ' + target.troops + '</span><span class="target-owner">' + amountLabel + '</span>';
      button.title = action;
      box.appendChild(button);
    });
  }
  function marchAmount(source, target) {
    const requested = Math.max(1, Math.floor(source.troops / 2));
    return target.owner === state.faction ? Math.min(requested, Math.max(0, 99 - target.troops)) : requested;
  }
  function doCityAction(action) {
    const city = getCity(state.selectedCity), def = ACTIONS[action];
    if (!city || !def) return;
    if (city.owner !== state.faction) { toast(t("not_your_city")); return; }
    if (actionMaxed(city, action)) { toast(t("action_maxed")); return; }
    if (state.orders <= 0) { toast(t("no_orders")); return; }
    if (state.gold < def.gold || state.food < def.food || state.people < def.people) { toast(t("not_enough")); return; }
    state.gold = clamp(state.gold - def.gold, 0, 9999);
    state.food = clamp(state.food - def.food, 0, 9999);
    state.people = clamp(state.people - def.people, 0, 9999);
    state.orders--;
    if (action === "farm") { city.farm = clamp(city.farm + 1, 0, 9); state.food = clamp(state.food + 3, 0, 9999); }
    if (action === "market") { city.market = clamp(city.market + 1, 0, 9); state.gold = clamp(state.gold + 2, 0, 9999); }
    if (action === "wall") city.wall = clamp(city.wall + 1, 0, 9);
    if (action === "recruit") city.troops = clamp(city.troops + 2, 0, 99);
    if (action === "train") { city.drill = clamp(city.drill + 1, 0, 3); city.morale = clamp(city.morale + 5, 0, 100); }
    addLog("log_" + action, { city: city.id });
    sfx("good"); saveGame(); renderStrategy();
  }
  function actionMaxed(city, action) {
    if (action === "recruit") return city.troops >= 99;
    if (action === "train") return city.drill >= 3;
    return city[action] >= 9;
  }
  function marchTo(targetId) {
    const source = getCity(state.selectedCity), target = getCity(targetId);
    if (!source || !target || source.owner !== state.faction || !adjacent(source.id, target.id)) return;
    if (state.orders <= 0) { toast(t("no_orders")); return; }
    if (source.troops < 2) { toast(t("need_two_troops")); return; }
    const amount = marchAmount(source, target);
    if (target.owner === state.faction && amount === 0) { toast(t("target_full")); return; }
    if (target.owner === state.faction) {
      source.troops -= amount; target.troops = clamp(target.troops + amount, 0, 99); state.orders--;
      addLog("log_reinforce", { from: source.id, to: target.id, n: amount });
      sfx("move"); saveGame(); renderStrategy(); return;
    }
    source.troops -= amount; state.orders--;
    state.battle = createBattle(source, target, amount);
    addLog("log_player_attack", { from: source.id, to: target.id, n: amount });
    saveGame(); showScreen("battle"); sfx("battle_start");
  }

  function drawMap(time) {
    const canvas = $("mapCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const tSec = time || 0;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 640, 360);

    // Blit cached Mainland China terrain for current season
    ctx.drawImage(buildChinaMapCanvas(state.season), 0, 0);

    // Localized Chinese cartography water labels
    ctx.save();
    ctx.font = "bold 10px 'Yu Mincho','Songti SC',serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#95c2ccbb";
    ctx.fillText(t("map_bohai"), 540, 94);
    ctx.fillText(t("map_east_sea"), 590, 256);
    ctx.fillStyle = "#f0d494cc";
    ctx.fillText(t("map_yellow_river"), 208, 66);
    ctx.fillStyle = "#9bd1e0cc";
    ctx.fillText(t("map_yangtze_river"), 158, 304);
    ctx.restore();

    // Compact imperial compass rose positioned cleanly in open Yellow/East Sea (clear of Taiwan)
    const cx = 598, cy = 192;
    ctx.strokeStyle = "#e8bf6a88";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
    rect(ctx, cx - 1, cy - 11, 2, 22, "#e8bf6aaa");
    rect(ctx, cx - 9, cy - 1, 18, 2, "#e8bf6a88");
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe8b0";
    ctx.fillText(t("compass_n"), cx, cy - 15);

    // Imperial roads connecting cities
    const selected = getCity(state.selectedCity);
    EDGES.forEach((edge) => {
      const a = CITY_BY_ID[edge[0]], b = CITY_BY_ID[edge[1]];
      const activeRoad = selected && (edge[0] === selected.id || edge[1] === selected.id) && selected.owner === state.faction;
      ctx.strokeStyle = activeRoad ? "#593822" : "#3a281d";
      ctx.lineWidth = 6;
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = activeRoad ? "#f0ca72" : "#b59560";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    ctx.setLineDash([]);

    // Draw Chinese walled cities & faction banners
    state.cities.forEach((city) => {
      const def = CITY_BY_ID[city.id], f = FACTIONS[city.owner] || FACTIONS.neutral;
      if (selected && selected.id === city.id) {
        const pulse = Math.round(Math.sin(tSec * 4) * 1.5);
        ctx.strokeStyle = "#fff1b8";
        ctx.lineWidth = 2;
        ctx.strokeRect(def.x - 24 - pulse, def.y - 24 - pulse, 48 + pulse * 2, 46 + pulse * 2);
      } else if (selected && selected.owner === state.faction && adjacent(selected.id, city.id)) {
        ctx.strokeStyle = city.owner === state.faction ? "#7de09e" : "#f0685c";
        ctx.lineWidth = 2;
        ctx.strokeRect(def.x - 22, def.y - 22, 44, 42);
      }
      drawChineseCity(ctx, def.x, def.y, f.color, f.dark, city.wall, tSec + def.x * 0.03);

      // Troop count badge at top-left of city
      const badge = String(city.troops);
      rect(ctx, def.x - 25, def.y - 24, 17, 13, "#140d0be0");
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(def.x - 24.5, def.y - 23.5, 16, 12);
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff5dc";
      ctx.fillText(badge, def.x - 16.5, def.y - 17);

      // City name placard underneath
      const label = cityName(city.id);
      ctx.font = "bold 11px 'Yu Mincho','Songti SC',sans-serif";
      const tw = Math.max(30, ctx.measureText(label).width + 8);
      rect(ctx, def.x - tw / 2, def.y + 18, tw, 15, "#160e0cd8");
      rect(ctx, def.x - tw / 2, def.y + 18, tw, 1, f.color);
      ctx.fillStyle = "#fff1d0";
      ctx.fillText(label, def.x, def.y + 26);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  /* Authentic Chinese Warring States walled city (城郭・飛檐楼閣) */
  function drawChineseCity(ctx, x, y, color, dark, wallLevel, phase) {
    const wExtra = Math.min(3, Math.floor((wallLevel || 1) / 3));
    // Drop shadow
    rect(ctx, x - 20 - wExtra, y + 10, 40 + wExtra * 2, 6, "#00000055");
    // Grey-brick outer city wall with crenellations
    rect(ctx, x - 19 - wExtra, y - 2, 38 + wExtra * 2, 16, "#46403c");
    rect(ctx, x - 17 - wExtra, y, 34 + wExtra * 2, 12, "#635a53");
    for (let cx = -18 - wExtra; cx <= 14 + wExtra; cx += 8) {
      rect(ctx, x + cx, y - 5, 5, 3, "#7a7066");
    }
    // Red-lacquered arched city gate
    rect(ctx, x - 5, y + 3, 10, 11, "#180d0c");
    rect(ctx, x - 3, y + 5, 6, 9, "#7d221c");
    // Vermilion gatehouse pavilion
    rect(ctx, x - 12, y - 13, 24, 11, dark);
    rect(ctx, x - 10, y - 12, 20, 9, "#8c261f");
    rect(ctx, x - 6, y - 10, 4, 5, "#f0c869");
    rect(ctx, x + 2, y - 10, 4, 5, "#f0c869");
    // Sweeping dark-tile Chinese roof with upturned golden eaves (飛檐)
    rect(ctx, x - 17, y - 16, 34, 4, "#252f36");
    rect(ctx, x - 13, y - 20, 26, 4, "#35434d");
    rect(ctx, x - 8, y - 23, 16, 3, "#e8bf6a");
    rect(ctx, x - 19, y - 18, 4, 3, "#e8bf6a");
    rect(ctx, x + 15, y - 18, 4, 3, "#e8bf6a");
    // Tall waving faction war pennant (軍旗)
    const flutter = Math.round(Math.sin(phase * 3.5));
    rect(ctx, x + 14, y - 34, 2, 24, "#e5d09b");
    rect(ctx, x + 16, y - 33, 9, 8, color);
    rect(ctx, x + 23, y - 32 + flutter, 5, 7, dark);
    rect(ctx, x + 16, y - 33, 9, 2, "#fff0c488");
  }

  function mapClick(event) {
    const canvas = $("mapCanvas"), rectBox = canvas.getBoundingClientRect();
    const x = (event.clientX - rectBox.left) * canvas.width / rectBox.width;
    const y = (event.clientY - rectBox.top) * canvas.height / rectBox.height;
    let nearest = null, best = 34;
    state.cities.forEach((city) => {
      const def = CITY_BY_ID[city.id], d = Math.hypot(x - def.x, y - def.y);
      if (d < best) { best = d; nearest = city; }
    });
    if (nearest) { state.selectedCity = nearest.id; sfx("select"); saveGame(); renderStrategy(); }
  }

  /* ---------- tactical battle ---------- */
  function createBattle(source, target, attackTroops) {
    const player = state.faction, enemy = target.owner;
    const region = CITY_REGION[target.id] || "central";
    const template = BATTLE_MAPS[region] || BATTLE_MAPS.central;
    const wallBonus = clamp(num(target.wall, 1), 0, 9) * 6;
    const battle = {
      sourceCity: source.id, targetCity: target.id, region: region,
      playerSide: player, enemySide: enemy,
      attackerTroops: attackTroops, defenderTroops: target.troops,
      turn: 1, phase: "player", winner: null, retreat: false, selected: null, inspect: null,
      terrain: template.map((row) => row.split("")), units: [], log: [],
      camps: {
        player: { x: 0, y: 3, hp: 30 + attackTroops * 2, maxHp: 30 + attackTroops * 2 },
        enemy: { x: 11, y: 4, hp: 30 + target.troops * 2 + wallBonus, maxHp: 30 + target.troops * 2 + wallBonus }
      }
    };
    const pSpawns = [[1, 2], [1, 3], [1, 4], [1, 5], [2, 2], [2, 5]];
    const eSpawns = [[10, 2], [10, 3], [10, 4], [10, 5], [9, 2], [9, 5]];
    const order = ["inf", "arc", "cav", "spc", "inf", "arc"];
    function army(troops, side, city, spawns, offset) {
      const count = clamp(Math.ceil(troops / 2), 1, 6);
      const moraleBonus = num(city.morale, 80) >= 85 ? 2 : 0;
      for (let i = 0; i < count; i++) {
        const type = order[(i + offset) % order.length], base = UNIT_TYPES[type];
        const drill = clamp(num(city.drill, 0), 0, 3);
        const bonusHp = Math.min(12, Math.max(0, troops - count * 2) * 2);
        const hp = base.hp + bonusHp + drill * 2 + moraleBonus;
        battle.units.push({
          id: side + "-" + i, side: side, type: type, x: spawns[i][0], y: spawns[i][1],
          hp: hp, maxHp: hp, atk: base.atk + drill, moved: false, acted: false
        });
      }
    }
    army(attackTroops, "player", source, pSpawns, 0);
    army(target.troops, "enemy", target, eSpawns, 1);
    battle.log.unshift({ key: "battle_log_start", params: { attacker: player, defender: enemy, city: target.id } });
    return battle;
  }
  function unitAt(x, y) { return state.battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y); }
  function living(side) { return state.battle.units.filter((u) => u.hp > 0 && u.side === side); }
  function campAt(x, y, side) {
    const camp = state.battle.camps[side];
    return camp.x === x && camp.y === y ? camp : null;
  }
  function passable(unit, x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const tile = state.battle.terrain[y][x];
    if (tile === "r") return false;
    if (tile === "m" && unit.type === "cav") return false;
    if (campAt(x, y, "player") || campAt(x, y, "enemy")) return false;
    if (unitAt(x, y)) return false;
    return true;
  }
  /* Dijkstra cost-relaxation so units always find lowest-cost routes around forests/mountains */
  function reachable(unit) {
    const result = new Map();
    const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
    const maxMove = UNIT_TYPES[unit.type].move;
    result.set(keyOf(unit.x, unit.y), 0);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost);
      const current = queue.shift();
      if (current.cost > result.get(keyOf(current.x, current.y))) continue;
      dirs.forEach((d) => {
        const x = current.x + d[0], y = current.y + d[1], k = keyOf(x, y);
        if (!passable(unit, x, y)) return;
        const tile = state.battle.terrain[y][x];
        const step = tile === "f" || tile === "m" ? 2 : 1;
        const cost = current.cost + step;
        if (cost > maxMove) return;
        if (result.has(k) && result.get(k) <= cost) return;
        result.set(k, cost);
        queue.push({ x: x, y: y, cost: cost });
      });
    }
    result.delete(keyOf(unit.x, unit.y));
    return result;
  }
  function attackTargets(unit) {
    const result = [], range = UNIT_TYPES[unit.type].range;
    state.battle.units.forEach((target) => {
      const dist = distance(unit, target);
      if (target.hp > 0 && target.side !== unit.side && dist <= range && dist > 0) result.push({ kind: "unit", unit: target });
    });
    const enemySide = unit.side === "player" ? "enemy" : "player", camp = state.battle.camps[enemySide];
    const campDist = distance(unit, camp);
    if (camp.hp > 0 && campDist <= range && campDist > 0) result.push({ kind: "camp", side: enemySide, camp: camp });
    return result;
  }
  function advantage(attacker, defender) {
    if (attacker === "cav" && defender === "inf") return 1.35;
    if (attacker === "inf" && defender === "arc") return 1.3;
    if (attacker === "arc" && defender === "spc") return 1.3;
    if (attacker === "spc" && defender === "cav") return 1.5;
    if (attacker === "inf" && defender === "cav") return 0.8;
    if (attacker === "arc" && defender === "inf") return 0.85;
    return 1;
  }
  function terrainDefense(x, y) {
    const tile = state.battle.terrain[y][x];
    return tile === "f" ? 3 : tile === "m" ? 4 : tile === "v" ? 2 : 0;
  }
  function spawnBattleFx(gridX, gridY, text, color) {
    battleFx.push({
      x: GRID_X + gridX * TILE + TILE / 2,
      y: GRID_Y + gridY * TILE + 12,
      text: text,
      color: color || "#ffd878",
      life: 0.75,
      maxLife: 0.75
    });
  }
  function selectUnit(id) {
    const b = state.battle, unit = b && b.units.find((u) => u.id === id);
    if (!unit || unit.hp <= 0) return;
    if (unit.side === "player" && b.phase === "player" && !unit.acted) { b.selected = id; b.inspect = id; sfx("select"); }
    else { b.selected = null; b.inspect = id; }
    renderBattle();
  }
  function moveSelected(x, y) {
    const b = state.battle, unit = b.units.find((u) => u.id === b.selected);
    if (!unit || unit.moved || !reachable(unit).has(keyOf(x, y))) return;
    unit.x = x; unit.y = y; unit.moved = true;
    addBattleLog("battle_log_move", { unit: unit.type });
    if (attackTargets(unit).length === 0) {
      unit.acted = true;
      b.selected = null;
      b.inspect = unit.id;
    }
    sfx("move"); saveGame(); renderBattle();
  }
  function attackUnit(attacker, defender) {
    const b = state.battle;
    if (!b || b.phase === "over" || attacker.acted || defender.hp <= 0) return;
    const damage = Math.max(1, Math.round(attacker.atk * advantage(attacker.type, defender.type) - terrainDefense(defender.x, defender.y)));
    defender.hp = Math.max(0, defender.hp - damage);
    attacker.acted = true; attacker.moved = true; b.selected = null;
    spawnBattleFx(defender.x, defender.y, "-" + damage, defender.side === "enemy" ? "#ffe082" : "#ff8a7a");
    addBattleLog("battle_log_attack", { attacker: attacker.type, defender: defender.type, damage: damage });
    if (defender.hp <= 0) {
      addBattleLog("battle_log_defeat", { unit: defender.type });
      sfx(defender.side === "enemy" ? "defeat_enemy" : "defeat_player");
    } else {
      sfx(attacker.type === "arc" ? "bow" : "hit");
    }
    checkBattleEnd(); saveGame(); renderBattle();
  }
  function attackCamp(attacker, side) {
    const b = state.battle, camp = b.camps[side];
    if (!camp || attacker.acted || camp.hp <= 0) return;
    const damage = attacker.atk + 2;
    camp.hp = Math.max(0, camp.hp - damage);
    attacker.acted = true; attacker.moved = true; b.selected = null;
    spawnBattleFx(camp.x, camp.y, "-" + damage, "#ffb86c");
    addBattleLog("battle_log_camp", { attacker: attacker.type, camp: side === "player" ? "player_camp" : "enemy_camp", damage: damage });
    sfx("camp_hit"); checkBattleEnd(); saveGame(); renderBattle();
  }
  function battleClick(event) {
    const b = state.battle;
    if (!b || b.phase !== "player") return;
    const canvas = $("battleCanvas"), box = canvas.getBoundingClientRect();
    const px = (event.clientX - box.left) * canvas.width / box.width, py = (event.clientY - box.top) * canvas.height / box.height;
    const x = Math.floor((px - GRID_X) / TILE), y = Math.floor((py - GRID_Y) / TILE);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    const clicked = unitAt(x, y);
    const selected = b.units.find((u) => u.id === b.selected && u.hp > 0);
    if (clicked && clicked.side === "player" && !clicked.acted) { selectUnit(clicked.id); return; }
    if (selected && !selected.acted) {
      const targets = attackTargets(selected);
      const target = targets.find((item) => item.kind === "unit" && item.unit === clicked);
      if (target) { attackUnit(selected, clicked); return; }
      const camp = campAt(x, y, selected.side === "player" ? "enemy" : "player");
      if (camp && targets.some((item) => item.kind === "camp")) { attackCamp(selected, selected.side === "player" ? "enemy" : "player"); return; }
      if (!clicked && reachable(selected).has(keyOf(x, y)) && !selected.moved) { moveSelected(x, y); return; }
    }
    if (clicked) { b.inspect = clicked.id; renderBattle(); }
    else { b.selected = null; b.inspect = null; renderBattle(); }
  }
  function checkBattleEnd() {
    const b = state.battle;
    if (!b || b.phase === "over") return true;
    if (b.camps.enemy.hp <= 0 || living("enemy").length === 0) { finishBattle("player"); return true; }
    if (b.camps.player.hp <= 0 || living("player").length === 0) { finishBattle("enemy"); return true; }
    return false;
  }
  function finishBattle(winner, retreated) {
    const b = state.battle;
    if (!b || b.phase === "over") return;
    b.phase = "over"; b.winner = winner; b.retreat = !!retreated; b.selected = null;
    const source = getCity(b.sourceCity), target = getCity(b.targetCity);
    const pSurvivors = living("player").length, eSurvivors = living("enemy").length;
    if (winner === "player") {
      target.owner = state.faction;
      target.troops = clamp(Math.min(b.attackerTroops, Math.max(1, pSurvivors * 2)), 1, 99);
      target.morale = clamp(target.morale - 8, 0, 100);
      state.gold = clamp(state.gold + 8, 0, 9999);
      addLog("log_city_captured", { city: target.id, faction: state.faction });
      addBattleLog("battle_log_win", {});
    } else {
      target.troops = clamp(Math.min(b.defenderTroops, Math.max(1, eSurvivors * 2)), 1, 99);
      if (retreated && source && source.owner === state.faction && pSurvivors > 0) {
        const returned = clamp(Math.min(b.attackerTroops, pSurvivors * 2), 1, b.attackerTroops);
        source.troops = clamp(source.troops + returned, 0, 99);
      }
      addLog("log_battle_lost", { city: target.id });
      addBattleLog(retreated ? "battle_log_retreat" : "battle_log_lose", {});
    }
    checkCampaignEnd();
    saveGame(); renderBattle(); showBattleResult();
    sfx(winner === "player" ? "victory" : "bad");
  }
  function showBattleResult() {
    const b = state.battle;
    if (!b || b.phase !== "over") return;
    const win = b.winner === "player" && !b.retreat;
    const title = t(b.retreat ? "battle_result_retreat" : win ? "battle_result_win" : "battle_result_lose");
    const body = "<p>" + t(win ? "battle_log_win" : b.retreat ? "battle_log_retreat" : "battle_log_lose") + "</p>";
    showModal(title, body, [{ label: t("return_strategy"), action: returnFromBattle, primary: true }]);
  }
  function returnFromBattle() {
    const b = state.battle;
    if (!b) { goTitle(); return; }
    const won = b.winner === "player", target = b.targetCity, source = b.sourceCity;
    state.battle = null; state.selectedCity = won ? target : source; state.screen = "strategy";
    closeModal(); saveGame(); showScreen("strategy");
    if (state.result) showCampaignResult();
  }
  function retreat() {
    const b = state.battle;
    if (!b || b.phase === "over") return;
    finishBattle("enemy", true);
  }
  function endPlayerTurn() {
    const b = state.battle;
    if (!b || b.phase !== "player" || b.phase === "over") return;
    b.phase = "enemy"; b.selected = null; b.inspect = null;
    addBattleLog("enemy_turn", {}); renderBattle();
    runEnemyTurn();
  }
  function runEnemyTurn() {
    const b = state.battle;
    if (!b || b.phase === "over") return;
    living("enemy").forEach((unit) => { unit.moved = false; unit.acted = false; });
    const enemies = living("enemy").slice();
    for (const unit of enemies) {
      if (b.phase === "over") break;
      aiUnitAct(unit);
    }
    if (b.phase === "over") return;
    b.phase = "player"; b.turn++; b.selected = null;
    living("player").forEach((unit) => { unit.moved = false; unit.acted = false; });
    addBattleLog("player_turn", {}); saveGame(); renderBattle(); sfx("turn");
  }
  function aiUnitAct(unit) {
    const b = state.battle;
    if (!b || unit.hp <= 0 || b.phase === "over") return;
    const targets = living("player").map((u) => ({ kind: "unit", unit: u }));
    targets.push({ kind: "camp", camp: b.camps.player });
    targets.sort((a, c) => distance(unit, a.unit || a.camp) - distance(unit, c.unit || c.camp));
    const target = targets[0], targetPos = target.unit || target.camp;
    let targetsNow = attackTargets(unit);
    let attack = targetsNow.find((item) => item.kind === "unit" && item.unit.side === "player") || targetsNow.find((item) => item.kind === "camp");
    if (!attack && !unit.moved) {
      const choices = Array.from(reachable(unit).keys()).map((k) => {
        const parts = k.split(",").map(Number);
        return { x: parts[0], y: parts[1], d: Math.abs(parts[0] - targetPos.x) + Math.abs(parts[1] - targetPos.y) };
      }).sort((a, c) => a.d - c.d || Math.random() - 0.5);
      if (choices.length) {
        unit.x = choices[0].x; unit.y = choices[0].y; unit.moved = true;
        targetsNow = attackTargets(unit);
        attack = targetsNow.find((item) => item.kind === "unit" && item.unit.side === "player") || targetsNow.find((item) => item.kind === "camp");
      }
    }
    if (attack) {
      if (attack.kind === "unit") attackUnit(unit, attack.unit);
      else attackCamp(unit, "player");
    } else unit.acted = true;
  }

  function renderBattle() {
    const b = state.battle;
    if (!b) return;
    $("battleTitle").textContent = cityName(b.sourceCity) + " → " + cityName(b.targetCity);
    $("battleTurn").textContent = b.turn;
    $("battlePhase").textContent = t(b.phase === "over" ? "battle_over" : b.phase === "player" ? "player_turn" : "enemy_turn");
    $("battleCamps").textContent = b.camps.player.hp + " / " + b.camps.enemy.hp;
    $("battleObjective").textContent = t("battle_objective");
    $("battleCampStats").innerHTML = ["player", "enemy"].map((side) => {
      const camp = b.camps[side], f = FACTIONS[side === "player" ? b.playerSide : b.enemySide] || FACTIONS.neutral;
      const percent = Math.round(clamp(camp.hp / camp.maxHp, 0, 1) * 100);
      return '<div class="camp-card"><b style="color:' + f.color + '">' + t(side === "player" ? "player_camp" : "enemy_camp") + '</b>' +
        factionName(side === "player" ? b.playerSide : b.enemySide) + ' · ' + camp.hp + '/' + camp.maxHp +
        '<div class="hp-track"><i style="width:' + percent + '%;background:' + f.color + '"></i></div></div>';
    }).join("");
    const inspected = b.units.find((u) => u.id === (b.selected || b.inspect) && u.hp > 0);
    if (inspected) {
      const type = UNIT_TYPES[inspected.type];
      const statusText = inspected.side === "player" && inspected.moved && !inspected.acted && attackTargets(inspected).length > 0
        ? t("attack_hint")
        : t(inspected.acted ? "unit_done" : "unit_ready");
      $("unitInfo").innerHTML = "<b>" + unitName(inspected.type) + '</b> · ' + factionName(inspected.side === "player" ? b.playerSide : b.enemySide) +
        '<br>' + t("unit_stats", { hp: inspected.hp + "/" + inspected.maxHp, atk: inspected.atk, range: type.range, move: type.move }) +
        '<br>' + statusText;
    } else $("unitInfo").textContent = t(b.phase === "player" ? "move_hint" : "enemy_turn");
    const roster = $("unitRoster"); roster.innerHTML = "";
    const livingUnits = b.units.filter((u) => u.hp > 0).sort((a, c) => (a.side === c.side ? 0 : a.side === "player" ? -1 : 1));
    livingUnits.forEach((unit) => {
      const button = document.createElement("button"); button.type = "button";
      button.className = "unit-button" + (unit.side === "enemy" ? " enemy" : "") + (unit.id === b.selected ? " selected" : "") + (unit.acted ? " done" : "");
      button.dataset.unitId = unit.id;
      button.innerHTML = "<b>" + unitName(unit.type) + '</b><small>' + unit.hp + '/' + unit.maxHp + ' · ' + t(unit.acted ? "unit_done" : "unit_ready") + '</small>';
      roster.appendChild(button);
    });
    renderLog("battleLog", b.log);
    $("endTurnBtn").disabled = b.phase !== "player" || b.phase === "over";
    $("retreatBtn").disabled = b.phase === "over";
    drawBattle(animTime);
  }

  /* Chinese Warring States pixel-art tactical battlefield */
  function drawBattle(time) {
    const b = state.battle; if (!b) return;
    const canvas = $("battleCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const tSec = time || 0;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 640, 360);

    // Lacquer scroll backdrop with antique gold scroll pillars & frame around grid
    rect(ctx, 0, 0, 640, 360, "#17110e");
    // Decorative Chinese scroll side panels
    [16, 586].forEach((sx) => {
      rect(ctx, sx, 20, 38, 320, "#211713");
      ctx.strokeStyle = "#6e4e35";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, 20.5, 37, 319);
      rect(ctx, sx + 6, 28, 26, 2, "#c89b4f88");
      rect(ctx, sx + 6, 330, 26, 2, "#c89b4f88");
      for (let gy = 54; gy <= 300; gy += 48) {
        rect(ctx, sx + 14, gy, 10, 10, "#35231b");
        ctx.strokeStyle = "#9e754066";
        ctx.strokeRect(sx + 14.5, gy + 0.5, 9, 9);
      }
    });
    rect(ctx, GRID_X - 5, GRID_Y - 5, COLS * TILE + 10, ROWS * TILE + 10, "#8f6940");
    rect(ctx, GRID_X - 3, GRID_Y - 3, COLS * TILE + 6, ROWS * TILE + 6, "#231712");

    const region = b.region || CITY_REGION[b.targetCity] || "central";
    const plainColors = {
      guanzhong: ["#685a3d", "#5e5036"],
      central: ["#4d5c38", "#445232"],
      north: ["#62593e", "#574e36"],
      south: ["#34593e", "#2d4e37"]
    }[region] || ["#465a3a", "#3e5134"];

    const selected = b.units.find((u) => u.id === b.selected && u.hp > 0);
    const reach = selected && b.phase === "player" && !selected.moved ? reachable(selected) : new Map();
    const targets = selected && b.phase === "player" && !selected.acted ? attackTargets(selected) : [];

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = GRID_X + x * TILE, py = GRID_Y + y * TILE, tile = b.terrain[y][x];
        const h = hash(x, y);
        const bg = tile === "f" ? "#294833"
          : tile === "m" ? "#4f4c46"
          : tile === "r" ? (region === "central" ? "#356674" : "#24576c")
          : tile === "b" ? (region === "central" ? "#2f5b68" : "#224e62")
          : tile === "v" ? "#5a4d3a"
          : plainColors[(x + y) % 2];
        rect(ctx, px, py, TILE, TILE, bg);
        rect(ctx, px, py, TILE, 1, "#ffffff0c");
        rect(ctx, px, py + TILE - 1, TILE, 1, "#00000030");
        rect(ctx, px, py, 1, TILE, "#ffffff08");

        if (tile === ".") {
          if (h % 4 === 0) rect(ctx, px + 8 + (h % 14), py + 10 + (h % 12), 4, 2, "#ffffff14");
          if (h % 5 === 0) rect(ctx, px + 18, py + 26, 3, 4, "#2b422844");
        } else if (tile === "f") {
          drawBattleBamboo(ctx, px, py, region === "south");
        } else if (tile === "m") {
          drawBattleCrag(ctx, px, py, state.season === 3);
        } else if (tile === "r") {
          // Sandy riverbanks on shores adjacent to land
          const bankCol = region === "central" ? "#9e8554" : "#5d6e54";
          if (x > 0 && b.terrain[y][x - 1] !== "r" && b.terrain[y][x - 1] !== "b") rect(ctx, px, py, 4, TILE, bankCol);
          if (x < COLS - 1 && b.terrain[y][x + 1] !== "r" && b.terrain[y][x + 1] !== "b") rect(ctx, px + TILE - 4, py, 4, TILE, bankCol);
          const shift = Math.round(Math.sin(tSec * 2 + x + y) * 2);
          const waveCol = region === "central" ? "#9ec4c2" : "#6ab0c2";
          for (let i = 0; i < 3; i++) rect(ctx, px + 6 + i * 9 + shift, py + 9 + (i % 2) * 14, 8, 2, waveCol);
        } else if (tile === "b") {
          // Chinese vermilion-railed timber bridge
          const bankCol = region === "central" ? "#9e8554" : "#5d6e54";
          rect(ctx, px, py, 3, TILE, bankCol);
          rect(ctx, px + TILE - 3, py, 3, TILE, bankCol);
          rect(ctx, px + 1, py + 5, TILE - 2, TILE - 10, "#997447");
          for (let i = 0; i < 5; i++) rect(ctx, px + 3 + i * 7, py + 6, 5, TILE - 12, "#b58b57");
          rect(ctx, px + 1, py + 4, TILE - 2, 3, "#a83328");
          rect(ctx, px + 1, py + TILE - 7, TILE - 2, 3, "#a83328");
          rect(ctx, px + 4, py + 3, 3, 5, "#e8bf6a");
          rect(ctx, px + TILE - 7, py + 3, 3, 5, "#e8bf6a");
        } else if (tile === "v") {
          drawBattleVillage(ctx, px, py);
        }

        if (reach.has(keyOf(x, y))) {
          ctx.fillStyle = "#5ee09e4d";
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.strokeStyle = "#8bf2ba";
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
        }
        const isTarget = targets.some((item) => item.kind === "unit" && item.unit.x === x && item.unit.y === y) ||
          targets.some((item) => item.kind === "camp" && item.camp.x === x && item.camp.y === y);
        if (isTarget) {
          ctx.fillStyle = "#ef534838";
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.strokeStyle = "#ff8573";
          ctx.lineWidth = 3;
          ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
        }
      }
    }

    drawCamp(ctx, b.camps.player, b.playerSide, true, tSec);
    drawCamp(ctx, b.camps.enemy, b.enemySide, false, tSec);

    b.units.filter((u) => u.hp > 0).forEach((unit) => {
      const px = GRID_X + unit.x * TILE, py = GRID_Y + unit.y * TILE;
      if (unit.id === b.selected) {
        ctx.strokeStyle = "#fff1a8";
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
      drawUnit(ctx, unit, px, py, tSec);
    });

    // Floating damage / hit FX
    battleFx.forEach((fx) => {
      const alpha = clamp(fx.life / fx.maxLife, 0, 1);
      const lift = (1 - alpha) * 18;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#120908";
      ctx.fillText(fx.text, fx.x + 1, fx.y - lift + 1);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, fx.x, fx.y - lift);
      ctx.restore();
    });

    // Bottom compass & turn info (100% localized)
    ctx.font = "10px 'Yu Mincho','Songti SC',sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#c8b394";
    ctx.fillText(t("compass_label") + "  ·  " + t("turn") + " " + b.turn, 10, 353);
  }

  function drawBattleBamboo(ctx, px, py, bamboo) {
    if (bamboo) {
      [8, 17, 26, 31].forEach((ox, i) => {
        rect(ctx, px + ox, py + 6 + (i % 2) * 4, 3, 28 - (i % 2) * 4, "#3b7a4a");
        rect(ctx, px + ox - 3, py + 8 + i * 3, 9, 3, "#5ea668");
        rect(ctx, px + ox - 1, py + 15 + i * 2, 7, 2, "#78be7b");
      });
    } else {
      rect(ctx, px + 17, py + 24, 6, 12, "#593d2b");
      rect(ctx, px + 6, py + 14, 28, 12, "#245435");
      rect(ctx, px + 10, py + 7, 20, 10, "#376d44");
      rect(ctx, px + 14, py + 3, 12, 6, "#558c59");
    }
  }
  function drawBattleCrag(ctx, px, py, snow) {
    rect(ctx, px + 4, py + 24, 32, 12, "#3a3936");
    rect(ctx, px + 8, py + 14, 24, 14, "#57554f");
    rect(ctx, px + 13, py + 6, 14, 12, "#706e67");
    rect(ctx, px + 16, py + 3, 8, 6, snow ? "#dde6eb" : "#a3a196");
  }
  function drawBattleVillage(ctx, px, py) {
    rect(ctx, px + 6, py + 24, 28, 10, "#70604c");
    rect(ctx, px + 10, py + 16, 20, 14, "#8c2c23");
    rect(ctx, px + 16, py + 21, 8, 9, "#241411");
    rect(ctx, px + 5, py + 12, 30, 5, "#2b363e");
    rect(ctx, px + 9, py + 8, 22, 4, "#3d4c57");
    rect(ctx, px + 12, py + 6, 16, 2, "#e8bf6a");
  }

  /* Chinese War Pavilion / Command Camp (本営・帥帳) */
  function drawCamp(ctx, camp, factionId, isPlayer, tSec) {
    const x = GRID_X + camp.x * TILE, y = GRID_Y + camp.y * TILE;
    const f = FACTIONS[factionId] || FACTIONS.neutral;
    const wave = Math.round(Math.sin(tSec * 4 + (isPlayer ? 0 : 2)));
    // Timber palisade base
    rect(ctx, x + 3, y + 18, 34, 16, "#3a2518");
    for (let sx = 4; sx <= 34; sx += 5) rect(ctx, x + sx, y + 15, 3, 18, "#6e4b30");
    // Vermilion pavilion body
    rect(ctx, x + 7, y + 10, 26, 18, f.dark);
    rect(ctx, x + 9, y + 12, 22, 14, "#85241d");
    rect(ctx, x + 16, y + 17, 8, 11, "#160d0c");
    // Sweeping upturned roof
    rect(ctx, x + 2, y + 7, 36, 5, "#232c33");
    rect(ctx, x + 7, y + 3, 26, 4, "#35444f");
    rect(ctx, x + 12, y + 1, 16, 2, "#e8bf6a");
    rect(ctx, x + 1, y + 5, 4, 3, "#e8bf6a");
    rect(ctx, x + 35, y + 5, 4, 3, "#e8bf6a");
    // Tall grand banner (帥旗)
    rect(ctx, x + 32, y - 9, 2, 19, "#ebd59e");
    rect(ctx, x + 34, y - 8, 9, 8, f.color);
    rect(ctx, x + 40, y - 7 + wave, 4, 6, f.dark);
    // Camp HP bar
    rect(ctx, x + 4, y + 35, 32, 4, "#100908");
    rect(ctx, x + 5, y + 36, 30 * clamp(camp.hp / camp.maxHp, 0, 1), 2, f.color);
  }

  /* Warring States pixel-art unit sprites with proper faction colors & player/enemy ground markers */
  function drawUnit(ctx, unit, px, py, tSec) {
    const b = state.battle;
    const factionId = unit.side === "player" ? b.playerSide : b.enemySide;
    const f = FACTIONS[factionId] || FACTIONS.neutral;
    const bob = unit.acted ? 0 : Math.round(Math.sin(tSec * 3.5 + unit.x + unit.y) * 0.6);
    const x = px + 8, y = py + 3 + bob;

    // Ground affiliation ring (gold/jade for player, crimson for enemy) + shadow
    rect(ctx, x + 1, y + 27, 22, 5, unit.side === "player" ? "#7be3a855" : "#ef605555");
    rect(ctx, x + 3, y + 28, 18, 3, "#00000066");

    if (unit.type === "cav") {
      // Warhorse body & barding
      rect(ctx, x - 3, y + 16, 28, 9, "#6e462c");
      rect(ctx, x - 1, y + 17, 22, 5, f.dark);
      rect(ctx, x + 20, y + 11, 8, 10, "#855738");
      rect(ctx, x + 24, y + 13, 4, 3, "#3b2418");
      rect(ctx, x - 1, y + 24, 3, 6, "#42291c");
      rect(ctx, x + 5, y + 24, 3, 6, "#42291c");
      rect(ctx, x + 18, y + 24, 3, 6, "#42291c");
      rect(ctx, x + 22, y + 24, 3, 6, "#42291c");
      // Armored rider with Chinese conical helmet & fluttering cape
      rect(ctx, x - 4, y + 9, 8, 9, f.color);
      rect(ctx, x + 5, y + 7, 12, 11, f.dark);
      rect(ctx, x + 7, y + 8, 8, 8, f.color);
      rect(ctx, x + 7, y + 1, 9, 7, "#dfb088");
      rect(ctx, x + 5, y - 1, 13, 4, f.dark);
      rect(ctx, x + 8, y - 3, 7, 3, "#e8bf6a");
      // Cavalry halberd/lance
      rect(ctx, x + 19, y - 4, 2, 24, "#d9be86");
      rect(ctx, x + 18, y - 7, 4, 4, "#dce3e8");
      rect(ctx, x + 21, y - 3, 3, 4, "#d93c32");
    } else {
      // Legs & lamellar skirt
      rect(ctx, x + 5, y + 22, 5, 7, "#241d1c");
      rect(ctx, x + 14, y + 22, 5, 7, "#241d1c");
      // Chinese lamellar armor torso (札甲)
      rect(ctx, x + 3, y + 10, 18, 13, f.dark);
      rect(ctx, x + 5, y + 9, 14, 12, f.color);
      rect(ctx, x + 5, y + 14, 14, 2, "#e8bf6a99");
      rect(ctx, x + 5, y + 18, 14, 2, "#1c141266");
      // Head, eyes & Warring States helmet / topknot headband
      rect(ctx, x + 6, y + 2, 12, 8, "#e0b088");
      rect(ctx, x + 9, y + 5, 2, 2, "#1a1414");
      rect(ctx, x + 14, y + 5, 2, 2, "#1a1414");
      if (unit.type === "arc") {
        // Archer cloth headband (幘) + topknot
        rect(ctx, x + 5, y + 1, 14, 3, f.color);
        rect(ctx, x + 9, y - 2, 6, 3, "#2b201e");
        // Chinese recurve composite bow (反曲弓)
        ctx.strokeStyle = "#e8c47a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + 23, y + 14, 8, -1.2, 1.2); ctx.stroke();
        rect(ctx, x + 22, y + 6, 1, 16, "#f5ead4");
      } else if (unit.type === "spc") {
        // Heavy iron helmet + bronze Ji halberd (戟) with red tassel
        rect(ctx, x + 4, y - 1, 16, 4, f.dark);
        rect(ctx, x + 8, y - 4, 8, 3, "#e8bf6a");
        rect(ctx, x + 23, y - 6, 2, 34, "#d9be86");
        rect(ctx, x + 22, y - 9, 4, 5, "#dce3e8");
        rect(ctx, x + 25, y - 5, 4, 2, "#dce3e8");
        rect(ctx, x + 20, y - 3, 3, 4, "#d93c32");
      } else {
        // Infantry crested helmet + rectangular shield & bronze sword
        rect(ctx, x + 4, y - 1, 16, 4, f.dark);
        rect(ctx, x + 9, y - 4, 6, 3, f.color);
        rect(ctx, x - 1, y + 11, 6, 12, "#593824");
        rect(ctx, x, y + 12, 4, 10, f.color);
        rect(ctx, x + 22, y + 7, 2, 19, "#dce3e8");
        rect(ctx, x + 20, y + 18, 6, 2, "#e8bf6a");
      }
    }

    // Unit HP bar
    const hpRatio = clamp(unit.hp / unit.maxHp, 0, 1);
    rect(ctx, x + 1, y + 32, 22, 4, "#100908");
    rect(ctx, x + 2, y + 33, 20 * hpRatio, 2, hpRatio < 0.35 ? "#ef6055" : unit.side === "player" ? "#7be3a8" : "#f0a458");
    if (unit.acted) {
      rect(ctx, px + 26, py + 2, 12, 12, "#140c0acc");
      ctx.font = "bold 10px monospace"; ctx.fillStyle = "#e8bf6a"; ctx.textAlign = "center";
      ctx.fillText("✓", px + 32, py + 11); ctx.textAlign = "left";
    }
  }

  /* ---------- season / AI ---------- */
  function endSeason() {
    if (state.screen !== "strategy" || state.result) return;
    let goldIncome = 0, foodIncome = 0;
    state.cities.forEach((city) => {
      if (city.owner === state.faction) { goldIncome += city.market * 3; foodIncome += city.farm * 2; }
    });
    state.gold = clamp(state.gold + goldIncome, 0, 9999);
    state.food = clamp(state.food + foodIncome, 0, 9999);
    state.people = clamp(state.people + 4, 0, 9999);
    addLog("log_income", { gold: goldIncome, food: foodIncome });
    runAiSeason();
    state.season = (state.season + 1) % 4;
    if (state.season === 0) state.year++;
    state.orders = 2;
    const event = Math.random();
    if (event < 0.18) { state.food = Math.max(0, state.food - 4); addLog("log_famine", {}); }
    else if (event < 0.36) { state.food = clamp(state.food + 6, 0, 9999); addLog("log_harvest", {}); }
    else if (event < 0.52) { state.gold = clamp(state.gold + 5, 0, 9999); addLog("log_trade", {}); }
    else addLog("log_quiet", {});
    checkCampaignEnd(); saveGame(); renderStrategy();
    if (state.result) {
      showCampaignResult();
      sfx(state.result === "victory" ? "victory" : "bad");
    } else sfx("turn");
  }
  function runAiSeason() {
    FACTION_IDS.forEach((faction) => {
      if (faction === state.faction) return;
      const ownedCities = state.cities.filter((c) => c.owner === faction);
      if (!ownedCities.length) return;
      // Modest AI seasonal replenishment so rival kingdoms remain active
      ownedCities.forEach((city) => {
        const cap = clamp(city.farm + city.market + 4, 4, 10);
        if (city.troops < cap && Math.random() < 0.45) city.troops = clamp(city.troops + 1, 0, 99);
      });
      const ready = ownedCities.filter((c) => c.troops >= 3);
      if (!ready.length) return;
      if ((state.year * 4 + state.season) % 2 !== 0 && Math.random() > 0.35) return;
      const source = ready[Math.floor(Math.random() * ready.length)];
      const targets = neighbors(source.id).map(getCity).filter((c) => c && c.owner !== faction);
      if (!targets.length) return;
      targets.sort((a, b) => a.troops + a.wall * 2 - (b.troops + b.wall * 2));
      const target = targets[0], amount = Math.max(1, Math.floor(source.troops / 2));
      source.troops -= amount;
      addLog("log_ai_attack", { faction: faction, from: source.id, to: target.id });
      const attackPower = amount * 2 + Math.random() * 5, defense = target.troops + target.wall * 2;
      if (attackPower >= defense) {
        const oldOwner = target.owner;
        target.owner = faction; target.troops = Math.max(1, amount - Math.floor(defense / 3));
        addLog("log_ai_capture", { city: target.id, faction: faction });
        if (oldOwner === state.faction) addLog("log_city_lost", { city: target.id, faction: faction });
      } else target.troops = Math.max(1, target.troops - 1);
    });
  }

  /* ---------- ambient animation loop ---------- */
  function startAnimLoop() {
    if (animFrameId || typeof window.requestAnimationFrame !== "function") return;
    const step = (ts) => {
      animFrameId = window.requestAnimationFrame(step);
      if (document.hidden) { lastFrameTs = ts; return; }
      const dt = lastFrameTs ? Math.min(0.1, (ts - lastFrameTs) / 1000) : 0.016;
      lastFrameTs = ts;
      if (!reducedMotion()) animTime += dt;
      if (battleFx.length) {
        battleFx = battleFx.filter((fx) => { fx.life -= dt; return fx.life > 0; });
      }
      if (state.screen === "title") drawTitle(animTime);
      else if (state.screen === "strategy" && state.cities.length) drawMap(animTime);
      else if (state.screen === "battle" && state.battle) drawBattle(animTime);
    };
    animFrameId = window.requestAnimationFrame(step);
  }

  /* ---------- settings / input ---------- */
  function setLang(lang) {
    if (!I18N[lang]) return;
    state.lang = lang; saveProfile(); renderAll();
    if (state.screen !== "title") saveGame();
  }
  function toggleSound() {
    state.sound = !state.sound; saveProfile();
    if (state.sound) {
      ensureAudio();
      sfx("good");
    } else {
      stopBgm();
      if (masterGain && audioCtx) {
        try { masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.02); } catch (e) { /* ignore */ }
      }
    }
    renderGlobal(); if (state.screen !== "title") saveGame();
  }
  function resize() {
    const scale = Math.min(window.innerWidth / 960, window.innerHeight / 540, 1.5);
    const stage = $("stage"), viewport = $("viewport");
    stage.style.width = Math.floor(960 * scale) + "px"; stage.style.height = Math.floor(540 * scale) + "px";
    viewport.style.transform = "scale(" + scale + ")";
  }
  function bindEvents() {
    document.querySelectorAll(".lang-select").forEach((select) => select.addEventListener("change", (event) => setLang(event.target.value)));
    document.querySelectorAll(".sound-toggle").forEach((button) => button.addEventListener("click", toggleSound));
    $("factionChoices").addEventListener("click", (event) => {
      const button = event.target.closest("[data-faction]");
      if (!button) return;
      selectedFaction = button.dataset.faction; saveProfile(); sfx("select"); renderTitle();
    });
    $("newGameBtn").addEventListener("click", () => freshCampaign(selectedFaction));
    $("continueBtn").addEventListener("click", continueGame);
    $("helpBtn").addEventListener("click", showHelp); $("strategyHelpBtn").addEventListener("click", showHelp); $("battleHelpBtn").addEventListener("click", showHelp);
    $("titleBtn").addEventListener("click", goTitle); $("battleTitleBtn").addEventListener("click", goTitle);
    $("saveBtn").addEventListener("click", () => { saveGame(); toast(t("saved_toast")); });
    $("battleSaveBtn").addEventListener("click", () => { saveGame(); toast(t("saved_toast")); });
    $("endSeasonBtn").addEventListener("click", endSeason);
    $("endTurnBtn").addEventListener("click", endPlayerTurn); $("retreatBtn").addEventListener("click", retreat);
    $("cityActions").addEventListener("click", (event) => {
      const button = event.target.closest("[data-city-action]"); if (button) doCityAction(button.dataset.cityAction);
    });
    $("marchTargets").addEventListener("click", (event) => {
      const button = event.target.closest("[data-march]"); if (button && !button.disabled) marchTo(button.dataset.march);
    });
    $("unitRoster").addEventListener("click", (event) => {
      const button = event.target.closest("[data-unit-id]"); if (button) selectUnit(button.dataset.unitId);
    });
    $("mapCanvas").addEventListener("click", mapClick); $("battleCanvas").addEventListener("click", battleClick);
    document.addEventListener("pointerdown", ensureAudio, { passive: true });
    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const modalOpen = !$("modal").classList.contains("hidden");
      if (event.key === "Escape") {
        if (modalOpen) closeModal();
        else if (state.battle) { state.battle.selected = null; renderBattle(); }
        return;
      }
      if (modalOpen) return;
      if (event.target && /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
      if (event.key.toLowerCase() === "s" && state.screen !== "title") { saveGame(); toast(t("saved_toast")); }
      if (event.key.toLowerCase() === "n") {
        if (state.screen === "strategy") endSeason();
        else if (state.screen === "battle") endPlayerTurn();
      }
    });
    window.addEventListener("resize", resize); window.addEventListener("orientationchange", resize);
    window.addEventListener("beforeunload", () => { if (state.screen !== "title") saveGame(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (state.screen !== "title") saveGame();
      } else if (state.sound && audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    });
  }

  function init() {
    savedGame = readSave(); hasSave = !!savedGame;
    if (savedGame && FACTION_IDS.indexOf(savedGame.faction) >= 0) selectedFaction = savedGame.faction;
    bindEvents(); resize(); showScreen("title"); startAnimLoop();
    // A small, documented debug surface is useful for automated smoke tests.
    window.__SOV = {
      get state() { return state; }, freshCampaign: freshCampaign, continueGame: continueGame,
      endSeason: endSeason, marchTo: marchTo, selectUnit: selectUnit, endPlayerTurn: endPlayerTurn,
      attackUnit: attackUnit, attackCamp: attackCamp, save: saveGame, setLang: setLang,
      toggleSound: toggleSound, getCity: getCity, reachable: reachable, attackTargets: attackTargets
    };
  }
  init();
})();
