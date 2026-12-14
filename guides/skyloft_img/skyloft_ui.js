// ============================================================================
// SKYLOFT GARDEN MODULAR UI CONTROLLER (skyloft_img/skyloft_ui.js)
// Pure ES5 — Android 5.1 WebView & Offline file:// Optimized
//
// OVERRIDE / SINGLE-FILE DESIGN:
// - Loaded from skyloft_img/skyloft_ui.js (Local -> GitHub -> R2).
// - Uses window.SKYLOFT_ENGINE (skyloft_engine.js) and window.SKYLOFT_DATA.
// - Exposes window.SKYLOFT_UI and binds global event handlers for the HTML shell.
// ============================================================================
(function () {
  var E = null; // Bound to window.SKYLOFT_ENGINE on init()

  // --------------------------------------------------------------------------
  // 1. UI RUNTIME STATE
  // --------------------------------------------------------------------------
  var activeTab = "status";
  var chestTrayOpen = true;
  var customTier1Usd = 0;
  var interactiveSlidersOn = false;
  var sliderTargets = {};
  var interactivePlanTargets = {};
  var selectedGalId = "";
  var graphMetric = "pct"; // "pct" | "eff" | "leth" | "spent"
  var lastRoiPlans = [];
  var collapsedGroups = {};
  var holdTimer = null;
  var holdFired = false;
  var npCtx = null;
  var npBuf = "0";
  var lastOrientation = null;

  var filterState = {
    st:  { pools: { Standard:1, G1:1, G2:1, G3:1, G4:1, G5:1, G6:1, G7:1, Event:1 }, rars: { Gold:1, Purple:1, Blue:1 } },
    pl:  { pools: { Standard:1, G1:1, G2:1, G3:1, G4:1, G5:1, G6:1, G7:1, Event:1 }, rars: { Gold:1, Purple:1, Blue:1 } },
    gal: { pools: { Standard:1, G1:1, G2:1, G3:1, G4:1, G5:1, G6:1, G7:1, Event:1 }, rars: { Gold:1, Purple:1, Blue:1 } }
  };

  function $(id) { return document.getElementById(id); }
  function isPortraitMode() { return window.innerWidth < 760 || window.innerHeight > window.innerWidth; }

  function toast(msg) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.style.display = "block";
    clearTimeout(window._skyloftToastT);
    window._skyloftToastT = setTimeout(function () { t.style.display = "none"; }, 2400);
  }

  function openModal(id) { var el = $(id); if (el) el.style.display = "block"; }
  function closeModal(id) { var el = $(id); if (el) el.style.display = "none"; }

  function openLeftDrawer() {
    var bd = $("backdrop"), dl = $("drawer-left");
    if (bd) bd.style.display = "block";
    if (dl) dl.style.display = "block";
  }
  function openRoiDrawer() {
    renderRoiDrawer();
    var bd = $("backdrop"), dr = $("drawer-right");
    if (bd) bd.style.display = "block";
    if (dr) dr.style.display = "block";
  }
  function closeAllDrawers() {
    var ids = ["backdrop", "drawer-left", "drawer-right", "drawer-music"], i;
    for (i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) el.style.display = "none";
    }
  }

  // --------------------------------------------------------------------------
  // 2. TOUCH HOLD (WITH DOUBLE-FIRE GUARD) & TOUCH NUMPAD
  // --------------------------------------------------------------------------
  function startHold(fn, ms) {
    cancelHold();
    holdFired = false;
    holdTimer = setTimeout(function () {
      holdTimer = null;
      holdFired = true;
      fn();
    }, ms || 600);
  }
  function cancelHold() {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
  }

  function openNumpad(kind, id, maxVal, subField) {
    var p = E.getActiveProf(), cur = 0, minVal = 0, title = "Enter Value";
    if (kind === "ch") {
      cur = (p.chests && p.chests[id]) || 0;
      title = E.POOL_CHEST_LBL[id] || (id + " Chests");
    } else if (kind === "rw") {
      cur = (p.rwChests && p.rwChests[id]) || 0;
      title = E.RW_CHEST_LBL[id] || id;
    } else if (kind === "own") {
      var b = E.findBldg(id), ow = p.owned[id] || { lv: 0, spare: 0, frags: 0 };
      cur = ow[subField] || 0;
      title = (b ? b.name : id) + " (" + subField + ")";
    } else if (kind === "dest") {
      var b2 = E.findBldg(id), ow2 = p.owned[id] || { lv: 0 };
      minVal = ow2.lv || 0;
      cur = Math.max(minVal, p.targets[id] || 0);
      title = (b2 ? b2.name : id) + " (Dest Lv)";
    }
    npCtx = { kind: kind, id: id, max: maxVal || 999999, min: minVal, sub: subField || "" };
    npBuf = String(cur);
    $("np-title").textContent = title;
    $("np-display").textContent = npBuf;
    openModal("numpad-modal");
  }
  function npDigit(d) {
    npBuf = (npBuf === "0") ? String(d) : (npBuf + String(d));
    var v = parseInt(npBuf, 10) || 0;
    if (npCtx && v > npCtx.max) npBuf = String(npCtx.max);
    $("np-display").textContent = npBuf;
  }
  function npAdd(n) {
    var v = (parseInt(npBuf, 10) || 0) + n;
    if (npCtx) v = Math.min(npCtx.max, Math.max(npCtx.min, v));
    npBuf = String(v);
    $("np-display").textContent = npBuf;
  }
  function npClear() {
    npBuf = String((npCtx && npCtx.min) || 0);
    $("np-display").textContent = npBuf;
  }
  function npBack() {
    npBuf = npBuf.length > 1 ? npBuf.substring(0, npBuf.length - 1) : "0";
    $("np-display").textContent = npBuf;
  }
  function npMax() {
    if (!npCtx) return;
    npBuf = String(npCtx.max);
    $("np-display").textContent = npBuf;
  }
  function closeNumpad(commit) {
    closeModal("numpad-modal");
    if (!commit || !npCtx) { npCtx = null; return; }
    var v = Math.max(npCtx.min, Math.min(npCtx.max, parseInt(npBuf, 10) || 0));
    var p = E.getActiveProf();
    if (npCtx.kind === "ch") {
      p.chests[npCtx.id] = v;
      var el = $("btn-ch-" + npCtx.id);
      if (el) el.textContent = E.fmtNum(v);
    } else if (npCtx.kind === "rw") {
      p.rwChests[npCtx.id] = v;
      var rel = $("btn-rw-" + npCtx.id);
      if (rel) rel.textContent = E.fmtNum(v);
    } else if (npCtx.kind === "own") {
      if (!p.owned[npCtx.id]) p.owned[npCtx.id] = { lv: 0, spare: 0, frags: 0 };
      p.owned[npCtx.id][npCtx.sub] = v;
      if (npCtx.sub === "lv" && (p.targets[npCtx.id] || 0) < v) p.targets[npCtx.id] = v;
    } else if (npCtx.kind === "dest") {
      p.targets[npCtx.id] = v;
    }
    npCtx = null;
    E.queueSave();
    renderActiveTab();
  }

  // --------------------------------------------------------------------------
  // 3. THEMES, AMBIENT FX, ADMIN UI & STARTUP / WELCOME MODAL
  // --------------------------------------------------------------------------
  function applyTheme(t) {
    t = t || "default";
    E.state.storeData.theme = t;
    var cls = document.body.className.replace(/\btheme-[a-z0-9_-]+\b/g, "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    document.body.className = (t === "default") ? cls : (cls + " theme-" + t);
    var s1 = $("theme-sel"), s2 = $("su-theme");
    if (s1) s1.value = t;
    if (s2) s2.value = t;
    E.queueSave();
  }

  function applyAmbientFx() {
    var on = E.state.storeData.ambientFx !== false;
    var cls = document.body.className.replace(/\bfx-off\b/g, "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    document.body.className = on ? cls : (cls + " fx-off");
    var chk = $("cfg-ambient-fx");
    if (chk) chk.checked = on;
  }
  function toggleAmbientFx(on) {
    E.state.storeData.ambientFx = !!on;
    applyAmbientFx();
    E.queueSave();
  }

  function updateAdminUI() {
    var adm = !!E.state.adminActive, gst = !!E.state.isGuestMode;
    var cls = document.body.className.replace(/\badmin-mode\b/g, "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    document.body.className = adm ? (cls + " admin-mode") : cls;
    var hm = $("hdr-mode");
    if (hm) {
      if (gst) { hm.textContent = "Guest"; hm.className = "pill pill-mode is-guest"; }
      else if (adm) { hm.textContent = "Admin"; hm.className = "pill pill-mode is-admin"; }
      else { hm.textContent = "Lord"; hm.className = "pill pill-mode"; }
    }
    var aBtn = $("dsb-admin"), rBtn = $("dsb-r2"), eBtn = $("btn-exit-admin");
    if (aBtn) aBtn.style.display = adm ? "inline-block" : "none";
    if (rBtn) rBtn.style.display = adm ? "inline-block" : "none";
    if (eBtn) eBtn.style.display = adm ? "block" : "none";
    if (!adm && aBtn && (aBtn.className.indexOf("active") !== -1 || (rBtn && rBtn.className.indexOf("active") !== -1))) {
      switchDSub("prof");
    }
  }

  function unlockAdminKey() {
    var inp = $("master-key-in");
    if (!inp || !E.isMasterKey(inp.value)) { toast("Invalid Master Key."); return; }
    E.state.adminActive = true;
    inp.value = "";
    updateAdminUI();
    toast("Admin & Cloud/R2 Tabs Unlocked!");
  }
  function unlockAdminFromStartup() {
    var inp = $("su-admin-key");
    if (!inp || !E.isMasterKey(inp.value)) { toast("Invalid Master Key."); return; }
    E.state.adminActive = true;
    inp.value = "";
    updateAdminUI();
    toast("Admin Mode Verified!");
  }
  function exitAdminMode() {
    E.state.adminActive = false;
    updateAdminUI();
    toast("Exited Admin Mode.");
  }

  function onStartupModeChange() {
    var m = $("su-mode").value;
    $("su-guest-warn").style.display = (m === "guest") ? "block" : "none";
    $("su-acct-box").style.display = (m === "guest") ? "none" : "block";
  }
  function toggleStartupAdv() {
    var b = $("su-adv-box");
    b.style.display = (b.style.display === "none" || !b.style.display) ? "block" : "none";
  }
  function onCastleLevelChange() {
    var lv = parseInt($("su-castle").value, 10) || 0;
    if (!lv) return;
    var s = "EARLY";
    if (lv >= 45) s = "ENDGAME";
    else if (lv >= 35) s = "LATE";
    else if (lv >= 25) s = "MID";
    $("su-season").value = s;
  }
  function findProfileIdByName(name) {
    var target = String(name || "").replace(/^\s+|\s+$/g, "").toLowerCase();
    var profs = E.state.storeData.profiles, ks = Object.keys(profs), i;
    for (i = 0; i < ks.length; i++) {
      if (String(profs[ks[i]].name || "").toLowerCase() === target) return ks[i];
    }
    return "";
  }
  function refreshStartupSavedDropdown() {
    var sel = $("su-saved-sel");
    if (!sel) return;
    var sd = E.state.storeData, ks = Object.keys(sd.profiles);
    var h = '<option value="">-- Create New Account --</option>', i;
    for (i = 0; i < ks.length; i++) {
      var p = sd.profiles[ks[i]], rem = sd.remembered && sd.remembered[ks[i]];
      h += '<option value="' + ks[i] + '"' + (ks[i] === sd.activeProf ? ' selected' : '') + '>' +
        E.esc(p.name) + (rem && rem.pw ? ' (Saved Pass)' : '') + '</option>';
    }
    sel.innerHTML = h;
    onSavedAcctSelect(sel.value);
  }
  function onSavedAcctSelect(pid) {
    var uEl = $("su-user"), pEl = $("su-pass"), hEl = $("su-user-hint");
    var sd = E.state.storeData;
    if (!pid || !sd.profiles[pid]) {
      uEl.value = ""; pEl.value = ""; hEl.textContent = "Enter a new unique Lord name.";
      return;
    }
    var p = sd.profiles[pid], rem = sd.remembered && sd.remembered[pid];
    var pr = (p.overrides && p.overrides.pricing) || sd.globalOverrides.pricing || E.getDefaultPricing();
    uEl.value = p.name || "";
    pEl.value = (rem && rem.pw) ? rem.pw : "";
    $("su-rem-me").checked = !rem || rem.me !== false;
    $("su-rem-pass").checked = !!(rem && rem.pw);
    $("su-season").value = p.season || "ENDGAME";
    $("su-flex").checked = !!p.flexMode;
    $("su-scheme").value = pr.mode || "bundle";
    $("su-curr").value = pr.curr || "Diamonds";
    $("su-budget").value = p.knownSpent || 0;
    hEl.textContent = "Existing account selected.";
  }
  function checkStartupUsername() {
    var selPid = $("su-saved-sel").value;
    var nm = $("su-user").value.replace(/^\s+|\s+$/g, "");
    var hEl = $("su-user-hint");
    if (!nm) { hEl.textContent = ""; return; }
    var exId = findProfileIdByName(nm);
    if (exId && exId !== selPid) {
      var n = 2;
      while (findProfileIdByName(nm + "_" + n)) n++;
      hEl.textContent = "Name already taken! Select it above or try '" + nm + "_" + n + "'";
    } else {
      hEl.textContent = exId ? "Loading existing profile." : "Available new username.";
    }
  }
  function deleteAccountFromStartup() {
    var mode = $("su-mode").value;
    var pid = $("su-saved-sel").value;
    var pw = $("su-del-pass").value;
    var sd = E.state.storeData;
    if (!pid || !sd.profiles[pid]) { toast("Select a saved account first."); return; }
    var p = sd.profiles[pid];
    if (p.passHash && !E.state.adminActive && !E.isMasterKey(pw) && E.sha256Es5(pw) !== p.passHash) {
      toast("Incorrect password for account deletion.");
      return;
    }
    if (mode === "cloud") {
      E.r2Request({ action: "delete", username: p.name, password: pw || "override" }, function (ok, msg) {
        toast(ok ? "Cloud account deleted from R2." : "Cloud delete: " + msg);
      });
    }
    if (Object.keys(sd.profiles).length <= 1) {
      sd.profiles[pid] = E.createBlankProfile("Default Lord");
    } else {
      delete sd.profiles[pid];
      if (sd.remembered) delete sd.remembered[pid];
      sd.activeProf = Object.keys(sd.profiles)[0];
    }
    $("su-del-pass").value = "";
    E.persistDiskNow();
    refreshStartupSavedDropdown();
    toast("Account removed.");
  }
  function completeStartup() {
    var mode = $("su-mode").value;
    var season = $("su-season").value || "ENDGAME";
    var flex = $("su-flex").checked;
    var scheme = $("su-scheme").value || "bundle";
    var curr = $("su-curr").value || "Diamonds";
    var budget = Math.max(0, parseFloat($("su-budget").value) || 0);
    var sd = E.state.storeData;

    if (mode === "guest") {
      E.state.isGuestMode = true;
      var gp = E.createBlankProfile("Guest Lord");
      gp.season = season; gp.flexMode = flex; gp.knownSpent = budget;
      gp.overrides.pricing = E.getDefaultPricing();
      gp.overrides.pricing.mode = scheme; gp.overrides.pricing.curr = curr;
      sd.profiles["__guest"] = gp;
      sd.activeProf = "__guest";
    } else {
      E.state.isGuestMode = false;
      var selPid = $("su-saved-sel").value;
      var nm = $("su-user").value.replace(/^\s+|\s+$/g, "");
      var pw = $("su-pass").value;
      var remMe = $("su-rem-me").checked;
      var remPass = $("su-rem-pass").checked;
      var pid = selPid;

      if (!selPid) {
        if (!nm) { toast("Enter a username or select a saved account."); return; }
        var dupId = findProfileIdByName(nm);
        if (dupId) {
          var n = 2;
          while (findProfileIdByName(nm + "_" + n)) n++;
          toast("Username exists! Pick it in Saved Accounts or try '" + nm + "_" + n + "'.");
          return;
        }
        pid = "p_" + (new Date().getTime());
        sd.profiles[pid] = E.createBlankProfile(nm);
        if (pw) sd.profiles[pid].passHash = E.sha256Es5(pw);
      } else if (nm && sd.profiles[selPid] && sd.profiles[selPid].name !== nm) {
        var ex2 = findProfileIdByName(nm);
        if (ex2 && ex2 !== selPid) {
          toast("Another account already uses '" + nm + "'.");
          return;
        }
        sd.profiles[selPid].name = nm;
      }

      if (!pid || !sd.profiles[pid]) pid = sd.activeProf;
      var prof = sd.profiles[pid];
      if (E.isMasterKey(pw)) E.state.adminActive = true;
      if (prof.passHash && !E.state.adminActive && !E.isMasterKey(pw) && E.sha256Es5(pw) !== prof.passHash) {
        toast("Incorrect password for '" + prof.name + "'.");
        return;
      }
      prof.season = season; prof.flexMode = flex; prof.knownSpent = budget;
      if (!prof.overrides) prof.overrides = { pricing: null, edits: {}, customBuildings: [] };
      var pr = prof.overrides.pricing || E.cloneObj(sd.globalOverrides.pricing || E.getDefaultPricing());
      pr.mode = scheme; pr.curr = curr;
      prof.overrides.pricing = pr;

      sd.activeProf = pid;
      if (remMe) sd.remembered[pid] = { me: true, pw: remPass ? pw : "" };
      else delete sd.remembered[pid];

      if (mode === "cloud" && nm && pw) {
        $("r2-user").value = nm;
        $("r2-pass").value = pw;
        r2Sync("pull", "profile");
      }
      E.persistDiskNow();
    }

    closeModal("startup-modal");
    updateAdminUI();
    loadActiveProfileToUI();
    renderActiveTab();
    toast("Welcome, " + E.getActiveProf().name + "!");
  }

  // --------------------------------------------------------------------------
  // 4. SHARED RENDER HELPERS (LOCAL -> GITHUB -> R2 IMAGE FALLBACK, CHIPS)
  // --------------------------------------------------------------------------
  function buildImgTag(b) {
    var ic = E.state.storeData.imgCfg;
    var loc = E.ensureSlash(ic.local || "skyloft_img/") + b.imgFile;
    var gh = ic.gh ? (E.ensureSlash(ic.gh) + b.imgFile) : "";
    var r2 = ic.r2 ? (E.ensureSlash(ic.r2) + b.imgFile) : "";
    var code = (b.flag === 2) ? "U7" : (E.POOL_SHORT[b.gen] || "S");
    return '<img src="' + E.esc(loc) + '" data-gh="' + E.esc(gh) + '" data-r2="' + E.esc(r2) +
      '" data-code="' + code + '" data-step="0" onerror="imgErr(this)" alt="' + E.esc(b.name) + '">';
  }

  function imgErr(el) {
    var ic = E.state.storeData.imgCfg;
    var off = !navigator.onLine || !!ic.offlineOnly;
    var s = parseInt(el.getAttribute("data-step"), 10) || 0;
    if (!off && s === 0 && el.getAttribute("data-gh")) {
      el.setAttribute("data-step", "1"); el.src = el.getAttribute("data-gh");
    } else if (!off && s <= 1 && el.getAttribute("data-r2")) {
      el.setAttribute("data-step", "2"); el.src = el.getAttribute("data-r2");
    } else {
      el.onerror = null;
      if (el.parentNode) {
        var sp = document.createElement("span");
        sp.className = "thumb-fb";
        sp.textContent = el.getAttribute("data-code") || "S";
        el.parentNode.replaceChild(sp, el);
      }
    }
  }

  function poolBadgeHtml(b) {
    var on = E.isOverrideEnabled(b.id);
    if (b.flag === 1) {
      return '<span class="bx bx-E' + (on ? ' evt-on' : '') + '" title="Hold 0.6s to toggle Event" ' +
        'onmousedown="startHold(function(){toggleOverrideUI(\'' + b.id + '\')},600)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
        'ontouchstart="startHold(function(){toggleOverrideUI(\'' + b.id + '\')},600)" ontouchend="cancelHold()">E</span>';
    }
    if (b.flag === 2) {
      return '<span class="bx bx-U7' + (on ? ' evt-on' : '') + '" title="Unreleased G7 — Hold 0.6s to override" ' +
        'onmousedown="startHold(function(){toggleOverrideUI(\'' + b.id + '\')},600)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
        'ontouchstart="startHold(function(){toggleOverrideUI(\'' + b.id + '\')},600)" ontouchend="cancelHold()">U7</span>';
    }
    var c = E.POOL_SHORT[b.gen] || "S";
    return '<span class="bx bx-' + c + '">' + c + '</span>';
  }
  function rarBadgeHtml(r) { var c = E.RAR_SHORT[r] || "G"; return '<span class="bx bx-' + c + '">' + c + '</span>'; }
  function holdNameHtml(b) {
    var p = E.getActiveProf(), hasN = !!(p && p.bldgNotes && p.bldgNotes[b.id]);
    return '<span class="hold-name" title="Hold 1.5s for Note / Admin Edit" ' +
      'onmousedown="startHold(function(){onNameHold(\'' + b.id + '\')},1500)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
      'ontouchstart="startHold(function(){onNameHold(\'' + b.id + '\')},1500)" ontouchend="cancelHold()">' +
      '<strong>' + E.esc(b.name) + '</strong>' + (hasN ? '<span class="note-dot">N</span>' : '') + '</span>';
  }
  function toggleOverrideUI(id) {
    var on = E.toggleSingleOverride(id);
    var b = E.findBldg(id);
    renderActiveTab();
    toast((on ? "Enabled " : "Disabled ") + (b ? b.name : id));
  }
  function onNameHold(id) { if (E.state.adminActive) openAdminStatModal(id); else openNoteModal(id); }

  function openMsOverlay(id) {
    var b = E.findBldg(id), p = E.getActiveProf();
    if (!b) return;
    var curLv = (p.owned[id] && p.owned[id].lv) || 0, h = "", i;
    h += '<div class="info-box" style="margin-bottom:6px;"><strong>Primary Scaling:</strong><br>' +
      E.esc(E.getPrimaryScalingText(b, false)) + '</div>';
    for (i = 0; i < b.milestones.length; i++) {
      var m = b.milestones[i], unl = curLv >= m.lv;
      h += '<div style="padding:5px 0; border-bottom:1px solid #153258; color:' + (unl ? '#34d399' : '#94a3b8') + ';">' +
        (unl ? '&#10004; ' : '&#128274; ') + '<strong>Lv.' + m.lv + ':</strong> ' + E.esc(m.stat) + ' ' + E.fmtStatVal(m.stat, m.val) + '</div>';
    }
    $("mso-title").textContent = b.name + " Scaling & Milestones";
    $("mso-list").innerHTML = h;
    openModal("ms-overlay-modal");
  }

  function renderFilterChips(sc) {
    var pEl = $(sc + "-pool-chips"), rEl = $(sc + "-rar-chips");
    if (!pEl || !rEl) return;
    var fs = filterState[sc], i, k, c;
    var ph = '<span class="chip-lbl">Pool:</span><span class="tgl-chip chip-all" onclick="toggleAllChips(\'' + sc + '\',\'pools\')">ALL</span>';
    for (i = 0; i < E.ALL_POOLS.length; i++) {
      k = E.ALL_POOLS[i]; c = E.POOL_SHORT[k];
      ph += '<span class="tgl-chip bx-' + c + (fs.pools[k] ? ' on' : '') + '" onclick="toggleChip(\'' + sc + '\',\'pools\',\'' + k + '\')">' + c + '</span>';
    }
    pEl.innerHTML = ph;
    var rh = '<span class="chip-lbl">Tier:</span><span class="tgl-chip chip-all" onclick="toggleAllChips(\'' + sc + '\',\'rars\')">ALL</span>';
    for (i = 0; i < E.ALL_RARS.length; i++) {
      k = E.ALL_RARS[i]; c = E.RAR_SHORT[k];
      rh += '<span class="tgl-chip bx-' + c + (fs.rars[k] ? ' on' : '') + '" onclick="toggleChip(\'' + sc + '\',\'rars\',\'' + k + '\')">' + c + '</span>';
    }
    rEl.innerHTML = rh;
  }
  function toggleChip(sc, kind, key) {
    filterState[sc][kind][key] = filterState[sc][kind][key] ? 0 : 1;
    renderFilterChips(sc); renderActiveTab();
  }
  function toggleAllChips(sc, kind) {
    var obj = filterState[sc][kind], allOn = true, k;
    for (k in obj) if (obj.hasOwnProperty(k) && !obj[k]) { allOn = false; break; }
    for (k in obj) if (obj.hasOwnProperty(k)) obj[k] = allOn ? 0 : 1;
    renderFilterChips(sc); renderActiveTab();
  }
  function matchesSearch(b, q) {
    if (!q) return true;
    var hay = (b.name + " " + b.gen + " " + b.rarity + " " + b.baseStat).toLowerCase(), i;
    for (i = 0; i < b.milestones.length; i++) hay += " lv" + b.milestones[i].lv + " " + b.milestones[i].stat.toLowerCase();
    return hay.indexOf(q.toLowerCase()) !== -1;
  }
  function toggleGrp(gk) { collapsedGroups[gk] = !collapsedGroups[gk]; renderActiveTab(); }
  function toggleChestTray() {
    chestTrayOpen = !chestTrayOpen;
    $("bag-chests-tray").style.display = chestTrayOpen ? "block" : "none";
    $("btn-toggle-chests").innerHTML = chestTrayOpen ? "Chests &#9650;" : "Chests &#9660;";
  }

  // --------------------------------------------------------------------------
  // 5. TAB 1 (STATUS) & TAB 2 (PLANNER) — SINGLE-ORIENTATION RENDERERS
  // --------------------------------------------------------------------------
  function renderStatus() {
    var p = E.getActiveProf(), season = E.getEffectiveSeason(), gr = E.computeDualGrading(season);
    var setHtml = gr.sets.active.length ? "<div style='margin-top:3px;color:#f472b6;'><strong>Active Sets:</strong> " + gr.sets.active.join(" &bull; ") + "</div>" : "";
    $("status-dual-grade").innerHTML =
      "<strong>Stage (" + season + ") Completion:</strong> <span style='color:#34d399;font-weight:800;'>" + gr.stagePct.toFixed(1) + "%</span> (" + gr.curLeth.toFixed(1) + " / " + gr.maxStageLeth.toFixed(0) + " Leth)" +
      " &nbsp;|&nbsp; <strong>Choice Efficiency:</strong> <span style='color:#38bdf8;font-weight:800;'>" + gr.choiceEff.toFixed(1) + "%</span>" + setHtml;

    var q = $("st-search").value, sortBy = $("st-sort").value;
    var onlyOw = $("st-only-owned").checked, hideMx = $("st-hide-maxed").checked;
    var fs = filterState.st, list = E.state.BUILDINGS, items = [], i;
    var gOrd = { Standard:1, G1:2, G2:3, G3:4, G4:5, G5:6, G6:7, G7:8, Event:9 }, rOrd = { Gold:1, Purple:2, Blue:3 };

    for (i = 0; i < list.length; i++) {
      var b = list[i], st = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      if (!fs.pools[b.gen] || !fs.rars[b.rarity] || !matchesSearch(b, q)) continue;
      if (onlyOw && st.lv === 0 && st.spare === 0 && st.frags === 0) continue;
      if (hideMx && st.lv >= b.maxLv) continue;
      var aM = E.getStatsAtLv(b, st.lv);
      var enterable = (b.flag === 2) ? true : E.isPurchasable(b, season);
      items.push({ b: b, st: st, enterable: enterable, pct: (b.maxLv ? st.lv / b.maxLv * 100 : 0), aM: aM, leth: E.scoreLethality(aM, season) });
    }
    items.sort(function (a, z) {
      if (sortBy === "gen") return (gOrd[a.b.gen] - gOrd[z.b.gen]) || (rOrd[a.b.rarity] - rOrd[z.b.rarity]);
      if (sortBy === "rarity") return (rOrd[a.b.rarity] - rOrd[z.b.rarity]) || (gOrd[a.b.gen] - gOrd[z.b.gen]);
      if (sortBy === "pct") return z.pct - a.pct;
      if (sortBy === "leth") return z.leth - a.leth;
      return a.b.name.localeCompare(z.b.name);
    });

    var port = isPortraitMode(), tblHtml = "", pHtml = "", lastG = "";
    $("st-landscape-wrap").style.display = port ? "none" : "block";
    $("st-portrait-list").style.display = port ? "block" : "none";

    for (i = 0; i < items.length; i++) {
      var it = items[i], b2 = it.b;
      if (sortBy === "gen" && b2.gen !== lastG) {
        lastG = b2.gen;
        var gk = "st_" + lastG, col = !!collapsedGroups[gk];
        var gLbl = (lastG === "Event") ? "Events" : ("Pool " + lastG);
        if (!port) tblHtml += '<tr class="grp-row" onclick="toggleGrp(\'' + gk + '\')"><td colspan="9">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</td></tr>';
        else pHtml += '<div class="p-grp-hdr" onclick="toggleGrp(\'' + gk + '\')">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</div>';
      }
      if (sortBy === "gen" && collapsedGroups["st_" + b2.gen]) continue;

      var off = !it.enterable, rCls = off ? "row-off" : (it.st.lv > 0 ? "row-active" : "");
      var msBtn = '<button type="button" class="ms-btn" onclick="openMsOverlay(\'' + b2.id + '\')">&#9660;' + b2.milestones.length + '</button>';
      var lvBtn = off ? '<span style="color:#64748b;font-size:0.64rem;">Hold E</span>' : '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + b2.id + '\',' + b2.maxLv + ',\'lv\')">Lv.' + it.st.lv + '</button>';
      var spBtn = '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + b2.id + '\',999,\'spare\')">' + it.st.spare + '</button>';
      var frBtn = '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + b2.id + '\',99999,\'frags\')">' + it.st.frags + '</button>';
      var scaleSub = E.esc(E.getPrimaryScalingText(b2, true));

      if (!port) {
        tblHtml += '<tr class="' + rCls + '"><td><div class="thumb-sm">' + buildImgTag(b2) + '</div></td>' +
          '<td>' + holdNameHtml(b2) + msBtn + '<div style="font-size:0.61rem;color:#94a3b8;">' + scaleSub + '</div></td>' +
          '<td>' + poolBadgeHtml(b2) + '</td><td>' + rarBadgeHtml(b2.rarity) + '</td><td>' + lvBtn + '</td>' +
          '<td class="num">' + spBtn + '</td><td class="num">' + frBtn + '</td><td class="num">' + it.pct.toFixed(0) + '%</td>' +
          '<td>' + (it.st.lv > 0 ? E.statChipsHtml(it.aM) : '<span style="color:#64748b;">Lv.0</span>') + '</td></tr>';
      } else {
        pHtml += '<div class="p-card ' + rCls + '"><div class="p-thumb">' + buildImgTag(b2) + '</div><div class="p-body">' +
          '<div class="p-line">' + holdNameHtml(b2) + ' ' + poolBadgeHtml(b2) + ' ' + rarBadgeHtml(b2.rarity) + msBtn + '</div>' +
          '<div class="p-line">Lv: ' + lvBtn + ' &nbsp;Sp: ' + spBtn + ' &nbsp;Fr: ' + frBtn + '</div>' +
          '<div class="p-line">' + (it.st.lv > 0 ? E.statChipsHtml(it.aM) : '<span style="color:#94a3b8;font-size:0.64rem;">' + scaleSub + '</span>') + '</div>' +
          '</div></div>';
      }
    }
    if (!port) $("st-tbody").innerHTML = tblHtml || '<tr><td colspan="9" style="text-align:center;padding:10px;">No matches.</td></tr>';
    else $("st-portrait-list").innerHTML = pHtml || '<div class="info-box">No matches.</div>';
  }

  function renderPlanner() {
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), season = E.getEffectiveSeason(), plan = E.computePlan();
    var currLbl = (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds");
    $("pl-kpis").innerHTML =
      '<div class="kpi-card"><div class="kpi-lbl">Copies</div><div class="kpi-val">' + E.fmtNum(plan.totCop) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-lbl">Bundles</div><div class="kpi-val">' + E.fmtNum(plan.totPacks) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-lbl">Cost</div><div class="kpi-val">' + E.fmtNum(plan.totCost) + ' ' + E.esc(currLbl) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-lbl">Lethality</div><div class="kpi-val">+' + Math.max(0, plan.destL - plan.curL).toFixed(1) + '</div></div>';

    var lines = [], rwStrs = [], rk, i;
    for (rk in plan.rwUsed) {
      if (plan.rwUsed.hasOwnProperty(rk) && plan.rwUsed[rk] > 0) {
        rwStrs.push(plan.rwUsed[rk] + "x " + (E.RW_CHEST_LBL[rk] || rk));
      }
    }
    if (rwStrs.length) lines.push("<span style='color:#7dd3fc;'><strong>Bag Choice Chests Used:</strong> " + rwStrs.join(", ") + "</span>");
    for (i = 0; i < E.ALL_POOLS.length; i++) {
      var po = plan.pools[E.ALL_POOLS[i]];
      if (po.chNeed > 0) {
        var brk = (po.breakdown && po.breakdown.length) ? (" [" + po.breakdown.join("+") + "]") : "";
        lines.push("<strong>" + E.POOL_SHORT[E.ALL_POOLS[i]] + ":</strong> " + E.fmtNum(po.chNeed) + " chests (" + po.packs + " packs" + brk + ", " + E.fmtNum(po.left) + " left)");
      }
    }
    if (plan.setsDest.active.length) lines.push("<span style='color:#f472b6;'>Sets: " + plan.setsDest.active.join(", ") + "</span>");
    $("pl-breakdown").innerHTML = lines.length ? lines.join(" &bull; ") : "Tap any Dest Lv button below to plan upgrades.";

    var q = $("pl-search").value, sortBy = $("pl-sort").value, fs = filterState.pl, list = E.state.BUILDINGS, rows = [];
    var gOrd = { Standard:1, G1:2, G2:3, G3:4, G4:5, G5:6, G6:7, G7:8, Event:9 }, rOrd = { Gold:1, Purple:2, Blue:3 };
    for (i = 0; i < list.length; i++) {
      var b = list[i];
      if (!fs.pools[b.gen] || !fs.rars[b.rarity] || !matchesSearch(b, q)) continue;
      var st = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 }, dest = Math.max(st.lv, p.targets[b.id] || 0);
      var buyOk = E.isPurchasable(b, season), pe = plan.perB[b.id] || { netF: 0, ch: 0 };
      var sCost = (pr.mode === "direct") ? ((pe.netF / (pr.fragsPerBldg || 100)) * (pr.directCost[b.rarity] || 0)) : (pe.ch * (plan.pools[b.gen].rate || 0.025));
      var dSt = (dest > st.lv) ? E.getStatDelta(b, st.lv, dest) : E.getStatDelta(b, st.lv, Math.min(b.maxLv, st.lv + 5));
      var leth = E.scoreLethality(dSt, season);
      rows.push({ b: b, st: st, dest: dest, upg: dest > st.lv, buyOk: buyOk, netF: pe.netF, ch: pe.ch, sCost: sCost, leth: leth, roi: (sCost > 0 ? leth / sCost : leth), dSt: dSt });
    }
    rows.sort(function (a, z) {
      if (sortBy === "gen") return (gOrd[a.b.gen] - gOrd[z.b.gen]) || (rOrd[a.b.rarity] - rOrd[z.b.rarity]);
      if (sortBy === "roi") return z.roi - a.roi;
      if (sortBy === "leth") return z.leth - a.leth;
      return z.sCost - a.sCost;
    });

    var port = isPortraitMode(), tblHtml = "", pHtml = "", lastG = "";
    $("pl-landscape-wrap").style.display = port ? "none" : "block";
    $("pl-portrait-list").style.display = port ? "block" : "none";

    for (i = 0; i < rows.length; i++) {
      var r = rows[i], b3 = r.b;
      if (sortBy === "gen" && b3.gen !== lastG) {
        lastG = b3.gen;
        var gk = "pl_" + lastG, col = !!collapsedGroups[gk], gLbl = (lastG === "Event") ? "Events" : ("Pool " + lastG);
        if (!port) tblHtml += '<tr class="grp-row" onclick="toggleGrp(\'' + gk + '\')"><td colspan="11">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</td></tr>';
        else pHtml += '<div class="p-grp-hdr" onclick="toggleGrp(\'' + gk + '\')">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</div>';
      }
      if (sortBy === "gen" && collapsedGroups["pl_" + b3.gen]) continue;

      var rCls = !r.buyOk ? "row-off" : (r.upg ? "row-active" : "");
      var msBtn = '<button type="button" class="ms-btn" onclick="openMsOverlay(\'' + b3.id + '\')">&#9660;' + b3.milestones.length + '</button>';
      var curPill = '<span class="cur-hold-pill" onmousedown="startHold(function(){openQuickEdit(\'' + b3.id + '\')},500)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ontouchstart="startHold(function(){openQuickEdit(\'' + b3.id + '\')},500)" ontouchend="cancelHold()">Lv.' + r.st.lv + '</span>';
      var destBtn = !r.buyOk ? '<span style="color:#64748b;font-size:0.64rem;">' + (b3.flag === 2 ? "Hold U7" : (b3.flag === 1 ? "Hold E" : "Off")) + '</span>' : '<button type="button" class="num-btn" onclick="openNumpad(\'dest\',\'' + b3.id + '\',' + b3.maxLv + ')">Lv.' + r.dest + '</button>';

      if (!port) {
        tblHtml += '<tr class="' + rCls + '"><td><div class="thumb-sm">' + buildImgTag(b3) + '</div></td>' +
          '<td>' + holdNameHtml(b3) + msBtn + '<div style="font-size:0.6rem;color:#94a3b8;">' + E.esc(E.getPrimaryScalingText(b3, true)) + '</div></td>' +
          '<td>' + poolBadgeHtml(b3) + '</td><td>' + rarBadgeHtml(b3.rarity) + '</td>' +
          '<td>' + curPill + '</td><td>' + destBtn + '</td><td class="num">' + E.fmtNum(r.netF) + '</td><td class="num">' + E.fmtNum(r.ch) + '</td>' +
          '<td class="num" style="color:#f0b429;">' + (r.upg ? r.sCost.toFixed(1) : '&mdash;') + '</td><td class="num">' + r.leth.toFixed(1) + '</td>' +
          '<td>' + E.statChipsHtml(r.dSt) + '</td></tr>';
      } else {
        pHtml += '<div class="p-card ' + rCls + '"><div class="p-thumb">' + buildImgTag(b3) + '</div><div class="p-body">' +
          '<div class="p-line">' + holdNameHtml(b3) + ' ' + poolBadgeHtml(b3) + ' ' + rarBadgeHtml(b3.rarity) + msBtn + '</div>' +
          '<div class="p-line">Cur: ' + curPill + ' &rarr; Dest: ' + destBtn + ' &nbsp;<strong style="color:#f0b429;">+' + r.leth.toFixed(1) + ' Leth</strong></div>' +
          '<div class="p-line">' + E.statChipsHtml(r.dSt) + '</div></div></div>';
      }
    }
    if (!port) $("pl-tbody").innerHTML = tblHtml || '<tr><td colspan="11" style="text-align:center;padding:10px;">No matches.</td></tr>';
    else $("pl-portrait-list").innerHTML = pHtml || '<div class="info-box">No matches.</div>';
  }

  function applyPlannerToOwned() {
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), fpb = pr.fragsPerBldg || 100;
    var plan = E.computePlan(), list = E.state.BUILDINGS, season = E.getEffectiveSeason(), cnt = 0, i;
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 }, dest = Math.max(ow.lv, p.targets[b.id] || 0);
      if (dest > ow.lv && E.isPurchasable(b, season)) {
        var needF = (E.copiesToReachLevel(dest) - E.copiesToReachLevel(ow.lv)) * fpb;
        var remF = Math.max(0, (ow.spare * fpb + ow.frags) - needF);
        p.owned[b.id] = { lv: dest, spare: Math.floor(remF / fpb), frags: remF % fpb };
        cnt++;
      }
    }
    if (!cnt) { toast("No active upgrades to apply."); return; }
    for (var pk in plan.pools) if (plan.pools.hasOwnProperty(pk)) p.chests[pk] = plan.pools[pk].left;
    p.rwChests = plan.remRw;
    saveAllNow(); loadActiveProfileToUI(); renderActiveTab();
    toast("Applied " + cnt + " upgrade(s) & saved!");
  }
  function resetPlannerTargets() {
    E.getActiveProf().targets = {}; E.queueSave(); renderPlanner(); toast("Planner targets reset.");
  }

  // --------------------------------------------------------------------------
  // 6. TAB 3 (GRADING, INTERACTIVE STAT SLIDERS & MULTI-METRIC PROGRESS GRAPH)
  // --------------------------------------------------------------------------
  function onGradeStageSelect(val) {
    var minValid = E.getLowestValidSeasonForOwned();
    var rank = { EARLY: 1, MID: 2, LATE: 3, ENDGAME: 4 }, mb = $("stage-mismatch-box");
    if (rank[val] < rank[minValid]) {
      mb.style.display = "block";
      mb.innerHTML = "<strong>Stage Mismatch:</strong> You own monuments beyond <strong>" + val + "</strong>. Lowest valid stage is <strong>" + minValid + "</strong>.<br>" +
        '<button type="button" class="btn btn-gold btn-sm" style="margin-top:4px;" onclick="setStageClean(\'' + minValid + '\')">Switch to ' + minValid + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" style="margin-top:4px;" onclick="setStageClean(\'' + val + '\')">Override Anyway</button>';
    } else {
      mb.style.display = "none";
      setStageClean(val);
    }
  }
  function setStageClean(val) {
    var p = E.getActiveProf();
    p.season = val; p.flexMode = false;
    if ($("season-sel")) $("season-sel").value = val;
    if ($("cfg-flex-mode")) $("cfg-flex-mode").checked = false;
    $("stage-mismatch-box").style.display = "none";
    E.queueSave(); renderGrading();
  }
  function toggleInteractiveSliders() {
    interactiveSlidersOn = !interactiveSlidersOn;
    $("btn-toggle-sliders").textContent = interactiveSlidersOn ? "Disable Interactive Sliders" : "Enable Interactive Sliders";
    if (!interactiveSlidersOn) $("slider-plan-banner").style.display = "none";
    else {
      var bkts = E.computeStageBuckets(E.getEffectiveSeason()), i;
      for (i = 0; i < E.STAT_BUCKETS.length; i++) {
        var k = E.STAT_BUCKETS[i];
        sliderTargets[k] = bkts.max[k] > 0 ? Math.round((bkts.cur[k] / bkts.max[k]) * 100) : 0;
      }
    }
    renderGrading();
  }
  function onStatSliderChange(idx, pctVal) {
    var k = E.STAT_BUCKETS[idx];
    sliderTargets[k] = parseInt(pctVal, 10) || 0;
    var tb = $("sb-target-" + idx);
    if (tb) tb.style.width = sliderTargets[k] + "%";
    var res = E.solveInteractiveSliders(sliderTargets);
    interactivePlanTargets = res.targets;
    var pr = E.getEffectivePricing(), currLbl = (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds");
    var ban = $("slider-plan-banner");
    ban.style.display = "block";
    ban.innerHTML = "<strong>Target Estimate:</strong> " + E.fmtNum(res.totCop) + " copies (" + E.fmtNum(res.totF) + " frags) &rarr; <strong>" + res.totB + "</strong> bundle(s) = <strong>" + E.fmtNum(res.totC) + " " + E.esc(currLbl) + "</strong>" +
      '<div style="margin-top:5px;"><button type="button" class="btn btn-gold btn-sm" onclick="applyInteractivePlan()">Apply &amp; Save Plan</button></div>';
  }
  function applyInteractivePlan() {
    var p = E.getActiveProf();
    for (var id in interactivePlanTargets) if (interactivePlanTargets.hasOwnProperty(id)) p.targets[id] = interactivePlanTargets[id];
    saveAllNow(); switchTab("planner"); toast("Interactive plan loaded & saved!");
  }

  function setGraphMetric(m) {
    graphMetric = m || "pct";
    var ks = ["pct", "eff", "leth", "spent"], i;
    for (i = 0; i < ks.length; i++) {
      var b = $("gm-btn-" + ks[i]);
      if (b) b.className = "btn btn-sm " + (ks[i] === graphMetric ? "btn-gold" : "btn-ghost");
    }
    renderProgressGraph();
  }

  function renderGrading() {
    var season = E.getEffectiveSeason(), gr = E.computeDualGrading(season);
    $("grade-stage-sel").value = season;
    $("grade-arc").setAttribute("stroke-dashoffset", Math.round(283 - (gr.stagePct / 100) * 283));
    $("grade-letter-txt").textContent = E.letterGrade(gr.stagePct);
    $("grade-pct-txt").textContent = gr.stagePct.toFixed(1) + "%";
    $("grade-eff-sub").innerHTML = "Choice Efficiency: <strong>" + gr.choiceEff.toFixed(1) + "%</strong> &bull; Lethality: " + gr.curLeth.toFixed(1);

    var bkts = E.computeStageBuckets(season), html = "", i;
    for (i = 0; i < E.STAT_BUCKETS.length; i++) {
      var k = E.STAT_BUCKETS[i], mx = bkts.max[k] || 0, cu = bkts.cur[k] || 0;
      var pct = mx > 0 ? Math.min(100, (cu / mx) * 100) : 0;
      var tPct = interactiveSlidersOn ? Math.max(Math.round(pct), sliderTargets[k] || 0) : pct;
      html += '<div class="stat-bar-row"><div class="stat-bar-hdr"><span>' + E.esc(k) + '</span><span style="float:right;color:#38bdf8;font-family:monospace;">' + pct.toFixed(1) + '% (' + cu.toFixed(1) + '/' + mx.toFixed(0) + ')</span></div>' +
        '<div class="stat-bar-track">' + (interactiveSlidersOn ? '<div class="stat-bar-target" id="sb-target-' + i + '" style="width:' + tPct + '%"></div>' : '') +
        '<div class="stat-bar-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
        (interactiveSlidersOn ? '<input type="range" class="stat-slider" min="' + Math.round(pct) + '" max="100" value="' + tPct + '" oninput="onStatSliderChange(' + i + ',this.value)">' : '') +
        '</div>';
    }
    $("grading-stat-bars").innerHTML = html;
    renderProgressGraph();
  }

  function recordHistorySnapshot(showMsg) {
    var p = E.getActiveProf(), gr = E.computeDualGrading(E.getEffectiveSeason());
    if (!p.history) p.history = [];
    var d = new Date(), ds = (d.getMonth() + 1) + "/" + d.getDate() + " " + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes();
    p.history.push({ ts: ds, pct: Math.round(gr.stagePct * 10) / 10, eff: Math.round(gr.choiceEff * 10) / 10, leth: Math.round(gr.curLeth * 10) / 10, spent: p.knownSpent || 0 });
    if (p.history.length > 40) p.history.shift();
    E.queueSave(); renderHistoryList();
    if (activeTab === "grading") renderProgressGraph();
    if (showMsg) toast("Logged progress snapshot!");
  }

  function renderProgressGraph() {
    var hist = (E.getActiveProf() && E.getActiveProf().history) || [], box = $("progress-graph-box");
    if (!box) return;
    if (!hist.length) {
      box.innerHTML = '<div style="font-size:0.72rem;color:#94a3b8;padding:12px;">Tap <strong>Save</strong> or <strong>+ Log Snapshot</strong> to build your progress graph.</div>';
      return;
    }
    var w = 440, h = 120, pad = 18, maxV = (graphMetric === "pct" || graphMetric === "eff") ? 100 : 1, i;
    for (i = 0; i < hist.length; i++) {
      var val = parseFloat(hist[i][graphMetric]) || 0;
      if (val > maxV) maxV = val;
    }
    var pts = [];
    for (i = 0; i < hist.length; i++) {
      var v = parseFloat(hist[i][graphMetric]) || 0;
      var x = hist.length === 1 ? w / 2 : (pad + (i / (hist.length - 1)) * (w - pad * 2));
      var y = h - pad - ((Math.min(maxV, v) / maxV) * (h - pad * 2));
      pts.push(Math.round(x) + "," + Math.round(y));
    }
    var lblMap = { pct: "Stage %", eff: "Choice Eff %", leth: "Lethality", spent: "Spent ($)" };
    var last = hist[hist.length - 1];
    box.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;max-width:440px;height:120px;">' +
      '<line x1="' + pad + '" y1="' + (h - pad) + '" x2="' + (w - pad) + '" y2="' + (h - pad) + '" stroke="#1e3a5f" stroke-width="1"/>' +
      '<polyline fill="none" stroke="#f0b429" stroke-width="2.5" points="' + pts.join(" ") + '"/>' +
      pts.map(function (pt) { var xy = pt.split(","); return '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="3.5" fill="#38bdf8"/>'; }).join("") +
      '</svg><div style="font-size:0.66rem;color:#94a3b8;">Metric: <strong>' + lblMap[graphMetric] + '</strong> &bull; Latest (' + E.esc(last.ts) + '): ' +
      last.pct + '% Stage &bull; ' + last.eff + '% Eff &bull; ' + last.leth + ' Leth &bull; $' + E.fmtNum(last.spent || 0) + '</div>';
  }

  function renderHistoryList() {
    var hist = (E.getActiveProf() && E.getActiveProf().history) || [], el = $("history-log-list");
    if (!el) return;
    if (!hist.length) { el.innerHTML = '<span style="color:#64748b;">No snapshots yet.</span>'; return; }
    var h = "", i;
    for (i = hist.length - 1; i >= 0; i--) {
      h += '<div class="clearfix" style="padding:3px 0;border-bottom:1px solid #153258;"><span>' + E.esc(hist[i].ts) + ': ' + hist[i].pct + '% (' + hist[i].leth + 'L, $' + (hist[i].spent || 0) + ')</span>' +
        '<button type="button" class="btn btn-danger btn-sm" style="float:right;padding:1px 5px;margin:0;" onclick="deleteHistoryEntry(' + i + ')">&#10005;</button></div>';
    }
    el.innerHTML = h;
  }
  function deleteHistoryEntry(idx) {
    var p = E.getActiveProf();
    if (p.history && p.history[idx]) {
      p.history.splice(idx, 1); E.queueSave(); renderHistoryList();
      if (activeTab === "grading") renderProgressGraph();
    }
  }

  // --------------------------------------------------------------------------
  // 7. TAB 4 (MONUMENT GALLERY — NO-LAG SELECTION + PER-LEVEL SCALING)
  // --------------------------------------------------------------------------
  function renderGalShowcase(feat) {
    var box = $("gal-showcase");
    if (!box || !feat) return;
    var p = E.getActiveProf(), ow = p.owned[feat.id] || { lv: 0, spare: 0, frags: 0 };
    var acqBadge = ow.lv > 0
      ? '<span class="bx" style="background:#0b3320;color:#6ee7b7;border-color:#10b981;">ACQUIRED Lv.' + ow.lv + '/' + feat.maxLv + '</span>'
      : '<span class="bx" style="background:#1e293b;color:#94a3b8;border-color:#475569;">UNOWNED (0/' + feat.maxLv + ')</span>';
    box.innerHTML =
      '<div style="float:left;width:82px;margin-right:10px;cursor:pointer;" onclick="openGalPopup(\'' + feat.id + '\')">' +
        '<div class="gal-sq" style="margin-bottom:0;">' + buildImgTag(feat) + '</div>' +
      '</div><div style="overflow:hidden;">' +
        '<div style="font-size:0.86rem;">' + holdNameHtml(feat) + ' ' + poolBadgeHtml(feat) + ' ' + rarBadgeHtml(feat.rarity) + ' ' + acqBadge + '</div>' +
        '<div style="font-size:0.71rem;color:#f0b429;font-weight:700;margin:3px 0;">' + E.esc(E.getPrimaryScalingText(feat, false)) + '</div>' +
        '<div style="font-size:0.66rem;color:#94a3b8;margin-bottom:3px;">Tap thumbnail to enlarge &bull; Hold card 1.5s for Note/Admin</div>' +
        '<div>' + E.statChipsHtml(E.getStatsAtLv(feat, feat.maxLv)) + '</div>' +
      '</div>';
  }

  function renderGallery() {
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), season = E.getEffectiveSeason();
    var fpc = pr.fragPerChest, list = E.state.BUILDINGS;
    var q = $("gal-search").value, sortBy = $("gal-sort").value, fs = filterState.gal;
    var maxL = 1, maxR = 0.01, rows = [], i;

    for (i = 0; i < list.length; i++) {
      var b = list[i], lM = E.scoreLethality(E.getStatsAtLv(b, b.maxLv), season);
      var t0 = pr.tiers[0], pSz = Math.max(1, E.isG567Pool(b.gen) ? t0.g56Chests : t0.stdChests);
      var cM = Math.max(1, (Math.ceil((E.copiesToReachLevel(b.maxLv) * (pr.fragsPerBldg || 100)) / fpc[b.rarity]) / pSz) * t0.cost);
      var rM = (b.flag === 0) ? (lM / cM) : 0;
      if (lM > maxL) maxL = lM; if (rM > maxR) maxR = rM;
      if (fs.pools[b.gen] && fs.rars[b.rarity] && matchesSearch(b, q)) rows.push({ b: b, lM: lM, rM: rM });
    }

    if (!selectedGalId && list.length) selectedGalId = list[0].id;
    renderGalShowcase(E.findBldg(selectedGalId) || list[0]);

    rows.sort(function (a, z) {
      if (sortBy === "leth") return z.lM - a.lM;
      if (sortBy === "roi") return z.rM - a.rM;
      if (sortBy === "name") return a.b.name.localeCompare(z.b.name);
      return 0;
    });

    var gh = "";
    for (i = 0; i < rows.length; i++) {
      var b2 = rows[i].b, ow2 = p.owned[b2.id] || { lv: 0 };
      var lp = Math.min(100, Math.round((rows[i].lM / maxL) * 100));
      var rp = Math.min(100, Math.round((rows[i].rM / maxR) * 100));
      var lvBadgeStyle = ow2.lv > 0 ? "background:rgba(11,51,32,0.88);color:#6ee7b7;border-color:#10b981;" : "background:rgba(2,9,18,0.82);color:#cbd5e1;border-color:#334155;";
      gh += '<div class="gal-card' + (b2.id === selectedGalId ? ' selected' : '') + '" id="gc-' + b2.id + '" onclick="selectGal(\'' + b2.id + '\')" ' +
        'onmousedown="startHold(function(){onNameHold(\'' + b2.id + '\')},1500)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
        'ontouchstart="startHold(function(){onNameHold(\'' + b2.id + '\')},1500)" ontouchend="cancelHold()">' +
        '<div class="gal-sq">' + buildImgTag(b2) +
          '<div class="gal-tl">' + rarBadgeHtml(b2.rarity) + ' ' + poolBadgeHtml(b2) + '</div>' +
          '<div class="gal-tr"><span class="bx" style="' + lvBadgeStyle + '">' + (ow2.lv > 0 ? '&#10004; Lv.' + ow2.lv : 'Lv.0') + '</span></div>' +
          '<div class="gal-bars">' +
            '<div class="gbar-row"><span>Lethality</span><span style="float:right;color:#f0b429;">' + rows[i].lM.toFixed(0) + '</span><div class="gbar-track"><div class="gbar-leth" style="width:' + lp + '%"></div></div></div>' +
            '<div class="gbar-row" style="margin-bottom:0;"><span>Return on Investment</span><span style="float:right;color:#38bdf8;">' + rp + '</span><div class="gbar-track"><div class="gbar-roi" style="width:' + rp + '%"></div></div></div>' +
          '</div>' +
        '</div>' +
        '<div style="font-size:0.7rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + E.esc(b2.name) + '</div>' +
      '</div>';
    }
    $("gal-grid").innerHTML = gh || '<div class="info-box">No cards match.</div>';
  }

  // Zero-lag selection: swaps .selected class & updates showcase without rebuilding grid
  function selectGal(id) {
    if (holdFired) { holdFired = false; return; }
    var prev = $("gc-" + selectedGalId), next = $("gc-" + id);
    if (prev) prev.className = "gal-card";
    selectedGalId = id;
    if (next) next.className = "gal-card selected";
    renderGalShowcase(E.findBldg(id));
  }

  function openGalPopup(id) {
    var b = E.findBldg(id); if (!b) return;
    var p = E.getActiveProf(), curLv = (p.owned[id] && p.owned[id].lv) || 0, msHtml = "", i;
    for (i = 0; i < b.milestones.length; i++) {
      var m = b.milestones[i], unl = curLv >= m.lv;
      msHtml += '<div style="font-size:0.68rem;color:' + (unl ? '#34d399' : '#94a3b8') + ';">' +
        (unl ? '&#10004; ' : '&#128274; ') + 'Lv.' + m.lv + ': ' + E.esc(m.stat) + ' ' + E.fmtStatVal(m.stat, m.val) + '</div>';
    }
    $("gpop-title").textContent = b.name;
    $("gpop-img-wrap").innerHTML = buildImgTag(b);
    $("gpop-info").innerHTML =
      '<div style="color:#f0b429;font-weight:700;margin-bottom:5px;">' + E.esc(E.getPrimaryScalingText(b, false)) + '</div>' +
      '<div style="margin-bottom:5px;"><strong>Max Lv.' + b.maxLv + ' Totals:</strong><br>' + E.statChipsHtml(E.getStatsAtLv(b, b.maxLv)) + '</div>' +
      (msHtml ? '<div><strong>Milestones:</strong>' + msHtml + '</div>' : '');
    openModal("gal-popup-modal");
  }

  // --------------------------------------------------------------------------
  // 8. TAB 6 (PRIMER) & RIGHT ROI SPEEDOMETER DRAWER (WITH GOAL & SCOPE)
  // --------------------------------------------------------------------------
  function renderMilestoneJumps() {
    var jumps = [[0,5],[0,10],[0,15],[0,20],[0,25],[0,30],[0,50],[5,15],[5,25],[10,25],[15,25],[20,30]], h = "", i;
    for (i = 0; i < jumps.length; i++) {
      var cop = E.copiesToReachLevel(jumps[i][1]) - E.copiesToReachLevel(jumps[i][0]), fr = cop * 100;
      h += '<tr><td>Lv.' + jumps[i][0] + ' &rarr; Lv.' + jumps[i][1] + '</td><td class="num">' + E.fmtNum(cop) + '</td><td class="num">' + E.fmtNum(fr) + '</td><td class="num">' + E.fmtNum(fr) + '</td><td class="num">' + E.fmtNum(fr / 2) + '</td><td class="num">' + E.fmtNum(fr / 10) + '</td></tr>';
    }
    var tb = $("milestone-jump-tbody");
    if (tb) tb.innerHTML = h;
  }
  function switchPrimerSub(k) {
    var ks = ["overview", "tree", "curves", "authors"], i;
    for (i = 0; i < ks.length; i++) {
      $("sub-btn-" + ks[i]).className = "subtab-btn" + (ks[i] === k ? " active" : "");
      $("sub-panel-" + ks[i]).className = "subtab-panel" + (ks[i] === k ? " active" : "");
    }
  }

  function renderRoiDrawer() {
    var gr = E.computeDualGrading(E.getEffectiveSeason());
    $("roi-arc").setAttribute("stroke-dashoffset", Math.round(274 - (gr.stagePct / 100) * 274));
    $("roi-pct-txt").textContent = gr.stagePct.toFixed(1) + "%";
    $("roi-sub-txt").innerHTML = "Choice Eff: <strong>" + gr.choiceEff.toFixed(1) + "%</strong> &bull; Leth: " + gr.curLeth.toFixed(1);

    var goal = $("roi-goal-sel") ? $("roi-goal-sel").value : "pvp_lethality";
    var scope = $("roi-scope-sel") ? $("roi-scope-sel").value : "ALL";
    var budgets = [customTier1Usd, 5, 10, 25, 50], h = "", i;
    lastRoiPlans = [];
    for (i = 0; i < budgets.length; i++) {
      var pl = E.buildRoiTierPlan(budgets[i], goal, scope);
      lastRoiPlans.push(pl);
      var holdAttr = (i === 0) ? ' onmousedown="startHold(function(){openModal(\'custom-usd-modal\')},600)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ontouchstart="startHold(function(){openModal(\'custom-usd-modal\')},600)" ontouchend="cancelHold()" oncontextmenu="openModal(\'custom-usd-modal\');return false;"' : '';
      h += '<div class="tier-card" onclick="applyRoiPlan(' + i + ')"' + holdAttr + '>' +
        '<div class="clearfix"><strong>$' + budgets[i] + ' USD' + (i === 0 ? ' (Hold=Custom)' : '') + '</strong><span style="float:right;color:#34d399;">+' + pl.lethGain.toFixed(1) + ' Leth</span></div>' +
        '<div style="color:#cbd5e1;margin-top:2px;">' + (pl.summary || 'Use bag chests/fragments on top ROI monuments') + '</div></div>';
    }
    $("roi-tiers-box").innerHTML = h;
  }
  function applyRoiPlan(idx) {
    if (holdFired) { holdFired = false; return; }
    var pl = lastRoiPlans[idx]; if (!pl) return;
    var p = E.getActiveProf();
    for (var id in pl.targets) if (pl.targets.hasOwnProperty(id)) p.targets[id] = pl.targets[id];
    closeAllDrawers(); switchTab("planner"); E.queueSave(); toast("Loaded $" + pl.usd + " ROI Plan!");
  }
  function applyCustomUsdModal() {
    customTier1Usd = Math.max(0, parseFloat($("custom-usd-in").value) || 0);
    closeModal("custom-usd-modal"); renderRoiDrawer();
  }
  function resetCustomUsdTier() { customTier1Usd = 0; closeModal("custom-usd-modal"); renderRoiDrawer(); }

  // --------------------------------------------------------------------------
  // 9. SETTINGS DRAWER: 6-TIER PRICING, FULL ADMIN MONUMENT EDITOR & R2 SYNC
  // --------------------------------------------------------------------------
  function switchDSub(name) {
    if ((name === "admin" || name === "r2") && !E.state.adminActive) name = "prof";
    var subs = ["prof", "season", "io", "admin", "r2"], i;
    for (i = 0; i < subs.length; i++) {
      $("dsb-" + subs[i]).className = "d-subbtn" + (subs[i] === name ? " active" : "");
      $("dsp-" + subs[i]).className = "d-subpanel" + (subs[i] === name ? " active" : "");
    }
  }

  function buildTierEditorHtml() {
    var box = $("cfg-tier-editor");
    if (!box) return;
    var h = "", i;
    for (i = 0; i < 6; i++) {
      h += '<div style="background:#040c18;border:1px solid #1e3a5f;border-radius:5px;padding:4px;margin-bottom:4px;">' +
        '<div style="font-size:0.6rem;color:#f0b429;font-weight:800;margin-bottom:2px;" id="te-lbl-' + i + '">Tier #' + (i + 1) + '</div>' +
        '<div class="row" style="margin-bottom:0;">' +
          '<div class="col-4"><label>Cost</label><input type="number" id="te-cost-' + i + '" min="0" oninput="onPricingChange()"></div>' +
          '<div class="col-4"><label>Std-G4</label><input type="number" id="te-std-' + i + '" min="1" oninput="onPricingChange()"></div>' +
          '<div class="col-4"><label>G5-G7</label><input type="number" id="te-hi-' + i + '" min="1" oninput="onPricingChange()"></div>' +
          '<div class="col-4"><label>Limit</label><input type="number" id="te-lim-' + i + '" min="0" oninput="onPricingChange()"></div>' +
        '</div></div>';
    }
    box.innerHTML = h;
  }

  function buildAdminMilestoneFields() {
    var box = $("adm-ms-box");
    if (!box) return;
    var opts = '<option value="">-- None --</option>', ab = E.getDataPack().ABILITY_OPTIONS || [], i;
    for (i = 0; i < ab.length; i++) opts += '<option value="' + E.esc(ab[i]) + '">' + E.esc(ab[i]) + '</option>';
    var lvs = [5, 10, 15, 20, 25, 30], h = "";
    for (i = 0; i < lvs.length; i++) {
      h += '<div class="row" style="margin-bottom:4px;">' +
        '<div class="col-2" style="width:65%;"><label>Lv.' + lvs[i] + ' Stat</label><select id="adm-ms-s-' + lvs[i] + '">' + opts + '</select></div>' +
        '<div class="col-2" style="width:33%;margin-right:0;"><label>Value</label><input type="number" id="adm-ms-v-' + lvs[i] + '" step="0.1" value="0"></div>' +
      '</div>';
    }
    box.innerHTML = h;
    if ($("adm-stat")) $("adm-stat").innerHTML = opts.replace('<option value="">-- None --</option>', '');
  }

  function populateBldgSelects() {
    var list = E.state.BUILDINGS, h = "", i;
    for (i = 0; i < list.length; i++) {
      var b = list[i], tag = b.isCustom ? " [CUSTOM]" : (b.isModified ? " [EDITED]" : "");
      h += '<option value="' + b.id + '">' + E.esc(b.name) + ' (' + E.POOL_SHORT[b.gen] + ' ' + E.RAR_SHORT[b.rarity] + ')' + tag + '</option>';
    }
    if ($("notes-bldg-sel")) $("notes-bldg-sel").innerHTML = h;
    if ($("admin-bldg-sel")) {
      var prev = $("admin-bldg-sel").value;
      $("admin-bldg-sel").innerHTML = h;
      if (prev && E.findBldg(prev)) $("admin-bldg-sel").value = prev;
      loadBldgIntoAdminEditor($("admin-bldg-sel").value);
    }
  }

  function loadBldgIntoAdminEditor(id) {
    var b = E.findBldg(id);
    if (!b || !$("adm-name")) return;
    $("adm-id").value = b.id;
    $("adm-name").value = b.name;
    $("adm-gen").value = b.gen;
    $("adm-rar").value = b.rarity;
    $("adm-max").value = b.maxLv;
    $("adm-flag").value = String(b.flag || 0);
    $("adm-stat").value = b.baseStat;
    $("adm-lv1").value = b.baseLv1;
    $("adm-step").value = b.baseStep;
    var lvs = [5, 10, 15, 20, 25, 30], i, j;
    for (i = 0; i < lvs.length; i++) {
      var sEl = $("adm-ms-s-" + lvs[i]), vEl = $("adm-ms-v-" + lvs[i]);
      if (!sEl || !vEl) continue;
      sEl.value = ""; vEl.value = 0;
      for (j = 0; j < b.milestones.length; j++) {
        if (b.milestones[j].lv === lvs[i]) { sEl.value = b.milestones[j].stat; vEl.value = b.milestones[j].val; break; }
      }
    }
  }

  function collectAdminFormBldg(idToUse) {
    var nm = $("adm-name").value.replace(/^\s+|\s+$/g, "");
    if (!nm) return null;
    var ms = [], lvs = [5, 10, 15, 20, 25, 30], i;
    for (i = 0; i < lvs.length; i++) {
      var st = $("adm-ms-s-" + lvs[i]).value, vl = parseFloat($("adm-ms-v-" + lvs[i]).value) || 0;
      if (st && vl !== 0) ms.push({ lv: lvs[i], stat: st, val: vl });
    }
    return {
      id: idToUse, name: nm, gen: $("adm-gen").value, rarity: $("adm-rar").value,
      maxLv: Math.max(1, Math.min(150, parseInt($("adm-max").value, 10) || 30)),
      flag: parseInt($("adm-flag").value, 10) || 0,
      baseStat: $("adm-stat").value,
      baseLv1: parseFloat($("adm-lv1").value) || 0,
      baseStep: parseFloat($("adm-step").value) || 0,
      milestones: ms
    };
  }

  function saveAdminEditorBldg(asNew) {
    if (!E.state.adminActive) { toast("Admin Mode required."); return; }
    var sc = $("adm-scope").value;
    var id = asNew ? ("custom_" + (new Date().getTime())) : $("adm-id").value;
    var obj = collectAdminFormBldg(id);
    if (!obj) { toast("Enter a monument name."); return; }
    var gOv = E.state.storeData.globalOverrides, pOv = E.getActiveProf().overrides;
    if (asNew) {
      if (sc === "global") gOv.customBuildings.push(obj);
      else pOv.customBuildings.push(obj);
    } else {
      var ex = E.findBldg(id);
      if (ex && ex.isCustom) {
        var lists = [gOv.customBuildings, pOv.customBuildings], li, ci;
        for (li = 0; li < lists.length; li++) {
          for (ci = 0; ci < lists[li].length; ci++) if (lists[li][ci].id === id) lists[li][ci] = obj;
        }
      } else {
        if (sc === "global") gOv.edits[id] = obj;
        else pOv.edits[id] = obj;
      }
    }
    E.rebuildBuildings(); populateBldgSelects(); E.queueSave(); renderActiveTab();
    toast((asNew ? "Added custom monument: " : "Saved monument: ") + obj.name);
  }

  function revertAdminBldgOverride() {
    if (!E.state.adminActive) return;
    var id = $("adm-id").value, gOv = E.state.storeData.globalOverrides, pOv = E.getActiveProf().overrides;
    delete gOv.edits[id]; delete pOv.edits[id];
    E.rebuildBuildings(); populateBldgSelects(); E.queueSave(); renderActiveTab();
    toast("Reverted monument to default.");
  }

  function deleteAdminCustomBldg() {
    if (!E.state.adminActive) return;
    var id = $("adm-id").value, b = E.findBldg(id);
    if (!b || !b.isCustom) { toast("Select a custom monument to delete."); return; }
    var gOv = E.state.storeData.globalOverrides, pOv = E.getActiveProf().overrides;
    gOv.customBuildings = gOv.customBuildings.filter(function (x) { return x.id !== id; });
    pOv.customBuildings = pOv.customBuildings.filter(function (x) { return x.id !== id; });
    E.rebuildBuildings(); populateBldgSelects(); E.queueSave(); renderActiveTab();
    toast("Deleted custom monument.");
  }

  function openAdminStatModal(id) {
    if (!E.state.adminActive) { openNoteModal(id); return; }
    var b = E.findBldg(id); if (!b) return;
    $("asm-id").value = b.id; $("asm-name").value = b.name; $("asm-gen").value = b.gen;
    $("asm-rar").value = b.rarity; $("asm-max").value = b.maxLv; $("asm-stat").value = b.baseStat;
    $("asm-lv1").value = b.baseLv1; $("asm-step").value = b.baseStep;
    openModal("admin-stat-modal");
  }
  function openNoteFromAdminModal() { var id = $("asm-id").value; closeModal("admin-stat-modal"); openNoteModal(id); }
  function saveAdminStatModal() {
    if (!E.state.adminActive) return;
    var id = $("asm-id").value, sc = $("asm-scope").value;
    var ov = {
      name: $("asm-name").value, gen: $("asm-gen").value, rarity: $("asm-rar").value,
      maxLv: parseInt($("asm-max").value, 10) || 30, baseStat: $("asm-stat").value,
      baseLv1: parseFloat($("asm-lv1").value) || 0, baseStep: parseFloat($("asm-step").value) || 0
    };
    if (sc === "global") E.state.storeData.globalOverrides.edits[id] = ov;
    else E.getActiveProf().overrides.edits[id] = ov;
    closeModal("admin-stat-modal"); E.rebuildBuildings(); populateBldgSelects(); E.queueSave(); renderActiveTab();
    toast("Saved monument override!");
  }

  // --------------------------------------------------------------------------
  // 10. PROFILE LOADING, PRICING SYNC, NOTES, BACKUP/RESTORE & R2 SYNC
  // --------------------------------------------------------------------------
  function loadActiveProfileToUI() {
    E.rebuildBuildings();
    populateBldgSelects();
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), sd = E.state.storeData, i;
    var chs = ["Standard", "G1", "G2", "G3", "G4", "G5", "G6", "G7"];
    for (i = 0; i < chs.length; i++) {
      var el = $("btn-ch-" + chs[i]);
      if (el) el.textContent = E.fmtNum((p.chests && p.chests[chs[i]]) || 0);
    }
    for (i = 0; i < E.RW_KEYS.length; i++) {
      var rel = $("btn-rw-" + E.RW_KEYS[i]);
      if (rel) rel.textContent = E.fmtNum((p.rwChests && p.rwChests[E.RW_KEYS[i]]) || 0);
    }
    $("season-sel").value = p.season || "ENDGAME";
    $("cfg-scheme").value = pr.mode || "bundle";
    $("cfg-flex-mode").checked = !!p.flexMode;
    $("cfg-all-events").checked = !!p.allowAllEvents;
    $("cfg-curr").value = pr.curr || "Diamonds";
    $("cfg-usd").value = pr.usdPerUnit || 0.01;
    $("cfg-fg").value = pr.fragPerChest.Gold || 1;
    $("cfg-fp").value = pr.fragPerChest.Purple || 2;
    $("cfg-fb").value = pr.fragPerChest.Blue || 10;
    $("cfg-rw1").value = pr.rewardChests.var1Frags || 20;
    $("cfg-rw2").value = pr.rewardChests.var2Frags || 5;
    $("cfg-rw3").value = pr.rewardChests.var3Frags || 5;
    if ($("cfg-dir-g")) {
      $("cfg-dir-g").value = pr.directCost.Gold;
      $("cfg-dir-p").value = pr.directCost.Purple;
      $("cfg-dir-b").value = pr.directCost.Blue;
    }
    for (i = 0; i < 6; i++) {
      var t = pr.tiers[i];
      if ($("te-lbl-" + i)) {
        $("te-lbl-" + i).textContent = t.label || ("Tier #" + (i + 1));
        $("te-cost-" + i).value = t.cost; $("te-std-" + i).value = t.stdChests;
        $("te-hi-" + i).value = t.g56Chests; $("te-lim-" + i).value = t.limit;
      }
    }
    $("cfg-offline-img").checked = !!sd.imgCfg.offlineOnly;
    $("img-dir-loc").value = sd.imgCfg.local || "skyloft_img/";
    $("img-dir-gh").value = sd.imgCfg.gh || "https://thebr0kenst4r.github.io/KoA/guides/skyloft_img/";
    $("img-dir-r2").value = sd.imgCfg.r2 || "";
    $("gen-notes-ta").value = p.generalNotes || "";
    $("prof-name-in").value = p.name || "Default Lord";
    $("prof-lock-chk").checked = !!p.passHash;
    $("prof-pass-in").style.display = p.passHash ? "block" : "none";
    $("hdr-lord").textContent = "Lord: " + (p.name || "Default Lord");

    var sel = $("prof-sel"), ks = Object.keys(sd.profiles), h = "";
    for (i = 0; i < ks.length; i++) {
      h += '<option value="' + ks[i] + '"' + (ks[i] === sd.activeProf ? ' selected' : '') + '>' +
        E.esc(sd.profiles[ks[i]].name) + (sd.profiles[ks[i]].passHash ? ' [Locked]' : '') + '</option>';
    }
    sel.innerHTML = h;
    renderHistoryList();
    loadTabBldgNote();
  }

  function onPricingChange() {
    var p = E.getActiveProf(), sc = $("cfg-price-scope") ? $("cfg-price-scope").value : "profile";
    p.season = $("season-sel").value;
    p.flexMode = $("cfg-flex-mode").checked;
    p.allowAllEvents = $("cfg-all-events").checked;

    var tiers = [], i;
    for (i = 0; i < 6; i++) {
      tiers.push({
        label: $("te-lbl-" + i) ? $("te-lbl-" + i).textContent : ("Tier #" + (i + 1)),
        cost: Math.max(0, parseFloat($("te-cost-" + i).value) || 0),
        stdChests: Math.max(1, parseInt($("te-std-" + i).value, 10) || 1),
        g56Chests: Math.max(1, parseInt($("te-hi-" + i).value, 10) || 1),
        limit: Math.max(0, parseInt($("te-lim-" + i).value, 10) || 0)
      });
    }
    var pr = {
      mode: $("cfg-scheme").value || "bundle",
      curr: $("cfg-curr").value || "Diamonds",
      usdPerUnit: parseFloat($("cfg-usd").value) || 0.01,
      fragsPerBldg: 100,
      fragPerChest: {
        Gold: Math.max(0.1, parseFloat($("cfg-fg").value) || 1),
        Purple: Math.max(0.1, parseFloat($("cfg-fp").value) || 2),
        Blue: Math.max(0.1, parseFloat($("cfg-fb").value) || 10)
      },
      tiers: tiers,
      rewardChests: {
        var1Frags: Math.max(1, parseInt($("cfg-rw1").value, 10) || 20),
        var2Frags: Math.max(1, parseInt($("cfg-rw2").value, 10) || 5),
        var3Frags: Math.max(1, parseInt($("cfg-rw3").value, 10) || 5),
        buyPrice: 0
      },
      directCost: {
        Gold: Math.max(0, parseFloat($("cfg-dir-g") ? $("cfg-dir-g").value : 2.475) || 0),
        Purple: Math.max(0, parseFloat($("cfg-dir-p") ? $("cfg-dir-p").value : 1.2375) || 0),
        Blue: Math.max(0, parseFloat($("cfg-dir-b") ? $("cfg-dir-b").value : 0.2475) || 0)
      }
    };
    if (sc === "global" && E.state.adminActive) {
      E.state.storeData.globalOverrides.pricing = pr;
      p.overrides.pricing = null;
    } else {
      p.overrides.pricing = pr;
    }
    E.queueSave(); renderActiveTab();
  }
  function resetPricingDefault() {
    var p = E.getActiveProf();
    p.overrides.pricing = null;
    if (E.state.adminActive) E.state.storeData.globalOverrides.pricing = E.getDefaultPricing();
    loadActiveProfileToUI(); E.queueSave(); renderActiveTab();
    toast("Pricing reset to defaults.");
  }

  function onImgDirChange() {
    E.state.storeData.imgCfg = {
      local: $("img-dir-loc").value || "skyloft_img/",
      gh: $("img-dir-gh").value || "https://thebr0kenst4r.github.io/KoA/guides/skyloft_img/",
      r2: $("img-dir-r2").value || "",
      offlineOnly: $("cfg-offline-img").checked
    };
    E.queueSave(); renderActiveTab();
  }

  function openQuickEdit(id) {
    var b = E.findBldg(id), ow = E.getActiveProf().owned[id] || { lv: 0, spare: 0, frags: 0 };
    if (!b) return;
    $("qem-id").value = id; $("qem-title").textContent = "Quick Edit: " + b.name;
    $("qem-lv").value = ow.lv; $("qem-spare").value = ow.spare; $("qem-frags").value = ow.frags;
    openModal("quick-edit-modal");
  }
  function saveQuickEdit() {
    var id = $("qem-id").value, b = E.findBldg(id), p = E.getActiveProf(); if (!b) return;
    var lv = Math.max(0, Math.min(b.maxLv, parseInt($("qem-lv").value, 10) || 0));
    p.owned[id] = { lv: lv, spare: Math.max(0, parseInt($("qem-spare").value, 10) || 0), frags: Math.max(0, parseInt($("qem-frags").value, 10) || 0) };
    if ((p.targets[id] || 0) < lv) p.targets[id] = lv;
    closeModal("quick-edit-modal"); E.queueSave(); renderActiveTab(); toast("Updated " + b.name);
  }

  function openNoteModal(id) {
    var b = E.findBldg(id); if (!b) return;
    $("nm-id").value = id; $("nm-title").textContent = "Note: " + b.name;
    $("nm-text").value = (E.getActiveProf().bldgNotes && E.getActiveProf().bldgNotes[id]) || "";
    openModal("note-modal");
  }
  function saveNoteModal() {
    var id = $("nm-id").value, txt = $("nm-text").value, p = E.getActiveProf();
    if (!p.bldgNotes) p.bldgNotes = {};
    if (txt.replace(/\s+/g, "")) p.bldgNotes[id] = txt; else delete p.bldgNotes[id];
    closeModal("note-modal"); E.queueSave(); loadTabBldgNote(); renderActiveTab(); toast("Note saved!");
  }
  function onGenNotesInput() { E.getActiveProf().generalNotes = $("gen-notes-ta").value; E.queueSave(); }
  function loadTabBldgNote() {
    var sel = $("notes-bldg-sel"), ta = $("tab-bldg-note-ta");
    if (sel && ta) ta.value = (E.getActiveProf().bldgNotes && E.getActiveProf().bldgNotes[sel.value]) || "";
  }
  function saveTabBldgNote() {
    var id = $("notes-bldg-sel").value, txt = $("tab-bldg-note-ta").value, p = E.getActiveProf();
    if (!p.bldgNotes) p.bldgNotes = {};
    if (txt.replace(/\s+/g, "")) p.bldgNotes[id] = txt; else delete p.bldgNotes[id];
    E.queueSave(); toast("Building note saved!");
  }

  function saveAllNow() {
    if (E.state.isGuestMode) { toast("Guest Mode: Save disabled (export a file or use Local Mode)."); return; }
    var p = E.getActiveProf();
    p.name = $("prof-name-in").value.replace(/^\s+|\s+$/g, "") || p.name;
    if ($("prof-lock-chk").checked) {
      var pw = $("prof-pass-in").value;
      if (pw) p.passHash = E.sha256Es5(pw);
    } else p.passHash = "";
    p.generalNotes = $("gen-notes-ta").value;
    recordHistorySnapshot(false);
    E.persistDiskNow();
    loadActiveProfileToUI();
    toast("Saved Status, Plan & History!");
  }
  function switchProfile(pid) {
    if (!E.state.storeData.profiles[pid]) return;
    E.state.storeData.activeProf = pid;
    loadActiveProfileToUI(); E.persistDiskNow(); renderActiveTab(); toast("Switched profile.");
  }
  function createNewProfile() {
    var sd = E.state.storeData, id = "p_" + (new Date().getTime());
    sd.profiles[id] = E.createBlankProfile("Lord #" + (Object.keys(sd.profiles).length + 1));
    sd.activeProf = id;
    loadActiveProfileToUI(); E.persistDiskNow(); renderActiveTab(); toast("Created blank profile.");
  }
  function toggleProfPassIn() { $("prof-pass-in").style.display = $("prof-lock-chk").checked ? "block" : "none"; }
  function openDeleteProfileModal() {
    if (Object.keys(E.state.storeData.profiles).length <= 1) { toast("Cannot delete the only profile."); return; }
    var p = E.getActiveProf();
    $("dpm-msg").textContent = "Permanently delete profile '" + p.name + "'?";
    $("dpm-pass-wrap").style.display = (p.passHash && !E.state.adminActive) ? "block" : "none";
    $("dpm-pass-in").value = "";
    openModal("del-prof-modal");
  }
  function confirmDeleteProfileFinal() {
    var p = E.getActiveProf(), pw = $("dpm-pass-in").value;
    if (p.passHash && !E.state.adminActive && !E.isMasterKey(pw) && E.sha256Es5(pw) !== p.passHash) { toast("Incorrect password."); return; }
    var sd = E.state.storeData;
    delete sd.profiles[sd.activeProf];
    sd.activeProf = Object.keys(sd.profiles)[0];
    closeModal("del-prof-modal"); E.persistDiskNow(); loadActiveProfileToUI(); renderActiveTab(); toast("Profile deleted.");
  }
  function promptClearStatus() { $("clear-confirm-bar").style.display = "block"; }
  function confirmClearStatus() {
    $("clear-confirm-bar").style.display = "none";
    var p = E.getActiveProf(), i;
    p.owned = {}; p.targets = {};
    p.chests = { Standard: 0, G1: 0, G2: 0, G3: 0, G4: 0, G5: 0, G6: 0, G7: 0 };
    for (i = 0; i < E.RW_KEYS.length; i++) p.rwChests[E.RW_KEYS[i]] = 0;
    loadActiveProfileToUI(); E.queueSave(); renderActiveTab(); toast("Profile status reset.");
  }

  function exportBackup(ext) {
    var safe = E.cloneObj(E.state.storeData);
    delete safe.isAdmin;
    var txt = (ext === "md") ? ("# Skyloft Garden Backup\n\n```json\n" + JSON.stringify(safe, null, 2) + "\n```\n") : JSON.stringify(safe, null, 2);
    var blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "skyloft_backup." + ext;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast("Downloaded skyloft_backup." + ext);
  }
  function importBackupFile(input) {
    if (!input.files || !input.files[0]) return;
    var r = new FileReader();
    r.onload = function (e) {
      var s = e.target.result, a = s.indexOf("{"), z = s.lastIndexOf("}");
      if (a === -1 || z <= a) { toast("Invalid backup file."); return; }
      try {
        var parsed = JSON.parse(s.substring(a, z + 1));
        if (!parsed || !parsed.profiles) { toast("Unrecognized backup."); return; }
        delete parsed.isAdmin;
        E.state.storeData = parsed;
        E.persistDiskNow(); E.loadFromDisk(); loadActiveProfileToUI(); renderActiveTab();
        toast("Backup restored!");
      } catch (err) { toast("Backup parse error."); }
    };
    r.readAsText(input.files[0]);
  }

  function r2Sync(action, scope) {
    var msg = $("r2-msg");
    if (scope === "global" && !E.state.adminActive) { toast("Admin Mode required for Global R2 Push."); return; }
    if (msg) msg.textContent = "Syncing (" + action + ")...";
    E.r2Request({
      url: $("r2-url") ? $("r2-url").value : "",
      username: $("r2-user") ? $("r2-user").value.replace(/^\s+|\s+$/g, "") : "",
      password: $("r2-pass") ? $("r2-pass").value : "",
      adminSecret: $("r2-admin-sec") ? $("r2-admin-sec").value : "",
      action: action,
      scope: scope || "profile"
    }, function (ok, errText, res) {
      if (!ok) { if (msg) msg.textContent = errText; toast("R2: " + errText); return; }
      if (action === "pull" && res) {
        if (res.globalOverrides) E.state.storeData.globalOverrides = res.globalOverrides;
        if (res.profile) E.state.storeData.profiles[E.state.storeData.activeProf] = res.profile;
        if (res.isAdmin) { E.state.adminActive = true; updateAdminUI(); }
        E.persistDiskNow(); loadActiveProfileToUI(); renderActiveTab();
        if (msg) msg.textContent = "Loaded from R2!";
        toast("Loaded from R2!");
      } else {
        if (msg) msg.textContent = "Saved (" + (scope || "profile") + ") to R2!";
        toast("Saved to R2!");
      }
    });
  }

  // --------------------------------------------------------------------------
  // 11. SECRET "THE BROKEN STAR" SECURE MUSIC PLAYER (mz-site-audio Worker)
  // --------------------------------------------------------------------------
  var BS_TOKEN_URL = "https://mz-site-audio.aerith.workers.dev/token";
  var BS_TRACKS = [
    { audioId: "quasar-heart", title: "Quasar Heart (Radio Mix)", album: "Cosmic Anomalies // 138 BPM", dur: "3:56", note: 220.0 },
    { audioId: "shifting-constellations", title: "Shifting Constellations", album: "Stellar Frontier // 103 BPM", dur: "5:39", note: 196.0 },
    { audioId: "escape-velocity", title: "Escape Velocity (Frontier Mix)", album: "Stellar Frontier // 140 BPM", dur: "5:19", note: 246.94 },
    { audioId: "solar-prominence", title: "Solar Prominence", album: "Stellar Frontier // 144 BPM", dur: "5:24", note: 261.63 },
    { audioId: "chapter-i", title: "Chapter I - Initialization", album: "Aurora // 145 BPM", dur: "4:57", note: 174.61 },
    { audioId: "quantum-entanglement", title: "Quantum Entanglement", album: "Stellar Frontier // 131 BPM", dur: "5:27", note: 233.08 }
  ];
  var bsIdx = 0, bsPlaying = false, bsStreamReady = false, bsUseSynth = false;
  var bsCtx = null, bsGain = null, bsSynthTimer = null, bsStep = 0;

  function updateMusicHandleUI() {
    var h = $("bs-music-handle");
    if (h) h.style.display = E.state.storeData.musicUnlocked ? "block" : "none";
  }
  function toggleBrokenStarSecret() {
    E.state.storeData.musicUnlocked = true;
    updateMusicHandleUI(); E.queueSave(); openMusicDrawer();
    toast("Broken Star Sonic Lab Unlocked!");
  }
  function hideMusicSecret() {
    bsPause(); E.state.storeData.musicUnlocked = false;
    updateMusicHandleUI(); closeAllDrawers(); E.queueSave();
    toast("Sonic Lab hidden (Hold 'The Broken Star' in Authors to reopen).");
  }
  function openMusicDrawer() {
    renderBsTrackList();
    $("backdrop").style.display = "block"; $("drawer-music").style.display = "block";
  }
  function renderBsTrackList() {
    var h = "", i;
    for (i = 0; i < BS_TRACKS.length; i++) {
      var t = BS_TRACKS[i];
      h += '<div class="bs-track-row' + (i === bsIdx ? ' active' : '') + '" onclick="bsSelectTrack(' + i + ')">' +
        '<div class="clearfix"><strong style="color:' + (i === bsIdx ? '#00f0ff' : '#f8fafc') + ';">0' + (i + 1) + '. ' + E.esc(t.title) + '</strong>' +
        '<span style="float:right;color:#94a3b8;font-family:monospace;">' + t.dur + '</span></div>' +
        '<div style="font-size:0.62rem;color:#94a3b8;">' + E.esc(t.album) + '</div></div>';
    }
    $("bs-track-list").innerHTML = h;
    $("bs-now-title").textContent = "0" + (bsIdx + 1) + ". " + BS_TRACKS[bsIdx].title;
    $("bs-now-album").textContent = BS_TRACKS[bsIdx].album;
  }
  function bsSelectTrack(i) {
    bsIdx = (i + BS_TRACKS.length) % BS_TRACKS.length;
    bsStreamReady = false; bsUseSynth = false;
    var au = $("bs-audio"); if (au) { au.pause(); au.removeAttribute("src"); }
    bsStopSynth(); renderBsTrackList(); bsPlay();
  }
  function bsPrev() { bsSelectTrack(bsIdx - 1); }
  function bsNext() { bsSelectTrack(bsIdx + 1); }
  function bsTogglePlay() { if (bsPlaying) bsPause(); else bsPlay(); }
  function bsSetVol(v) {
    var vol = parseFloat(v) || 0.7, au = $("bs-audio");
    if (au) au.volume = vol;
    if (bsGain && bsCtx) bsGain.gain.value = vol * 0.18;
  }
  function bsStartSynth(rootFreq) {
    bsStopSynth(); bsUseSynth = true;
    $("bs-mode-badge").textContent = "OFFLINE SYNTH PREVIEW";
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!bsCtx) bsCtx = new AC();
    if (bsCtx.state === "suspended" && bsCtx.resume) bsCtx.resume();
    bsGain = bsCtx.createGain();
    bsGain.gain.value = (parseFloat($("bs-vol").value) || 0.7) * 0.18;
    bsGain.connect(bsCtx.destination);
    var ratios = [1, 1.2, 1.5, 1.8, 2.0, 1.5, 1.2, 1.0];
    bsStep = 0;
    function pulse() {
      if (!bsPlaying || !bsUseSynth) return;
      var now = bsCtx.currentTime, osc = bsCtx.createOscillator(), env = bsCtx.createGain();
      osc.type = (bsStep % 4 === 0) ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(rootFreq * ratios[bsStep % ratios.length], now);
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.32, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(env); env.connect(bsGain);
      osc.start(now); osc.stop(now + 0.26);
      bsStep++;
    }
    pulse(); bsSynthTimer = setInterval(pulse, 240);
  }
  function bsStopSynth() { if (bsSynthTimer) { clearInterval(bsSynthTimer); bsSynthTimer = null; } }
  function bsPlay() {
    bsPlaying = true; $("bs-play-btn").innerHTML = "&#10074;&#10074; Pause";
    var tr = BS_TRACKS[bsIdx], au = $("bs-audio");
    if (!navigator.onLine || E.state.storeData.imgCfg.offlineOnly) { bsStartSynth(tr.note); return; }
    if (bsStreamReady && au && au.src) {
      $("bs-mode-badge").textContent = "SECURE WORKER STREAM";
      try { var pr = au.play(); if (pr && pr.catch) pr.catch(function () { bsStartSynth(tr.note); }); } catch (e) { bsStartSynth(tr.note); }
      return;
    }
    $("bs-mode-badge").textContent = "REQUESTING ONE-TIME TOKEN...";
    var xhr = new XMLHttpRequest();
    xhr.open("POST", BS_TOKEN_URL, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (!bsPlaying || BS_TRACKS[bsIdx] !== tr) return;
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var d = JSON.parse(xhr.responseText);
            if (d && d.url && au) {
              au.src = d.url; au.volume = parseFloat($("bs-vol").value) || 0.7;
              bsStreamReady = true; $("bs-mode-badge").textContent = "SECURE WORKER STREAM";
              var p2 = au.play(); if (p2 && p2.catch) p2.catch(function () { bsStartSynth(tr.note); });
              return;
            }
          } catch (err) {}
        }
        bsStartSynth(tr.note);
      }
    };
    xhr.onerror = function () { if (bsPlaying) bsStartSynth(tr.note); };
    xhr.send(JSON.stringify({ track: tr.audioId }));
  }
  function bsPause() {
    bsPlaying = false; $("bs-play-btn").innerHTML = "&#9654; Play";
    bsStopSynth(); var au = $("bs-audio"); if (au) au.pause();
  }

  // --------------------------------------------------------------------------
  // 12. NAVIGATION, BOOTSTRAP & GLOBAL HANDLER BINDINGS
  // --------------------------------------------------------------------------
  function switchTab(name) {
    activeTab = name;
    var tabs = ["status", "planner", "grading", "gallery", "notes", "primer"], i;
    for (i = 0; i < tabs.length; i++) {
      $("nav-" + tabs[i]).className = "tab-btn" + (tabs[i] === name ? " active" : "");
      $("tab-" + tabs[i]).className = "tab-panel" + (tabs[i] === name ? " active" : "");
    }
    renderActiveTab();
  }
  function jumpPool(poolName) {
    var sc = (activeTab === "planner") ? "pl" : (activeTab === "gallery" ? "gal" : "st");
    if (sc === "st" && activeTab !== "status") switchTab("status");
    for (var i = 0; i < E.ALL_POOLS.length; i++) filterState[sc].pools[E.ALL_POOLS[i]] = (E.ALL_POOLS[i] === poolName) ? 1 : 0;
    renderFilterChips(sc); renderActiveTab();
  }
  function renderActiveTab() {
    if (activeTab === "status") renderStatus();
    else if (activeTab === "planner") renderPlanner();
    else if (activeTab === "grading") renderGrading();
    else if (activeTab === "gallery") renderGallery();
  }

  function init() {
    E = window.SKYLOFT_ENGINE;
    if (!E) { toast("Engine module missing."); return; }
    lastOrientation = isPortraitMode();
    E.loadFromDisk();
    buildTierEditorHtml();
    buildAdminMilestoneFields();
    applyTheme(E.state.storeData.theme || "default");
    applyAmbientFx();
    updateMusicHandleUI();

    var bsAu = $("bs-audio");
    if (bsAu) {
      bsAu.addEventListener("ended", function () { bsNext(); });
      bsAu.addEventListener("timeupdate", function () {
        if (bsAu.duration && !bsUseSynth) {
          var m = Math.floor(bsAu.currentTime / 60), s = Math.floor(bsAu.currentTime % 60);
          $("bs-time-lbl").textContent = m + ":" + (s < 10 ? "0" : "") + s;
        }
      });
      bsAu.addEventListener("error", function () {
        bsStreamReady = false;
        if (bsPlaying) bsStartSynth(BS_TRACKS[bsIdx].note);
      });
    }

    document.addEventListener("keydown", function (e) {
      var m = $("numpad-modal");
      if (!m || m.style.display !== "block") return;
      var k = e.key || "";
      if (k >= "0" && k <= "9") { e.preventDefault(); npDigit(k); }
      else if (k === "-" || k === "_") { e.preventDefault(); npAdd(-1); }
      else if (k === "+" || k === "=") { e.preventDefault(); npAdd(1); }
      else if (k === "Backspace") { e.preventDefault(); npBack(); }
      else if (k === "Enter") { e.preventDefault(); closeNumpad(true); }
      else if (k === "Escape") { e.preventDefault(); closeNumpad(false); }
    });

    window.addEventListener("resize", function () {
      var cur = isPortraitMode();
      if (cur !== lastOrientation) { lastOrientation = cur; renderActiveTab(); }
    });

    renderFilterChips("st"); renderFilterChips("pl"); renderFilterChips("gal");
    renderMilestoneJumps();
    loadActiveProfileToUI();
    refreshStartupSavedDropdown();
    updateAdminUI();
  }

  // Bind global handlers used by inline HTML attributes
  var api = {
    version: "2026.12.14-u1",
    init: init, toast: toast, openModal: openModal, closeModal: closeModal,
    openLeftDrawer: openLeftDrawer, openRoiDrawer: openRoiDrawer, closeAllDrawers: closeAllDrawers,
    startHold: startHold, cancelHold: cancelHold,
    openNumpad: openNumpad, npDigit: npDigit, npAdd: npAdd, npClear: npClear, npBack: npBack, npMax: npMax, closeNumpad: closeNumpad,
    applyTheme: applyTheme, toggleAmbientFx: toggleAmbientFx, unlockAdminKey: unlockAdminKey, unlockAdminFromStartup: unlockAdminFromStartup, exitAdminMode: exitAdminMode,
    onStartupModeChange: onStartupModeChange, toggleStartupAdv: toggleStartupAdv, onCastleLevelChange: onCastleLevelChange,
    onSavedAcctSelect: onSavedAcctSelect, checkStartupUsername: checkStartupUsername, deleteAccountFromStartup: deleteAccountFromStartup, completeStartup: completeStartup,
    imgErr: imgErr, toggleOverrideUI: toggleOverrideUI, onNameHold: onNameHold, openMsOverlay: openMsOverlay,
    toggleChip: toggleChip, toggleAllChips: toggleAllChips, toggleGrp: toggleGrp, toggleChestTray: toggleChestTray,
    renderStatus: renderStatus, renderPlanner: renderPlanner, applyPlannerToOwned: applyPlannerToOwned, resetPlannerTargets: resetPlannerTargets,
    onGradeStageSelect: onGradeStageSelect, setStageClean: setStageClean, toggleInteractiveSliders: toggleInteractiveSliders,
    onStatSliderChange: onStatSliderChange, applyInteractivePlan: applyInteractivePlan, setGraphMetric: setGraphMetric,
    recordHistorySnapshot: recordHistorySnapshot, deleteHistoryEntry: deleteHistoryEntry,
    renderGallery: renderGallery, selectGal: selectGal, openGalPopup: openGalPopup, switchPrimerSub: switchPrimerSub,
    renderRoiDrawer: renderRoiDrawer, applyRoiPlan: applyRoiPlan, applyCustomUsdModal: applyCustomUsdModal, resetCustomUsdTier: resetCustomUsdTier,
    switchDSub: switchDSub, loadBldgIntoAdminEditor: loadBldgIntoAdminEditor, saveAdminEditorBldg: saveAdminEditorBldg,
    revertAdminBldgOverride: revertAdminBldgOverride, deleteAdminCustomBldg: deleteAdminCustomBldg,
    openAdminStatModal: openAdminStatModal, openNoteFromAdminModal: openNoteFromAdminModal, saveAdminStatModal: saveAdminStatModal,
    onPricingChange: onPricingChange, resetPricingDefault: resetPricingDefault, onImgDirChange: onImgDirChange,
    openQuickEdit: openQuickEdit, saveQuickEdit: saveQuickEdit, openNoteModal: openNoteModal, saveNoteModal: saveNoteModal,
    onGenNotesInput: onGenNotesInput, loadTabBldgNote: loadTabBldgNote, saveTabBldgNote: saveTabBldgNote,
    saveAllNow: saveAllNow, switchProfile: switchProfile, createNewProfile: createNewProfile, toggleProfPassIn: toggleProfPassIn,
    openDeleteProfileModal: openDeleteProfileModal, confirmDeleteProfileFinal: confirmDeleteProfileFinal,
    promptClearStatus: promptClearStatus, confirmClearStatus: confirmClearStatus,
    exportBackup: exportBackup, importBackupFile: importBackupFile, r2Sync: r2Sync,
    toggleBrokenStarSecret: toggleBrokenStarSecret, hideMusicSecret: hideMusicSecret, openMusicDrawer: openMusicDrawer,
    bsSelectTrack: bsSelectTrack, bsPrev: bsPrev, bsNext: bsNext, bsTogglePlay: bsTogglePlay, bsSetVol: bsSetVol,
    switchTab: switchTab, jumpPool: jumpPool, renderActiveTab: renderActiveTab
  };

  window.SKYLOFT_UI = api;
  for (var fn in api) {
    if (api.hasOwnProperty(fn) && typeof api[fn] === "function") {
      window[fn] = api[fn];
    }
  }
})();