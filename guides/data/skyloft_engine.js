// ============================================================================
// SKYLOFT GARDEN MODULAR CORE ENGINE (data/skyloft_engine.js) — PURE ES5 (v4.0)
// Compatibility: Android 5.1+ WebView / Offline file:// / Modern Browsers
//
// OVERRIDE / SINGLE-FILE DESIGN:
// - Placed in data/skyloft_engine.js (separate from skyloft_img/).
// - Reads verified database from window.SKYLOFT_DATA (data/skyloft_data.js or
//   the HTML shell's inline fallback).
// - Exports all state, math, ROI, Joined Sets, Adopt Checklist, Budget-Capped
//   Linked Slider, Milestone Affordability, and R2 Sync APIs on
//   window.SKYLOFT_ENGINE.
// - To reintegrate into a single standalone HTML file later, paste this entire
//   file between /* === START_INLINE_ENGINE_SLOT === */ and
//   /* === END_INLINE_ENGINE_SLOT === */.
// ============================================================================
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. ANDROID 5.1 FILE:// COOKIE SHIM & PURE-ES5 SHA-256 (ZERO PLAINTEXT KEYS)
     -------------------------------------------------------------------------- */
  if (typeof location !== "undefined" && location.protocol === "file:") {
    try {
      Object.defineProperty(document, "cookie", {
        get: function () {
          try { return localStorage.getItem("__file_cookies") || ""; } catch (e) { return ""; }
        },
        set: function (v) {
          try { localStorage.setItem("__file_cookies", String(v)); } catch (e) {}
        }
      });
    } catch (e) {}
  }

  function sha256Es5(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var mp = Math.pow, mw = mp(2, 32), i, j, res = "", w = [], bl = ascii.length * 8;
    var h = sha256Es5.h = sha256Es5.h || [];
    var k = sha256Es5.k = sha256Es5.k || [];
    var pc = k.length, ip = {};
    for (var c = 2; pc < 64; c++) {
      if (!ip[c]) {
        for (i = 0; i < 313; i += c) ip[i] = c;
        h[pc] = (mp(c, 0.5) * mw) | 0;
        k[pc++] = (mp(c, 1 / 3) * mw) | 0;
      }
    }
    ascii += "\x80";
    while (ascii.length % 64 - 56) ascii += "\x00";
    for (i = 0; i < ascii.length; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return "";
      w[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    w[w.length] = ((bl / mw) | 0);
    w[w.length] = bl;
    for (j = 0; j < w.length;) {
      var ww = w.slice(j, j += 16), oh = h.slice(0);
      for (i = 0; i < 64; i++) {
        var w15 = ww[i - 15], w2 = ww[i - 2], a = h[0], e = h[4];
        var t1 = h[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & h[5]) ^ ((~e) & h[6])) + k[i] +
          (ww[i] = (i < 16) ? ww[i] : ((ww[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + ww[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0));
        var t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
        h = [(t1 + t2) | 0].concat(h);
        h[4] = (h[4] + t1) | 0;
        h.pop();
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + oh[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (h[i] >> (j * 8)) & 255;
        res += ((b < 16) ? 0 : "") + b.toString(16);
      }
    }
    return res;
  }

  // Pre-computed salted SHA-256 hex digests (zero plaintext master keys in code)
  var KEY_SALT = "koa_skyloft_univ_r4_salt";
  var MASTER_HASH_A = "df9ab61ecb1c6afc05db3c5fa18232a33843662520ba6d920226e884ccf09930";
  var MASTER_HASH_B = "078f78dac9b68a1c11a7725be019e2d245104b7deb3912e8ffa6010401fea75d";

  function isMasterKey(val) {
    if (!val) return false;
    var d = sha256Es5(KEY_SALT + ":" + String(val));
    return d === MASTER_HASH_A || d === MASTER_HASH_B;
  }

  /* --------------------------------------------------------------------------
     2. CONSTANTS, POOLS, CHOICE CHEST LABELS & PURE-ES5 UTILITIES
     -------------------------------------------------------------------------- */
  var STORE_KEY = "koa_skyloft_modular_v4";
  var LEGACY_KEYS = ["koa_skyloft_modular_v3", "koa_skyloft_modular_v2", "koa_skyloft_modular_v1"];

  var ALL_POOLS = ["Standard", "G1", "G2", "G3", "G4", "G5", "G6", "G7", "Event"];
  var PURCHASABLE_POOLS = ["Standard", "G1", "G2", "G3", "G4", "G5", "G6", "G7"];
  var ALL_RARS = ["Gold", "Purple", "Blue"];

  var POOL_SHORT = {
    Standard: "S", G1: "G1", G2: "G2", G3: "G3", G4: "G4",
    G5: "G5", G6: "G6", G7: "G7", Event: "E"
  };

  var POOL_CHEST_LBL = {
    Standard: "Std Chest", G1: "G1 Chest", G2: "G2 Chest", G3: "G3 Chest",
    G4: "G4 Chest", G5: "G5 Chest", G6: "G6 Chest", G7: "G7 Chest"
  };

  var RW_KEYS = [
    "I_Gold", "I_Purple", "I_Blue",
    "II_Gold", "II_Purple", "II_Blue",
    "III_Gold", "III_Purple", "III_Blue"
  ];

  var RW_CHEST_LBL = {
    I_Gold: "Gold Choice I",     I_Purple: "Purple Choice I",     I_Blue: "Blue Choice I",
    II_Gold: "Gold Choice II",   II_Purple: "Purple Choice II",   II_Blue: "Blue Choice II",
    III_Gold: "Gold Choice III", III_Purple: "Purple Choice III", III_Blue: "Blue Choice III"
  };

  var RW_SHORT_LBL = {
    I_Gold: "CI-G",     I_Purple: "CI-P",     I_Blue: "CI-B",
    II_Gold: "CII-G",   II_Purple: "CII-P",   II_Blue: "CII-B",
    III_Gold: "CIII-G", III_Purple: "CIII-P", III_Blue: "CIII-B"
  };

  var RAR_SHORT = { Gold: "G", Purple: "P", Blue: "B" };

  // Verified Lv. 1 -> Lv. 20 copy steps (Lv. 21-30 = 8, Lv. 31-40 = 10, Lv. 41+ = 12)
  var STEP_COPIES = [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6];

  // Season convenience presets (every generation remains individually toggleable)
  var STAGE_POOLS = {
    EARLY:   { Standard: true, G1: true, G2: true, G3: false, G4: false, G5: false, G6: false, G7: false, Event: false },
    MID:     { Standard: true, G1: true, G2: true, G3: true,  G4: true,  G5: false, G6: false, G7: false, Event: false },
    LATE:    { Standard: true, G1: true, G2: true, G3: true,  G4: true,  G5: true,  G6: true,  G7: false, Event: false },
    ENDGAME: { Standard: true, G1: true, G2: true, G3: true,  G4: true,  G5: true,  G6: true,  G7: true,  Event: false }
  };

  var STAT_BUCKETS = [
    "Troop Damage",
    "Troop Damage Received",
    "Troop-Specific Damage",
    "Troop-Specific Reduction",
    "Critical Hit Offense",
    "Critical Hit Defense",
    "March / Rally Capacity",
    "Base & Elemental"
  ];

  function cloneObj(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(n) {
    return Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function fmtCopies(c) {
    var r = Math.round((c || 0) * 10) / 10;
    return (Math.abs(r - Math.round(r)) < 0.05) ? String(Math.round(r)) : r.toFixed(1);
  }

  function ensureSlash(u) {
    u = String(u || "").replace(/^\s+|\s+$/g, "");
    return u ? (u.charAt(u.length - 1) === "/" ? u : u + "/") : "";
  }

  function isG567Pool(gen) {
    return gen === "G5" || gen === "G6" || gen === "G7";
  }

  function getDefaultGenEnabled() {
    var dp = getDataPack();
    if (dp && dp.DEFAULT_GEN_ENABLED) return cloneObj(dp.DEFAULT_GEN_ENABLED);
    return {
      Standard: true, G1: true, G2: true, G3: true, G4: true,
      G5: true, G6: true, G7: true, Event: false
    };
  }

  function getDefaultPricing() {
    return {
      mode: "bundle", // "bundle" | "keys" | "direct"
      curr: "Diamonds",
      usdPerUnit: 0.01,
      fragsPerBldg: 100,
      fragPerChest: { Gold: 1, Purple: 2, Blue: 10 },
      tiers: [
        { label: "$0.99 (99)",     cost: 99,   stdChests: 4000,   g56Chests: 1000,   limit: 5 },
        { label: "$4.99 (499)",    cost: 499,  stdChests: 20000,  g56Chests: 20000,  limit: 5 },
        { label: "$9.99 (999)",    cost: 999,  stdChests: 30000,  g56Chests: 30000,  limit: 5 },
        { label: "$19.99 (1999)",  cost: 1999, stdChests: 40000,  g56Chests: 40000,  limit: 5 },
        { label: "$49.99 (4999)",  cost: 4999, stdChests: 50000,  g56Chests: 50000,  limit: 0 },
        { label: "$99.99 (9999)",  cost: 9999, stdChests: 100000, g56Chests: 100000, limit: 0 }
      ],
      rewardChests: { var1Frags: 20, var2Frags: 5, var3Frags: 5, buyPrice: 0 },
      directCost: { Gold: 2.475, Purple: 1.2375, Blue: 0.2475 }
    };
  }

  function createBlankProfile(name) {
    return {
      name: name || "Default Lord",
      passHash: "",
      season: "ENDGAME",
      flexMode: false,
      genEnabled: getDefaultGenEnabled(),
      bldgToggle: {},     // Per-building override: undefined=inherit gen, true=on, false=off
      mergedSets: {},     // { [setId]: { [pieceId]: true } } (v4 Joined Sets state)
      planBudgetUsd: 0,   // Active USD spend cap for Planner, Sliders & Numpad (v4)
      knownSpent: 0,
      chests: { Standard: 0, G1: 0, G2: 0, G3: 0, G4: 0, G5: 0, G6: 0, G7: 0 },
      rwChests: {
        I_Gold: 0,   I_Purple: 0,   I_Blue: 0,
        II_Gold: 0,  II_Purple: 0,  II_Blue: 0,
        III_Gold: 0, III_Purple: 0, III_Blue: 0
      },
      owned: {},
      targets: {},
      generalNotes: "",
      bldgNotes: {},
      history: [],
      overrides: { pricing: null, edits: {}, customBuildings: [] }
    };
  }

  function createDefaultStore() {
    return {
      activeProf: "default",
      theme: "default",
      ambientFx: true,
      liteMode: false,
      musicUnlocked: false,
      cloudUrl: "https://skyloft-garden-sync.aerith.workers.dev",
      r2PublicBase: "https://pub-7a666dbca43a4a6dbeb9088fe60c3977.r2.dev/",
      imgCfg: {
        local: "skyloft_img/",
        gh: "https://thebr0kenst4r.github.io/KoA/guides/skyloft_img/",
        r2: "https://pub-7a666dbca43a4a6dbeb9088fe60c3977.r2.dev/skyloft_img/",
        offlineOnly: false
      },
      remembered: {},
      globalOverrides: {
        pricing: getDefaultPricing(),
        edits: {},
        customBuildings: []
      },
      profiles: {}
    };
  }

  /* --------------------------------------------------------------------------
     3. ENGINE STATE, O(1) MONUMENT & SET INDEXING, AND CACHE CONTROL
     -------------------------------------------------------------------------- */
  var state = {
    storeData: createDefaultStore(),
    BUILDINGS: [],
    bldgMap: {},        // O(1) id -> building object
    setByPieceMap: {},  // O(1) pieceId -> set definition object
    setMap: {},         // O(1) setId -> set definition object
    adminActive: false,
    isGuestMode: false,
    saveTimer: null,
    cacheEpoch: 1,
    stageMaxCache: {}
  };

  function invalidateCache() {
    state.cacheEpoch++;
    state.stageMaxCache = {};
  }

  function getDataPack() {
    if (global.SKYLOFT_DATA && global.SKYLOFT_DATA.RAW_BUILDINGS) {
      return global.SKYLOFT_DATA;
    }
    return {
      version: "empty-fallback",
      source: "none",
      RAW_BUILDINGS: [],
      REWARD_POOLS: {
        I_Gold: [], II_Gold: [], III_Gold: [],
        I_Purple: [], II_Purple: [], III_Purple: [],
        I_Blue: [], II_Blue: [], III_Blue: []
      },
      JOINED_SETS: [],
      DEFAULT_GEN_ENABLED: { Standard: true, G1: true, G2: true, G3: true, G4: true, G5: true, G6: true, G7: true, Event: false },
      STAGE_W: {
        EARLY:   { cc: 2.5, cr: 2.2, cd: 1.5, cdr: 1.4, march: 2.5, base: 0.15,  elem: 0.10 },
        MID:     { cc: 3.8, cr: 3.4, cd: 2.5, cdr: 2.2, march: 1.4, base: 0.04,  elem: 0.20 },
        LATE:    { cc: 4.5, cr: 4.0, cd: 3.2, cdr: 2.9, march: 0.8, base: 0.008, elem: 0.30 },
        ENDGAME: { cc: 5.0, cr: 4.5, cd: 3.8, cdr: 3.4, march: 0.5, base: 0.002, elem: 0.35 }
      },
      ABILITY_OPTIONS: ["Troop Damage", "Troop Damage Received", "Troop Health", "Troop Attack", "Troop Defense"]
    };
  }

  function indexJoinedSets() {
    var sets = getDataPack().JOINED_SETS || [];
    var sMap = {}, pMap = {}, i, j;
    for (i = 0; i < sets.length; i++) {
      var s = sets[i];
      if (!s.id) s.id = "set_" + i;
      if (!s.baseId && s.ids && s.ids.length) s.baseId = s.ids[0];
      if (!s.subIds && s.ids && s.ids.length > 1) s.subIds = s.ids.slice(1);
      if (s.setLv1 === undefined) s.setLv1 = 1.0;
      if (s.setStep === undefined) s.setStep = 0.35;
      if (s.lethPerPct === undefined) s.lethPerPct = 3.8;
      if (!s.setStat) s.setStat = s.label || "Set Bonus";
      sMap[s.id] = s;
      for (j = 0; j < s.ids.length; j++) {
        pMap[s.ids[j]] = s;
      }
    }
    state.setMap = sMap;
    state.setByPieceMap = pMap;
  }

  function normalizeProfile(p) {
    if (!p) p = createBlankProfile("Default Lord");
    var i, k;
    if (!p.chests) p.chests = { Standard: 0, G1: 0, G2: 0, G3: 0, G4: 0, G5: 0, G6: 0, G7: 0 };
    for (i = 0; i < PURCHASABLE_POOLS.length; i++) {
      if (p.chests[PURCHASABLE_POOLS[i]] === undefined) p.chests[PURCHASABLE_POOLS[i]] = 0;
    }
    if (!p.rwChests) p.rwChests = {};
    for (i = 0; i < RW_KEYS.length; i++) {
      if (p.rwChests[RW_KEYS[i]] === undefined) p.rwChests[RW_KEYS[i]] = 0;
    }
    if (!p.owned) p.owned = {};
    if (!p.targets) p.targets = {};
    if (!p.bldgNotes) p.bldgNotes = {};
    if (!p.history) p.history = [];
    if (!p.mergedSets) p.mergedSets = {};
    if (p.planBudgetUsd === undefined || p.planBudgetUsd === null || isNaN(parseFloat(p.planBudgetUsd))) {
      p.planBudgetUsd = 0;
    }
    if (!p.overrides) p.overrides = { pricing: null, edits: {}, customBuildings: [] };
    if (!p.overrides.edits) p.overrides.edits = {};
    if (!p.overrides.customBuildings) p.overrides.customBuildings = [];

    if (!p.genEnabled) {
      var preset = STAGE_POOLS[p.season || "ENDGAME"] || getDefaultGenEnabled();
      p.genEnabled = cloneObj(preset);
      if (p.allowAllEvents) p.genEnabled.Event = true;
    } else {
      var defG = getDefaultGenEnabled();
      for (i = 0; i < ALL_POOLS.length; i++) {
        k = ALL_POOLS[i];
        if (p.genEnabled[k] === undefined) p.genEnabled[k] = !!defG[k];
      }
    }

    if (!p.bldgToggle) {
      p.bldgToggle = {};
      if (p.enabledOverrides) {
        for (k in p.enabledOverrides) {
          if (p.enabledOverrides.hasOwnProperty(k) && p.enabledOverrides[k]) {
            p.bldgToggle[k] = true;
          }
        }
      }
    }

    if (!p.overrides.pricing && (p.scheme || p.curr || p.fragPerChest)) {
      var pr = getDefaultPricing();
      if (p.scheme === "keys") pr.mode = "keys";
      if (p.curr) pr.curr = p.curr;
      if (p.usdPerUnit !== undefined) pr.usdPerUnit = p.usdPerUnit;
      if (p.fragPerChest) pr.fragPerChest = cloneObj(p.fragPerChest);
      if (p.rw1) pr.rewardChests.var1Frags = p.rw1;
      if (p.rw2) pr.rewardChests.var2Frags = p.rw2;
      p.overrides.pricing = pr;
    }
    return p;
  }

  function getActiveProf() {
    var sd = state.storeData;
    if (!sd.profiles[sd.activeProf]) {
      var ks = Object.keys(sd.profiles);
      if (ks.length) sd.activeProf = ks[0];
      else {
        sd.activeProf = "default";
        sd.profiles["default"] = createBlankProfile("Default Lord");
      }
    }
    return normalizeProfile(sd.profiles[sd.activeProf]);
  }

  function getEffectivePricing() {
    var p = getActiveProf();
    var base = (state.storeData.globalOverrides && state.storeData.globalOverrides.pricing) || getDefaultPricing();
    var pr = (p.overrides && p.overrides.pricing) ? p.overrides.pricing : base;
    if (!pr.tiers || pr.tiers.length < 6) pr.tiers = getDefaultPricing().tiers;
    if (!pr.rewardChests) pr.rewardChests = getDefaultPricing().rewardChests;
    if (pr.rewardChests.var3Frags === undefined) pr.rewardChests.var3Frags = 5;
    if (!pr.fragPerChest) pr.fragPerChest = { Gold: 1, Purple: 2, Blue: 10 };
    if (!pr.directCost) pr.directCost = { Gold: 2.475, Purple: 1.2375, Blue: 0.2475 };
    return pr;
  }

  function getPlanBudgetUsd() {
    var p = getActiveProf();
    return Math.max(0, parseFloat(p.planBudgetUsd) || 0);
  }

  function getPlanBudgetUnits(overrideUsd) {
    var pr = getEffectivePricing();
    var usd = (overrideUsd !== undefined && overrideUsd !== null) ? Math.max(0, parseFloat(overrideUsd) || 0) : getPlanBudgetUsd();
    var rate = pr.usdPerUnit || 0.01;
    if (rate <= 0) return usd;
    return usd / rate;
  }

  function setPlanBudgetUsd(usd) {
    var p = getActiveProf();
    p.planBudgetUsd = Math.max(0, Math.round((parseFloat(usd) || 0) * 100) / 100);
    invalidateCache();
    queueSave();
    return p.planBudgetUsd;
  }

  function addPlanBudgetUsd(deltaUsd) {
    return setPlanBudgetUsd(getPlanBudgetUsd() + Math.max(0, parseFloat(deltaUsd) || 0));
  }

  function getStandardImgFilename(b) {
    var g = String(b.gen || "std").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (g === "standard") g = "std";
    if (g === "event") g = "evt";
    var r = String(b.rarity || "g").charAt(0).toLowerCase();
    var slug = String(b.name || "bldg").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (slug.length > 26) slug = slug.substring(0, 26).replace(/_$/, "");
    return g + "_" + r + "_" + slug + ".jpg";
  }

  function findBldg(id) {
    return state.bldgMap[id] || null;
  }

  function rebuildBuildings() {
    var dp = getDataPack();
    var raw = dp.RAW_BUILDINGS || [];
    var p = getActiveProf();
    var gOv = state.storeData.globalOverrides || { edits: {}, customBuildings: [] };
    var pOv = p.overrides || { edits: {}, customBuildings: [] };
    var gEd = gOv.edits || {}, pEd = pOv.edits || {};
    var out = [], map = {}, i, j;

    for (i = 0; i < raw.length; i++) {
      var r = raw[i], ov = pEd[r[0]] || gEd[r[0]] || null, ms = [];
      if (ov && ov.milestones) {
        for (j = 0; j < ov.milestones.length; j++) {
          ms.push({
            lv: parseInt(ov.milestones[j].lv, 10) || 5,
            stat: ov.milestones[j].stat,
            val: parseFloat(ov.milestones[j].val) || 0
          });
        }
      } else {
        for (j = 0; j < r[8].length; j++) {
          ms.push({ lv: r[8][j][0], stat: r[8][j][1], val: r[8][j][2] });
        }
      }
      var effGen = (ov && ov.gen) ? ov.gen : r[2];
      var rawFlag = (ov && ov.flag !== undefined) ? parseInt(ov.flag, 10) : (r[10] || 0);
      var bObj = {
        id: r[0],
        name: (ov && ov.name) ? ov.name : r[1],
        gen: effGen,
        rarity: (ov && ov.rarity) ? ov.rarity : r[3],
        maxLv: (ov && ov.maxLv) ? parseInt(ov.maxLv, 10) : r[4],
        baseStat: (ov && ov.baseStat) ? ov.baseStat : r[5],
        baseLv1: (ov && ov.baseLv1 !== undefined) ? parseFloat(ov.baseLv1) : r[6],
        baseStep: (ov && ov.baseStep !== undefined) ? parseFloat(ov.baseStep) : r[7],
        milestones: ms,
        imgFile: (ov && ov.imgFile) ? ov.imgFile : r[9],
        flag: (effGen === "Event" || rawFlag === 1) ? 1 : 0,
        isCustom: false,
        isModified: !!ov
      };
      out.push(bObj);
      map[bObj.id] = bObj;
    }

    var customLists = [gOv.customBuildings || [], pOv.customBuildings || []];
    for (var cl = 0; cl < customLists.length; cl++) {
      for (i = 0; i < customLists[cl].length; i++) {
        var c = cloneObj(customLists[cl][i]);
        c.isCustom = true;
        c.isModified = true;
        c.flag = (c.gen === "Event" || parseInt(c.flag, 10) === 1) ? 1 : 0;
        c.imgFile = c.imgFile || getStandardImgFilename(c);
        c.milestones = c.milestones || [];
        out.push(c);
        map[c.id] = c;
      }
    }

    state.BUILDINGS = out;
    state.bldgMap = map;
    indexJoinedSets();
    invalidateCache();
    return out;
  }

  /* --------------------------------------------------------------------------
     4. PERSISTENCE (LOCALSTORAGE + SAFE STRIPPING OF ADMIN FLAGS)
     -------------------------------------------------------------------------- */
  function loadFromDisk() {
    var raw = null, i;
    try {
      raw = localStorage.getItem(STORE_KEY);
      for (i = 0; !raw && i < LEGACY_KEYS.length; i++) {
        raw = localStorage.getItem(LEGACY_KEYS[i]);
      }
    } catch (e) {}

    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.profiles) {
          delete parsed.isAdmin;
          state.storeData = parsed;
        }
      } catch (e2) {}
    }

    var sd = state.storeData;
    var def = createDefaultStore();
    if (!sd.imgCfg) sd.imgCfg = def.imgCfg;
    if (!sd.globalOverrides) sd.globalOverrides = def.globalOverrides;
    if (!sd.globalOverrides.pricing) sd.globalOverrides.pricing = getDefaultPricing();
    if (!sd.globalOverrides.edits) sd.globalOverrides.edits = {};
    if (!sd.globalOverrides.customBuildings) sd.globalOverrides.customBuildings = [];
    if (!sd.remembered) sd.remembered = {};
    if (!sd.cloudUrl) sd.cloudUrl = def.cloudUrl;
    if (!sd.r2PublicBase) sd.r2PublicBase = def.r2PublicBase;
    if (sd.liteMode === undefined) sd.liteMode = false;

    if (!sd.profiles || !Object.keys(sd.profiles).length) {
      sd.activeProf = "default";
      sd.profiles["default"] = createBlankProfile("Default Lord");
    }
    var ks = Object.keys(sd.profiles);
    for (i = 0; i < ks.length; i++) {
      sd.profiles[ks[i]] = normalizeProfile(sd.profiles[ks[i]]);
    }
    rebuildBuildings();
  }

  function persistDiskNow() {
    if (state.isGuestMode) return;
    try {
      var safe = cloneObj(state.storeData);
      delete safe.isAdmin;
      if (safe.profiles && safe.profiles["__guest"]) delete safe.profiles["__guest"];
      localStorage.setItem(STORE_KEY, JSON.stringify(safe));
    } catch (e) {}
  }

  function queueSave() {
    if (state.isGuestMode) return;
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(persistDiskNow, 420);
  }

  /* --------------------------------------------------------------------------
     5. COPY CURVE, MILESTONE HELPERS & PRIMARY ABILITY SCALING FORMATTERS
     -------------------------------------------------------------------------- */
  function copiesToReachLevel(lv) {
    lv = parseInt(lv, 10) || 0;
    if (lv <= 0) return 0;
    var tot = 0, i;
    for (i = 1; i <= lv; i++) {
      if (i <= 20) tot += STEP_COPIES[i];
      else if (i <= 30) tot += 8;
      else if (i <= 40) tot += 10;
      else tot += 12;
    }
    return tot;
  }

  function getNextMilestoneLv(b, curLv) {
    if (!b) return 0;
    curLv = parseInt(curLv, 10) || 0;
    if (b.milestones && b.milestones.length) {
      var i;
      for (i = 0; i < b.milestones.length; i++) {
        if (b.milestones[i].lv > curLv) return Math.min(b.maxLv, b.milestones[i].lv);
      }
    }
    return b.maxLv;
  }

  function getFragsShortfallForLv(b, ow, targetLv) {
    if (!b) return 0;
    var fpb = getEffectivePricing().fragsPerBldg || 100;
    var curLv = (ow && ow.lv) || 0;
    if (targetLv <= curLv) return 0;
    var grossF = (copiesToReachLevel(targetLv) - copiesToReachLevel(curLv)) * fpb;
    var haveF = ((ow && ow.spare) || 0) * fpb + ((ow && ow.frags) || 0);
    return Math.max(0, grossF - haveF);
  }

  function isFlatStat(stat) {
    return stat === "March Capacity" || stat === "Rally Capacity" ||
      stat.indexOf("Element") !== -1 || stat.indexOf("(s)") !== -1;
  }

  function fmtStatVal(stat, val) {
    if (isFlatStat(stat)) return (val >= 0 ? "+" : "") + fmtNum(val);
    return (val >= 0 ? "+" : "") + Number(val).toFixed(1) + "%";
  }

  function fmtStepVal(stat, step) {
    if (isFlatStat(stat)) return (step >= 0 ? "+" : "") + fmtNum(step);
    var abs = Math.abs(step);
    var dec = (Math.round(abs * 1000) % 10 !== 0) ? 3 : ((Math.round(abs * 100) % 10 !== 0) ? 2 : 1);
    return (step >= 0 ? "+" : "") + Number(step).toFixed(dec) + "%";
  }

  function shortStatName(stat) {
    return String(stat || "")
      .replace("Critical Hit Damage Reduction Chance", "Crit Red Ch")
      .replace("Critical Hit Damage Reduction", "Crit Dmg Red")
      .replace("Critical Hit Resistance Chance", "Crit Res")
      .replace("Critical Hit Damage", "Crit Dmg")
      .replace("Critical Hit Chance", "Crit Ch")
      .replace("Damage Received", "Dmg Rec")
      .replace("Additional ", "")
      .replace(" Element Attack", " Elem")
      .replace("March Capacity", "March Cap")
      .replace("Infantry", "Inf")
      .replace("Cavalry", "Cav")
      .replace("Bowmen", "Bow")
      .replace("Troop ", "Trp ");
  }

  function getPrimaryScalingText(b, compact) {
    var lv1 = fmtStatVal(b.baseStat, b.baseLv1);
    var step = fmtStepVal(b.baseStat, b.baseStep);
    var maxVal = fmtStatVal(b.baseStat, b.baseLv1 + (b.maxLv - 1) * b.baseStep);
    if (compact) {
      return b.baseStat + " " + lv1 + " (" + step + "/Lv, " + maxVal + " @Lv." + b.maxLv + ")";
    }
    return b.baseStat + ": " + lv1 + " (Lv.1) " + step + "/Lv \u2192 " + maxVal + " Max (Lv." + b.maxLv + ")";
  }

  function getStatsAtLv(b, lv) {
    lv = parseInt(lv, 10) || 0;
    var map = {}, i;
    if (lv <= 0) return map;
    map[b.baseStat] = (map[b.baseStat] || 0) + (b.baseLv1 + (lv - 1) * b.baseStep);
    for (i = 0; i < b.milestones.length; i++) {
      if (lv >= b.milestones[i].lv) {
        var st = b.milestones[i].stat;
        map[st] = (map[st] || 0) + b.milestones[i].val;
      }
    }
    return map;
  }

  function getStatDelta(b, curLv, destLv) {
    var a = getStatsAtLv(b, curLv), z = getStatsAtLv(b, destLv), d = {}, k;
    for (k in z) {
      if (z.hasOwnProperty(k)) {
        var diff = z[k] - (a[k] || 0);
        if (Math.abs(diff) > 0.0001) d[k] = diff;
      }
    }
    return d;
  }

  function statChipsHtml(map) {
    var out = [], k;
    for (k in map) {
      if (map.hasOwnProperty(k) && Math.abs(map[k]) > 0.0001) {
        out.push('<span class="stat-chip">' + esc(k) + ' ' + fmtStatVal(k, map[k]) + '</span>');
      }
    }
    return out.length ? out.join(" ") : '<span style="color:#64748b;">None</span>';
  }

  /* --------------------------------------------------------------------------
     6. PER-GENERATION TOGGLES, STAGE LOGIC & LETHALITY SCORING
     -------------------------------------------------------------------------- */
  function isGenEnabled(gen) {
    var p = getActiveProf();
    if (!p.genEnabled) p.genEnabled = getDefaultGenEnabled();
    return !!p.genEnabled[gen];
  }

  function setGenEnabled(gen, on) {
    var p = getActiveProf();
    if (!p.genEnabled) p.genEnabled = getDefaultGenEnabled();
    p.genEnabled[gen] = !!on;
    invalidateCache();
    queueSave();
  }

  function applySeasonGenPreset(season) {
    var p = getActiveProf();
    var preset = STAGE_POOLS[season || "ENDGAME"] || getDefaultGenEnabled();
    p.season = season || "ENDGAME";
    p.genEnabled = cloneObj(preset);
    invalidateCache();
    queueSave();
  }

  function isMonumentEnabled(b) {
    if (!b) return false;
    var p = getActiveProf();
    if (p.bldgToggle && p.bldgToggle[b.id] !== undefined) {
      return !!p.bldgToggle[b.id];
    }
    return isGenEnabled(b.gen);
  }

  function toggleMonumentEnabled(id, forceVal) {
    var b = findBldg(id);
    if (!b) return false;
    var p = getActiveProf();
    if (!p.bldgToggle) p.bldgToggle = {};
    var next = (forceVal !== undefined) ? !!forceVal : !isMonumentEnabled(b);
    p.bldgToggle[id] = next;
    invalidateCache();
    queueSave();
    return next;
  }

  function clearMonumentToggle(id) {
    var p = getActiveProf();
    if (p.bldgToggle && p.bldgToggle[id] !== undefined) {
      delete p.bldgToggle[id];
      invalidateCache();
      queueSave();
    }
  }

  function getLowestValidSeasonForOwned() {
    var p = getActiveProf(), list = state.BUILDINGS, maxGen = 0, i;
    var gRank = { Standard: 1, G1: 1, G2: 1, G3: 2, G4: 2, G5: 3, G6: 3, G7: 4, Event: 0 };
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id];
      if (ow && (ow.lv > 0 || ow.spare > 0 || ow.frags > 0)) {
        var r = gRank[b.gen] || 0;
        if (r > maxGen) maxGen = r;
      }
    }
    if (maxGen >= 4) return "ENDGAME";
    if (maxGen === 3) return "LATE";
    if (maxGen === 2) return "MID";
    return "EARLY";
  }

  function getEffectiveSeason() {
    var p = getActiveProf();
    if (p && p.flexMode) return getLowestValidSeasonForOwned();
    return (p && p.season) || "ENDGAME";
  }

  function isPurchasable(b) {
    if (!b) return false;
    return isMonumentEnabled(b);
  }

  function countsInStageMax(b, season) {
    if (!b) return false;
    var p = getActiveProf();
    if (b.gen === "Event" || b.flag === 1) {
      return isMonumentEnabled(b);
    }
    if (!isMonumentEnabled(b)) return false;
    if (p.flexMode && season && STAGE_POOLS[season]) {
      return !!STAGE_POOLS[season][b.gen];
    }
    return true;
  }

  function scoreLethality(statMap, season) {
    var sw = getDataPack().STAGE_W;
    var w = sw[season || "ENDGAME"] || sw.ENDGAME, score = 0, k, v;
    for (k in statMap) {
      if (!statMap.hasOwnProperty(k)) continue;
      v = Math.abs(statMap[k]);
      if (k === "Troop Damage") score += v * 10.0;
      else if (k === "Bowmen Damage") score += v * 3.8;
      else if (k === "Cavalry Damage") score += v * 3.3;
      else if (k === "Infantry Damage") score += v * 2.9;
      else if (k === "Troop Damage Received") score += v * 9.0;
      else if (k === "Infantry Damage Received") score += v * 3.6;
      else if (k === "Cavalry Damage Received") score += v * 3.0;
      else if (k === "Bowmen Damage Received") score += v * 2.4;
      else if (k.indexOf("Draconic Stone") !== -1) score += v * 4.5;
      else if (k.indexOf("Critical Hit Resistance") !== -1) {
        var rMul = (k.indexOf("Infantry") !== -1) ? 0.40 : (k.indexOf("Cavalry") !== -1 ? 0.33 : (k.indexOf("Bowmen") !== -1 ? 0.27 : 1.0));
        score += v * w.cr * rMul;
      } else if (k.indexOf("Critical Hit Chance") !== -1) {
        var cMul = (k.indexOf("Bowmen") !== -1) ? 0.38 : (k.indexOf("Cavalry") !== -1 ? 0.33 : (k.indexOf("Infantry") !== -1 ? 0.29 : 1.0));
        score += v * w.cc * cMul;
      } else if (k.indexOf("Critical Hit Damage Reduction") !== -1) {
        var drMul = (k.indexOf("Infantry") !== -1) ? 0.40 : (k.indexOf("Cavalry") !== -1 ? 0.33 : (k.indexOf("Bowmen") !== -1 ? 0.27 : 1.0));
        score += v * w.cdr * drMul;
      } else if (k.indexOf("Critical Hit Damage") !== -1) {
        var cdMul = (k.indexOf("Bowmen") !== -1) ? 0.38 : (k.indexOf("Cavalry") !== -1 ? 0.33 : (k.indexOf("Infantry") !== -1 ? 0.29 : 1.0));
        score += v * w.cd * cdMul;
      } else if (k === "March Capacity" || k === "Rally Capacity") {
        score += (v / 1000) * w.march;
      } else if (k.indexOf("Element") !== -1 || k.indexOf("Transcendent") !== -1) {
        score += v * w.elem;
      } else if (k.indexOf("Attack") !== -1 || k.indexOf("Defense") !== -1 || k.indexOf("Health") !== -1) {
        score += v * ((k.indexOf("Troop") !== -1) ? w.base : (w.base / 3));
      }
    }
    return score;
  }

  function scoreObjectiveDelta(statMap, objective, season) {
    if (!objective || objective === "pvp_balanced" || objective === "pvp_lethality") {
      return scoreLethality(statMap, season);
    }
    var s = 0, k, v;
    if (objective === "pvp_survival") {
      for (k in statMap) {
        if (!statMap.hasOwnProperty(k)) continue;
        v = Math.abs(statMap[k]);
        if (k === "Troop Damage Received") s += v * 12.0;
        else if (k.indexOf("Damage Received") !== -1) s += v * 4.5;
        else if (k.indexOf("Resistance") !== -1 || k.indexOf("Reduction") !== -1) s += v * 3.8;
        else if (k.indexOf("Draconic Stone") !== -1) s += v * 3.2;
        else if (k.indexOf("Defense") !== -1 || k.indexOf("Health") !== -1) s += v * 0.05;
      }
      return s;
    }
    for (k in statMap) {
      if (!statMap.hasOwnProperty(k)) continue;
      v = Math.abs(statMap[k]);
      if (objective === "Crit" && k.indexOf("Critical") !== -1) s += v * 4.0;
      else if (objective === "March Capacity" && (k === "March Capacity" || k === "Rally Capacity")) s += v / 1000;
      else if (k === objective) s += v * 10.0;
    }
    return s;
  }

  /* --------------------------------------------------------------------------
     7. JOINED SETS SYSTEM (V4 — BASE-PIECE MERGE RULES, SET LEVEL & BONUS MATH)
     - Base piece MUST be owned (lv >= 1) before any sub piece can be merged.
     - Sub pieces can only merge onto the Base piece (never sub-to-sub).
     - Full Set Effect activates once all 5 pieces are equipped in the set.
     - Active Set Level = min(Lv of all 5 equipped pieces).
     - Set Bonus(Lv) = setLv1 + (setLv - 1) * setStep.
     -------------------------------------------------------------------------- */
  function getSetForPiece(pieceId) {
    return state.setByPieceMap[pieceId] || null;
  }

  function getPieceLvForSet(pieceId, useTargets, customLvMap) {
    if (customLvMap && customLvMap[pieceId] !== undefined) {
      return parseInt(customLvMap[pieceId], 10) || 0;
    }
    var p = getActiveProf();
    var ow = (p.owned[pieceId] && p.owned[pieceId].lv) || 0;
    return useTargets ? Math.max(ow, p.targets[pieceId] || 0) : ow;
  }

  function isPieceMergedInSet(pieceId) {
    var s = getSetForPiece(pieceId);
    if (!s) return null;
    var p = getActiveProf();
    if (!p.mergedSets || !p.mergedSets[s.id]) return null;
    // Must also still have base piece merged & owned
    var m = p.mergedSets[s.id];
    var baseLv = (p.owned[s.baseId] && p.owned[s.baseId].lv) || 0;
    var myLv = (p.owned[pieceId] && p.owned[pieceId].lv) || 0;
    if (!m[s.baseId] || baseLv <= 0 || !m[pieceId] || myLv <= 0) return null;
    // Require at least 1 sub piece merged to count as an active joined set
    var subCount = 0, i;
    for (i = 0; i < s.subIds.length; i++) {
      var sid = s.subIds[i];
      if (m[sid] && ((p.owned[sid] && p.owned[sid].lv) || 0) > 0) subCount++;
    }
    return subCount > 0 ? s : null;
  }

  function getSetState(setId, useTargets, customLvMap) {
    var s = state.setMap[setId];
    if (!s) return null;
    var p = getActiveProf();
    var m = (p.mergedSets && p.mergedSets[setId]) || {};
    var baseLv = getPieceLvForSet(s.baseId, useTargets, customLvMap);
    var baseOwnedNow = ((p.owned[s.baseId] && p.owned[s.baseId].lv) || 0) > 0;
    var baseMerged = !!(m[s.baseId] && baseOwnedNow);

    var equippedIds = [], unmergedOwnedSubs = [], unownedIds = [], i;
    if (baseMerged) equippedIds.push(s.baseId);
    else if (!baseOwnedNow) unownedIds.push(s.baseId);

    for (i = 0; i < s.subIds.length; i++) {
      var sid = s.subIds[i];
      var sOwnedNow = ((p.owned[sid] && p.owned[sid].lv) || 0) > 0;
      if (baseMerged && m[sid] && sOwnedNow) {
        equippedIds.push(sid);
      } else if (sOwnedNow) {
        unmergedOwnedSubs.push(sid);
      } else {
        unownedIds.push(sid);
      }
    }

    var isActiveGroup = baseMerged && equippedIds.length >= 2;
    var allEquipped = isActiveGroup && (equippedIds.length === s.ids.length);

    // Compute combined sum benefit of all equipped pieces
    var sumStats = {}, minLv = 9999, bottleneckIds = [], k;
    for (i = 0; i < equippedIds.length; i++) {
      var pid = equippedIds[i];
      var b = findBldg(pid);
      var lv = getPieceLvForSet(pid, useTargets, customLvMap);
      if (lv < minLv) minLv = lv;
      if (b && lv > 0) {
        var stM = getStatsAtLv(b, lv);
        for (k in stM) if (stM.hasOwnProperty(k)) sumStats[k] = (sumStats[k] || 0) + stM[k];
      }
    }

    var setLv = (allEquipped && minLv < 9999 && minLv > 0) ? minLv : 0;
    var setBonusVal = (setLv > 0) ? (s.setLv1 + (setLv - 1) * s.setStep) : 0;
    var setBonusLeth = (setLv > 0) ? (setBonusVal * (s.lethPerPct || 3.8)) : 0;

    if (allEquipped && setLv > 0) {
      sumStats[s.setStat] = (sumStats[s.setStat] || 0) + setBonusVal;
      for (i = 0; i < s.ids.length; i++) {
        if (getPieceLvForSet(s.ids[i], useTargets, customLvMap) === setLv) {
          bottleneckIds.push(s.ids[i]);
        }
      }
    }

    var canMergeNow = baseOwnedNow && unmergedOwnedSubs.length > 0;

    return {
      set: s,
      baseLv: baseLv,
      baseOwnedNow: baseOwnedNow,
      isMerged: isActiveGroup,
      allEquipped: allEquipped,
      equippedIds: equippedIds,
      unmergedOwnedSubs: unmergedOwnedSubs,
      unownedIds: unownedIds,
      canMergeNow: canMergeNow,
      setLv: setLv,
      setBonusVal: setBonusVal,
      setBonusLeth: setBonusLeth,
      nextSetBonusVal: (setLv > 0) ? (s.setLv1 + setLv * s.setStep) : s.setLv1,
      bottleneckIds: bottleneckIds,
      sumStats: sumStats,
      setBonusText: setLv > 0
        ? (s.setStat + " +" + setBonusVal.toFixed(1) + "% (Lv." + setLv + ", +" + s.setStep.toFixed(2) + "%/Lv)")
        : (s.setStat + " +" + s.setLv1.toFixed(1) + "% at Set Lv.1 (+" + s.setStep.toFixed(2) + "%/Lv — Equip all " + s.ids.length + " pieces)")
    };
  }

  // Returns merge eligibility for a piece (used to apply glowing border + merge modal)
  function getPieceMergeInfo(pieceId) {
    var s = getSetForPiece(pieceId);
    if (!s) return null;
    var p = getActiveProf();
    var st = getSetState(s.id, false, null);
    if (!st) return null;
    var isBase = (pieceId === s.baseId);
    var myLv = (p.owned[pieceId] && p.owned[pieceId].lv) || 0;
    var alreadyIn = !!isPieceMergedInSet(pieceId);

    // Glows ONLY if Base Piece is owned AND there is an owned unmerged sub piece ready to merge
    var canMergeThis = false;
    if (st.canMergeNow && myLv > 0) {
      if (isBase) canMergeThis = true;
      else if (!alreadyIn) canMergeThis = true;
    }

    return {
      set: s,
      setState: st,
      isBase: isBase,
      alreadyMerged: alreadyIn,
      canMerge: canMergeThis,
      eligibleSubs: st.unmergedOwnedSubs
    };
  }

  function mergeIntoSet(setId, subIdList) {
    var s = state.setMap[setId];
    if (!s) return { ok: false, msg: "Set not found." };
    var p = getActiveProf();
    var baseLv = (p.owned[s.baseId] && p.owned[s.baseId].lv) || 0;
    if (baseLv <= 0) {
      return { ok: false, msg: "Base piece (" + (findBldg(s.baseId) ? findBldg(s.baseId).name : s.baseId) + ") must be owned first." };
    }
    if (!p.mergedSets) p.mergedSets = {};
    if (!p.mergedSets[setId]) p.mergedSets[setId] = {};

    var toAdd = (subIdList && subIdList.length) ? subIdList : s.subIds;
    var added = 0, i;
    for (i = 0; i < toAdd.length; i++) {
      var sid = toAdd[i];
      if (s.subIds.indexOf(sid) === -1) continue;
      if (((p.owned[sid] && p.owned[sid].lv) || 0) > 0) {
        p.mergedSets[setId][sid] = true;
        added++;
      }
    }
    if (added <= 0) {
      return { ok: false, msg: "Own at least 1 eligible sub piece to merge onto the Base piece." };
    }
    p.mergedSets[setId][s.baseId] = true;
    invalidateCache();
    queueSave();
    return { ok: true, msg: "Merged " + added + " piece(s) into " + s.name + "!" };
  }

  function unmergeFromSet(setId, pieceId) {
    var s = state.setMap[setId];
    if (!s) return false;
    var p = getActiveProf();
    if (!p.mergedSets || !p.mergedSets[setId]) return false;

    if (!pieceId || pieceId === s.baseId) {
      delete p.mergedSets[setId];
    } else {
      delete p.mergedSets[setId][pieceId];
      // Check if any sub pieces remain merged; if none, unmerge base too
      var remSubs = 0, i;
      for (i = 0; i < s.subIds.length; i++) {
        if (p.mergedSets[setId][s.subIds[i]]) remSubs++;
      }
      if (remSubs === 0) delete p.mergedSets[setId];
    }
    invalidateCache();
    queueSave();
    return true;
  }

  function getAllMergedSetStates(useTargets, customLvMap) {
    var sets = getDataPack().JOINED_SETS || [], out = [], i;
    for (i = 0; i < sets.length; i++) {
      var st = getSetState(sets[i].id, useTargets, customLvMap);
      if (st && st.isMerged) out.push(st);
    }
    return out;
  }

  function evalJoinedSets(useTargets, customLvMap) {
    var sets = getDataPack().JOINED_SETS || [];
    var active = [], partial = [], bonusLeth = 0, setStatTotals = {}, i;
    for (i = 0; i < sets.length; i++) {
      var st = getSetState(sets[i].id, useTargets, customLvMap);
      if (!st) continue;
      if (st.allEquipped && st.setLv > 0) {
        active.push(st.set.name + " Lv." + st.setLv + " (" + st.set.setStat + " +" + st.setBonusVal.toFixed(1) + "%)");
        bonusLeth += st.setBonusLeth;
        setStatTotals[st.set.setStat] = (setStatTotals[st.set.setStat] || 0) + st.setBonusVal;
      } else if (st.isMerged) {
        partial.push({
          name: st.set.name,
          have: st.equippedIds.length,
          total: st.set.ids.length,
          missing: st.unownedIds.concat(st.unmergedOwnedSubs)
        });
      }
    }
    return { active: active, partial: partial, bonusLeth: bonusLeth, setStatTotals: setStatTotals };
  }

  // Marginal Set Bonus stat delta when raising a set of pieces in simLvMap
  function getSetBonusDeltaForUpgrade(simLvMap, upgradesObj) {
    var sets = getDataPack().JOINED_SETS || [];
    var deltaMap = {}, i, j;
    for (i = 0; i < sets.length; i++) {
      var s = sets[i];
      var touched = false;
      for (j = 0; j < s.ids.length; j++) {
        if (upgradesObj[s.ids[j]] !== undefined) { touched = true; break; }
      }
      if (!touched) continue;

      // Evaluate Set Lv before & after across all 5 pieces (if merged or all 5 owned in sim)
      var stMerged = getSetState(s.id, false, null);
      var beforeMin = 9999, afterMin = 9999;
      for (j = 0; j < s.ids.length; j++) {
        var pid = s.ids[j];
        var lvBefore = simLvMap[pid] || 0;
        var lvAfter = (upgradesObj[pid] !== undefined) ? upgradesObj[pid] : lvBefore;
        if (lvBefore < beforeMin) beforeMin = lvBefore;
        if (lvAfter < afterMin) afterMin = lvAfter;
      }
      // Only grant Set Bonus if all 5 pieces are equipped OR all 5 have lv >= 1 in simulation
      if (!stMerged || (!stMerged.allEquipped && afterMin <= 0)) continue;
      var beforeVal = beforeMin > 0 ? (s.setLv1 + (beforeMin - 1) * s.setStep) : 0;
      var afterVal = afterMin > 0 ? (s.setLv1 + (afterMin - 1) * s.setStep) : 0;
      var diff = afterVal - beforeVal;
      if (diff > 0.0001) {
        deltaMap[s.setStat] = (deltaMap[s.setStat] || 0) + diff;
      }
    }
    return deltaMap;
  }

  /* --------------------------------------------------------------------------
     8. CHOICE CHEST I / II / III CASCADE & 6-TIER BUNDLE PRICING
     -------------------------------------------------------------------------- */
  function consumeRewardChestsForBldg(b, netF, remRw, rwCfg, usedTracker, detailArr) {
    if (netF <= 0) return 0;
    var rp = getDataPack().REWARD_POOLS || {};
    var kI = "I_" + b.rarity, kII = "II_" + b.rarity, kIII = "III_" + b.rarity;
    var inI = !!(rp[kI] && rp[kI].indexOf(b.id) !== -1);
    var inII = !!(rp[kII] && rp[kII].indexOf(b.id) !== -1);
    var inIII = !!(rp[kIII] && rp[kIII].indexOf(b.id) !== -1);
    var rw1 = (rwCfg && rwCfg.var1Frags) || 20;
    var rw2 = (rwCfg && rwCfg.var2Frags) || 5;
    var rw3 = (rwCfg && rwCfg.var3Frags) || 5;
    var fpb = getEffectivePricing().fragsPerBldg || 100;

    // 1. Choice Chest I (20 frags for Variety I monuments)
    if (netF > 0 && inI && remRw[kI] > 0) {
      var uI = Math.min(remRw[kI], Math.ceil(netF / rw1));
      var fI = Math.min(netF, uI * rw1);
      remRw[kI] -= uI;
      if (usedTracker) usedTracker[kI] = (usedTracker[kI] || 0) + uI;
      if (detailArr && uI > 0) {
        detailArr.push({ key: kI, shortLbl: RW_SHORT_LBL[kI] || kI, chests: uI, frags: fI, copies: fI / fpb });
      }
      netF = Math.max(0, netF - fI);
    }

    // 2. Choice Chest II (5 frags for Variety II, or 1:1 downgrade into Choice I = 20 frags)
    if (netF > 0 && (inI || inII) && remRw[kII] > 0) {
      var yII = inI ? Math.max(rw1, rw2) : rw2;
      var uII = Math.min(remRw[kII], Math.ceil(netF / yII));
      var fII = Math.min(netF, uII * yII);
      remRw[kII] -= uII;
      if (usedTracker) usedTracker[kII] = (usedTracker[kII] || 0) + uII;
      if (detailArr && uII > 0) {
        detailArr.push({ key: kII, shortLbl: RW_SHORT_LBL[kII] || kII, chests: uII, frags: fII, copies: fII / fpb });
      }
      netF = Math.max(0, netF - fII);
    }

    // 3. Choice Chest III (5 frags for Variety III, or 1:1 downgrade into Choice II / Choice I)
    if (netF > 0 && (inI || inII || inIII) && remRw[kIII] > 0) {
      var yIII = inI ? Math.max(rw1, rw3) : (inII ? Math.max(rw2, rw3) : rw3);
      var uIII = Math.min(remRw[kIII], Math.ceil(netF / yIII));
      var fIII = Math.min(netF, uIII * yIII);
      remRw[kIII] -= uIII;
      if (usedTracker) usedTracker[kIII] = (usedTracker[kIII] || 0) + uIII;
      if (detailArr && uIII > 0) {
        detailArr.push({ key: kIII, shortLbl: RW_SHORT_LBL[kIII] || kIII, chests: uIII, frags: fIII, copies: fIII / fpb });
      }
      netF = Math.max(0, netF - fIII);
    }

    return netF;
  }

  function calcTieredPoolCost(pool, shortfall, pricingCfg, alreadyBoughtArr) {
    pricingCfg = pricingCfg || getEffectivePricing();
    if (shortfall <= 0) {
      return { packs: 0, chestsBought: 0, cost: 0, breakdown: [], tierUsed: [0, 0, 0, 0, 0, 0] };
    }
    if (pricingCfg.mode === "keys") {
      return {
        packs: shortfall,
        chestsBought: shortfall,
        cost: shortfall * 5,
        breakdown: [fmtNum(shortfall) + "x Keys"],
        tierUsed: [0, 0, 0, 0, 0, 0]
      };
    }

    var isHi = isG567Pool(pool);
    var tiers = pricingCfg.tiers || getDefaultPricing().tiers;
    var rem = shortfall, packs = 0, chests = 0, cost = 0, brk = [];
    var tierUsed = [0, 0, 0, 0, 0, 0], i;

    for (i = 0; i < tiers.length && rem > 0; i++) {
      var tp = tiers[i];
      var bought = alreadyBoughtArr ? (alreadyBoughtArr[i] || 0) : 0;
      var availLim = Math.max(0, (parseInt(tp.limit, 10) || 0) - bought);
      if (availLim <= 0) continue;
      var sz = Math.max(1, isHi ? tp.g56Chests : tp.stdChests);
      var take = Math.min(availLim, Math.ceil(rem / sz));
      if (take > 0) {
        tierUsed[i] = take;
        packs += take;
        chests += take * sz;
        cost += take * tp.cost;
        rem = Math.max(0, rem - take * sz);
        brk.push(take + "x @" + tp.cost);
      }
    }

    if (rem > 0) {
      var fbIdx = -1;
      for (i = tiers.length - 1; i >= 0; i--) {
        if ((parseInt(tiers[i].limit, 10) || 0) > 0) { fbIdx = i; break; }
      }
      if (fbIdx === -1) fbIdx = 0;
      var fb = tiers[fbIdx];
      var fbSz = Math.max(1, isHi ? fb.g56Chests : fb.stdChests);
      var extra = Math.ceil(rem / fbSz);
      tierUsed[fbIdx] += extra;
      packs += extra;
      chests += extra * fbSz;
      cost += extra * fb.cost;
      brk.push("+" + extra + "x @" + fb.cost);
    }

    return { packs: packs, chestsBought: chests, cost: cost, breakdown: brk, tierUsed: tierUsed };
  }

  /* --------------------------------------------------------------------------
     9. DISCREET SINGLE-MONUMENT COST CALCULATOR (GALLERY & HYBRID MODAL)
     -------------------------------------------------------------------------- */
  function calcSingleMonumentCost(bldgId, fromLv, toLv, useBagInventory) {
    var b = findBldg(bldgId);
    if (!b) return null;
    var p = getActiveProf(), pr = getEffectivePricing(), season = getEffectiveSeason();
    var ow = p.owned[bldgId] || { lv: 0, spare: 0, frags: 0 };
    var startLv = (fromLv !== undefined && fromLv !== null) ? Math.max(0, Math.min(b.maxLv, parseInt(fromLv, 10) || 0)) : (ow.lv || 0);
    var endLv = (toLv !== undefined && toLv !== null) ? Math.max(startLv, Math.min(b.maxLv, parseInt(toLv, 10) || 0)) : b.maxLv;

    var fpb = pr.fragsPerBldg || 100;
    var fpc = pr.fragPerChest[b.rarity] || 1;
    var grossCopies = Math.max(0, copiesToReachLevel(endLv) - copiesToReachLevel(startLv));
    var grossFrags = grossCopies * fpb;

    var ownedFragsAvail = useBagInventory !== false ? ((ow.spare || 0) * fpb + (ow.frags || 0)) : 0;
    var ownFragsUsed = Math.min(grossFrags, ownedFragsAvail);
    var netAfterOwn = Math.max(0, grossFrags - ownFragsUsed);

    var rwUsed = {}, rwDetail = [];
    var remRw = useBagInventory !== false ? cloneObj(p.rwChests) : {
      I_Gold: 0, I_Purple: 0, I_Blue: 0, II_Gold: 0, II_Purple: 0, II_Blue: 0, III_Gold: 0, III_Purple: 0, III_Blue: 0
    };
    var netAfterRw = consumeRewardChestsForBldg(b, netAfterOwn, remRw, pr.rewardChests, rwUsed, rwDetail);
    var totalPoolChestsReq = Math.ceil(netAfterRw / fpc);
    var bagPoolAvail = (useBagInventory !== false && b.gen !== "Event") ? (p.chests[b.gen] || 0) : 0;
    var bagPoolUsed = Math.min(bagPoolAvail, totalPoolChestsReq);
    var shortfallChests = Math.max(0, totalPoolChestsReq - bagPoolUsed);

    var storePacks = 0, storeCost = 0, storeUsd = 0, leftoverChests = 0, tierBreakdown = [];
    if (shortfallChests > 0 && b.gen !== "Event") {
      if (pr.mode === "direct") {
        var remainingFrags = Math.max(0, netAfterRw - bagPoolUsed * fpc);
        storeCost = (remainingFrags / fpb) * (pr.directCost[b.rarity] || 0);
        storeUsd = storeCost * (pr.usdPerUnit || 0.01);
        tierBreakdown = ["Direct Lv.1"];
      } else {
        var tr = calcTieredPoolCost(b.gen, shortfallChests, pr, null);
        storePacks = tr.packs;
        storeCost = tr.cost;
        storeUsd = (pr.mode === "keys") ? 0 : (tr.cost * (pr.usdPerUnit || 0.01));
        leftoverChests = Math.max(0, (bagPoolAvail + tr.chestsBought) - totalPoolChestsReq);
        tierBreakdown = tr.breakdown;
      }
    } else {
      leftoverChests = Math.max(0, bagPoolAvail - totalPoolChestsReq);
    }

    var statDelta = getStatDelta(b, startLv, endLv);
    var lethGain = scoreLethality(statDelta, season);

    return {
      b: b,
      fromLv: startLv,
      toLv: endLv,
      grossCopies: grossCopies,
      grossFrags: grossFrags,
      ownFragsUsed: ownFragsUsed,
      rwUsed: rwUsed,
      rwDetail: rwDetail,
      bagPoolUsed: bagPoolUsed,
      shortfallChests: shortfallChests,
      storePacks: storePacks,
      storeCost: storeCost,
      storeUsd: storeUsd,
      curr: (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds"),
      tierBreakdown: tierBreakdown,
      leftoverChests: leftoverChests,
      statDelta: statDelta,
      lethGain: lethGain,
      nextMilestoneLv: getNextMilestoneLv(b, startLv)
    };
  }

  /* --------------------------------------------------------------------------
     10. WHOLE-BUNDLE PLANNER COMPUTATION WITH SOURCE TAGS & ADOPT CHECKLIST (V4)
     - Supports customTargetsMap for prospective simulation (checking if +1 Lv
       or a milestone jump fits inside budget using remnant chests from other
       planned purchases!).
     - Builds per-monument source strings like "14 needed: 3 Inv, 6 S (60), 5 G3 (500)"
     - Builds chest-grouped Adopt Plan checklist (G7..S + Choice III..I).
     -------------------------------------------------------------------------- */
  function computePlan(customTargetsMap) {
    var p = getActiveProf(), season = getEffectiveSeason(), pr = getEffectivePricing();
    var targetsMap = customTargetsMap || p.targets || {};
    var fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var usdRate = pr.usdPerUnit || 0.01;
    var remRw = cloneObj(p.rwChests), rwUsed = {};
    var pools = {}, perB = {}, totCop = 0, totPacks = 0, totCost = 0, curL = 0, destL = 0, i, j;

    for (i = 0; i < ALL_POOLS.length; i++) {
      pools[ALL_POOLS[i]] = {
        chNeed: 0, invUsed: 0, shortfall: 0, packs: 0, chestsBought: 0, cost: 0,
        left: (p.chests[ALL_POOLS[i]] || 0), rate: 0, breakdown: []
      };
    }

    var chestBuckets = {}; // key -> { key, title, order, totalChests, items: [] }
    var invUsedList = [];
    var list = state.BUILDINGS;

    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      var curLv = ow.lv || 0;
      var dest = Math.max(curLv, targetsMap[b.id] || 0);
      if (curLv > 0) curL += scoreLethality(getStatsAtLv(b, curLv), season);
      if (dest > 0) destL += scoreLethality(getStatsAtLv(b, dest), season);
      if (dest <= curLv || !isPurchasable(b)) continue;

      var gCop = copiesToReachLevel(dest) - copiesToReachLevel(curLv);
      var grossF = gCop * fpb;
      var ownHaveF = (ow.spare || 0) * fpb + (ow.frags || 0);
      var ownUsedF = Math.min(grossF, ownHaveF);
      var netAfterOwn = Math.max(0, grossF - ownUsedF);

      var rwDetail = [];
      var netAfterRw = consumeRewardChestsForBldg(b, netAfterOwn, remRw, pr.rewardChests, rwUsed, rwDetail);
      var ch = Math.ceil(netAfterRw / fpc[b.rarity]);
      var poolCopies = netAfterRw / fpb;

      // Build human-readable per-monument source breakdown (e.g. "3 Inv, 2 CII-G (40), 5 G3 (500)")
      var srcTags = [];
      if (ownUsedF > 0) {
        srcTags.push(fmtCopies(ownUsedF / fpb) + " Inv");
        invUsedList.push({
          id: b.id, name: b.name, gen: b.gen, rarity: b.rarity,
          spareUsed: Math.floor(ownUsedF / fpb), fragsUsed: Math.round(ownUsedF % fpb),
          copies: ownUsedF / fpb, fromLv: curLv, toLv: dest
        });
      }
      for (j = 0; j < rwDetail.length; j++) {
        var rwd = rwDetail[j];
        srcTags.push(fmtCopies(rwd.copies) + " " + rwd.shortLbl + " (" + fmtNum(rwd.chests) + ")");
        if (!chestBuckets[rwd.key]) {
          chestBuckets[rwd.key] = {
            key: rwd.key, title: RW_CHEST_LBL[rwd.key] || rwd.key,
            order: 100 + RW_KEYS.indexOf(rwd.key), totalChests: 0, items: []
          };
        }
        chestBuckets[rwd.key].totalChests += rwd.chests;
        chestBuckets[rwd.key].items.push({
          id: b.id, name: b.name, rarity: b.rarity, chests: rwd.chests,
          copies: rwd.copies, fromLv: curLv, toLv: dest
        });
      }
      if (ch > 0) {
        var pShort = POOL_SHORT[b.gen] || b.gen;
        srcTags.push(fmtCopies(poolCopies) + " " + pShort + " (" + fmtNum(ch) + ")");
        if (!chestBuckets[b.gen]) {
          var pOrd = { G7: 1, G6: 2, G5: 3, G4: 4, G3: 5, G2: 6, G1: 7, Standard: 8, Event: 9 };
          chestBuckets[b.gen] = {
            key: b.gen, title: (b.gen === "Standard" ? "Standard (S)" : b.gen) + " Chests",
            order: pOrd[b.gen] || 20, totalChests: 0, items: []
          };
        }
        chestBuckets[b.gen].totalChests += ch;
        chestBuckets[b.gen].items.push({
          id: b.id, name: b.name, rarity: b.rarity, chests: ch,
          copies: poolCopies, fromLv: curLv, toLv: dest
        });
      }

      perB[b.id] = {
        fromLv: curLv,
        toLv: dest,
        grossCop: gCop,
        grossF: grossF,
        ownUsedF: ownUsedF,
        rwDetail: rwDetail,
        netF: netAfterRw,
        ch: ch,
        sourceTags: srcTags,
        sourceText: fmtNum(gCop) + " needed: " + (srcTags.length ? srcTags.join(", ") : "0")
      };
      pools[b.gen].chNeed += ch;
      totCop += gCop;
    }

    var purchases = [];
    for (i = 0; i < ALL_POOLS.length; i++) {
      var pk = ALL_POOLS[i], po = pools[pk], inv = p.chests[pk] || 0;
      po.invUsed = Math.min(inv, po.chNeed);
      po.shortfall = Math.max(0, po.chNeed - inv);

      if (pr.mode === "direct") {
        po.left = Math.max(0, inv - po.chNeed);
      } else if (pk !== "Event" && po.shortfall > 0) {
        var res = calcTieredPoolCost(pk, po.shortfall, pr, null);
        po.packs = res.packs;
        po.chestsBought = res.chestsBought;
        po.cost = res.cost;
        po.breakdown = res.breakdown;
        po.left = (inv + res.chestsBought) - po.chNeed;
        po.rate = res.chestsBought > 0 ? (res.cost / res.chestsBought) : 0;
        totPacks += po.packs;
        totCost += po.cost;
        purchases.push({
          pool: pk,
          shortPool: POOL_SHORT[pk] || pk,
          packs: po.packs,
          chestsBought: po.chestsBought,
          cost: po.cost,
          usd: (pr.mode === "keys") ? 0 : (po.cost * usdRate),
          breakdown: po.breakdown,
          leftoverChests: po.left
        });
      } else {
        po.left = Math.max(0, inv - po.chNeed);
        var t0 = pr.tiers[0];
        po.rate = (pr.mode === "keys") ? 5 : (t0.cost / Math.max(1, isG567Pool(pk) ? t0.g56Chests : t0.stdChests));
      }
    }

    if (pr.mode === "direct") {
      for (i = 0; i < list.length; i++) {
        var b2 = list[i];
        if (!perB[b2.id]) continue;
        var dc = (perB[b2.id].netF / fpb) * (pr.directCost[b2.rarity] || 0);
        pools[b2.gen].cost += dc;
        totCost += dc;
      }
    }

    // Sort chest groups (G7 -> S -> Choice III..I) and items within each group by chests desc
    var chestGroups = [], ck;
    for (ck in chestBuckets) {
      if (chestBuckets.hasOwnProperty(ck) && chestBuckets[ck].totalChests > 0) {
        chestBuckets[ck].items.sort(function (a, z) { return z.chests - a.chests; });
        chestGroups.push(chestBuckets[ck]);
      }
    }
    chestGroups.sort(function (a, z) { return a.order - z.order; });

    // Format plain-text Adopt Plan checklist
    var txtLines = [];
    if (purchases.length) {
      txtLines.push("=== STORE PURCHASES ===");
      for (i = 0; i < purchases.length; i++) {
        var pu = purchases[i];
        txtLines.push(pu.pool + ": " + pu.packs + " pack(s) [" + pu.breakdown.join(" + ") + "] = " + fmtNum(pu.cost) + " " + (pr.curr || "Diamonds") + " (~$" + pu.usd.toFixed(2) + "), " + fmtNum(pu.leftoverChests) + " leftover");
      }
      txtLines.push("");
    }
    if (chestGroups.length) {
      txtLines.push("=== CHESTS TO OPEN BY TYPE ===");
      for (i = 0; i < chestGroups.length; i++) {
        var cg = chestGroups[i];
        txtLines.push(cg.title + " (" + fmtNum(cg.totalChests) + " total)");
        for (j = 0; j < cg.items.length; j++) {
          var ci = cg.items[j];
          txtLines.push("- " + fmtNum(ci.chests) + " " + ci.name + " (Lv." + ci.fromLv + " -> Lv." + ci.toLv + ")");
        }
        txtLines.push("");
      }
    }
    if (invUsedList.length) {
      txtLines.push("=== SPARE INVENTORY USED ===");
      for (i = 0; i < invUsedList.length; i++) {
        var iv = invUsedList[i];
        txtLines.push("- " + iv.name + ": " + fmtCopies(iv.copies) + " copies (" + iv.spareUsed + " spare, " + iv.fragsUsed + " frags)");
      }
    }

    // Build customLvMap for dest Set evaluation when customTargetsMap is used
    var destLvMap = {};
    for (i = 0; i < list.length; i++) {
      var bid3 = list[i].id;
      var ow3 = (p.owned[bid3] && p.owned[bid3].lv) || 0;
      destLvMap[bid3] = Math.max(ow3, targetsMap[bid3] || 0);
    }
    var sc = evalJoinedSets(false, null);
    var sd = evalJoinedSets(true, destLvMap);
    curL += sc.bonusLeth;
    destL += sd.bonusLeth;

    var totUsd = (pr.mode === "keys") ? 0 : (totCost * usdRate);
    var budgetUsd = getPlanBudgetUsd();

    return {
      pools: pools,
      perB: perB,
      remRw: remRw,
      rwUsed: rwUsed,
      totCop: totCop,
      totPacks: totPacks,
      totCost: totCost,
      totUsd: totUsd,
      budgetUsd: budgetUsd,
      overBudget: totUsd > budgetUsd + 0.005,
      curr: (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds"),
      curL: curL,
      destL: destL,
      setsCur: sc,
      setsDest: sd,
      adoptChecklist: {
        purchases: purchases,
        chestGroups: chestGroups,
        invUsedList: invUsedList,
        plainText: txtLines.join("\n")
      }
    };
  }

  /* --------------------------------------------------------------------------
     11. PLANNER PROSPECTIVE BUDGET CHECKS & MILESTONE NUMPAD ANALYZER (V4)
     - Evaluates whether incrementing a monument to targetLv fits inside
       active budget (using remnant chests from other planned purchases!).
     - Computes exact pack(s) & USD needed for:
       (a) reaching targetLv, and
       (b) reaching maxLv on that building.
     -------------------------------------------------------------------------- */
  function evalTargetLevelBudgetFit(bldgId, targetLv) {
    var b = findBldg(bldgId);
    if (!b) return null;
    var p = getActiveProf();
    var ow = p.owned[bldgId] || { lv: 0 };
    var curLv = ow.lv || 0;
    targetLv = Math.max(curLv, Math.min(b.maxLv, parseInt(targetLv, 10) || 0));

    var basePlan = computePlan(p.targets);
    var testTargets = cloneObj(p.targets || {});
    testTargets[bldgId] = targetLv;
    var testPlan = computePlan(testTargets);

    var budgetUsd = getPlanBudgetUsd();
    var budgetUnits = getPlanBudgetUnits();
    var fits = testPlan.totCost <= budgetUnits + 0.0001;
    var extraUnits = Math.max(0, testPlan.totCost - budgetUnits);
    var extraUsd = Math.max(0, testPlan.totUsd - budgetUsd);
    var addedCostUnits = Math.max(0, testPlan.totCost - basePlan.totCost);
    var addedUsd = Math.max(0, testPlan.totUsd - basePlan.totUsd);

    var poolInfo = testPlan.pools[b.gen] || {};
    var packDesc = (poolInfo.breakdown && poolInfo.breakdown.length) ? poolInfo.breakdown.join(" + ") : "No packs";

    return {
      b: b,
      targetLv: targetLv,
      fits: fits,
      baseCostUsd: basePlan.totUsd,
      newCostUnits: testPlan.totCost,
      newCostUsd: testPlan.totUsd,
      addedCostUnits: addedCostUnits,
      addedUsd: addedUsd,
      extraUnitsNeeded: extraUnits,
      extraUsdNeeded: Math.ceil(extraUsd * 100) / 100,
      newRequiredBudgetUsd: Math.ceil(testPlan.totUsd * 100) / 100,
      poolPacksTotal: poolInfo.packs || 0,
      packDesc: packDesc,
      curr: testPlan.curr
    };
  }

  function canIncrementDestWithinBudget(bldgId) {
    var b = findBldg(bldgId);
    if (!b || !isPurchasable(b) || b.gen === "Event") return false;
    var p = getActiveProf();
    var ow = p.owned[bldgId] || { lv: 0 };
    var curDest = Math.max(ow.lv || 0, p.targets[bldgId] || 0);
    if (curDest >= b.maxLv) return false;
    var fit = evalTargetLevelBudgetFit(bldgId, curDest + 1);
    return !!(fit && fit.fits);
  }

  function getMonumentBudgetUpgradeOptions(bldgId, desiredLv) {
    var b = findBldg(bldgId);
    if (!b) return null;
    var forDesired = evalTargetLevelBudgetFit(bldgId, desiredLv);
    var forMax = evalTargetLevelBudgetFit(bldgId, b.maxLv);
    return {
      b: b,
      currentBudgetUsd: getPlanBudgetUsd(),
      desired: forDesired,
      maxLevel: forMax
    };
  }

  // Returns situational milestone quick-buttons for the Planner Numpad:
  // Includes actual milestone bonus text inside each button + passed/achievable state
  function getPlannerMilestoneButtons(bldgId) {
    var b = findBldg(bldgId);
    if (!b) return [];
    var p = getActiveProf();
    var ow = p.owned[bldgId] || { lv: 0 };
    var curLv = ow.lv || 0;
    var candidates = [], seen = {}, i;

    if (b.milestones && b.milestones.length) {
      for (i = 0; i < b.milestones.length; i++) {
        var m = b.milestones[i];
        if (m.lv <= b.maxLv && !seen[m.lv]) {
          seen[m.lv] = true;
          candidates.push({
            lv: m.lv,
            bonus: shortStatName(m.stat) + " " + fmtStatVal(m.stat, m.val)
          });
        }
      }
    } else {
      // Monuments with pure base scaling (e.g., Set pieces) get standard milestone brackets
      var stdLvs = b.maxLv >= 50 ? [5, 10, 15, 25, 35, 50] : [5, 10, 15, 20, 25, 30];
      for (i = 0; i < stdLvs.length; i++) {
        var lv = stdLvs[i];
        if (lv <= b.maxLv && !seen[lv]) {
          seen[lv] = true;
          var vAt = b.baseLv1 + (lv - 1) * b.baseStep;
          candidates.push({
            lv: lv,
            bonus: shortStatName(b.baseStat) + " " + fmtStatVal(b.baseStat, vAt)
          });
        }
      }
    }

    // Always ensure Max Level is included
    if (!seen[b.maxLv]) {
      var maxV = b.baseLv1 + (b.maxLv - 1) * b.baseStep;
      candidates.push({
        lv: b.maxLv,
        bonus: "MAX " + shortStatName(b.baseStat) + " " + fmtStatVal(b.baseStat, maxV)
      });
    }

    // Cap at 6 crisp buttons (prioritizing upcoming milestones + Max)
    if (candidates.length > 6) {
      candidates = candidates.slice(0, 5).concat([candidates[candidates.length - 1]]);
    }

    // Evaluate passed & budget-achievable state for every button
    for (i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      c.passed = c.lv <= curLv;
      if (c.passed) {
        c.achievable = false;
        c.extraUsd = 0;
      } else {
        var fit = evalTargetLevelBudgetFit(bldgId, c.lv);
        c.achievable = !!(fit && fit.fits);
        c.extraUsd = fit ? fit.extraUsdNeeded : 0;
      }
    }
    return candidates;
  }

  /* --------------------------------------------------------------------------
     12. DUAL GRADING & STAGE STAT BUCKETS
     -------------------------------------------------------------------------- */
  function getStatBucketKey(stat) {
    if (stat === "Troop Damage") return "Troop Damage";
    if (stat === "Troop Damage Received") return "Troop Damage Received";
    if (stat.indexOf("Damage Received") !== -1) return "Troop-Specific Reduction";
    if (stat.indexOf("Damage") !== -1 && stat.indexOf("Critical") === -1) return "Troop-Specific Damage";
    if (stat.indexOf("Critical Hit Resistance") !== -1 || stat.indexOf("Critical Hit Damage Reduction") !== -1) return "Critical Hit Defense";
    if (stat.indexOf("Critical") !== -1) return "Critical Hit Offense";
    if (stat === "March Capacity" || stat === "Rally Capacity") return "March / Rally Capacity";
    return "Base & Elemental";
  }

  function computeStageBuckets(season, customLvMap) {
    var p = getActiveProf(), list = state.BUILDINGS, cur = {}, max = {}, i, k;
    for (i = 0; i < STAT_BUCKETS.length; i++) {
      cur[STAT_BUCKETS[i]] = 0;
      max[STAT_BUCKETS[i]] = 0;
    }
    for (i = 0; i < list.length; i++) {
      var b = list[i];
      var lv = customLvMap ? (customLvMap[b.id] || 0) : ((p.owned[b.id] && p.owned[b.id].lv) || 0);
      if (lv > 0) {
        var cM = getStatsAtLv(b, lv);
        for (k in cM) if (cM.hasOwnProperty(k)) cur[getStatBucketKey(k)] += Math.abs(cM[k]);
      }
      if (countsInStageMax(b, season)) {
        var mM = getStatsAtLv(b, b.maxLv);
        for (k in mM) if (mM.hasOwnProperty(k)) max[getStatBucketKey(k)] += Math.abs(mM[k]);
      }
    }
    // Include active Joined Set stat bonuses in current & max buckets
    var sets = getDataPack().JOINED_SETS || [];
    for (i = 0; i < sets.length; i++) {
      var st = getSetState(sets[i].id, false, customLvMap);
      if (st && st.allEquipped && st.setLv > 0) {
        cur[getStatBucketKey(st.set.setStat)] += Math.abs(st.setBonusVal);
      }
      if (isGenEnabled("Standard")) {
        var sMaxLv = 30;
        var bBase = findBldg(sets[i].baseId);
        if (bBase) sMaxLv = bBase.maxLv;
        for (var sj = 0; sj < sets[i].ids.length; sj++) {
          var sb = findBldg(sets[i].ids[sj]);
          if (sb && sb.maxLv < sMaxLv) sMaxLv = sb.maxLv;
        }
        var maxSetVal = sets[i].setLv1 + (sMaxLv - 1) * sets[i].setStep;
        max[getStatBucketKey(sets[i].setStat)] += Math.abs(maxSetVal);
      }
    }
    return { cur: cur, max: max };
  }

  function computeDualGrading(season) {
    var p = getActiveProf(), pr = getEffectivePricing(), fpc = pr.fragPerChest;
    var fpb = pr.fragsPerBldg || 100;
    var list = state.BUILDINGS, curLeth = 0, maxStageLeth = 0, spentChests = 0, cands = [], i;

    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0 };
      if (ow.lv > 0) {
        curLeth += scoreLethality(getStatsAtLv(b, ow.lv), season);
        if (b.gen !== "Event") spentChests += Math.ceil((copiesToReachLevel(ow.lv) * fpb) / fpc[b.rarity]);
      }
      if (countsInStageMax(b, season)) {
        var mL = scoreLethality(getStatsAtLv(b, b.maxLv), season);
        maxStageLeth += mL;
        if (b.gen !== "Event") {
          var mCh = Math.ceil((copiesToReachLevel(b.maxLv) * fpb) / fpc[b.rarity]);
          cands.push({ leth: mL, ch: mCh, ratio: (mCh > 0 ? mL / mCh : 0) });
        }
      }
    }

    var sets = evalJoinedSets(false, null);
    curLeth += sets.bonusLeth;
    var stagePct = maxStageLeth > 0 ? Math.min(100, (curLeth / maxStageLeth) * 100) : 0;

    var choiceEff = 100;
    if (spentChests > 0 && cands.length > 0) {
      cands.sort(function (a, z) { return z.ratio - a.ratio; });
      var rem = spentChests, optLeth = 0;
      for (i = 0; i < cands.length && rem > 0; i++) {
        var use = Math.min(rem, cands[i].ch);
        optLeth += (use / cands[i].ch) * cands[i].leth;
        rem -= use;
      }
      choiceEff = optLeth > 0 ? Math.min(100, (curLeth / optLeth) * 100) : 100;
    }
    return { stagePct: stagePct, choiceEff: choiceEff, curLeth: curLeth, maxStageLeth: maxStageLeth, sets: sets };
  }

  function letterGrade(pct) {
    if (pct >= 92) return "S+";
    if (pct >= 84) return "S";
    if (pct >= 74) return "A";
    if (pct >= 62) return "B";
    if (pct >= 48) return "C";
    if (pct >= 30) return "D";
    return "F";
  }

  /* --------------------------------------------------------------------------
     13. BUDGET-CAPPED LINKED MULTI-BAR SLIDER SOLVER + NEXT-PACK & MAX-CAT (V4)
     - Strictly caps slider progression at current inventory + planBudgetUsd.
     - Computes Free Soft Stop (budget=0) AND Budget Hard Cap (budget=planBudgetUsd).
     - When user tries to slide past the cap, calcCategoryNextStepAndMaxCost()
       gives exact pack & $ to proceed 1 step AND exact $ to maximize category!
     -------------------------------------------------------------------------- */
  function scoreBucketGain(statMap, bucketKey) {
    var total = 0, k;
    for (k in statMap) {
      if (statMap.hasOwnProperty(k) && getStatBucketKey(k) === bucketKey) {
        total += Math.abs(statMap[k]);
      }
    }
    return total;
  }

  function solveLinkedStatSliders(sliderTargetsPct, activeBucketKey, maxBudgetUnitsOverride) {
    var p = getActiveProf(), season = getEffectiveSeason(), pr = getEffectivePricing();
    var fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var usdRate = pr.usdPerUnit || 0.01;
    var unlimited = (maxBudgetUnitsOverride === Infinity);
    var budgetCapUnits = unlimited
      ? Infinity
      : ((maxBudgetUnitsOverride !== undefined && maxBudgetUnitsOverride !== null)
          ? Math.max(0, parseFloat(maxBudgetUnitsOverride) || 0)
          : getPlanBudgetUnits());

    var list = state.BUILDINGS, baseBkts = computeStageBuckets(season);
    var simLv = {}, simFrags = {}, simChests = cloneObj(p.chests), simRw = cloneObj(p.rwChests);
    var poolTierBought = {}, poolPacksBought = {}, poolCostSpent = {}, poolBreakdown = {};
    var invConsumed = { ownFrags: 0, poolChests: {}, rwChests: {} };
    var remBudget = budgetCapUnits;
    var hitBudgetCap = false;
    var i, k;

    for (i = 0; i < ALL_POOLS.length; i++) {
      poolTierBought[ALL_POOLS[i]] = [0, 0, 0, 0, 0, 0];
      poolPacksBought[ALL_POOLS[i]] = 0;
      poolCostSpent[ALL_POOLS[i]] = 0;
      poolBreakdown[ALL_POOLS[i]] = [];
    }
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      simLv[b.id] = ow.lv || 0;
      simFrags[b.id] = (ow.spare || 0) * fpb + (ow.frags || 0);
    }

    var simCur = cloneObj(baseBkts.cur);
    var desiredVal = {};
    for (i = 0; i < STAT_BUCKETS.length; i++) {
      k = STAT_BUCKETS[i];
      var pct = sliderTargetsPct && sliderTargetsPct[k] !== undefined ? sliderTargetsPct[k] : 0;
      desiredVal[k] = (pct / 100) * (baseBkts.max[k] || 0);
    }

    var bucketOrder = [];
    if (activeBucketKey) bucketOrder.push(activeBucketKey);
    for (i = 0; i < STAT_BUCKETS.length; i++) {
      if (STAT_BUCKETS[i] !== activeBucketKey) bucketOrder.push(STAT_BUCKETS[i]);
    }

    var guard = 0;
    while (guard < 480) {
      guard++;
      var needBucket = null;
      for (i = 0; i < bucketOrder.length; i++) {
        k = bucketOrder[i];
        if (simCur[k] + 0.02 < desiredVal[k]) { needBucket = k; break; }
      }
      if (!needBucket) break;

      var bestStep = null, sawOverBudgetCandidate = false;
      for (var phase = 0; phase < 2; phase++) {
        var bestRatio = -1;
        for (i = 0; i < list.length; i++) {
          var cand = list[i];
          if (!isPurchasable(cand) || cand.gen === "Event" || simLv[cand.id] >= cand.maxLv) continue;
          var cLv = simLv[cand.id];
          var nLv = cLv + 1;
          var dMap = getStatDelta(cand, cLv, nLv);
          // Add marginal Set Bonus delta if this piece raises Set Level
          var setD = getSetBonusDeltaForUpgrade(simLv, (function (id, lv) { var o = {}; o[id] = lv; return o; })(cand.id, nLv));
          for (k in setD) if (setD.hasOwnProperty(k)) dMap[k] = (dMap[k] || 0) + setD[k];

          var gain = scoreBucketGain(dMap, needBucket);
          if (gain <= 0) {
            var msLv = getNextMilestoneLv(cand, cLv);
            if (msLv > nLv && msLv - cLv <= 5) {
              var msMap = getStatDelta(cand, cLv, msLv);
              var msGain = scoreBucketGain(msMap, needBucket);
              if (msGain > 0) { nLv = msLv; dMap = msMap; gain = msGain; }
              else continue;
            } else continue;
          }

          var frReq = (copiesToReachLevel(nLv) - copiesToReachLevel(cLv)) * fpb;
          var ownUse = Math.min(simFrags[cand.id], frReq);
          var remF = frReq - ownUse;
          var tRw = cloneObj(simRw), rwLog = {};
          var remAfterRw = consumeRewardChestsForBldg(cand, remF, tRw, pr.rewardChests, rwLog);
          var chNeed = Math.ceil(remAfterRw / fpc[cand.rarity]);
          var bagChHave = simChests[cand.gen] || 0;
          var bagChUse = Math.min(bagChHave, chNeed);
          var shortfall = Math.max(0, chNeed - bagChUse);

          if (phase === 0 && shortfall > 0) continue;

          var stepCost = 0, buyRes = null;
          if (shortfall > 0) {
            if (pr.mode === "direct") {
              stepCost = (Math.max(0, remAfterRw - bagChUse * fpc[cand.rarity]) / fpb) * (pr.directCost[cand.rarity] || 0);
            } else {
              buyRes = calcTieredPoolCost(cand.gen, shortfall, pr, poolTierBought[cand.gen]);
              stepCost = buyRes.cost;
            }
          }

          if (!unlimited && stepCost > remBudget + 0.0001) {
            sawOverBudgetCandidate = true;
            continue;
          }

          var eff = (stepCost <= 0) ? (gain * 100000 / Math.max(1, frReq)) : (gain / Math.max(0.01, stepCost));
          if (eff > bestRatio) {
            bestRatio = eff;
            bestStep = {
              b: cand, nLv: nLv, dMap: dMap, frReq: frReq, ownUse: ownUse,
              tRw: tRw, rwLog: rwLog, remAfterRw: remAfterRw,
              chNeed: chNeed, bagChUse: bagChUse, shortfall: shortfall,
              stepCost: stepCost, buyRes: buyRes
            };
          }
        }
        if (bestStep) break;
      }

      if (!bestStep) {
        if (sawOverBudgetCandidate) hitBudgetCap = true;
        break;
      }

      var bid = bestStep.b.id, pk = bestStep.b.gen, rar = bestStep.b.rarity;
      simFrags[bid] -= bestStep.ownUse;
      invConsumed.ownFrags += bestStep.ownUse;
      simRw = bestStep.tRw;
      for (k in bestStep.rwLog) {
        if (bestStep.rwLog.hasOwnProperty(k)) {
          invConsumed.rwChests[k] = (invConsumed.rwChests[k] || 0) + bestStep.rwLog[k];
        }
      }

      if (bestStep.buyRes && bestStep.buyRes.chestsBought > 0) {
        simChests[pk] = (simChests[pk] || 0) + bestStep.buyRes.chestsBought;
        poolPacksBought[pk] += bestStep.buyRes.packs;
        poolCostSpent[pk] += bestStep.buyRes.cost;
        for (var ti = 0; ti < 6; ti++) {
          poolTierBought[pk][ti] += (bestStep.buyRes.tierUsed[ti] || 0);
        }
        poolBreakdown[pk] = poolBreakdown[pk].concat(bestStep.buyRes.breakdown);
      } else if (bestStep.shortfall > 0 && pr.mode === "direct") {
        poolCostSpent[pk] += bestStep.stepCost;
      }

      if (!unlimited) remBudget = Math.max(0, remBudget - bestStep.stepCost);

      var actualBagUse = Math.min(p.chests[pk] || 0, (invConsumed.poolChests[pk] || 0) + bestStep.bagChUse);
      invConsumed.poolChests[pk] = actualBagUse;

      if (pr.mode !== "direct") {
        simChests[pk] = Math.max(0, (simChests[pk] || 0) - bestStep.chNeed);
        var leftoverF = (bestStep.chNeed * fpc[rar]) - bestStep.remAfterRw;
        if (leftoverF > 0) simFrags[bid] += leftoverF;
      } else {
        simChests[pk] = Math.max(0, (simChests[pk] || 0) - bestStep.bagChUse);
      }

      simLv[bid] = bestStep.nLv;
      for (k in bestStep.dMap) {
        if (bestStep.dMap.hasOwnProperty(k)) {
          simCur[getStatBucketKey(k)] += Math.abs(bestStep.dMap[k]);
        }
      }
    }

    var targets = {}, totCop = 0, totPacks = 0, totCost = 0, changedCount = 0;
    for (i = 0; i < list.length; i++) {
      var b2 = list[i], curLv = (p.owned[b2.id] && p.owned[b2.id].lv) || 0;
      if (simLv[b2.id] > curLv) {
        targets[b2.id] = simLv[b2.id];
        totCop += (copiesToReachLevel(simLv[b2.id]) - copiesToReachLevel(curLv));
        changedCount++;
      }
    }
    var purchasedPools = [];
    for (i = 0; i < ALL_POOLS.length; i++) {
      var pk2 = ALL_POOLS[i];
      totPacks += poolPacksBought[pk2];
      totCost += poolCostSpent[pk2];
      if (poolPacksBought[pk2] > 0 || poolCostSpent[pk2] > 0) {
        purchasedPools.push({
          pool: pk2,
          packs: poolPacksBought[pk2],
          cost: poolCostSpent[pk2],
          breakdown: poolBreakdown[pk2]
        });
      }
    }

    var predictedBuckets = {};
    for (i = 0; i < STAT_BUCKETS.length; i++) {
      k = STAT_BUCKETS[i];
      var mVal = baseBkts.max[k] || 0;
      var pVal = simCur[k] || 0;
      predictedBuckets[k] = {
        baseVal: baseBkts.cur[k] || 0,
        basePct: mVal > 0 ? Math.min(100, ((baseBkts.cur[k] || 0) / mVal) * 100) : 0,
        predVal: pVal,
        predPct: mVal > 0 ? Math.min(100, (pVal / mVal) * 100) : 0,
        maxVal: mVal
      };
    }

    return {
      targets: targets,
      simLv: simLv,
      simFrags: simFrags,
      simChests: simChests,
      simRw: simRw,
      poolTierBought: poolTierBought,
      changedCount: changedCount,
      totCop: totCop,
      totPacks: totPacks,
      totCost: totCost,
      totUsd: (pr.mode === "keys") ? 0 : (totCost * usdRate),
      curr: (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds"),
      isPastSoftStop: totCost > 0 || totPacks > 0,
      hitBudgetCap: hitBudgetCap,
      invConsumed: invConsumed,
      purchasedPools: purchasedPools,
      predictedBuckets: predictedBuckets
    };
  }

  function computeBucketSoftStop(bucketKey, season) {
    var tgt = {};
    tgt[bucketKey] = 100;
    var res = solveLinkedStatSliders(tgt, bucketKey, 0);
    var pb = res.predictedBuckets[bucketKey];
    return { val: pb ? pb.predVal : 0, pct: pb ? pb.predPct : 0 };
  }

  function computeBucketBudgetCap(bucketKey, season, budgetUnits) {
    var tgt = {};
    tgt[bucketKey] = 100;
    var res = solveLinkedStatSliders(tgt, bucketKey, budgetUnits !== undefined ? budgetUnits : getPlanBudgetUnits());
    var pb = res.predictedBuckets[bucketKey];
    return { val: pb ? pb.predVal : 0, pct: pb ? pb.predPct : 0 };
  }

  function computeAllSoftStops(season) {
    var out = {}, i;
    for (i = 0; i < STAT_BUCKETS.length; i++) {
      out[STAT_BUCKETS[i]] = computeBucketSoftStop(STAT_BUCKETS[i], season);
    }
    return out;
  }

  function computeAllBucketCaps(season) {
    var softStops = {}, budgetCaps = {}, bUnits = getPlanBudgetUnits(), i;
    for (i = 0; i < STAT_BUCKETS.length; i++) {
      var k = STAT_BUCKETS[i];
      softStops[k] = computeBucketSoftStop(k, season);
      budgetCaps[k] = (bUnits <= 0.0001) ? cloneObj(softStops[k]) : computeBucketBudgetCap(k, season, bUnits);
    }
    return { softStops: softStops, budgetCaps: budgetCaps };
  }

  // Computes exact Next-Pack Cost and Maximize-Category Cost when a slider hits budget cap (V4)
  function calcCategoryNextStepAndMaxCost(bucketKey, currentSliderTargetsPct) {
    var pr = getEffectivePricing(), fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var usdRate = pr.usdPerUnit || 0.01;
    var curBudgetUsd = getPlanBudgetUsd();
    var curBudgetUnits = getPlanBudgetUnits();

    // 1. Evaluate state at current budget cap
    var tgtCap = cloneObj(currentSliderTargetsPct || {});
    tgtCap[bucketKey] = 100;
    var capRes = solveLinkedStatSliders(tgtCap, bucketKey, curBudgetUnits);

    // 2. Find the cheapest single pack purchase needed to take the next upgrade step in bucketKey
    var list = state.BUILDINGS, bestNext = null, i;
    for (i = 0; i < list.length; i++) {
      var cand = list[i];
      if (!isPurchasable(cand) || cand.gen === "Event") continue;
      var cLv = capRes.simLv[cand.id] || 0;
      if (cLv >= cand.maxLv) continue;
      var nLv = cLv + 1;
      var dMap = getStatDelta(cand, cLv, nLv);
      var gain = scoreBucketGain(dMap, bucketKey);
      if (gain <= 0) {
        var msLv = getNextMilestoneLv(cand, cLv);
        if (msLv > nLv && msLv - cLv <= 5) {
          var msGain = scoreBucketGain(getStatDelta(cand, cLv, msLv), bucketKey);
          if (msGain > 0) { nLv = msLv; gain = msGain; }
          else continue;
        } else continue;
      }

      var frReq = (copiesToReachLevel(nLv) - copiesToReachLevel(cLv)) * fpb;
      var ownUse = Math.min(capRes.simFrags[cand.id] || 0, frReq);
      var remF = frReq - ownUse;
      var tRw = cloneObj(capRes.simRw);
      var remAfterRw = consumeRewardChestsForBldg(cand, remF, tRw, pr.rewardChests, null);
      var chNeed = Math.ceil(remAfterRw / fpc[cand.rarity]);
      var bagHave = capRes.simChests[cand.gen] || 0;
      var shortfall = Math.max(0, chNeed - bagHave);
      if (shortfall <= 0) continue;

      var buyRes = (pr.mode === "direct")
        ? { packs: 1, cost: (Math.max(0, remAfterRw - bagHave * fpc[cand.rarity]) / fpb) * (pr.directCost[cand.rarity] || 0), breakdown: ["Direct Lv.1"] }
        : calcTieredPoolCost(cand.gen, shortfall, pr, capRes.poolTierBought[cand.gen]);

      if (!bestNext || buyRes.cost < bestNext.stepUnits || (buyRes.cost === bestNext.stepUnits && gain > bestNext.gain)) {
        var newTotUnits = capRes.totCost + buyRes.cost;
        var extraUnits = Math.max(0, newTotUnits - curBudgetUnits);
        var extraUsd = (pr.mode === "keys") ? 0 : (Math.ceil(extraUnits * usdRate * 100) / 100);
        bestNext = {
          possible: true,
          bldgId: cand.id,
          bldgName: cand.name,
          pool: cand.gen,
          toLv: nLv,
          gain: gain,
          stepUnits: buyRes.cost,
          extraUnits: extraUnits,
          extraUsd: extraUsd,
          newTotalBudgetUsd: Math.round((curBudgetUsd + extraUsd) * 100) / 100,
          packDesc: buyRes.breakdown.join(" + "),
          curr: capRes.curr
        };
      }
    }

    // 3. Evaluate exact cost to MAXIMIZE this entire category (100%)
    var maxRes = solveLinkedStatSliders(tgtCap, bucketKey, Infinity);
    var maxExtraUnits = Math.max(0, maxRes.totCost - curBudgetUnits);
    var maxExtraUsd = (pr.mode === "keys") ? 0 : (Math.ceil(maxExtraUnits * usdRate * 100) / 100);
    var maxPb = maxRes.predictedBuckets[bucketKey];

    return {
      bucketKey: bucketKey,
      currentBudgetUsd: curBudgetUsd,
      cappedPct: capRes.predictedBuckets[bucketKey] ? capRes.predictedBuckets[bucketKey].predPct : 0,
      nextStep: bestNext || { possible: false },
      maxCategory: {
        possible: maxRes.changedCount > capRes.changedCount || (maxPb && maxPb.predPct > (capRes.predictedBuckets[bucketKey] ? capRes.predictedBuckets[bucketKey].predPct : 0) + 0.05),
        predPct: maxPb ? maxPb.predPct : 100,
        totPacks: maxRes.totPacks,
        totCostUnits: maxRes.totCost,
        totUsd: maxRes.totUsd,
        extraUnits: maxExtraUnits,
        extraUsd: maxExtraUsd,
        newTotalBudgetUsd: Math.round((curBudgetUsd + maxExtraUsd) * 100) / 100,
        curr: maxRes.curr,
        targets: maxRes.targets,
        purchasedPools: maxRes.purchasedPools
      }
    };
  }

  /* --------------------------------------------------------------------------
     14. FULL ROI CALCULATOR (WITH JOINED SET LEVEL-UP VALUATION — V4)
     -------------------------------------------------------------------------- */
  function runFullRoiOptimizer(opts) {
    opts = opts || {};
    var p = getActiveProf(), season = getEffectiveSeason(), pr = getEffectivePricing();
    var usdRate = pr.usdPerUnit || 0.01;
    var fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var goal = opts.goal || "pvp_lethality";
    var poolScope = opts.poolScope || "ALL";
    var useInv = (opts.useInventory !== false);
    var budgetType = opts.budgetType || "usd";
    var rawBudget = (opts.budget !== undefined && opts.budget !== null) ? Math.max(0, parseFloat(opts.budget) || 0) : getPlanBudgetUsd();

    var budgetUnits = rawBudget;
    if (budgetType === "usd") {
      budgetUnits = (usdRate > 0) ? (rawBudget / usdRate) : 0;
    }

    var list = state.BUILDINGS;
    var simLv = {}, simFrags = {};
    var simChests = {}, simRw = useInv ? cloneObj(p.rwChests) : {
      I_Gold: 0, I_Purple: 0, I_Blue: 0, II_Gold: 0, II_Purple: 0, II_Blue: 0, III_Gold: 0, III_Purple: 0, III_Blue: 0
    };
    var poolTierBought = {}, poolPacksBought = {}, poolCostSpent = {}, poolTierBrk = {};
    var rwUsed = {}, invChestsUsed = {}, ownFragsUsed = 0;
    var i, k;

    for (i = 0; i < ALL_POOLS.length; i++) {
      var pk = ALL_POOLS[i];
      simChests[pk] = useInv ? (p.chests[pk] || 0) : 0;
      poolTierBought[pk] = [0, 0, 0, 0, 0, 0];
      poolPacksBought[pk] = 0;
      poolCostSpent[pk] = 0;
      poolTierBrk[pk] = [];
      invChestsUsed[pk] = 0;
    }
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      simLv[b.id] = ow.lv || 0;
      simFrags[b.id] = useInv ? ((ow.spare || 0) * fpb + (ow.frags || 0)) : 0;
    }

    var remBudget = budgetUnits;
    var guard = 0;
    while (guard < 550) {
      guard++;
      var bestStep = null, bestScorePerCost = -1;

      // A. Single-monument upgrade steps (+1 Lv and Next Milestone lookahead)
      for (i = 0; i < list.length; i++) {
        var cand = list[i];
        if (!isPurchasable(cand) || cand.gen === "Event") continue;
        if (poolScope === "STD_G4" && isG567Pool(cand.gen)) continue;
        if (poolScope === "G5_G7" && !isG567Pool(cand.gen)) continue;
        if (poolScope !== "ALL" && poolScope !== "STD_G4" && poolScope !== "G5_G7" && cand.gen !== poolScope) continue;

        var cLv = simLv[cand.id];
        if (cLv >= cand.maxLv) continue;

        var candTargets = [cLv + 1];
        var msLv = getNextMilestoneLv(cand, cLv);
        if (msLv > cLv + 1 && msLv - cLv <= 5) candTargets.push(msLv);

        for (var ct = 0; ct < candTargets.length; ct++) {
          var tLv = candTargets[ct];
          var dMap = getStatDelta(cand, cLv, tLv);

          // Include marginal Joined Set level bonus if this monument is the sole set bottleneck
          var upObj = {};
          upObj[cand.id] = tLv;
          var setDelta = getSetBonusDeltaForUpgrade(simLv, upObj);
          for (k in setDelta) if (setDelta.hasOwnProperty(k)) dMap[k] = (dMap[k] || 0) + setDelta[k];

          var gainScore = scoreObjectiveDelta(dMap, goal, season);
          if (gainScore <= 0) {
            if (ct === 0) {
              var look = Math.min(cand.maxLv, cLv + 5);
              var fut = scoreObjectiveDelta(getStatDelta(cand, cLv, look), goal, season);
              if (fut > 0) gainScore = fut * 0.14;
              else continue;
            } else continue;
          }

          var frReq = (copiesToReachLevel(tLv) - copiesToReachLevel(cLv)) * fpb;
          var ownUse = Math.min(simFrags[cand.id], frReq);
          var remF = frReq - ownUse;
          var tRw = cloneObj(simRw), rwLog = {};
          var remAfterRw = consumeRewardChestsForBldg(cand, remF, tRw, pr.rewardChests, rwLog);
          var chNeed = Math.ceil(remAfterRw / fpc[cand.rarity]);
          var bagHave = simChests[cand.gen] || 0;
          var bagUse = Math.min(bagHave, chNeed);
          var shortfall = Math.max(0, chNeed - bagUse);

          var stepCost = 0, buyRes = null;
          if (shortfall > 0) {
            if (pr.mode === "direct") {
              stepCost = (Math.max(0, remAfterRw - bagUse * fpc[cand.rarity]) / fpb) * (pr.directCost[cand.rarity] || 0);
            } else {
              buyRes = calcTieredPoolCost(cand.gen, shortfall, pr, poolTierBought[cand.gen]);
              stepCost = buyRes.cost;
            }
          }

          if (stepCost > remBudget + 0.0001) continue;

          var ratio = (stepCost <= 0)
            ? (gainScore * 100000 / Math.max(1, frReq))
            : (gainScore / Math.max(0.01, stepCost));

          if (ratio > bestScorePerCost) {
            bestScorePerCost = ratio;
            bestStep = {
              b: cand, tLv: tLv, frReq: frReq, ownUse: ownUse,
              tRw: tRw, rwLog: rwLog, remAfterRw: remAfterRw,
              chNeed: chNeed, bagUse: bagUse, shortfall: shortfall,
              stepCost: stepCost, buyRes: buyRes
            };
          }
        }
      }

      if (!bestStep) break;

      var bid = bestStep.b.id, bGen = bestStep.b.gen, bRar = bestStep.b.rarity;
      simFrags[bid] -= bestStep.ownUse;
      ownFragsUsed += bestStep.ownUse;
      simRw = bestStep.tRw;
      for (k in bestStep.rwLog) {
        if (bestStep.rwLog.hasOwnProperty(k)) rwUsed[k] = (rwUsed[k] || 0) + bestStep.rwLog[k];
      }

      if (bestStep.buyRes && bestStep.buyRes.chestsBought > 0) {
        simChests[bGen] = (simChests[bGen] || 0) + bestStep.buyRes.chestsBought;
        poolPacksBought[bGen] += bestStep.buyRes.packs;
        poolCostSpent[bGen] += bestStep.buyRes.cost;
        for (var ti = 0; ti < 6; ti++) poolTierBought[bGen][ti] += (bestStep.buyRes.tierUsed[ti] || 0);
        poolTierBrk[bGen] = poolTierBrk[bGen].concat(bestStep.buyRes.breakdown);
      } else if (bestStep.shortfall > 0 && pr.mode === "direct") {
        poolCostSpent[bGen] += bestStep.stepCost;
      }

      invChestsUsed[bGen] = Math.min(useInv ? (p.chests[bGen] || 0) : 0, (invChestsUsed[bGen] || 0) + bestStep.bagUse);
      remBudget = Math.max(0, remBudget - bestStep.stepCost);

      if (pr.mode !== "direct") {
        simChests[bGen] = Math.max(0, (simChests[bGen] || 0) - bestStep.chNeed);
        var leftoverF = (bestStep.chNeed * fpc[bRar]) - bestStep.remAfterRw;
        if (leftoverF > 0) simFrags[bid] += leftoverF;
      } else {
        simChests[bGen] = Math.max(0, (simChests[bGen] || 0) - bestStep.bagUse);
      }

      simLv[bid] = bestStep.tLv;
    }

    var upgrades = [], targets = {}, totalDelta = {}, totalLethGain = 0, totalGoalGain = 0;
    for (i = 0; i < list.length; i++) {
      var b2 = list[i], startLv = (p.owned[b2.id] && p.owned[b2.id].lv) || 0, endLv = simLv[b2.id];
      if (endLv > startLv) {
        targets[b2.id] = endLv;
        var dM = getStatDelta(b2, startLv, endLv);
        var lg = scoreLethality(dM, season);
        var gg = scoreObjectiveDelta(dM, goal, season);
        totalLethGain += lg;
        totalGoalGain += gg;
        for (k in dM) if (dM.hasOwnProperty(k)) totalDelta[k] = (totalDelta[k] || 0) + dM[k];
        upgrades.push({
          id: b2.id,
          name: b2.name,
          gen: b2.gen,
          rarity: b2.rarity,
          fromLv: startLv,
          toLv: endLv,
          lethGain: lg,
          delta: dM
        });
      }
    }

    // Add net Joined Set Bonus gain achieved across the whole ROI plan
    var setsBefore = evalJoinedSets(false, null);
    var setsAfter = evalJoinedSets(true, simLv);
    var setLethDiff = Math.max(0, setsAfter.bonusLeth - setsBefore.bonusLeth);
    totalLethGain += setLethDiff;
    for (k in setsAfter.setStatTotals) {
      if (setsAfter.setStatTotals.hasOwnProperty(k)) {
        var sDiff = setsAfter.setStatTotals[k] - (setsBefore.setStatTotals[k] || 0);
        if (sDiff > 0.0001) totalDelta[k] = (totalDelta[k] || 0) + sDiff;
      }
    }

    upgrades.sort(function (a, z) { return z.lethGain - a.lethGain; });

    var bundlesSummary = [], totPacks = 0, totCostUnits = 0;
    for (i = 0; i < ALL_POOLS.length; i++) {
      var pName = ALL_POOLS[i];
      totPacks += poolPacksBought[pName];
      totCostUnits += poolCostSpent[pName];
      if (poolPacksBought[pName] > 0 || poolCostSpent[pName] > 0) {
        bundlesSummary.push({
          pool: pName,
          packs: poolPacksBought[pName],
          cost: poolCostSpent[pName],
          leftoverChests: simChests[pName] || 0,
          breakdown: poolTierBrk[pName]
        });
      }
    }

    var picksText = [];
    for (i = 0; i < Math.min(5, upgrades.length); i++) {
      picksText.push(upgrades[i].name + " \u2192 Lv." + upgrades[i].toLv);
    }
    if (upgrades.length > 5) picksText.push("+" + (upgrades.length - 5) + " more");

    return {
      usd: budgetType === "usd" ? rawBudget : (rawBudget * usdRate),
      spentUnits: totCostUnits,
      spentUsd: (pr.mode === "keys") ? 0 : (totCostUnits * usdRate),
      remainingUnits: remBudget,
      remainingUsd: (pr.mode === "keys") ? 0 : (remBudget * usdRate),
      curr: (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds"),
      totPacks: totPacks,
      lethGain: totalLethGain,
      setLethGain: setLethDiff,
      goalGain: totalGoalGain,
      targets: targets,
      upgrades: upgrades,
      totalDelta: totalDelta,
      bundlesSummary: bundlesSummary,
      invUsed: { ownFrags: ownFragsUsed, poolChests: invChestsUsed, rwChests: rwUsed },
      summary: picksText.join(", ")
    };
  }

  function buildRoiTierPlan(usdBudget, goalObj, poolScope) {
    return runFullRoiOptimizer({
      budget: usdBudget,
      budgetType: "usd",
      goal: goalObj || "pvp_lethality",
      poolScope: poolScope || "ALL",
      useInventory: true
    });
  }

  /* --------------------------------------------------------------------------
     15. CLOUDFLARE R2 SYNC
     -------------------------------------------------------------------------- */
  function r2Request(opts, cb) {
    if (navigator.onLine === false) {
      if (cb) cb(false, "Offline \u2014 skipped R2 request.");
      return;
    }
    var url = String(opts.url || state.storeData.cloudUrl || "").replace(/\/$/, "");
    if (!url || !opts.username || !opts.password) {
      if (cb) cb(false, "Enter Worker URL, Username & Password.");
      return;
    }
    var xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          var res = {};
          try { res = JSON.parse(xhr.responseText || "{}"); } catch (e) {}
          if (cb) cb(true, "OK", res);
        } else {
          if (cb) cb(false, "HTTP " + xhr.status);
        }
      }
    };
    xhr.onerror = function () { if (cb) cb(false, "Network error"); };
    xhr.send(JSON.stringify({
      action: opts.action || "pull",
      scope: opts.scope || "profile",
      username: opts.username,
      passHash: sha256Es5(opts.password),
      adminSecret: opts.adminSecret || "",
      universalOverride: !!state.adminActive,
      profile: opts.action === "push" ? getActiveProf() : null,
      globalOverrides: (opts.action === "push" && opts.scope === "global") ? state.storeData.globalOverrides : null
    }));
  }

  /* --------------------------------------------------------------------------
     16. EXPORT PUBLIC ENGINE API
     -------------------------------------------------------------------------- */
  global.SKYLOFT_ENGINE = {
    version: "4.0.0-engine",
    sha256Es5: sha256Es5,
    isMasterKey: isMasterKey,
    ALL_POOLS: ALL_POOLS,
    PURCHASABLE_POOLS: PURCHASABLE_POOLS,
    ALL_RARS: ALL_RARS,
    POOL_SHORT: POOL_SHORT,
    POOL_CHEST_LBL: POOL_CHEST_LBL,
    RW_KEYS: RW_KEYS,
    RW_CHEST_LBL: RW_CHEST_LBL,
    RW_SHORT_LBL: RW_SHORT_LBL,
    RAR_SHORT: RAR_SHORT,
    STAGE_POOLS: STAGE_POOLS,
    STAT_BUCKETS: STAT_BUCKETS,
    state: state,
    invalidateCache: invalidateCache,
    cloneObj: cloneObj,
    esc: esc,
    fmtNum: fmtNum,
    fmtCopies: fmtCopies,
    ensureSlash: ensureSlash,
    isG567Pool: isG567Pool,
    getDefaultGenEnabled: getDefaultGenEnabled,
    getDefaultPricing: getDefaultPricing,
    createBlankProfile: createBlankProfile,
    getDataPack: getDataPack,
    getActiveProf: getActiveProf,
    getEffectivePricing: getEffectivePricing,
    getPlanBudgetUsd: getPlanBudgetUsd,
    getPlanBudgetUnits: getPlanBudgetUnits,
    setPlanBudgetUsd: setPlanBudgetUsd,
    addPlanBudgetUsd: addPlanBudgetUsd,
    findBldg: findBldg,
    rebuildBuildings: rebuildBuildings,
    loadFromDisk: loadFromDisk,
    persistDiskNow: persistDiskNow,
    queueSave: queueSave,
    copiesToReachLevel: copiesToReachLevel,
    getNextMilestoneLv: getNextMilestoneLv,
    getFragsShortfallForLv: getFragsShortfallForLv,
    fmtStatVal: fmtStatVal,
    fmtStepVal: fmtStepVal,
    shortStatName: shortStatName,
    getPrimaryScalingText: getPrimaryScalingText,
    getStatsAtLv: getStatsAtLv,
    getStatDelta: getStatDelta,
    statChipsHtml: statChipsHtml,
    isGenEnabled: isGenEnabled,
    setGenEnabled: setGenEnabled,
    applySeasonGenPreset: applySeasonGenPreset,
    isMonumentEnabled: isMonumentEnabled,
    toggleMonumentEnabled: toggleMonumentEnabled,
    clearMonumentToggle: clearMonumentToggle,
    getLowestValidSeasonForOwned: getLowestValidSeasonForOwned,
    getEffectiveSeason: getEffectiveSeason,
    isPurchasable: isPurchasable,
    countsInStageMax: countsInStageMax,
    scoreLethality: scoreLethality,
    scoreObjectiveDelta: scoreObjectiveDelta,
    getSetForPiece: getSetForPiece,
    isPieceMergedInSet: isPieceMergedInSet,
    getSetState: getSetState,
    getPieceMergeInfo: getPieceMergeInfo,
    mergeIntoSet: mergeIntoSet,
    unmergeFromSet: unmergeFromSet,
    getAllMergedSetStates: getAllMergedSetStates,
    evalJoinedSets: evalJoinedSets,
    getSetBonusDeltaForUpgrade: getSetBonusDeltaForUpgrade,
    consumeRewardChestsForBldg: consumeRewardChestsForBldg,
    calcTieredPoolCost: calcTieredPoolCost,
    calcSingleMonumentCost: calcSingleMonumentCost,
    computePlan: computePlan,
    evalTargetLevelBudgetFit: evalTargetLevelBudgetFit,
    canIncrementDestWithinBudget: canIncrementDestWithinBudget,
    getMonumentBudgetUpgradeOptions: getMonumentBudgetUpgradeOptions,
    getPlannerMilestoneButtons: getPlannerMilestoneButtons,
    computeDualGrading: computeDualGrading,
    getStatBucketKey: getStatBucketKey,
    computeStageBuckets: computeStageBuckets,
    computeBucketSoftStop: computeBucketSoftStop,
    computeBucketBudgetCap: computeBucketBudgetCap,
    computeAllSoftStops: computeAllSoftStops,
    computeAllBucketCaps: computeAllBucketCaps,
    calcCategoryNextStepAndMaxCost: calcCategoryNextStepAndMaxCost,
    letterGrade: letterGrade,
    solveLinkedStatSliders: solveLinkedStatSliders,
    runFullRoiOptimizer: runFullRoiOptimizer,
    buildRoiTierPlan: buildRoiTierPlan,
    r2Request: r2Request
  };
})(window);
