// ============================================================================
// SKYLOFT GARDEN MODULAR ENGINE (skyloft_img/skyloft_engine.js)
// Pure ES5 — Android 5.1 WebView & Offline file:// Optimized
//
// OVERRIDE / SINGLE-FILE DESIGN:
// - Loaded from skyloft_img/skyloft_engine.js (Local -> GitHub -> R2).
// - Reads monument data from window.SKYLOFT_DATA (populated by data/skyloft_data.js
//   or the HTML shell's minimal inline fallback).
// - Exports all state & calculation routines on window.SKYLOFT_ENGINE.
// ============================================================================
(function () {
  // --------------------------------------------------------------------------
  // 1. ANDROID 5.1 FILE:// COOKIE SHIM & PURE-ES5 SHA-256 (ZERO PLAINTEXT KEYS)
  // --------------------------------------------------------------------------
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

  // Pre-computed salted SHA-256 hex digests (zero plaintext master keys)
  var KEY_SALT = "koa_skyloft_univ_r4_salt";
  var MASTER_HASH_A = "df9ab61ecb1c6afc05db3c5fa18232a33843662520ba6d920226e884ccf09930";
  var MASTER_HASH_B = "078f78dac9b68a1c11a7725be019e2d245104b7deb3912e8ffa6010401fea75d";

  function isMasterKey(val) {
    if (!val) return false;
    var d = sha256Es5(KEY_SALT + ":" + String(val));
    return d === MASTER_HASH_A || d === MASTER_HASH_B;
  }

  // --------------------------------------------------------------------------
  // 2. CONSTANTS, DEFAULT PRICING & SHARED HELPERS
  // --------------------------------------------------------------------------
  var STORE_KEY = "koa_skyloft_modular_v2";
  var LEGACY_STORE_KEY = "koa_skyloft_modular_v1";

  var ALL_POOLS = ["Standard", "G1", "G2", "G3", "G4", "G5", "G6", "G7", "Event"];
  var ALL_RARS = ["Gold", "Purple", "Blue"];
  var POOL_SHORT = { Standard: "S", G1: "G1", G2: "G2", G3: "G3", G4: "G4", G5: "G5", G6: "G6", G7: "G7", Event: "E" };
  var POOL_CHEST_LBL = {
    Standard: "Standard Chest", G1: "G1 Chest", G2: "G2 Chest", G3: "G3 Chest",
    G4: "G4 Chest", G5: "G5 Chest", G6: "G6 Chest", G7: "G7 Chest"
  };
  var RW_KEYS = [
    "I_Gold", "I_Purple", "I_Blue",
    "II_Gold", "II_Purple", "II_Blue",
    "III_Gold", "III_Purple", "III_Blue"
  ];
  var RW_CHEST_LBL = {
    I_Gold: "Gold Choice I", I_Purple: "Purple Choice I", I_Blue: "Blue Choice I",
    II_Gold: "Gold Choice II", II_Purple: "Purple Choice II", II_Blue: "Blue Choice II",
    III_Gold: "Gold Choice III", III_Purple: "Purple Choice III", III_Blue: "Blue Choice III"
  };
  var RAR_SHORT = { Gold: "G", Purple: "P", Blue: "B" };
  var STEP_COPIES = [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6];

  var STAGE_POOLS = {
    EARLY:   { Standard: 1, G1: 1, G2: 1 },
    MID:     { Standard: 1, G1: 1, G2: 1, G3: 1, G4: 1 },
    LATE:    { Standard: 1, G1: 1, G2: 1, G3: 1, G4: 1, G5: 1, G6: 1 },
    ENDGAME: { Standard: 1, G1: 1, G2: 1, G3: 1, G4: 1, G5: 1, G6: 1, G7: 1 }
  };

  var STAT_BUCKETS = [
    "Troop Damage", "Troop Damage Received", "Troop-Specific Damage", "Troop-Specific Reduction",
    "Critical Hit Offense", "Critical Hit Defense", "March / Rally Capacity", "Base & Elemental"
  ];

  function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fmtNum(n) {
    return Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function ensureSlash(u) {
    u = String(u || "").replace(/^\s+|\s+$/g, "");
    return u ? (u.charAt(u.length - 1) === "/" ? u : u + "/") : "";
  }
  function isG567Pool(gen) {
    return gen === "G5" || gen === "G6" || gen === "G7";
  }

  function getDefaultPricing() {
    return {
      mode: "bundle", // "bundle" | "keys" | "direct"
      curr: "Diamonds",
      usdPerUnit: 0.01,
      fragsPerBldg: 100,
      fragPerChest: { Gold: 1, Purple: 2, Blue: 10 },
      tiers: [
        { label: "$0.99 (99)", cost: 99, stdChests: 4000, g56Chests: 1000, limit: 5 },
        { label: "$4.99 (499)", cost: 499, stdChests: 20000, g56Chests: 20000, limit: 5 },
        { label: "$9.99 (999)", cost: 999, stdChests: 30000, g56Chests: 30000, limit: 5 },
        { label: "$19.99 (1999)", cost: 1999, stdChests: 40000, g56Chests: 40000, limit: 5 },
        { label: "$49.99 (4999)", cost: 4999, stdChests: 50000, g56Chests: 50000, limit: 0 },
        { label: "$99.99 (9999)", cost: 9999, stdChests: 100000, g56Chests: 100000, limit: 0 }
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
      allowAllEvents: false,
      knownSpent: 0,
      chests: { Standard: 0, G1: 0, G2: 0, G3: 0, G4: 0, G5: 0, G6: 0, G7: 0 },
      rwChests: {
        I_Gold: 0, I_Purple: 0, I_Blue: 0,
        II_Gold: 0, II_Purple: 0, II_Blue: 0,
        III_Gold: 0, III_Purple: 0, III_Blue: 0
      },
      owned: {},
      targets: {},
      enabledOverrides: {},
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
      musicUnlocked: false,
      cloudUrl: "https://skyloft-garden-sync.aerith.workers.dev",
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

  // --------------------------------------------------------------------------
  // 3. ENGINE STATE & DATASET ACCESSORS
  // --------------------------------------------------------------------------
  var state = {
    storeData: createDefaultStore(),
    BUILDINGS: [],
    adminActive: false,
    isGuestMode: false,
    saveTimer: null
  };

  function getDataPack() {
    if (window.SKYLOFT_DATA && window.SKYLOFT_DATA.RAW_BUILDINGS) {
      return window.SKYLOFT_DATA;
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
      STAGE_W: {
        EARLY:   { cc: 2.5, cr: 2.2, cd: 1.5, cdr: 1.4, march: 2.5, base: 0.15,  elem: 0.10 },
        MID:     { cc: 3.8, cr: 3.4, cd: 2.5, cdr: 2.2, march: 1.4, base: 0.04,  elem: 0.20 },
        LATE:    { cc: 4.5, cr: 4.0, cd: 3.2, cdr: 2.9, march: 0.8, base: 0.008, elem: 0.30 },
        ENDGAME: { cc: 5.0, cr: 4.5, cd: 3.8, cdr: 3.4, march: 0.5, base: 0.002, elem: 0.35 }
      },
      ABILITY_OPTIONS: ["Troop Damage", "Troop Damage Received", "Troop Health", "Troop Attack", "Troop Defense"]
    };
  }

  function normalizeProfile(p) {
    if (!p) p = createBlankProfile("Default Lord");
    if (!p.chests) p.chests = { Standard: 0, G1: 0, G2: 0, G3: 0, G4: 0, G5: 0, G6: 0, G7: 0 };
    if (!p.rwChests) p.rwChests = {};
    var i;
    for (i = 0; i < RW_KEYS.length; i++) {
      if (p.rwChests[RW_KEYS[i]] === undefined) p.rwChests[RW_KEYS[i]] = 0;
    }
    if (!p.owned) p.owned = {};
    if (!p.targets) p.targets = {};
    if (!p.enabledOverrides) p.enabledOverrides = {};
    if (!p.bldgNotes) p.bldgNotes = {};
    if (!p.history) p.history = [];
    if (!p.overrides) p.overrides = { pricing: null, edits: {}, customBuildings: [] };
    if (!p.overrides.edits) p.overrides.edits = {};
    if (!p.overrides.customBuildings) p.overrides.customBuildings = [];

    // Migrate legacy flat pricing fields if coming from v1 store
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
    var list = state.BUILDINGS, i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function rebuildBuildings() {
    var dp = getDataPack();
    var raw = dp.RAW_BUILDINGS || [];
    var p = getActiveProf();
    var gOv = state.storeData.globalOverrides || { edits: {}, customBuildings: [] };
    var pOv = p.overrides || { edits: {}, customBuildings: [] };
    var gEd = gOv.edits || {}, pEd = pOv.edits || {};
    var out = [], i, j;

    for (i = 0; i < raw.length; i++) {
      var r = raw[i], ov = pEd[r[0]] || gEd[r[0]] || null, ms = [];
      if (ov && ov.milestones) {
        for (j = 0; j < ov.milestones.length; j++) {
          ms.push({ lv: parseInt(ov.milestones[j].lv, 10) || 5, stat: ov.milestones[j].stat, val: parseFloat(ov.milestones[j].val) || 0 });
        }
      } else {
        for (j = 0; j < r[8].length; j++) {
          ms.push({ lv: r[8][j][0], stat: r[8][j][1], val: r[8][j][2] });
        }
      }
      out.push({
        id: r[0],
        name: (ov && ov.name) ? ov.name : r[1],
        gen: (ov && ov.gen) ? ov.gen : r[2],
        rarity: (ov && ov.rarity) ? ov.rarity : r[3],
        maxLv: (ov && ov.maxLv) ? parseInt(ov.maxLv, 10) : r[4],
        baseStat: (ov && ov.baseStat) ? ov.baseStat : r[5],
        baseLv1: (ov && ov.baseLv1 !== undefined) ? parseFloat(ov.baseLv1) : r[6],
        baseStep: (ov && ov.baseStep !== undefined) ? parseFloat(ov.baseStep) : r[7],
        milestones: ms,
        imgFile: (ov && ov.imgFile) ? ov.imgFile : r[9],
        flag: (ov && ov.flag !== undefined) ? parseInt(ov.flag, 10) : (r[10] || 0),
        isCustom: false,
        isModified: !!ov
      });
    }

    var customLists = [gOv.customBuildings || [], pOv.customBuildings || []];
    for (var cl = 0; cl < customLists.length; cl++) {
      for (i = 0; i < customLists[cl].length; i++) {
        var c = cloneObj(customLists[cl][i]);
        c.isCustom = true;
        c.isModified = true;
        c.flag = (c.flag !== undefined) ? parseInt(c.flag, 10) : (c.gen === "Event" ? 1 : 0);
        c.imgFile = c.imgFile || getStandardImgFilename(c);
        c.milestones = c.milestones || [];
        out.push(c);
      }
    }

    state.BUILDINGS = out;
    return out;
  }

  // --------------------------------------------------------------------------
  // 4. PERSISTENCE (LOCALSTORAGE + SAFE STRIPPING OF ADMIN FLAGS)
  // --------------------------------------------------------------------------
  function loadFromDisk() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY) || localStorage.getItem(LEGACY_STORE_KEY); } catch (e) {}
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
    if (!sd.imgCfg) sd.imgCfg = createDefaultStore().imgCfg;
    if (!sd.globalOverrides) sd.globalOverrides = createDefaultStore().globalOverrides;
    if (!sd.globalOverrides.pricing) sd.globalOverrides.pricing = getDefaultPricing();
    if (!sd.globalOverrides.edits) sd.globalOverrides.edits = {};
    if (!sd.globalOverrides.customBuildings) sd.globalOverrides.customBuildings = [];
    if (!sd.remembered) sd.remembered = {};
    if (!sd.cloudUrl) sd.cloudUrl = "https://skyloft-garden-sync.aerith.workers.dev";
    if (!sd.profiles || !Object.keys(sd.profiles).length) {
      sd.activeProf = "default";
      sd.profiles["default"] = createBlankProfile("Default Lord");
    }
    var ks = Object.keys(sd.profiles), i;
    for (i = 0; i < ks.length; i++) sd.profiles[ks[i]] = normalizeProfile(sd.profiles[ks[i]]);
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

  // --------------------------------------------------------------------------
  // 5. COPY CURVE & PRIMARY ABILITY PER-LEVEL SCALING FORMATTERS
  // --------------------------------------------------------------------------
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

  // Returns e.g. "Troop Damage: +2.0% Lv.1, +0.655%/Lv -> +21.0% Max (Lv.30)"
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

  // --------------------------------------------------------------------------
  // 6. STAGE-AWARE LETHALITY, OVERRIDES & JOINED COMBINATION SETS
  // --------------------------------------------------------------------------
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

  function isOverrideEnabled(id) {
    var p = getActiveProf();
    return !!(p && (p.allowAllEvents || (p.enabledOverrides && p.enabledOverrides[id])));
  }

  function toggleSingleOverride(id) {
    var p = getActiveProf();
    if (!p.enabledOverrides) p.enabledOverrides = {};
    p.enabledOverrides[id] = !p.enabledOverrides[id];
    queueSave();
    return p.enabledOverrides[id];
  }

  function isPurchasable(b, season) {
    if (b.flag === 1 || b.flag === 2) return isOverrideEnabled(b.id);
    var allowed = STAGE_POOLS[season || "ENDGAME"] || STAGE_POOLS.ENDGAME;
    return !!allowed[b.gen];
  }

  function countsInStageMax(b, season) {
    var p = getActiveProf(), ow = p.owned[b.id];
    if (b.flag === 1) return isOverrideEnabled(b.id);
    if (b.flag === 2) return isOverrideEnabled(b.id) || !!(ow && ow.lv > 0);
    var allowed = STAGE_POOLS[season || "ENDGAME"] || STAGE_POOLS.ENDGAME;
    return !!allowed[b.gen];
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

  function evalJoinedSets(useTargets) {
    var p = getActiveProf(), sets = getDataPack().JOINED_SETS || [];
    var active = [], partial = [], bonusLeth = 0, i, j;
    for (i = 0; i < sets.length; i++) {
      var s = sets[i], have = 0, missing = [];
      for (j = 0; j < s.ids.length; j++) {
        var id = s.ids[j], ow = (p.owned[id] && p.owned[id].lv) || 0;
        var lv = useTargets ? Math.max(ow, p.targets[id] || 0) : ow;
        if (lv > 0) have++;
        else {
          var b = findBldg(id);
          missing.push(b ? b.name : id);
        }
      }
      if (have === s.ids.length && s.ids.length > 0) {
        active.push(s.name + " (" + s.label + ")");
        bonusLeth += s.bonusLeth;
      } else if (have > 0) {
        partial.push({ name: s.name, have: have, total: s.ids.length, missing: missing });
      }
    }
    return { active: active, partial: partial, bonusLeth: bonusLeth };
  }

  // --------------------------------------------------------------------------
  // 7. CHOICE CHEST I / II / III CASCADE & 6-TIER BUNDLE PRICING
  // --------------------------------------------------------------------------
  function consumeRewardChestsForBldg(b, netF, remRw, rwCfg, usedTracker) {
    if (netF <= 0) return 0;
    var rp = getDataPack().REWARD_POOLS || {};
    var kI = "I_" + b.rarity, kII = "II_" + b.rarity, kIII = "III_" + b.rarity;
    var inI = (rp[kI] && rp[kI].indexOf(b.id) !== -1);
    var inII = (rp[kII] && rp[kII].indexOf(b.id) !== -1);
    var inIII = (rp[kIII] && rp[kIII].indexOf(b.id) !== -1);
    var rw1 = (rwCfg && rwCfg.var1Frags) || 20;
    var rw2 = (rwCfg && rwCfg.var2Frags) || 5;
    var rw3 = (rwCfg && rwCfg.var3Frags) || 5;

    // 1. Choice Chest I (20 frags for Variety I monuments)
    if (netF > 0 && inI && remRw[kI] > 0) {
      var uI = Math.min(remRw[kI], Math.ceil(netF / rw1));
      remRw[kI] -= uI;
      if (usedTracker) usedTracker[kI] = (usedTracker[kI] || 0) + uI;
      netF = Math.max(0, netF - uI * rw1);
    }

    // 2. Choice Chest II (5 frags for Variety II, or 1:1 downgrade into Choice I = 20 frags)
    if (netF > 0 && (inI || inII) && remRw[kII] > 0) {
      var yII = inI ? Math.max(rw1, rw2) : rw2;
      var uII = Math.min(remRw[kII], Math.ceil(netF / yII));
      remRw[kII] -= uII;
      if (usedTracker) usedTracker[kII] = (usedTracker[kII] || 0) + uII;
      netF = Math.max(0, netF - uII * yII);
    }

    // 3. Choice Chest III (5 frags for Variety III, or 1:1 downgrade into Choice II / Choice I)
    if (netF > 0 && (inI || inII || inIII) && remRw[kIII] > 0) {
      var yIII = inI ? Math.max(rw1, rw3) : (inII ? Math.max(rw2, rw3) : rw3);
      var uIII = Math.min(remRw[kIII], Math.ceil(netF / yIII));
      remRw[kIII] -= uIII;
      if (usedTracker) usedTracker[kIII] = (usedTracker[kIII] || 0) + uIII;
      netF = Math.max(0, netF - uIII * yIII);
    }

    return netF;
  }

  function calcTieredPoolCost(pool, shortfall, pricingCfg) {
    pricingCfg = pricingCfg || getEffectivePricing();
    if (shortfall <= 0) return { packs: 0, chestsBought: 0, cost: 0, breakdown: [] };
    if (pricingCfg.mode === "keys") {
      return { packs: shortfall, chestsBought: shortfall, cost: shortfall * 5, breakdown: [shortfall + "x Keys"] };
    }
    var isHi = isG567Pool(pool);
    var tiers = pricingCfg.tiers || getDefaultPricing().tiers;
    var rem = shortfall, packs = 0, chests = 0, cost = 0, brk = [], i;

    for (i = 0; i < tiers.length && rem > 0; i++) {
      var tp = tiers[i], lim = parseInt(tp.limit, 10) || 0;
      if (lim <= 0) continue;
      var sz = Math.max(1, isHi ? tp.g56Chests : tp.stdChests);
      var take = Math.min(lim, Math.ceil(rem / sz));
      if (take > 0) {
        packs += take; chests += take * sz; cost += take * tp.cost;
        rem = Math.max(0, rem - take * sz);
        brk.push(take + "x @" + tp.cost);
      }
    }

    // Overflow fallback: if buy limits are exhausted, continue on the highest active tier
    if (rem > 0) {
      var fb = null;
      for (i = tiers.length - 1; i >= 0; i--) {
        if ((parseInt(tiers[i].limit, 10) || 0) > 0) { fb = tiers[i]; break; }
      }
      if (!fb) fb = tiers[0];
      var fbSz = Math.max(1, isHi ? fb.g56Chests : fb.stdChests);
      var extra = Math.ceil(rem / fbSz);
      packs += extra; chests += extra * fbSz; cost += extra * fb.cost;
      brk.push("+" + extra + "x @" + fb.cost);
    }
    return { packs: packs, chestsBought: chests, cost: cost, breakdown: brk };
  }

  function computePlan() {
    var p = getActiveProf(), season = getEffectiveSeason(), pr = getEffectivePricing();
    var fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var remRw = cloneObj(p.rwChests), rwUsed = {};
    var pools = {}, perB = {}, totCop = 0, totPacks = 0, totCost = 0, curL = 0, destL = 0, i;

    for (i = 0; i < ALL_POOLS.length; i++) {
      pools[ALL_POOLS[i]] = {
        chNeed: 0, packs: 0, cost: 0, left: (p.chests[ALL_POOLS[i]] || 0), rate: 0, breakdown: []
      };
    }

    var list = state.BUILDINGS;
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      var dest = Math.max(ow.lv, p.targets[b.id] || 0);
      if (ow.lv > 0) curL += scoreLethality(getStatsAtLv(b, ow.lv), season);
      if (dest > 0) destL += scoreLethality(getStatsAtLv(b, dest), season);
      if (dest <= ow.lv || !isPurchasable(b, season)) continue;

      var gCop = copiesToReachLevel(dest) - copiesToReachLevel(ow.lv);
      var netF = Math.max(0, gCop * fpb - (ow.spare * fpb + ow.frags));
      netF = consumeRewardChestsForBldg(b, netF, remRw, pr.rewardChests, rwUsed);
      var ch = Math.ceil(netF / fpc[b.rarity]);
      perB[b.id] = { netF: netF, ch: ch };
      pools[b.gen].chNeed += ch;
      totCop += gCop;
    }

    for (i = 0; i < ALL_POOLS.length; i++) {
      var pk = ALL_POOLS[i], po = pools[pk], inv = p.chests[pk] || 0, sh = Math.max(0, po.chNeed - inv);
      if (pr.mode === "direct") {
        po.left = Math.max(0, inv - po.chNeed);
      } else if (pk !== "Event" && sh > 0) {
        var res = calcTieredPoolCost(pk, sh, pr);
        po.packs = res.packs; po.cost = res.cost; po.breakdown = res.breakdown;
        po.left = (inv + res.chestsBought) - po.chNeed;
        po.rate = res.chestsBought > 0 ? (res.cost / res.chestsBought) : 0;
        totPacks += po.packs; totCost += po.cost;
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

    var sc = evalJoinedSets(false), sd = evalJoinedSets(true);
    curL += sc.bonusLeth;
    destL += sd.bonusLeth;
    return {
      pools: pools, perB: perB, remRw: remRw, rwUsed: rwUsed,
      totCop: totCop, totPacks: totPacks, totCost: totCost,
      curL: curL, destL: destL, setsCur: sc, setsDest: sd
    };
  }

  // --------------------------------------------------------------------------
  // 8. DUAL GRADING, INTERACTIVE STAT SLIDER SOLVER & ROI TIER ENGINE
  // --------------------------------------------------------------------------
  function computeDualGrading(season) {
    var p = getActiveProf(), pr = getEffectivePricing(), fpc = pr.fragPerChest;
    var list = state.BUILDINGS, curLeth = 0, maxStageLeth = 0, spentChests = 0, cands = [], i;

    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0 };
      if (ow.lv > 0) {
        curLeth += scoreLethality(getStatsAtLv(b, ow.lv), season);
        if (b.flag === 0) spentChests += Math.ceil((copiesToReachLevel(ow.lv) * 100) / fpc[b.rarity]);
      }
      if (countsInStageMax(b, season)) {
        var mL = scoreLethality(getStatsAtLv(b, b.maxLv), season);
        maxStageLeth += mL;
        if (b.flag === 0) {
          var mCh = Math.ceil((copiesToReachLevel(b.maxLv) * 100) / fpc[b.rarity]);
          cands.push({ leth: mL, ch: mCh, ratio: (mCh > 0 ? mL / mCh : 0) });
        }
      }
    }

    var sets = evalJoinedSets(false);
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

  function computeStageBuckets(season) {
    var p = getActiveProf(), list = state.BUILDINGS, cur = {}, max = {}, i, k;
    for (i = 0; i < STAT_BUCKETS.length; i++) { cur[STAT_BUCKETS[i]] = 0; max[STAT_BUCKETS[i]] = 0; }
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0 };
      if (ow.lv > 0) {
        var cM = getStatsAtLv(b, ow.lv);
        for (k in cM) if (cM.hasOwnProperty(k)) cur[getStatBucketKey(k)] += Math.abs(cM[k]);
      }
      if (countsInStageMax(b, season)) {
        var mM = getStatsAtLv(b, b.maxLv);
        for (k in mM) if (mM.hasOwnProperty(k)) max[getStatBucketKey(k)] += Math.abs(mM[k]);
      }
    }
    return { cur: cur, max: max };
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

  function solveInteractiveSliders(sliderTargets) {
    var p = getActiveProf(), season = getEffectiveSeason(), pr = getEffectivePricing();
    var bkts = computeStageBuckets(season), list = state.BUILDINGS, simLv = {}, i, k;
    for (i = 0; i < list.length; i++) simLv[list[i].id] = (p.owned[list[i].id] && p.owned[list[i].id].lv) || 0;
    var simCur = cloneObj(bkts.cur);

    for (var pass = 0; pass < 180; pass++) {
      var needB = null;
      for (i = 0; i < STAT_BUCKETS.length; i++) {
        k = STAT_BUCKETS[i];
        if (simCur[k] + 0.01 < ((sliderTargets[k] || 0) / 100) * bkts.max[k]) { needB = k; break; }
      }
      if (!needB) break;
      var bestB = null, bestR = -1;
      for (i = 0; i < list.length; i++) {
        var b = list[i];
        if (!isPurchasable(b, season) || b.flag !== 0 || simLv[b.id] >= b.maxLv) continue;
        var nxt = Math.min(b.maxLv, simLv[b.id] + 5), dM = getStatDelta(b, simLv[b.id], nxt), gain = 0;
        for (k in dM) if (dM.hasOwnProperty(k) && getStatBucketKey(k) === needB) gain += Math.abs(dM[k]);
        if (gain <= 0) continue;
        var cCost = Math.max(1, copiesToReachLevel(nxt) - copiesToReachLevel(simLv[b.id]));
        if (gain / cCost > bestR) { bestR = gain / cCost; bestB = b; }
      }
      if (!bestB) break;
      var nL = Math.min(bestB.maxLv, simLv[bestB.id] + 5), dl = getStatDelta(bestB, simLv[bestB.id], nL);
      for (k in dl) if (dl.hasOwnProperty(k)) simCur[getStatBucketKey(k)] += Math.abs(dl[k]);
      simLv[bestB.id] = nL;
    }

    var targets = {}, totCop = 0, totF = 0, poolCh = {}, fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var remRw = cloneObj(p.rwChests);
    for (i = 0; i < list.length; i++) {
      var b2 = list[i], ow = p.owned[b2.id] || { lv: 0, spare: 0, frags: 0 };
      if (simLv[b2.id] > ow.lv) {
        targets[b2.id] = simLv[b2.id];
        var cop = copiesToReachLevel(simLv[b2.id]) - copiesToReachLevel(ow.lv);
        totCop += cop;
        var nf = Math.max(0, cop * fpb - (ow.spare * fpb + ow.frags));
        nf = consumeRewardChestsForBldg(b2, nf, remRw, pr.rewardChests, null);
        totF += nf;
        poolCh[b2.gen] = (poolCh[b2.gen] || 0) + Math.ceil(nf / fpc[b2.rarity]);
      }
    }

    var totB = 0, totC = 0;
    for (var pk in poolCh) {
      if (poolCh.hasOwnProperty(pk)) {
        var res = calcTieredPoolCost(pk, Math.max(0, poolCh[pk] - (p.chests[pk] || 0)), pr);
        totB += res.packs; totC += res.cost;
      }
    }
    return { targets: targets, totCop: totCop, totF: totF, totB: totB, totC: totC };
  }

  function buildRoiTierPlan(usdBudget, goalObj, poolScope) {
    var p = getActiveProf(), season = getEffectiveSeason(), pr = getEffectivePricing();
    var usdRate = pr.usdPerUnit || 0.01, fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100;
    var simCh = cloneObj(p.chests), simRw = cloneObj(p.rwChests);
    var list = state.BUILDINGS, cands = [], i;

    for (i = 0; i < list.length; i++) {
      var b = list[i];
      if (!isPurchasable(b, season) || b.flag !== 0) continue;
      if (poolScope === "STD_G4" && isG567Pool(b.gen)) continue;
      if (poolScope === "G5_G7" && !isG567Pool(b.gen)) continue;
      var ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      if (ow.lv >= b.maxLv) continue;
      var nxt = Math.min(b.maxLv, ow.lv + 5);
      var dMap = getStatDelta(b, ow.lv, nxt);
      var gain = scoreObjectiveDelta(dMap, goalObj || "pvp_lethality", season);
      if (gain <= 0) continue;
      var nf = Math.max(0, (copiesToReachLevel(nxt) - copiesToReachLevel(ow.lv)) * fpb - (ow.spare * fpb + ow.frags));
      var t0 = pr.tiers[0];
      var pSz = Math.max(1, isG567Pool(b.gen) ? t0.g56Chests : t0.stdChests);
      var estUsd = Math.max(0.05, (Math.ceil(nf / fpc[b.rarity]) / pSz) * t0.cost * usdRate);
      cands.push({ b: b, nxt: nxt, gain: gain, leth: scoreLethality(dMap, season), nf: nf, ratio: gain / estUsd });
    }
    cands.sort(function (a, z) { return z.ratio - a.ratio; });

    var spent = 0, lethGain = 0, picks = [], targets = {};
    for (i = 0; i < cands.length; i++) {
      var c = cands[i], b2 = c.b;
      var testRw = cloneObj(simRw);
      var nf2 = consumeRewardChestsForBldg(b2, c.nf, testRw, pr.rewardChests, null);
      var chNeed = Math.ceil(nf2 / fpc[b2.rarity]), have = simCh[b2.gen] || 0;
      var res = calcTieredPoolCost(b2.gen, Math.max(0, chNeed - have), pr);
      var stepUsd = (pr.mode === "keys") ? 0 : (res.cost * usdRate);
      if (spent + stepUsd <= usdBudget + 0.01) {
        simRw = testRw;
        simCh[b2.gen] = (have + res.chestsBought) - chNeed;
        spent += stepUsd; lethGain += c.leth; targets[b2.id] = c.nxt;
        picks.push(b2.name + " \u2192 Lv." + c.nxt);
        if (picks.length >= 5) break;
      }
    }
    return { usd: usdBudget, spentUsd: spent, lethGain: lethGain, targets: targets, summary: picks.join(", ") };
  }

  // --------------------------------------------------------------------------
  // 9. CLOUDFLARE R2 SYNC (PULL, PUSH PROFILE, PUSH GLOBAL, DELETE ACCOUNT)
  // --------------------------------------------------------------------------
  function r2Request(opts, cb) {
    if (!navigator.onLine) {
      if (cb) cb(false, "Offline — skipped R2 request.");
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

  // --------------------------------------------------------------------------
  // 10. EXPORT PUBLIC ENGINE API
  // --------------------------------------------------------------------------
  window.SKYLOFT_ENGINE = {
    version: "2026.12.14-e1",
    sha256Es5: sha256Es5,
    isMasterKey: isMasterKey,
    ALL_POOLS: ALL_POOLS,
    ALL_RARS: ALL_RARS,
    POOL_SHORT: POOL_SHORT,
    POOL_CHEST_LBL: POOL_CHEST_LBL,
    RW_KEYS: RW_KEYS,
    RW_CHEST_LBL: RW_CHEST_LBL,
    RAR_SHORT: RAR_SHORT,
    STAGE_POOLS: STAGE_POOLS,
    STAT_BUCKETS: STAT_BUCKETS,
    state: state,
    cloneObj: cloneObj,
    esc: esc,
    fmtNum: fmtNum,
    ensureSlash: ensureSlash,
    isG567Pool: isG567Pool,
    getDefaultPricing: getDefaultPricing,
    createBlankProfile: createBlankProfile,
    getDataPack: getDataPack,
    getActiveProf: getActiveProf,
    getEffectivePricing: getEffectivePricing,
    findBldg: findBldg,
    rebuildBuildings: rebuildBuildings,
    loadFromDisk: loadFromDisk,
    persistDiskNow: persistDiskNow,
    queueSave: queueSave,
    copiesToReachLevel: copiesToReachLevel,
    fmtStatVal: fmtStatVal,
    fmtStepVal: fmtStepVal,
    getPrimaryScalingText: getPrimaryScalingText,
    getStatsAtLv: getStatsAtLv,
    getStatDelta: getStatDelta,
    statChipsHtml: statChipsHtml,
    getLowestValidSeasonForOwned: getLowestValidSeasonForOwned,
    getEffectiveSeason: getEffectiveSeason,
    isOverrideEnabled: isOverrideEnabled,
    toggleSingleOverride: toggleSingleOverride,
    isPurchasable: isPurchasable,
    countsInStageMax: countsInStageMax,
    scoreLethality: scoreLethality,
    scoreObjectiveDelta: scoreObjectiveDelta,
    evalJoinedSets: evalJoinedSets,
    consumeRewardChestsForBldg: consumeRewardChestsForBldg,
    calcTieredPoolCost: calcTieredPoolCost,
    computePlan: computePlan,
    computeDualGrading: computeDualGrading,
    getStatBucketKey: getStatBucketKey,
    computeStageBuckets: computeStageBuckets,
    letterGrade: letterGrade,
    solveInteractiveSliders: solveInteractiveSliders,
    buildRoiTierPlan: buildRoiTierPlan,
    r2Request: r2Request
  };
})();