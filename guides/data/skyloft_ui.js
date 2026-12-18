// ============================================================================
// SKYLOFT GARDEN MODULAR UI CONTROLLER (data/skyloft_ui.js) — PURE ES5 (v4.0)
// Compatibility: Android 5.1+ WebView / Offline file:// / Modern Browsers
//
// OVERRIDE / SINGLE-FILE DESIGN:
// - Placed in data/skyloft_ui.js (separate from skyloft_img/).
// - Uses window.SKYLOFT_ENGINE (data/skyloft_engine.js v4.0) & window.SKYLOFT_DATA.
// - Exposes window.SKYLOFT_UI and binds global event handlers for the HTML shell.
// - To reintegrate into a single standalone HTML file later, paste this entire
//   file between /* === START_INLINE_UI_SLOT === */ and
//   /* === END_INLINE_UI_SLOT === */.
// ============================================================================
(function (global) {
  'use strict';

  var E = null; // Bound to window.SKYLOFT_ENGINE on init()

  /* --------------------------------------------------------------------------
     1. UI RUNTIME STATE & ANDROID 5.1 PERFORMANCE CONTROLS
     -------------------------------------------------------------------------- */
  var activeTab = "status";
  var chestTrayOpen = true;
  var filterTrayOpen = { st: true, pl: true, gal: true };
  var customTier1Usd = 0;
  var interactiveSlidersOn = false;
  var sliderTargets = {};
  var sliderSoftStops = {};
  var sliderBudgetCaps = {};
  var sliderThrottleTimer = null;
  var lastSliderResult = null;
  var selectedGalId = "";
  var graphMetric = "pct"; // "pct" | "eff" | "leth" | "spent"
  var lastRoiPlans = [];
  var lastCustomRoiResult = null;
  var collapsedGroups = {};
  var collapsedSets = {};
  var holdTimer = null;
  var holdFired = false;
  var npCtx = null;
  var npBuf = "0";
  var budgetModalCtx = null;
  var lastAdoptPlainText = "";
  var lastOrientation = null;
  var resolvedImgBase = ""; // Caches first working local image folder for Android 5.1 speed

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
    clearTimeout(global._skyloftToastT);
    global._skyloftToastT = setTimeout(function () { t.style.display = "none"; }, 2600);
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

  /* --------------------------------------------------------------------------
     2. TOUCH HOLD GUARD, SITUATIONAL MILESTONE NUMPAD & BUDGET-LIMIT POPUP (V4)
     -------------------------------------------------------------------------- */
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

  function buildSituationalQuickRow(kind, id, maxVal, minVal, subField) {
    var box = $("np-quick-row");
    if (!box) return;
    var p = E.getActiveProf();
    var b = (kind === "own" || kind === "dest") ? E.findBldg(id) : null;
    var ow = b ? (p.owned[id] || { lv: 0, spare: 0, frags: 0 }) : null;

    // V4 PLANNER DESTINATION MILESTONE BUTTONS (Shows bonus text inside each button + budget states)
    if (kind === "dest" && b) {
      var msBtns = E.getPlannerMilestoneButtons(id);
      var mh = "", mi;
      for (mi = 0; mi < msBtns.length; mi++) {
        var mb = msBtns[mi];
        if (mb.passed) {
          mh += '<button type="button" class="np-ms-btn np-ms-passed" disabled>' +
            '<span class="np-ms-lv">Lv.' + mb.lv + ' &#10004;</span>' +
            '<span class="np-ms-bon">' + E.esc(mb.bonus) + '</span></button>';
        } else if (mb.achievable) {
          mh += '<button type="button" class="np-ms-btn np-ms-ok" onclick="npPickMilestone(' + mb.lv + ',true)">' +
            '<span class="np-ms-lv">Lv.' + mb.lv + '</span>' +
            '<span class="np-ms-bon">' + E.esc(mb.bonus) + '</span></button>';
        } else {
          mh += '<button type="button" class="np-ms-btn np-ms-locked" onclick="npPickMilestone(' + mb.lv + ',false)">' +
            '<span class="np-ms-lv">&#128274; Lv.' + mb.lv + ' (+$' + mb.extraUsd.toFixed(2) + ')</span>' +
            '<span class="np-ms-bon">' + E.esc(mb.bonus) + '</span></button>';
        }
      }
      box.innerHTML = mh;
      box.style.display = mh ? "block" : "none";
      return;
    }

    var chips = [];
    if (kind === "own" && subField === "lv" && b) {
      var nxtMs = E.getNextMilestoneLv(b, ow.lv || 0);
      chips.push({ lbl: "Lv.0", val: 0 });
      if (nxtMs > (ow.lv || 0) && nxtMs < b.maxLv) chips.push({ lbl: "MS Lv." + nxtMs, val: nxtMs });
      if (b.maxLv >= 25 && nxtMs !== 25) chips.push({ lbl: "Lv.25", val: 25 });
      chips.push({ lbl: "Max (" + b.maxLv + ")", val: b.maxLv });
    } else if (kind === "own" && subField === "spare" && b) {
      var tgtS = Math.max((ow.lv || 0) + 1, p.targets[id] || E.getNextMilestoneLv(b, ow.lv || 0));
      var needCop = Math.ceil(E.getFragsShortfallForLv(b, ow, tgtS) / (E.getEffectivePricing().fragsPerBldg || 100));
      chips.push({ lbl: "0", val: 0 });
      chips.push({ lbl: "+5", add: 5 });
      chips.push({ lbl: "+20", add: 20 });
      if (needCop > 0) chips.push({ lbl: "Need +" + needCop, add: needCop });
    } else if (kind === "own" && subField === "frags" && b) {
      var tgtF = Math.max((ow.lv || 0) + 1, p.targets[id] || E.getNextMilestoneLv(b, ow.lv || 0));
      var needFr = E.getFragsShortfallForLv(b, ow, tgtF);
      chips.push({ lbl: "0", val: 0 });
      chips.push({ lbl: "+50", add: 50 });
      chips.push({ lbl: "+100", add: 100 });
      if (needFr > 0) chips.push({ lbl: "Need +" + needFr, add: needFr });
    } else if (kind === "ch") {
      chips.push({ lbl: "0", val: 0 });
      chips.push({ lbl: "+100", add: 100 });
      chips.push({ lbl: "+1,000", add: 1000 });
      chips.push({ lbl: "+4,000", add: 4000 });
    } else if (kind === "rw") {
      chips.push({ lbl: "0", val: 0 });
      chips.push({ lbl: "+5", add: 5 });
      chips.push({ lbl: "+20", add: 20 });
      chips.push({ lbl: "+50", add: 50 });
    } else if (kind === "plan_budget" || kind === "roi_usd") {
      chips.push({ lbl: "$0", val: 0 });
      chips.push({ lbl: "$10", val: 10 });
      chips.push({ lbl: "$25", val: 25 });
      chips.push({ lbl: "$100", val: 100 });
    }

    var h = "", i;
    for (i = 0; i < chips.length; i++) {
      var c = chips[i];
      if (c.add !== undefined) {
        h += '<button type="button" class="np-quick-btn" onclick="npAdd(' + c.add + ')">' + E.esc(c.lbl) + '</button>';
      } else {
        h += '<button type="button" class="np-quick-btn" onclick="npSetVal(' + c.val + ')">' + E.esc(c.lbl) + '</button>';
      }
    }
    box.innerHTML = h;
    box.style.display = h ? "block" : "none";
  }

  function npPickMilestone(lv, achievable) {
    if (!npCtx) return;
    if (achievable) {
      npSetVal(lv);
      closeNumpad(true);
      return;
    }
    // Over current stock + budget -> open Budget Limit Popup for this monument!
    var bId = npCtx.id;
    var cb = npCtx.onDone;
    closeModal("numpad-modal");
    npCtx = null;
    openMonumentBudgetLimitModal(bId, lv, cb);
  }

  function openNumpad(kind, id, maxVal, subField, onDoneCb) {
    var p = E.getActiveProf(), cur = 0, minVal = 0, title = "Enter Value", subHint = "";
    if (kind === "ch") {
      cur = (p.chests && p.chests[id]) || 0;
      title = E.POOL_CHEST_LBL[id] || (id + " Chests");
      subHint = "Bag Pool Choice Chests";
    } else if (kind === "rw") {
      cur = (p.rwChests && p.rwChests[id]) || 0;
      title = E.RW_CHEST_LBL[id] || id;
      subHint = "Choice Chest I / II / III Stock";
    } else if (kind === "own") {
      var b = E.findBldg(id), ow = p.owned[id] || { lv: 0, spare: 0, frags: 0 };
      cur = ow[subField] || 0;
      title = (b ? b.name : id) + " \u2022 " + (subField === "lv" ? "Current Lv" : (subField === "spare" ? "Spare Lv.1" : "Fragments"));
      if (b) subHint = "Max Lv." + b.maxLv + " | " + E.getPrimaryScalingText(b, true);
    } else if (kind === "dest") {
      var b2 = E.findBldg(id), ow2 = p.owned[id] || { lv: 0 };
      minVal = ow2.lv || 0;
      cur = Math.max(minVal, p.targets[id] || 0);
      title = (b2 ? b2.name : id) + " \u2022 Target Lv";
      if (b2) subHint = "Cur Lv." + minVal + " \u2192 Max Lv." + b2.maxLv + " | Active Budget: $" + E.getPlanBudgetUsd().toFixed(2);
    } else if (kind === "plan_budget") {
      cur = Math.round(E.getPlanBudgetUsd());
      title = "Active Plan Budget ($ USD)";
      subHint = "Caps Planner +, Sliders & Milestone Buttons";
    } else if (kind === "roi_usd") {
      cur = Math.round(parseFloat($("roi-custom-budget") ? $("roi-custom-budget").value : customTier1Usd) || 0);
      title = "ROI Budget ($ USD)";
      subHint = "Enter available USD spend";
    }

    npCtx = { kind: kind, id: id, max: maxVal || 999999, min: minVal, sub: subField || "", onDone: onDoneCb || null };
    npBuf = String(cur);
    if ($("np-title")) $("np-title").textContent = title;
    if ($("np-hint")) $("np-hint").textContent = subHint;
    if ($("np-display")) $("np-display").textContent = npBuf;
    buildSituationalQuickRow(kind, id, npCtx.max, minVal, subField);
    openModal("numpad-modal");
  }

  function npSetVal(v) {
    if (npCtx) v = Math.min(npCtx.max, Math.max(npCtx.min, parseInt(v, 10) || 0));
    npBuf = String(v);
    if ($("np-display")) $("np-display").textContent = npBuf;
  }
  function npDigit(d) {
    npBuf = (npBuf === "0") ? String(d) : (npBuf + String(d));
    var v = parseInt(npBuf, 10) || 0;
    if (npCtx && v > npCtx.max) npBuf = String(npCtx.max);
    if ($("np-display")) $("np-display").textContent = npBuf;
  }
  function npAdd(n) {
    var v = (parseInt(npBuf, 10) || 0) + n;
    if (npCtx) v = Math.min(npCtx.max, Math.max(npCtx.min, v));
    npBuf = String(v);
    if ($("np-display")) $("np-display").textContent = npBuf;
  }
  function npClear() {
    npBuf = String((npCtx && npCtx.min) || 0);
    if ($("np-display")) $("np-display").textContent = npBuf;
  }
  function npBack() {
    npBuf = npBuf.length > 1 ? npBuf.substring(0, npBuf.length - 1) : "0";
    if ($("np-display")) $("np-display").textContent = npBuf;
  }
  function npMax() {
    if (!npCtx) return;
    if (npCtx.kind === "dest") {
      var fit = E.evalTargetLevelBudgetFit(npCtx.id, npCtx.max);
      if (fit && !fit.fits) {
        var bId = npCtx.id, maxLv = npCtx.max, cb = npCtx.onDone;
        closeModal("numpad-modal");
        npCtx = null;
        openMonumentBudgetLimitModal(bId, maxLv, cb);
        return;
      }
    }
    npBuf = String(npCtx.max);
    if ($("np-display")) $("np-display").textContent = npBuf;
  }

  function closeNumpad(commit) {
    closeModal("numpad-modal");
    if (!commit || !npCtx) { npCtx = null; return; }
    var ctx = npCtx;
    npCtx = null;
    var v = Math.max(ctx.min, Math.min(ctx.max, parseInt(npBuf, 10) || 0));
    var p = E.getActiveProf();

    if (ctx.kind === "ch") {
      p.chests[ctx.id] = v;
      var el = $("btn-ch-" + ctx.id);
      if (el) el.textContent = E.fmtNum(v);
      E.invalidateCache();
      E.queueSave();
      if (activeTab === "planner") renderPlanner();
      else if (activeTab === "grading") renderGrading();
    } else if (ctx.kind === "rw") {
      p.rwChests[ctx.id] = v;
      var rel = $("btn-rw-" + ctx.id);
      if (rel) rel.textContent = E.fmtNum(v);
      E.invalidateCache();
      E.queueSave();
      if (activeTab === "planner") renderPlanner();
      else if (activeTab === "grading") renderGrading();
    } else if (ctx.kind === "own") {
      if (!p.owned[ctx.id]) p.owned[ctx.id] = { lv: 0, spare: 0, frags: 0 };
      p.owned[ctx.id][ctx.sub] = v;
      if (ctx.sub === "lv" && (p.targets[ctx.id] || 0) < v) p.targets[ctx.id] = v;
      E.invalidateCache();
      E.queueSave();
      if (activeTab === "status") {
        // If this monument belongs to a Set, full re-render updates glow & Sets table cleanly
        if (E.getSetForPiece(ctx.id)) renderStatus();
        else { patchStatusRow(ctx.id); renderStatusGradeBanner(); }
      } else if (activeTab === "planner") {
        renderPlanner();
      } else if (activeTab === "gallery") {
        patchGalleryCard(ctx.id);
        if (selectedGalId === ctx.id) renderGalShowcase(E.findBldg(ctx.id));
      } else {
        renderActiveTab();
      }
    } else if (ctx.kind === "dest") {
      // Check if manually entered target exceeds current stock + active budget
      var curDest = Math.max((p.owned[ctx.id] && p.owned[ctx.id].lv) || 0, p.targets[ctx.id] || 0);
      if (v > curDest) {
        var fit = E.evalTargetLevelBudgetFit(ctx.id, v);
        if (fit && !fit.fits) {
          openMonumentBudgetLimitModal(ctx.id, v, ctx.onDone);
          return;
        }
      }
      p.targets[ctx.id] = v;
      E.invalidateCache();
      E.queueSave();
      if (activeTab === "planner") {
        renderPlanner();
      } else if (activeTab === "gallery") {
        patchGalleryCard(ctx.id);
        if (selectedGalId === ctx.id) renderGalShowcase(E.findBldg(ctx.id));
      } else {
        renderActiveTab();
      }
    } else if (ctx.kind === "plan_budget") {
      E.setPlanBudgetUsd(v);
      syncBudgetDisplays();
      renderActiveTab();
      toast("Active Plan Budget set to $" + v);
    } else if (ctx.kind === "roi_usd") {
      customTier1Usd = v;
      if ($("roi-custom-budget")) $("roi-custom-budget").value = v;
      renderRoiDrawer();
      runCustomRoiFromDrawer();
    }

    if (ctx.onDone) ctx.onDone(v);
  }

  function syncBudgetDisplays() {
    var bUsd = E.getPlanBudgetUsd();
    if ($("pl-budget-btn")) $("pl-budget-btn").textContent = "$" + bUsd.toFixed(2);
    if ($("gr-budget-btn")) $("gr-budget-btn").textContent = "$" + bUsd.toFixed(2);
  }

  /* --------------------------------------------------------------------------
     3. BUDGET LIMIT DECISION MODAL (SHARED BY SLIDERS & PLANNER MILESTONES — V4)
     -------------------------------------------------------------------------- */
  function openMonumentBudgetLimitModal(bldgId, desiredLv, onDoneCb) {
    var opts = E.getMonumentBudgetUpgradeOptions(bldgId, desiredLv);
    if (!opts || !opts.b) return;
    var d = opts.desired, m = opts.maxLevel;
    budgetModalCtx = {
      mode: "monument",
      bldgId: bldgId,
      desiredLv: desiredLv,
      desiredReqUsd: d ? d.newRequiredBudgetUsd : opts.currentBudgetUsd,
      maxLv: opts.b.maxLv,
      maxReqUsd: m ? m.newRequiredBudgetUsd : opts.currentBudgetUsd,
      onDone: onDoneCb || null
    };

    if ($("blm-title")) $("blm-title").textContent = "Budget Limit \u2022 " + opts.b.name;
    if ($("blm-msg")) {
      $("blm-msg").innerHTML =
        "Reaching <strong>Lv." + desiredLv + "</strong> on <strong>" + E.esc(opts.b.name) + "</strong> exceeds your current stock and active budget (<strong>$" + opts.currentBudgetUsd.toFixed(2) + "</strong>).<br>" +
        "<span style='color:#94a3b8;'>Choose a bundle option below to raise your budget and apply it, or leave your budget as is:</span>";
    }

    var btn1 = $("blm-btn-opt1"), btn2 = $("blm-btn-opt2");
    if (btn1 && d) {
      btn1.style.display = "block";
      btn1.innerHTML = "&#9889; Raise Budget to $" + d.newRequiredBudgetUsd.toFixed(2) + " (+$" + d.extraUsdNeeded.toFixed(2) + ") &rarr; Set Lv." + desiredLv +
        "<div style='font-size:0.6rem;font-weight:600;opacity:0.9;'>" + E.esc(opts.b.gen) + " Packs: " + E.esc(d.packDesc) + " (" + E.fmtNum(d.newCostUnits) + " " + E.esc(d.curr) + " total)</div>";
    }
    if (btn2 && m) {
      btn2.style.display = (desiredLv < opts.b.maxLv) ? "block" : "none";
      btn2.innerHTML = "&#128081; Raise Budget to $" + m.newRequiredBudgetUsd.toFixed(2) + " (+$" + m.extraUsdNeeded.toFixed(2) + ") &rarr; Max Lv." + opts.b.maxLv +
        "<div style='font-size:0.6rem;font-weight:600;opacity:0.9;'>" + E.esc(opts.b.gen) + " Packs: " + E.esc(m.packDesc) + " (" + E.fmtNum(m.newCostUnits) + " " + E.esc(m.curr) + " total)</div>";
    }
    if ($("blm-custom-usd")) $("blm-custom-usd").value = d ? d.newRequiredBudgetUsd.toFixed(2) : opts.currentBudgetUsd.toFixed(2);
    openModal("budget-limit-modal");
  }

  function openSliderBudgetLimitModal(bucketKey) {
    var info = E.calcCategoryNextStepAndMaxCost(bucketKey, sliderTargets);
    if (!info) return;
    budgetModalCtx = {
      mode: "slider",
      bucketKey: bucketKey,
      info: info
    };

    if ($("blm-title")) $("blm-title").textContent = "Out of Stock / Budget Cap \u2022 " + bucketKey;
    if ($("blm-msg")) {
      $("blm-msg").innerHTML =
        "You have reached the maximum achievable <strong>" + E.esc(bucketKey) + "</strong> (<strong>" + info.cappedPct.toFixed(1) + "%</strong>) with your current inventory and <strong>$" + info.currentBudgetUsd.toFixed(2) + "</strong> budget.<br>" +
        "<span style='color:#94a3b8;'>To proceed higher in this category, buy the next pack, maximize the category, or enter a new budget:</span>";
    }

    var btn1 = $("blm-btn-opt1"), btn2 = $("blm-btn-opt2");
    if (btn1) {
      if (info.nextStep && info.nextStep.possible) {
        btn1.style.display = "block";
        btn1.innerHTML = "&#9889; Buy Next Pack (+$" + info.nextStep.extraUsd.toFixed(2) + " &rarr; $" + info.nextStep.newTotalBudgetUsd.toFixed(2) + " Budget)" +
          "<div style='font-size:0.6rem;font-weight:600;opacity:0.9;'>" + E.esc(info.nextStep.pool) + " [" + E.esc(info.nextStep.packDesc) + "] &bull; " + E.esc(info.nextStep.bldgName) + " &rarr; Lv." + info.nextStep.toLv + "</div>";
      } else {
        btn1.style.display = "none";
      }
    }
    if (btn2) {
      if (info.maxCategory && info.maxCategory.possible) {
        btn2.style.display = "block";
        btn2.innerHTML = "&#128081; Maximize " + E.esc(bucketKey) + " (" + info.maxCategory.predPct.toFixed(1) + "%) &bull; +$" + info.maxCategory.extraUsd.toFixed(2) + " ($" + info.maxCategory.newTotalBudgetUsd.toFixed(2) + " Total)" +
          "<div style='font-size:0.6rem;font-weight:600;opacity:0.9;'>" + E.fmtNum(info.maxCategory.totPacks) + " bundle(s) = " + E.fmtNum(info.maxCategory.totCostUnits) + " " + E.esc(info.maxCategory.curr) + "</div>";
      } else {
        btn2.style.display = "none";
      }
    }
    if ($("blm-custom-usd")) {
      var sugg = (info.nextStep && info.nextStep.possible) ? info.nextStep.newTotalBudgetUsd : (info.currentBudgetUsd + 10);
      $("blm-custom-usd").value = sugg.toFixed(2);
    }
    openModal("budget-limit-modal");
  }

  function blmApplyOption(optNum) {
    if (!budgetModalCtx) { closeModal("budget-limit-modal"); return; }
    var ctx = budgetModalCtx;
    budgetModalCtx = null;
    closeModal("budget-limit-modal");

    if (ctx.mode === "monument") {
      var p = E.getActiveProf();
      if (optNum === 1) {
        E.setPlanBudgetUsd(ctx.desiredReqUsd);
        p.targets[ctx.bldgId] = ctx.desiredLv;
        toast("Budget updated to $" + ctx.desiredReqUsd.toFixed(2) + " & Target set to Lv." + ctx.desiredLv);
      } else if (optNum === 2) {
        E.setPlanBudgetUsd(ctx.maxReqUsd);
        p.targets[ctx.bldgId] = ctx.maxLv;
        toast("Budget updated to $" + ctx.maxReqUsd.toFixed(2) + " & Target set to Max Lv." + ctx.maxLv);
      }
      E.invalidateCache();
      E.queueSave();
      syncBudgetDisplays();
      renderActiveTab();
      if (ctx.onDone) ctx.onDone(p.targets[ctx.bldgId]);
    } else if (ctx.mode === "slider") {
      var info = ctx.info;
      if (optNum === 1 && info.nextStep && info.nextStep.possible) {
        E.setPlanBudgetUsd(info.nextStep.newTotalBudgetUsd);
        syncBudgetDisplays();
        recalcSliderCapsAndSolve(ctx.bucketKey, 100, false);
        toast("Budget raised to $" + info.nextStep.newTotalBudgetUsd.toFixed(2) + " for next pack!");
      } else if (optNum === 2 && info.maxCategory && info.maxCategory.possible) {
        E.setPlanBudgetUsd(info.maxCategory.newTotalBudgetUsd);
        syncBudgetDisplays();
        sliderTargets[ctx.bucketKey] = 100;
        recalcSliderCapsAndSolve(ctx.bucketKey, 100, false);
        toast("Budget raised to $" + info.maxCategory.newTotalBudgetUsd.toFixed(2) + " & maximized " + ctx.bucketKey + "!");
      }
    }
  }

  function blmApplyCustomBudget() {
    var val = Math.max(0, parseFloat($("blm-custom-usd") ? $("blm-custom-usd").value : 0) || 0);
    var ctx = budgetModalCtx;
    budgetModalCtx = null;
    closeModal("budget-limit-modal");
    E.setPlanBudgetUsd(val);
    syncBudgetDisplays();

    if (ctx && ctx.mode === "monument") {
      var fit = E.evalTargetLevelBudgetFit(ctx.bldgId, ctx.desiredLv);
      if (fit && fit.fits) {
        E.getActiveProf().targets[ctx.bldgId] = ctx.desiredLv;
        E.invalidateCache(); E.queueSave();
        toast("Budget set to $" + val.toFixed(2) + " & Target Lv." + ctx.desiredLv + " applied!");
      } else {
        toast("Budget set to $" + val.toFixed(2) + " (still short for Lv." + ctx.desiredLv + ").");
      }
      renderActiveTab();
      if (ctx.onDone) ctx.onDone(E.getActiveProf().targets[ctx.bldgId] || 0);
    } else if (ctx && ctx.mode === "slider") {
      recalcSliderCapsAndSolve(ctx.bucketKey, 100, false);
      toast("Budget updated to $" + val.toFixed(2) + "!");
    } else {
      renderActiveTab();
    }
  }

  /* --------------------------------------------------------------------------
     4. JOINED SETS MERGE MODAL & DEDICATED "SETS" TABLE ABOVE G7 (V4)
     -------------------------------------------------------------------------- */
  function openSetMergeModal(pieceId) {
    var info = E.getPieceMergeInfo(pieceId);
    if (!info || !info.set) return;
    var s = info.set, st = info.setState;
    var baseB = E.findBldg(s.baseId);
    $("smm-set-id").value = s.id;
    $("smm-title").textContent = "Merge Set \u2022 " + s.name;

    var desc = '<div class="info-box" style="margin-bottom:7px;">' +
      '<strong>Base Piece Required:</strong> ' + E.esc(baseB ? baseB.name : s.baseId) +
      (st.baseOwnedNow ? ' <span style="color:#34d399;">(&#10004; Owned Lv.' + st.baseLv + ')</span>' : ' <span style="color:#fca5a5;">(&#10006; Not Owned)</span>') + '<br>' +
      '<strong>Full Set Effect (5/5):</strong> <span style="color:#f0b429;">' + E.esc(s.setStat) + ' +' + s.setLv1.toFixed(1) + '% at Lv.1 (+' + s.setStep.toFixed(2) + '%/Lv)</span><br>' +
      '<span style="font-size:0.64rem;color:#94a3b8;">Active Set Level = lowest piece level once all 5 pieces are equipped. Sub pieces attach to the Base piece only.</span>' +
      '</div>';

    var listHtml = "", i, p = E.getActiveProf();
    for (i = 0; i < s.subIds.length; i++) {
      var sid = s.subIds[i], sb = E.findBldg(sid);
      var slv = (p.owned[sid] && p.owned[sid].lv) || 0;
      var already = st.equippedIds.indexOf(sid) !== -1;
      if (already) {
        listHtml += '<div class="set-merge-row"><span style="color:#34d399;">&#10004; ' + E.esc(sb ? sb.name : sid) + ' (Lv.' + slv + ')</span> <span class="bx bx-S" style="float:right;">MERGED</span></div>';
      } else if (slv > 0) {
        listHtml += '<label class="set-merge-row" style="cursor:pointer;">' +
          '<input type="checkbox" class="smm-sub-chk" value="' + sid + '" checked style="width:auto;min-height:auto;margin-right:6px;">' +
          '<strong>' + E.esc(sb ? sb.name : sid) + '</strong> (Owned Lv.' + slv + ') ' +
          '<span class="bx bx-' + E.RAR_SHORT[sb ? sb.rarity : "Blue"] + '" style="float:right;">READY</span></label>';
      } else {
        listHtml += '<div class="set-merge-row" style="opacity:0.45;">&#128274; ' + E.esc(sb ? sb.name : sid) + ' (Unowned)</div>';
      }
    }

    $("smm-body").innerHTML = desc + listHtml;
    if ($("smm-confirm-btn")) {
      $("smm-confirm-btn").style.display = st.canMergeNow ? "block" : "none";
    }
    openModal("set-merge-modal");
  }

  function confirmSetMerge() {
    var setId = $("smm-set-id").value;
    var chks = document.querySelectorAll(".smm-sub-chk");
    var picked = [], i;
    for (i = 0; i < chks.length; i++) {
      if (chks[i].checked) picked.push(chks[i].value);
    }
    var res = E.mergeIntoSet(setId, picked);
    closeModal("set-merge-modal");
    toast(res.msg);
    renderActiveTab();
  }

  function unmergeSetPiece(setId, pieceId) {
    E.unmergeFromSet(setId, pieceId);
    renderActiveTab();
    toast("Unmerged from Set.");
  }

  function toggleSetCard(scope, setId) {
    var k = scope + "_" + setId;
    collapsedSets[k] = !collapsedSets[k];
    renderActiveTab();
  }

  function renderSetsSectionHtml(scope, plan) {
    var isPlanner = (scope === "pl");
    var mergedStates = E.getAllMergedSetStates(isPlanner, null);
    if (!mergedStates.length) return "";

    var p = E.getActiveProf(), h = '<div class="sets-table-wrap"><div class="sets-table-hdr">&#10022; Joined Sets (Equipped Above G7)</div>';
    var i, j;

    for (i = 0; i < mergedStates.length; i++) {
      var st = mergedStates[i], s = st.set;
      var colKey = scope + "_" + s.id;
      var isCol = !!collapsedSets[colKey];
      var setLvTag = st.allEquipped
        ? '<span class="bx bx-G" style="font-size:0.65rem;">SET LV.' + st.setLv + '</span>'
        : '<span class="bx bx-dim" style="font-size:0.63rem;">' + st.equippedIds.length + '/' + s.ids.length + ' EQUIPPED</span>';
      var setBonColor = st.allEquipped ? "#f0b429" : "#94a3b8";

      h += '<div class="set-card">' +
        '<div class="set-card-hdr clearfix" onclick="toggleSetCard(\'' + scope + '\',\'' + s.id + '\')">' +
          '<div style="float:left;">' +
            '<span style="color:#f0b429;font-weight:900;font-size:0.8rem;">' + (isCol ? '&#9654; ' : '&#9660; ') + E.esc(s.name) + '</span> ' + setLvTag +
          '</div>' +
          '<div style="float:right;">' +
            (st.canMergeNow ? '<button type="button" class="btn btn-gold btn-sm" style="margin:0 4px 0 0;padding:2px 6px;" onclick="event.stopPropagation();openSetMergeModal(\'' + s.baseId + '\')">+ Add Subs</button>' : '') +
            '<button type="button" class="btn btn-ghost btn-sm" style="margin:0;padding:2px 6px;" onclick="event.stopPropagation();unmergeSetPiece(\'' + s.id + '\',\'' + s.baseId + '\')">Split All</button>' +
          '</div>' +
        '</div>' +
        '<div class="set-card-summary">' +
          '<div style="font-size:0.7rem;color:' + setBonColor + ';font-weight:800;margin-bottom:3px;">&#9733; Set Effect: ' + E.esc(st.setBonusText) + '</div>' +
          '<div style="font-size:0.66rem;color:#cbd5e1;"><strong>Sum Benefit:</strong> ' + E.statChipsHtml(st.sumStats) + '</div>' +
        '</div>';

      if (!isCol) {
        h += '<div class="set-piece-list">';
        for (j = 0; j < st.equippedIds.length; j++) {
          var pid = st.equippedIds[j], b = E.findBldg(pid);
          if (!b) continue;
          var ow = p.owned[pid] || { lv: 0, spare: 0, frags: 0 };
          var isBase = (pid === s.baseId);
          var isBottle = st.allEquipped && st.bottleneckIds.indexOf(pid) !== -1;
          var rolePill = isBase ? '<span class="bx bx-G">BASE</span>' : '<span class="bx bx-B">SUB</span>';
          var bottlePill = isBottle ? ' <span class="bx" style="background:#3b1219;color:#fca5a5;border-color:#ef4444;" title="Lowest level piece gating next Set Level">MIN LV</span>' : '';

          if (!isPlanner) {
            var lvBtn = '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + pid + '\',' + b.maxLv + ',\'lv\')">Lv.' + ow.lv + '</button>';
            var spBtn = '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + pid + '\',999,\'spare\')">' + ow.spare + '</button>';
            var frBtn = '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + pid + '\',99999,\'frags\')">' + ow.frags + '</button>';
            h += '<div class="set-piece-row clearfix">' +
              '<div class="p-thumb" style="width:40px;height:40px;line-height:38px;">' + buildImgTag(b) + '</div>' +
              '<div class="p-body">' +
                '<div class="p-line">' + rolePill + ' ' + holdNameHtml(b) + ' ' + rarBadgeHtml(b.rarity) + bottlePill +
                  (!isBase ? ' <button type="button" class="ms-btn" style="float:right;color:#fca5a5;border-color:#7f1d1d;" onclick="unmergeSetPiece(\'' + s.id + '\',\'' + pid + '\')">Unmerge</button>' : '') +
                '</div>' +
                '<div class="p-line">Lv: ' + lvBtn + ' &nbsp;Sp: ' + spBtn + ' &nbsp;Fr: ' + frBtn + ' &nbsp;' + E.statChipsHtml(E.getStatsAtLv(b, ow.lv)) + '</div>' +
              '</div></div>';
          } else {
            var dest = Math.max(ow.lv || 0, p.targets[pid] || 0);
            var pe = (plan && plan.perB && plan.perB[pid]) ? plan.perB[pid] : null;
            var stepperHtml = buildDestStepperHtml(b, ow.lv || 0, dest);
            h += '<div class="set-piece-row clearfix">' +
              '<div class="p-thumb" style="width:40px;height:40px;line-height:38px;">' + buildImgTag(b) + '</div>' +
              '<div class="p-body">' +
                '<div class="p-line">' + rolePill + ' ' + holdNameHtml(b) + ' ' + rarBadgeHtml(b.rarity) + bottlePill + '</div>' +
                '<div class="p-line">Cur: <button type="button" class="cur-hold-pill" onclick="openHybridModal(\'' + pid + '\')">Lv.' + (ow.lv || 0) + '</button> &rarr; ' + stepperHtml + '</div>' +
                (pe ? '<div class="src-tag-line">' + E.esc(pe.sourceText) + '</div>' : '') +
              '</div></div>';
          }
        }
        h += '</div>';
      }
      h += '</div>';
    }
    h += '</div>';
    return h;
  }

  /* --------------------------------------------------------------------------
     5. ADOPT PLAN ACTIONABLE CHECKLIST MODAL (GROUPED BY CHEST TYPE — V4)
     -------------------------------------------------------------------------- */
  function openAdoptPlanModal() {
    var plan = E.computePlan();
    var cl = plan.adoptChecklist;
    if (plan.totCop <= 0) {
      toast("No upgrades planned yet — use + or Dest Lv to plan upgrades first.");
      return;
    }
    lastAdoptPlainText = cl.plainText || "";

    var h = '<div class="info-box" style="margin-bottom:7px;">' +
      '<strong>Upgrades Ready:</strong> ' + E.fmtNum(plan.totCop) + ' copies &bull; ' +
      '<strong>Bundles:</strong> ' + E.fmtNum(plan.totPacks) + ' (' + E.fmtNum(plan.totCost) + ' ' + E.esc(plan.curr) +
      (plan.totUsd > 0 ? ', ~$' + plan.totUsd.toFixed(2) : '') + ') &bull; ' +
      '<strong style="color:#34d399;">+' + Math.max(0, plan.destL - plan.curL).toFixed(1) + ' Lethality</strong>' +
      '</div>';

    // 1. Store Purchases
    if (cl.purchases.length) {
      h += '<div class="d-card" style="border-color:#f0b429;"><div class="sec-title" style="margin-bottom:4px;">1. Store Bundles to Buy</div>';
      for (var pi = 0; pi < cl.purchases.length; pi++) {
        var pu = cl.purchases[pi];
        h += '<div style="font-size:0.7rem;padding:2px 0;border-bottom:1px solid #153258;">' +
          '<strong>' + E.esc(pu.pool) + ':</strong> ' + pu.packs + ' pack(s) [' + E.esc(pu.breakdown.join(" + ")) + '] = ' +
          '<strong style="color:#f0b429;">' + E.fmtNum(pu.cost) + ' ' + E.esc(plan.curr) + '</strong> (~$' + pu.usd.toFixed(2) + ')' +
          ' &bull; <span style="color:#34d399;">' + E.fmtNum(pu.leftoverChests) + ' rem</span></div>';
      }
      h += '</div>';
    }

    // 2. Chests to Open — Grouped by Chest Type (G7..S, Choice III..I)
    if (cl.chestGroups.length) {
      h += '<div class="d-card" style="border-color:#38bdf8;"><div class="sec-title" style="margin-bottom:4px;">2. Chests to Open (By Chest Type)</div>';
      for (var gi = 0; gi < cl.chestGroups.length; gi++) {
        var cg = cl.chestGroups[gi];
        h += '<div class="adopt-grp-hdr">' + E.esc(cg.title) + ' <span style="float:right;color:#f0b429;">' + E.fmtNum(cg.totalChests) + ' chests</span></div>';
        for (var ii = 0; ii < cg.items.length; ii++) {
          var ci = cg.items[ii];
          h += '<div class="adopt-grp-item">' +
            '<span class="adopt-cnt">' + E.fmtNum(ci.chests) + '</span> ' +
            '<strong>' + E.esc(ci.name) + '</strong> ' +
            '<span style="color:#94a3b8;font-size:0.63rem;">(Lv.' + ci.fromLv + ' &rarr; Lv.' + ci.toLv + ')</span></div>';
        }
      }
      h += '</div>';
    }

    // 3. Spare Inventory Used
    if (cl.invUsedList.length) {
      h += '<div class="d-card"><div class="sec-title" style="margin-bottom:4px;">3. Spare Inventory Used</div>';
      for (var vi = 0; vi < cl.invUsedList.length; vi++) {
        var iv = cl.invUsedList[vi];
        h += '<div style="font-size:0.68rem;padding:2px 0;border-bottom:1px solid #153258;">' +
          '&bull; <strong>' + E.esc(iv.name) + ':</strong> ' + E.fmtCopies(iv.copies) + ' copies (' +
          iv.spareUsed + ' spare, ' + iv.fragsUsed + ' frags)</div>';
      }
      h += '</div>';
    }

    if ($("adopt-plan-body")) $("adopt-plan-body").innerHTML = h;
    openModal("adopt-plan-modal");
  }

  function copyAdoptChecklist() {
    if (!lastAdoptPlainText) return;
    var ta = document.createElement("textarea");
    ta.value = lastAdoptPlainText;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast("Checklist copied to clipboard!"); }
    catch (e) { toast("Copy not supported on this browser."); }
    document.body.removeChild(ta);
  }

  function confirmAdoptPlanApply() {
    closeModal("adopt-plan-modal");
    applyPlannerToOwned();
  }

  /* --------------------------------------------------------------------------
     6. HYBRID MONUMENT MODAL & DISCREET COST FORMATTER
     -------------------------------------------------------------------------- */
  function openHybridModal(id) {
    var b = E.findBldg(id);
    if (!b) return;
    var p = E.getActiveProf();
    var ow = p.owned[id] || { lv: 0, spare: 0, frags: 0 };
    var dest = Math.max(ow.lv || 0, p.targets[id] || 0);
    var enabled = E.isMonumentEnabled(b);

    $("hyb-id").value = id;
    $("hyb-title").textContent = b.name + " (" + b.gen + " " + b.rarity + ")";
    $("hyb-scale").textContent = E.getPrimaryScalingText(b, false);

    $("hyb-btn-lv").textContent = "Lv." + (ow.lv || 0);
    $("hyb-btn-spare").textContent = E.fmtNum(ow.spare || 0);
    $("hyb-btn-frags").textContent = E.fmtNum(ow.frags || 0);
    $("hyb-btn-dest").textContent = "Lv." + dest;

    var enBtn = $("hyb-toggle-en");
    if (enBtn) {
      enBtn.textContent = enabled ? "\u2714 Enabled in Formulas (Tap to Disable)" : "\u2716 Disabled in Formulas (Tap to Enable)";
      enBtn.className = "btn btn-sm btn-block " + (enabled ? "btn-gold" : "btn-danger");
    }

    var mInfo = E.getPieceMergeInfo(id);
    if ($("hyb-merge-btn")) {
      if (mInfo && mInfo.canMerge) {
        $("hyb-merge-btn").style.display = "block";
        $("hyb-merge-btn").textContent = "\u2726 Merge Into " + mInfo.set.name;
      } else {
        $("hyb-merge-btn").style.display = "none";
      }
    }

    var evalDest = (dest > (ow.lv || 0)) ? dest : b.maxLv;
    var costInfo = E.calcSingleMonumentCost(id, ow.lv || 0, evalDest, true);
    if ($("hyb-cost-box") && costInfo) {
      $("hyb-cost-box").innerHTML = formatSingleCostHtml(costInfo, dest > (ow.lv || 0) ? "To Dest Lv." + evalDest : "To Max Lv." + evalDest);
    }

    if ($("hyb-note-ta")) $("hyb-note-ta").value = (p.bldgNotes && p.bldgNotes[id]) || "";
    if ($("hyb-admin-btn")) $("hyb-admin-btn").style.display = E.state.adminActive ? "inline-block" : "none";
    openModal("hybrid-edit-modal");
  }

  function hybEditField(kind, subField) {
    var id = $("hyb-id").value;
    var b = E.findBldg(id);
    if (!b) return;
    var maxV = (kind === "dest" || subField === "lv") ? b.maxLv : (subField === "spare" ? 999 : 99999);
    openNumpad(kind, id, maxV, subField, function () {
      openHybridModal(id);
    });
  }

  function hybOpenMerge() {
    var id = $("hyb-id").value;
    closeModal("hybrid-edit-modal");
    openSetMergeModal(id);
  }

  function hybToggleEnabled() {
    var id = $("hyb-id").value;
    var next = E.toggleMonumentEnabled(id);
    openHybridModal(id);
    renderActiveTab();
    toast((next ? "Enabled " : "Disabled ") + (E.findBldg(id) ? E.findBldg(id).name : id));
  }

  function hybSaveNote() {
    var id = $("hyb-id").value, txt = $("hyb-note-ta").value, p = E.getActiveProf();
    if (!p.bldgNotes) p.bldgNotes = {};
    if (txt.replace(/\s+/g, "")) p.bldgNotes[id] = txt;
    else delete p.bldgNotes[id];
    E.queueSave();
    loadTabBldgNote();
    if (activeTab === "status") patchStatusRow(id);
    else if (activeTab === "planner") renderPlanner();
    toast("Saved building note!");
  }

  function hybOpenAdmin() {
    var id = $("hyb-id").value;
    closeModal("hybrid-edit-modal");
    openAdminStatModal(id);
  }

  function formatSingleCostHtml(info, heading) {
    if (!info) return "";
    if (info.grossCopies <= 0) {
      return "<strong>" + E.esc(heading) + ":</strong> <span style='color:#34d399;'>Already at target level!</span>";
    }
    var invParts = [];
    if (info.ownFragsUsed > 0) invParts.push(E.fmtNum(info.ownFragsUsed) + " own frags");
    var rk;
    for (rk in info.rwUsed) {
      if (info.rwUsed.hasOwnProperty(rk) && info.rwUsed[rk] > 0) {
        invParts.push(info.rwUsed[rk] + "x " + (E.RW_CHEST_LBL[rk] || rk));
      }
    }
    if (info.bagPoolUsed > 0) invParts.push(E.fmtNum(info.bagPoolUsed) + " bag " + info.b.gen + " chests");
    var invTxt = invParts.length ? invParts.join(", ") : "None";
    var storeTxt = info.storeCost > 0
      ? ("<strong style='color:#f0b429;'>" + info.storePacks + " pack(s)</strong> = " + E.fmtNum(info.storeCost) + " " + E.esc(info.curr) +
        (info.storeUsd > 0 ? " (~$" + info.storeUsd.toFixed(2) + ")" : ""))
      : "<span style='color:#34d399;font-weight:800;'>FREE (Covered by Bag Stock!)</span>";

    return "<strong>" + E.esc(heading) + ":</strong> " + E.fmtNum(info.grossCopies) + " copies (" + E.fmtNum(info.grossFrags) + " frags)<br>" +
      "<span style='color:#7dd3fc;'>Inventory Used:</span> " + invTxt + "<br>" +
      "<span style='color:#f0b429;'>Store Needed:</span> " + storeTxt +
      (info.lethGain > 0 ? " &bull; <span style='color:#34d399;'>+" + info.lethGain.toFixed(1) + " Leth</span>" : "");
  }

  /* --------------------------------------------------------------------------
     7. THEMES, ANDROID 5.1 LITE MODE, AMBIENT FX & STARTUP MODAL
     -------------------------------------------------------------------------- */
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
    var on = (E.state.storeData.ambientFx !== false) && !E.state.storeData.liteMode;
    var cls = document.body.className.replace(/\bfx-off\b/g, "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    document.body.className = on ? cls : (cls + " fx-off");
    if ($("cfg-ambient-fx")) $("cfg-ambient-fx").checked = (E.state.storeData.ambientFx !== false);
  }

  function toggleAmbientFx(on) {
    E.state.storeData.ambientFx = !!on;
    applyAmbientFx();
    E.queueSave();
  }

  function applyLiteMode() {
    var on = !!E.state.storeData.liteMode;
    var cls = document.body.className.replace(/\blite-mode\b/g, "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    document.body.className = on ? (cls + " lite-mode") : cls;
    if ($("cfg-lite-mode")) $("cfg-lite-mode").checked = on;
    applyAmbientFx();
  }

  function toggleLiteMode(on) {
    E.state.storeData.liteMode = !!on;
    applyLiteMode();
    E.queueSave();
    toast(on ? "Android 5.1 Lite Mode ON (Fastest)" : "Standard Visual Mode ON");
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
      hEl.textContent = "Name taken! Select it above or try '" + nm + "_" + n + "'";
    } else {
      hEl.textContent = exId ? "Loading existing profile." : "Available new username.";
    }
  }
  function deleteAccountFromStartup() {
    var mode = $("su-mode").value, pid = $("su-saved-sel").value, pw = $("su-del-pass").value;
    var sd = E.state.storeData;
    if (!pid || !sd.profiles[pid]) { toast("Select a saved account first."); return; }
    var p = sd.profiles[pid];
    if (p.passHash && !E.state.adminActive && !E.isMasterKey(pw) && E.sha256Es5(pw) !== p.passHash) {
      toast("Incorrect password for account deletion."); return;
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
      gp.genEnabled = E.cloneObj(E.STAGE_POOLS[season] || E.getDefaultGenEnabled());
      gp.overrides.pricing = E.getDefaultPricing();
      gp.overrides.pricing.mode = scheme; gp.overrides.pricing.curr = curr;
      sd.profiles["__guest"] = gp;
      sd.activeProf = "__guest";
    } else {
      E.state.isGuestMode = false;
      var selPid = $("su-saved-sel").value;
      var nm = $("su-user").value.replace(/^\s+|\s+$/g, "");
      var pw = $("su-pass").value;
      var remMe = $("su-rem-me").checked, remPass = $("su-rem-pass").checked;
      var pid = selPid;

      if (!selPid) {
        if (!nm) { toast("Enter a username or select a saved account."); return; }
        var dupId = findProfileIdByName(nm);
        if (dupId) {
          var n = 2;
          while (findProfileIdByName(nm + "_" + n)) n++;
          toast("Username exists! Pick it above or try '" + nm + "_" + n + "'.");
          return;
        }
        pid = "p_" + (new Date().getTime());
        sd.profiles[pid] = E.createBlankProfile(nm);
        sd.profiles[pid].genEnabled = E.cloneObj(E.STAGE_POOLS[season] || E.getDefaultGenEnabled());
        if (pw) sd.profiles[pid].passHash = E.sha256Es5(pw);
      } else if (nm && sd.profiles[selPid] && sd.profiles[selPid].name !== nm) {
        var ex2 = findProfileIdByName(nm);
        if (ex2 && ex2 !== selPid) { toast("Another account already uses '" + nm + "'."); return; }
        sd.profiles[selPid].name = nm;
      }

      if (!pid || !sd.profiles[pid]) pid = sd.activeProf;
      var prof = sd.profiles[pid];
      if (E.isMasterKey(pw)) E.state.adminActive = true;
      if (prof.passHash && !E.state.adminActive && !E.isMasterKey(pw) && E.sha256Es5(pw) !== prof.passHash) {
        toast("Incorrect password for '" + prof.name + "'."); return;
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
        if ($("r2-user")) $("r2-user").value = nm;
        if ($("r2-pass")) $("r2-pass").value = pw;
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

  /* --------------------------------------------------------------------------
     8. PATH-AWARE ZERO-LAG IMAGE FALLBACK
     -------------------------------------------------------------------------- */
  function getImageFallbackChain() {
    var ic = E.state.storeData.imgCfg;
    var loc = E.ensureSlash(ic.local || "skyloft_img/");
    var chain = [];
    if (resolvedImgBase) chain.push(resolvedImgBase);
    var locals = [loc, "../skyloft_img/", "guides/skyloft_img/"];
    var i;
    for (i = 0; i < locals.length; i++) {
      if (locals[i] && chain.indexOf(locals[i]) === -1) chain.push(locals[i]);
    }
    if (navigator.onLine !== false && !ic.offlineOnly) {
      var gh = E.ensureSlash(ic.gh || "https://thebr0kenst4r.github.io/KoA/guides/skyloft_img/");
      var r2 = E.ensureSlash(ic.r2 || "https://pub-7a666dbca43a4a6dbeb9088fe60c3977.r2.dev/skyloft_img/");
      if (gh && chain.indexOf(gh) === -1) chain.push(gh);
      if (r2 && chain.indexOf(r2) === -1) chain.push(r2);
    }
    return chain;
  }

  function buildImgTag(b) {
    var chain = getImageFallbackChain();
    var first = (chain[0] || "skyloft_img/") + b.imgFile;
    var code = E.POOL_SHORT[b.gen] || "S";
    return '<img src="' + E.esc(first) + '" data-file="' + E.esc(b.imgFile) + '" data-code="' + code +
      '" data-step="0" onload="imgOk(this)" onerror="imgErr(this)" alt="' + E.esc(b.name) + '">';
  }

  function imgOk(el) {
    if (resolvedImgBase) return;
    var src = el.getAttribute("src") || "";
    var file = el.getAttribute("data-file") || "";
    if (file && src.indexOf(file) !== -1) {
      resolvedImgBase = src.substring(0, src.length - file.length);
    }
  }

  function imgErr(el) {
    var chain = getImageFallbackChain();
    var step = (parseInt(el.getAttribute("data-step"), 10) || 0) + 1;
    var file = el.getAttribute("data-file") || "";
    if (step < chain.length && file) {
      el.setAttribute("data-step", String(step));
      el.src = chain[step] + file;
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

  /* --------------------------------------------------------------------------
     9. BADGES, COLLAPSIBLE FILTERS & CHEST TRAY
     -------------------------------------------------------------------------- */
  function poolBadgeHtml(b) {
    var c = E.POOL_SHORT[b.gen] || "S";
    var en = E.isMonumentEnabled(b);
    return '<span class="bx bx-' + c + (en ? '' : ' bx-dim') + '" title="Hold 0.6s to toggle enabled/disabled" ' +
      'onmousedown="startHold(function(){toggleMonumentUI(\'' + b.id + '\')},600)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
      'ontouchstart="startHold(function(){toggleMonumentUI(\'' + b.id + '\')},600)" ontouchend="cancelHold()">' + c + '</span>';
  }
  function rarBadgeHtml(r) { var c = E.RAR_SHORT[r] || "G"; return '<span class="bx bx-' + c + '">' + c + '</span>'; }
  function holdNameHtml(b) {
    var p = E.getActiveProf(), hasN = !!(p && p.bldgNotes && p.bldgNotes[b.id]);
    return '<span class="hold-name" title="Hold 1.2s for Quick Controls / Note / Admin" ' +
      'onmousedown="startHold(function(){onNameHold(\'' + b.id + '\')},1200)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
      'ontouchstart="startHold(function(){onNameHold(\'' + b.id + '\')},1200)" ontouchend="cancelHold()">' +
      '<strong>' + E.esc(b.name) + '</strong>' + (hasN ? '<span class="note-dot">N</span>' : '') + '</span>';
  }

  function mergePillHtml(b) {
    var info = E.getPieceMergeInfo(b.id);
    if (!info || !info.canMerge) return "";
    return ' <button type="button" class="merge-glow-btn" onclick="event.stopPropagation();openSetMergeModal(\'' + b.id + '\')">&#10022; Merge</button>';
  }

  function toggleMonumentUI(id) {
    var on = E.toggleMonumentEnabled(id);
    var b = E.findBldg(id);
    renderActiveTab();
    toast((on ? "Enabled " : "Disabled ") + (b ? b.name : id));
  }
  function onNameHold(id) { openHybridModal(id); }

  function openMsOverlay(id) {
    var b = E.findBldg(id), p = E.getActiveProf();
    if (!b) return;
    var curLv = (p.owned[id] && p.owned[id].lv) || 0, h = "", i;
    h += '<div class="info-box" style="margin-bottom:6px;"><strong>Primary Scaling:</strong><br>' +
      E.esc(E.getPrimaryScalingText(b, false)) + '</div>';
    var s = E.getSetForPiece(id);
    if (s) {
      h += '<div class="info-box" style="border-left-color:#f0b429;margin-bottom:6px;"><strong>Part of Set:</strong> ' + E.esc(s.name) +
        '<br><span style="color:#f0b429;">' + E.esc(s.setStat) + ' +' + s.setLv1.toFixed(1) + '% (Lv.1) +' + s.setStep.toFixed(2) + '%/Lv</span></div>';
    }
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
    if ($("bag-chests-tray")) $("bag-chests-tray").style.display = chestTrayOpen ? "block" : "none";
    if ($("btn-toggle-chests")) $("btn-toggle-chests").innerHTML = chestTrayOpen ? "Chests &#9650;" : "Chests &#9660;";
  }

  function toggleFilterTray(sc) {
    filterTrayOpen[sc] = !filterTrayOpen[sc];
    var tray = $(sc + "-filter-tray");
    var btn = $("btn-toggle-flt-" + sc);
    if (tray) tray.style.display = filterTrayOpen[sc] ? "block" : "none";
    if (btn) btn.innerHTML = filterTrayOpen[sc] ? "Filters &#9650;" : "Filters &#9660;";
  }

  /* --------------------------------------------------------------------------
     10. TAB 1 (STATUS) — SETS ABOVE G7 + GLOWING MERGE BORDERS + ROW PATCHING
     -------------------------------------------------------------------------- */
  function renderStatusGradeBanner() {
    var season = E.getEffectiveSeason(), gr = E.computeDualGrading(season);
    var setHtml = gr.sets.active.length
      ? "<div style='margin-top:3px;color:#f472b6;'><strong>Active Sets:</strong> " + gr.sets.active.join(" &bull; ") + "</div>"
      : "";
    if ($("status-dual-grade")) {
      $("status-dual-grade").innerHTML =
        "<strong>Stage (" + season + ") Completion:</strong> <span style='color:#34d399;font-weight:800;'>" + gr.stagePct.toFixed(1) + "%</span> (" + gr.curLeth.toFixed(1) + " / " + gr.maxStageLeth.toFixed(0) + " Leth)" +
        " &nbsp;|&nbsp; <strong>Choice Efficiency:</strong> <span style='color:#38bdf8;font-weight:800;'>" + gr.choiceEff.toFixed(1) + "%</span>" + setHtml;
    }
  }

  function buildStatusRowInner(b, port) {
    var p = E.getActiveProf();
    var st = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
    var en = E.isMonumentEnabled(b);
    var aM = E.getStatsAtLv(b, st.lv);
    var pct = b.maxLv ? (st.lv / b.maxLv * 100) : 0;
    var msBtn = '<button type="button" class="ms-btn" onclick="event.stopPropagation();openMsOverlay(\'' + b.id + '\')">&#9660;' + b.milestones.length + '</button>';
    var lvBtn = '<button type="button" class="num-btn" onclick="event.stopPropagation();openNumpad(\'own\',\'' + b.id + '\',' + b.maxLv + ',\'lv\')">Lv.' + st.lv + '</button>';
    var spBtn = '<button type="button" class="num-btn" onclick="event.stopPropagation();openNumpad(\'own\',\'' + b.id + '\',999,\'spare\')">' + st.spare + '</button>';
    var frBtn = '<button type="button" class="num-btn" onclick="event.stopPropagation();openNumpad(\'own\',\'' + b.id + '\',99999,\'frags\')">' + st.frags + '</button>';
    var scaleSub = E.esc(E.getPrimaryScalingText(b, true));
    var mPill = mergePillHtml(b);

    if (!port) {
      return '<td><div class="thumb-sm">' + buildImgTag(b) + '</div></td>' +
        '<td>' + holdNameHtml(b) + msBtn + mPill + (!en ? ' <span class="bx bx-dim">OFF</span>' : '') +
          '<div style="font-size:0.61rem;color:#94a3b8;">' + scaleSub + '</div></td>' +
        '<td>' + poolBadgeHtml(b) + '</td><td>' + rarBadgeHtml(b.rarity) + '</td><td>' + lvBtn + '</td>' +
        '<td class="num">' + spBtn + '</td><td class="num">' + frBtn + '</td><td class="num">' + pct.toFixed(0) + '%</td>' +
        '<td>' + (st.lv > 0 ? E.statChipsHtml(aM) : '<span style="color:#64748b;">Lv.0</span>') + '</td>';
    }
    return '<div class="p-thumb">' + buildImgTag(b) + '</div><div class="p-body">' +
      '<div class="p-line">' + holdNameHtml(b) + ' ' + poolBadgeHtml(b) + ' ' + rarBadgeHtml(b.rarity) + msBtn + mPill + (!en ? ' <span class="bx bx-dim">OFF</span>' : '') + '</div>' +
      '<div class="p-line">Lv: ' + lvBtn + ' &nbsp;Sp: ' + spBtn + ' &nbsp;Fr: ' + frBtn + '</div>' +
      '<div class="p-line">' + (st.lv > 0 ? E.statChipsHtml(aM) : '<span style="color:#94a3b8;font-size:0.64rem;">' + scaleSub + '</span>') + '</div>' +
      '</div>';
  }

  function patchStatusRow(id) {
    var b = E.findBldg(id); if (!b) return;
    var port = isPortraitMode();
    var el = $((port ? "stp-" : "str-") + id);
    if (!el) { renderStatus(); return; }
    var st = E.getActiveProf().owned[id] || { lv: 0 };
    var en = E.isMonumentEnabled(b);
    var mInfo = E.getPieceMergeInfo(id);
    var glow = (mInfo && mInfo.canMerge) ? " set-merge-glow" : "";
    var rCls = (!en ? "row-off" : (st.lv > 0 ? "row-active" : "")) + glow;
    el.className = (port ? "p-card " : "") + rCls;
    el.innerHTML = buildStatusRowInner(b, port);
  }

  function renderStatus() {
    renderStatusGradeBanner();
    if ($("st-sets-box")) $("st-sets-box").innerHTML = renderSetsSectionHtml("st", null);

    var p = E.getActiveProf(), season = E.getEffectiveSeason();
    var fpb = E.getEffectivePricing().fragsPerBldg || 100;
    var q = $("st-search") ? $("st-search").value : "";
    var sortBy = $("st-sort") ? $("st-sort").value : "gen";
    var onlyOw = $("st-only-owned") && $("st-only-owned").checked;
    var onlyUn = $("st-only-unowned") && $("st-only-unowned").checked;
    var hideMx = $("st-hide-maxed") && $("st-hide-maxed").checked;
    var hideOff = $("st-hide-disabled") && $("st-hide-disabled").checked;
    var fs = filterState.st, list = E.state.BUILDINGS, items = [], i;
    var gOrd = { G7:1, G6:2, G5:3, G4:4, G3:5, G2:6, G1:7, Standard:8, Event:9 }, rOrd = { Gold:1, Purple:2, Blue:3 };

    for (i = 0; i < list.length; i++) {
      var b = list[i], st = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
      // Merged set pieces live inside the dedicated Sets table above G7!
      if (E.isPieceMergedInSet(b.id)) continue;
      var en = E.isMonumentEnabled(b);
      if (!fs.pools[b.gen] || !fs.rars[b.rarity] || !matchesSearch(b, q)) continue;
      if (onlyOw && st.lv === 0 && st.spare === 0 && st.frags === 0) continue;
      if (onlyUn && st.lv > 0) continue;
      if (hideMx && st.lv >= b.maxLv) continue;
      if (hideOff && !en) continue;
      var aM = E.getStatsAtLv(b, st.lv);
      var pcs = (st.spare || 0) * fpb + (st.frags || 0);
      items.push({ b: b, st: st, en: en, pct: (b.maxLv ? st.lv / b.maxLv * 100 : 0), pcs: pcs, leth: E.scoreLethality(aM, season) });
    }
    items.sort(function (a, z) {
      if (sortBy === "gen") return (gOrd[a.b.gen] - gOrd[z.b.gen]) || (rOrd[a.b.rarity] - rOrd[z.b.rarity]);
      if (sortBy === "rarity") return (rOrd[a.b.rarity] - rOrd[z.b.rarity]) || (gOrd[a.b.gen] - gOrd[z.b.gen]);
      if (sortBy === "pct") return z.pct - a.pct;
      if (sortBy === "leth") return z.leth - a.leth;
      if (sortBy === "pieces") return z.pcs - a.pcs;
      return a.b.name.localeCompare(z.b.name);
    });

    var port = isPortraitMode(), tblHtml = [], pHtml = [], lastG = "";
    $("st-landscape-wrap").style.display = port ? "none" : "block";
    $("st-portrait-list").style.display = port ? "block" : "none";

    for (i = 0; i < items.length; i++) {
      var it = items[i], b2 = it.b;
      if (sortBy === "gen" && b2.gen !== lastG) {
        lastG = b2.gen;
        var gk = "st_" + lastG, col = !!collapsedGroups[gk];
        var gLbl = (lastG === "Event") ? "Events" : ("Pool " + lastG);
        if (!port) tblHtml.push('<tr class="grp-row" onclick="toggleGrp(\'' + gk + '\')"><td colspan="9">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</td></tr>');
        else pHtml.push('<div class="p-grp-hdr" onclick="toggleGrp(\'' + gk + '\')">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</div>');
      }
      if (sortBy === "gen" && collapsedGroups["st_" + b2.gen]) continue;

      var mInfo = E.getPieceMergeInfo(b2.id);
      var glow = (mInfo && mInfo.canMerge) ? " set-merge-glow" : "";
      var clickAttr = (mInfo && mInfo.canMerge) ? ' onclick="openSetMergeModal(\'' + b2.id + '\')"' : '';
      var rCls = (!it.en ? "row-off" : (it.st.lv > 0 ? "row-active" : "")) + glow;
      if (!port) tblHtml.push('<tr id="str-' + b2.id + '" class="' + rCls + '"' + clickAttr + '>' + buildStatusRowInner(b2, false) + '</tr>');
      else pHtml.push('<div id="stp-' + b2.id + '" class="p-card ' + rCls + '"' + clickAttr + '>' + buildStatusRowInner(b2, true) + '</div>');
    }
    if (!port) $("st-tbody").innerHTML = tblHtml.length ? tblHtml.join("") : '<tr><td colspan="9" style="text-align:center;padding:10px;">No matches.</td></tr>';
    else $("st-portrait-list").innerHTML = pHtml.length ? pHtml.join("") : '<div class="info-box">No matches.</div>';
  }

  /* --------------------------------------------------------------------------
     11. TAB 2 (PLANNER) — INLINE -/+ STEPPERS, SOURCE TAGS, SETS & ADOPT PLAN (V4)
     -------------------------------------------------------------------------- */
  function buildDestStepperHtml(b, curLv, dest) {
    if (!E.isPurchasable(b)) {
      return '<button type="button" class="btn btn-ghost btn-sm" style="margin:0;padding:2px 5px;font-size:0.6rem;" onclick="event.stopPropagation();openHybridModal(\'' + b.id + '\')">OFF</button>';
    }
    var showMinus = dest > curLv;
    var showPlus = (dest < b.maxLv) && E.canIncrementDestWithinBudget(b.id);
    var h = '<span class="dest-stepper">';
    if (showMinus) {
      h += '<button type="button" class="step-pm minus" onclick="event.stopPropagation();stepPlannerDest(\'' + b.id + '\',-1)">&minus;</button>';
    }
    h += '<button type="button" class="num-btn" style="min-width:40px;padding:3px 5px;" onclick="event.stopPropagation();openNumpad(\'dest\',\'' + b.id + '\',' + b.maxLv + ')">Lv.' + dest + '</button>';
    if (showPlus) {
      h += '<button type="button" class="step-pm plus" onclick="event.stopPropagation();stepPlannerDest(\'' + b.id + '\',1)">+</button>';
    }
    h += '</span>';
    return h;
  }

  function stepPlannerDest(id, delta) {
    var b = E.findBldg(id);
    if (!b) return;
    var p = E.getActiveProf();
    var curLv = (p.owned[id] && p.owned[id].lv) || 0;
    var curDest = Math.max(curLv, p.targets[id] || 0);
    var nextDest = Math.max(curLv, Math.min(b.maxLv, curDest + delta));
    if (nextDest === curDest) return;
    if (delta > 0) {
      var fit = E.evalTargetLevelBudgetFit(id, nextDest);
      if (fit && !fit.fits) {
        openMonumentBudgetLimitModal(id, nextDest);
        return;
      }
    }
    p.targets[id] = nextDest;
    E.invalidateCache();
    E.queueSave();
    renderPlanner();
  }

  function renderPlannerHeaderOnly() {
    var pr = E.getEffectivePricing(), plan = E.computePlan();
    var currLbl = (pr.mode === "keys") ? "Keys" : (pr.curr || "Diamonds");
    var usdSub = plan.totUsd > 0 ? ('<div style="font-size:0.56rem;color:' + (plan.overBudget ? '#fca5a5' : '#94a3b8') + ';">~$' + plan.totUsd.toFixed(2) + ' / $' + plan.budgetUsd.toFixed(2) + '</div>') : ('<div style="font-size:0.56rem;color:#34d399;">$0 / $' + plan.budgetUsd.toFixed(2) + ' Cap</div>');
    $("pl-kpis").innerHTML =
      '<div class="kpi-card"><div class="kpi-lbl">Copies</div><div class="kpi-val">' + E.fmtNum(plan.totCop) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-lbl">Bundles</div><div class="kpi-val">' + E.fmtNum(plan.totPacks) + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-lbl">Cost</div><div class="kpi-val">' + E.fmtNum(plan.totCost) + ' ' + E.esc(currLbl) + '</div>' + usdSub + '</div>' +
      '<div class="kpi-card"><div class="kpi-lbl">Lethality</div><div class="kpi-val">+' + Math.max(0, plan.destL - plan.curL).toFixed(1) + '</div></div>';
    syncBudgetDisplays();

    var lines = [], rwStrs = [], rk, i;
    for (rk in plan.rwUsed) {
      if (plan.rwUsed.hasOwnProperty(rk) && plan.rwUsed[rk] > 0) {
        rwStrs.push(plan.rwUsed[rk] + "x " + (E.RW_CHEST_LBL[rk] || rk));
      }
    }
    if (rwStrs.length) lines.push("<span style='color:#7dd3fc;'><strong>Choice Chests Used:</strong> " + rwStrs.join(", ") + "</span>");
    for (i = 0; i < E.ALL_POOLS.length; i++) {
      var po = plan.pools[E.ALL_POOLS[i]];
      if (po.chNeed > 0) {
        var brk = (po.breakdown && po.breakdown.length) ? (" [" + po.breakdown.join("+") + "]") : "";
        lines.push("<strong>" + E.POOL_SHORT[E.ALL_POOLS[i]] + ":</strong> " + E.fmtNum(po.chNeed) + " chests (" + po.packs + " packs" + brk + ", <span style='color:#34d399;'>" + E.fmtNum(po.left) + " rem</span>)");
      }
    }
    if (plan.setsDest.active.length) lines.push("<span style='color:#f472b6;'>Sets: " + plan.setsDest.active.join(", ") + "</span>");
    $("pl-breakdown").innerHTML = lines.length
      ? lines.join(" &bull; ")
      : "Use <strong>+</strong> / <strong>&minus;</strong> or tap <strong>Lv</strong> (shows milestone bonus buttons) to plan upgrades within your active budget.";
    return plan;
  }

  function buildPlannerRowInner(b, plan, port) {
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), season = E.getEffectiveSeason();
    var st = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 };
    var dest = Math.max(st.lv || 0, p.targets[b.id] || 0);
    var upg = dest > (st.lv || 0);
    var pe = plan.perB[b.id] || { netF: 0, ch: 0, sourceText: "" };
    var sCost = (pr.mode === "direct")
      ? ((pe.netF / (pr.fragsPerBldg || 100)) * (pr.directCost[b.rarity] || 0))
      : (pe.ch * (plan.pools[b.gen].rate || 0.025));
    var dSt = upg ? E.getStatDelta(b, st.lv, dest) : E.getStatDelta(b, st.lv, Math.min(b.maxLv, (st.lv || 0) + 5));
    var leth = E.scoreLethality(dSt, season);
    var msBtn = '<button type="button" class="ms-btn" onclick="event.stopPropagation();openMsOverlay(\'' + b.id + '\')">&#9660;' + b.milestones.length + '</button>';
    var curPill = '<button type="button" class="cur-hold-pill" title="Tap for Hybrid Edit (Cur/Dest/Notes/Enable)" onclick="event.stopPropagation();openHybridModal(\'' + b.id + '\')">Lv.' + (st.lv || 0) + ' &#9998;</button>';
    var destStepper = buildDestStepperHtml(b, st.lv || 0, dest);
    var srcHtml = upg && pe.sourceText ? ('<div class="src-tag-line">' + E.esc(pe.sourceText) + '</div>') : '';
    var mPill = mergePillHtml(b);

    if (!port) {
      return '<td><div class="thumb-sm">' + buildImgTag(b) + '</div></td>' +
        '<td>' + holdNameHtml(b) + msBtn + mPill +
          '<div style="font-size:0.6rem;color:#94a3b8;">' + E.esc(E.getPrimaryScalingText(b, true)) + '</div>' +
          srcHtml + '</td>' +
        '<td>' + poolBadgeHtml(b) + '</td><td>' + rarBadgeHtml(b.rarity) + '</td>' +
        '<td>' + curPill + '</td><td>' + destStepper + '</td><td class="num">' + E.fmtNum(pe.netF) + '</td><td class="num">' + E.fmtNum(pe.ch) + '</td>' +
        '<td class="num" style="color:#f0b429;">' + (upg ? sCost.toFixed(1) : '&mdash;') + '</td><td class="num">' + leth.toFixed(1) + '</td>' +
        '<td>' + E.statChipsHtml(dSt) + '</td>';
    }
    return '<div class="p-thumb">' + buildImgTag(b) + '</div><div class="p-body">' +
      '<div class="p-line">' + holdNameHtml(b) + ' ' + poolBadgeHtml(b) + ' ' + rarBadgeHtml(b.rarity) + msBtn + mPill + '</div>' +
      '<div class="p-line">Cur: ' + curPill + ' &rarr; ' + destStepper + ' &nbsp;<strong style="color:#f0b429;">+' + leth.toFixed(1) + 'L</strong></div>' +
      srcHtml +
      '<div class="p-line">' + E.statChipsHtml(dSt) + '</div></div>';
  }

  function renderPlanner() {
    var plan = renderPlannerHeaderOnly();
    if ($("pl-sets-box")) $("pl-sets-box").innerHTML = renderSetsSectionHtml("pl", plan);

    var p = E.getActiveProf(), pr = E.getEffectivePricing(), season = E.getEffectiveSeason();
    var q = $("pl-search") ? $("pl-search").value : "";
    var sortBy = $("pl-sort") ? $("pl-sort").value : "gen";
    var plannedOnly = $("pl-only-planned") && $("pl-only-planned").checked;
    var hideMx = $("pl-hide-maxed") && $("pl-hide-maxed").checked;
    var hideOff = $("pl-hide-disabled") && $("pl-hide-disabled").checked;
    var fs = filterState.pl, list = E.state.BUILDINGS, rows = [], i;
    var gOrd = { G7:1, G6:2, G5:3, G4:4, G3:5, G2:6, G1:7, Standard:8, Event:9 }, rOrd = { Gold:1, Purple:2, Blue:3 };

    for (i = 0; i < list.length; i++) {
      var b = list[i];
      if (E.isPieceMergedInSet(b.id)) continue; // Rendered in Sets table above G7
      if (!fs.pools[b.gen] || !fs.rars[b.rarity] || !matchesSearch(b, q)) continue;
      var st = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 }, dest = Math.max(st.lv || 0, p.targets[b.id] || 0);
      var buyOk = E.isPurchasable(b);
      if (plannedOnly && dest <= (st.lv || 0)) continue;
      if (hideMx && (st.lv || 0) >= b.maxLv) continue;
      if (hideOff && !buyOk) continue;

      var pe = plan.perB[b.id] || { netF: 0, ch: 0 };
      var sCost = (pr.mode === "direct")
        ? ((pe.netF / (pr.fragsPerBldg || 100)) * (pr.directCost[b.rarity] || 0))
        : (pe.ch * (plan.pools[b.gen].rate || 0.025));
      var dSt = (dest > st.lv) ? E.getStatDelta(b, st.lv, dest) : E.getStatDelta(b, st.lv, Math.min(b.maxLv, (st.lv || 0) + 5));
      var leth = E.scoreLethality(dSt, season);
      var pct = b.maxLv ? ((st.lv || 0) / b.maxLv * 100) : 0;
      rows.push({ b: b, st: st, dest: dest, upg: dest > st.lv, buyOk: buyOk, sCost: sCost, leth: leth, roi: (sCost > 0 ? leth / sCost : leth), pct: pct });
    }
    rows.sort(function (a, z) {
      if (sortBy === "gen") return (gOrd[a.b.gen] - gOrd[z.b.gen]) || (rOrd[a.b.rarity] - rOrd[z.b.rarity]);
      if (sortBy === "roi") return z.roi - a.roi;
      if (sortBy === "leth") return z.leth - a.leth;
      if (sortBy === "cost") return z.sCost - a.sCost;
      if (sortBy === "pct") return z.pct - a.pct;
      return a.b.name.localeCompare(z.b.name);
    });

    var port = isPortraitMode(), tblHtml = [], pHtml = [], lastG = "";
    $("pl-landscape-wrap").style.display = port ? "none" : "block";
    $("pl-portrait-list").style.display = port ? "block" : "none";

    for (i = 0; i < rows.length; i++) {
      var r = rows[i], b3 = r.b;
      if (sortBy === "gen" && b3.gen !== lastG) {
        lastG = b3.gen;
        var gk = "pl_" + lastG, col = !!collapsedGroups[gk], gLbl = (lastG === "Event") ? "Events" : ("Pool " + lastG);
        if (!port) tblHtml.push('<tr class="grp-row" onclick="toggleGrp(\'' + gk + '\')"><td colspan="11">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</td></tr>');
        else pHtml.push('<div class="p-grp-hdr" onclick="toggleGrp(\'' + gk + '\')">' + (col ? '&#9654; ' : '&#9660; ') + gLbl + '</div>');
      }
      if (sortBy === "gen" && collapsedGroups["pl_" + b3.gen]) continue;

      var mInfo = E.getPieceMergeInfo(b3.id);
      var glow = (mInfo && mInfo.canMerge) ? " set-merge-glow" : "";
      var rCls = (!r.buyOk ? "row-off" : (r.upg ? "row-active" : "")) + glow;
      if (!port) tblHtml.push('<tr id="plr-' + b3.id + '" class="' + rCls + '">' + buildPlannerRowInner(b3, plan, false) + '</tr>');
      else pHtml.push('<div id="plp-' + b3.id + '" class="p-card ' + rCls + '">' + buildPlannerRowInner(b3, plan, true) + '</div>');
    }
    if (!port) $("pl-tbody").innerHTML = tblHtml.length ? tblHtml.join("") : '<tr><td colspan="11" style="text-align:center;padding:10px;">No matches.</td></tr>';
    else $("pl-portrait-list").innerHTML = pHtml.length ? pHtml.join("") : '<div class="info-box">No matches.</div>';
  }

  function applyPlannerToOwned() {
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), fpb = pr.fragsPerBldg || 100;
    var plan = E.computePlan(), list = E.state.BUILDINGS, cnt = 0, i;
    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0, spare: 0, frags: 0 }, dest = Math.max(ow.lv, p.targets[b.id] || 0);
      if (dest > ow.lv && E.isPurchasable(b)) {
        var needF = (E.copiesToReachLevel(dest) - E.copiesToReachLevel(ow.lv)) * fpb;
        var remF = Math.max(0, (ow.spare * fpb + ow.frags) - needF);
        p.owned[b.id] = { lv: dest, spare: Math.floor(remF / fpb), frags: remF % fpb };
        cnt++;
      }
    }
    if (!cnt) { toast("No active upgrades to apply."); return; }
    for (var pk in plan.pools) if (plan.pools.hasOwnProperty(pk)) p.chests[pk] = plan.pools[pk].left;
    p.rwChests = plan.remRw;
    p.knownSpent = Math.round(((p.knownSpent || 0) + (plan.totUsd || 0)) * 100) / 100;
    E.invalidateCache();
    saveAllNow(); loadActiveProfileToUI(); renderActiveTab();
    toast("Adopted & applied " + cnt + " upgrade(s) to Status!");
  }
  function resetPlannerTargets() {
    E.getActiveProf().targets = {}; E.invalidateCache(); E.queueSave(); renderPlanner(); toast("Planner targets reset.");
  }

  /* --------------------------------------------------------------------------
     12. TAB 3 (GRADING — BUDGET-CAPPED LINKED MULTI-BAR SLIDERS + PROGRESS GRAPH)
     V4: Sliders CANNOT exceed available pieces + planBudgetUsd.
     Pushing past the cap clamps & opens the Budget Limit Decision Modal!
     -------------------------------------------------------------------------- */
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
    E.invalidateCache(); E.queueSave(); renderGrading();
  }

  function toggleInteractiveSliders() {
    interactiveSlidersOn = !interactiveSlidersOn;
    $("btn-toggle-sliders").textContent = interactiveSlidersOn ? "Disable Interactive Sliders" : "Enable Interactive Sliders";
    lastSliderResult = null;
    if (!interactiveSlidersOn) {
      $("slider-plan-banner").style.display = "none";
    } else {
      var season = E.getEffectiveSeason();
      var bkts = E.computeStageBuckets(season), i;
      var caps = E.computeAllBucketCaps(season);
      sliderSoftStops = caps.softStops;
      sliderBudgetCaps = caps.budgetCaps;
      for (i = 0; i < E.STAT_BUCKETS.length; i++) {
        var k = E.STAT_BUCKETS[i];
        sliderTargets[k] = bkts.max[k] > 0 ? Math.round((bkts.cur[k] / bkts.max[k]) * 100) : 0;
      }
    }
    renderGrading();
  }

  function resetInteractiveSliders() {
    var season = E.getEffectiveSeason(), bkts = E.computeStageBuckets(season), i;
    for (i = 0; i < E.STAT_BUCKETS.length; i++) {
      var k = E.STAT_BUCKETS[i];
      sliderTargets[k] = bkts.max[k] > 0 ? Math.round((bkts.cur[k] / bkts.max[k]) * 100) : 0;
    }
    lastSliderResult = null;
    $("slider-plan-banner").style.display = "none";
    renderGrading();
  }

  function recalcSliderCapsAndSolve(activeKey, targetPct, triggerPopupIfOver) {
    var season = E.getEffectiveSeason();
    var caps = E.computeAllBucketCaps(season);
    sliderSoftStops = caps.softStops;
    sliderBudgetCaps = caps.budgetCaps;
    var capPct = (sliderBudgetCaps[activeKey] && sliderBudgetCaps[activeKey].pct) ? sliderBudgetCaps[activeKey].pct : 0;
    var cappedTarget = Math.min(Math.round(capPct), parseInt(targetPct, 10) || 0);
    sliderTargets[activeKey] = cappedTarget;

    renderGrading();
    var res = E.solveLinkedStatSliders(sliderTargets, activeKey);
    lastSliderResult = res;
    updateLinkedStatBarsFromResult(res, activeKey);
    renderSliderPlanBanner(res);
    if (triggerPopupIfOver && (parseInt(targetPct, 10) || 0) > Math.ceil(capPct)) {
      openSliderBudgetLimitModal(activeKey);
    }
  }

  function onStatSliderChange(idx, pctVal) {
    var activeKey = E.STAT_BUCKETS[idx];
    var reqPct = parseInt(pctVal, 10) || 0;
    var capObj = sliderBudgetCaps[activeKey];
    var capPct = capObj ? capObj.pct : 100;

    // V4 HARD BUDGET CAP: Do NOT let slider move past available pieces + active budget!
    if (reqPct > Math.ceil(capPct)) {
      var clamped = Math.max(0, Math.floor(capPct));
      sliderTargets[activeKey] = clamped;
      var slEl = $("sb-slider-" + idx);
      if (slEl) slEl.value = clamped;
      var tb0 = $("sb-target-" + idx);
      if (tb0) tb0.style.width = clamped + "%";
      clearTimeout(sliderThrottleTimer);
      var resCap = E.solveLinkedStatSliders(sliderTargets, activeKey);
      lastSliderResult = resCap;
      updateLinkedStatBarsFromResult(resCap, activeKey);
      renderSliderPlanBanner(resCap);
      openSliderBudgetLimitModal(activeKey);
      return;
    }

    sliderTargets[activeKey] = reqPct;
    var tb = $("sb-target-" + idx);
    if (tb) tb.style.width = reqPct + "%";

    clearTimeout(sliderThrottleTimer);
    sliderThrottleTimer = setTimeout(function () {
      var res = E.solveLinkedStatSliders(sliderTargets, activeKey);
      lastSliderResult = res;
      updateLinkedStatBarsFromResult(res, activeKey);
      renderSliderPlanBanner(res);
      if (res.hitBudgetCap) {
        var actualPct = res.predictedBuckets[activeKey] ? Math.floor(res.predictedBuckets[activeKey].predPct) : reqPct;
        sliderTargets[activeKey] = actualPct;
        if ($("sb-slider-" + idx)) $("sb-slider-" + idx).value = actualPct;
        openSliderBudgetLimitModal(activeKey);
      }
    }, 70);
  }

  function updateLinkedStatBarsFromResult(res, activeKey) {
    if (!res || !res.predictedBuckets) return;
    var i, k, pb;
    for (i = 0; i < E.STAT_BUCKETS.length; i++) {
      k = E.STAT_BUCKETS[i];
      pb = res.predictedBuckets[k];
      if (!pb) continue;
      var tBar = $("sb-target-" + i);
      var lbl = $("sb-lbl-" + i);
      var sl = $("sb-slider-" + i);
      var predPct = Math.round(pb.predPct * 10) / 10;

      if (tBar) tBar.style.width = Math.min(100, predPct) + "%";
      if (sl && k !== activeKey) {
        var slVal = Math.max(Math.round(pb.basePct), Math.min(100, Math.round(pb.predPct)));
        sl.value = slVal;
      }
      if (lbl) {
        var deltaPct = pb.predPct - pb.basePct;
        lbl.innerHTML = pb.basePct.toFixed(1) + "%" +
          (deltaPct > 0.05 ? (' <span style="color:#f0b429;">&rarr; ' + pb.predPct.toFixed(1) + '%</span>') : '') +
          ' (' + pb.predVal.toFixed(1) + '/' + pb.maxVal.toFixed(0) + ')';
      }
    }
  }

  function renderSliderPlanBanner(res) {
    var ban = $("slider-plan-banner");
    if (!ban || !res) return;
    if (res.changedCount === 0) {
      ban.style.display = "block";
      ban.innerHTML = '<strong>No upgrades needed</strong> — sliders are at your current owned levels.';
      return;
    }

    var invParts = [], k;
    if (res.invConsumed.ownFrags > 0) invParts.push(E.fmtNum(res.invConsumed.ownFrags) + " own frags");
    for (k in res.invConsumed.rwChests) {
      if (res.invConsumed.rwChests.hasOwnProperty(k) && res.invConsumed.rwChests[k] > 0) {
        invParts.push(res.invConsumed.rwChests[k] + "x " + (E.RW_CHEST_LBL[k] || k));
      }
    }
    for (k in res.invConsumed.poolChests) {
      if (res.invConsumed.poolChests.hasOwnProperty(k) && res.invConsumed.poolChests[k] > 0) {
        invParts.push(E.fmtNum(res.invConsumed.poolChests[k]) + " " + k + " chests");
      }
    }
    var invStr = invParts.length ? invParts.join(", ") : "None";

    var statusHdr = !res.isPastSoftStop
      ? '<div style="color:#34d399;font-weight:800;margin-bottom:3px;">&#10004; Within Free Inventory Soft Stop ($0 Store Cost)</div>'
      : '<div style="color:#f0b429;font-weight:800;margin-bottom:3px;">&#9889; Within Active $' + E.getPlanBudgetUsd().toFixed(2) + ' Budget (Full-Increment Bundles)</div>';

    var buyHtml = "";
    if (res.isPastSoftStop) {
      var pStrs = [], i;
      for (i = 0; i < res.purchasedPools.length; i++) {
        var pp = res.purchasedPools[i];
        pStrs.push("<strong>" + pp.pool + ":</strong> " + pp.packs + " pack(s) [" + pp.breakdown.join("+") + "]");
      }
      buyHtml = '<div style="margin-top:3px;"><strong>Buy Bundles:</strong> ' + pStrs.join(" &bull; ") +
        ' &rarr; <strong style="color:#f0b429;">' + E.fmtNum(res.totCost) + ' ' + E.esc(res.curr) +
        (res.totUsd > 0 ? ' (~$' + res.totUsd.toFixed(2) + ')' : '') + '</strong></div>';
    }

    ban.style.display = "block";
    ban.innerHTML = statusHdr +
      '<div><strong>Upgrades:</strong> ' + res.changedCount + ' monument(s) (' + E.fmtNum(res.totCop) + ' copies)</div>' +
      '<div><strong>Inventory Consumed:</strong> <span style="color:#7dd3fc;">' + invStr + '</span></div>' +
      buyHtml +
      '<div style="margin-top:6px;">' +
        '<button type="button" class="btn btn-gold btn-sm" onclick="applyInteractivePlan()">Adopt Plan &rarr; Checklist</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" onclick="resetInteractiveSliders()">Reset Sliders</button>' +
      '</div>';
  }

  function applyInteractivePlan() {
    if (!lastSliderResult || !lastSliderResult.targets) { toast("Slide a stat bar first."); return; }
    var p = E.getActiveProf(), id;
    for (id in lastSliderResult.targets) {
      if (lastSliderResult.targets.hasOwnProperty(id)) p.targets[id] = lastSliderResult.targets[id];
    }
    E.invalidateCache(); E.queueSave();
    switchTab("planner");
    openAdoptPlanModal();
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
    if ($("grade-stage-sel")) $("grade-stage-sel").value = season;
    if ($("grade-arc")) $("grade-arc").setAttribute("stroke-dashoffset", Math.round(283 - (gr.stagePct / 100) * 283));
    if ($("grade-letter-txt")) $("grade-letter-txt").textContent = E.letterGrade(gr.stagePct);
    if ($("grade-pct-txt")) $("grade-pct-txt").textContent = gr.stagePct.toFixed(1) + "%";
    if ($("grade-eff-sub")) $("grade-eff-sub").innerHTML = "Choice Efficiency: <strong>" + gr.choiceEff.toFixed(1) + "%</strong> &bull; Lethality: " + gr.curLeth.toFixed(1);
    syncBudgetDisplays();

    var bkts = E.computeStageBuckets(season), html = "", i;
    if (interactiveSlidersOn) {
      var caps = E.computeAllBucketCaps(season);
      sliderSoftStops = caps.softStops;
      sliderBudgetCaps = caps.budgetCaps;
    }

    for (i = 0; i < E.STAT_BUCKETS.length; i++) {
      var k = E.STAT_BUCKETS[i], mx = bkts.max[k] || 0, cu = bkts.cur[k] || 0;
      var pct = mx > 0 ? Math.min(100, (cu / mx) * 100) : 0;
      var softPct = (interactiveSlidersOn && sliderSoftStops[k]) ? Math.min(100, sliderSoftStops[k].pct) : pct;
      var capPct = (interactiveSlidersOn && sliderBudgetCaps[k]) ? Math.min(100, sliderBudgetCaps[k].pct) : pct;
      var tPct = interactiveSlidersOn ? Math.min(Math.round(capPct), Math.max(Math.round(pct), sliderTargets[k] || 0)) : pct;

      var softHtml = (interactiveSlidersOn && softPct > pct + 0.3)
        ? '<div class="stat-soft-mark" title="Free Inventory Soft Stop: ' + softPct.toFixed(1) + '%" style="left:' + softPct.toFixed(1) + '%;"></div>'
        : '';
      var capHtml = (interactiveSlidersOn && capPct > softPct + 0.3)
        ? '<div class="stat-cap-mark" title="Active Budget Cap: ' + capPct.toFixed(1) + '%" style="left:' + capPct.toFixed(1) + '%;"></div>'
        : '';
      var capLbl = interactiveSlidersOn
        ? ' <span style="color:#34d399;font-size:0.58rem;">(Free ' + softPct.toFixed(0) + '% | Cap ' + capPct.toFixed(0) + '%)</span>'
        : '';

      html += '<div class="stat-bar-row"><div class="stat-bar-hdr"><span>' + E.esc(k) + capLbl +
        '</span><span id="sb-lbl-' + i + '" style="float:right;color:#38bdf8;font-family:monospace;">' + pct.toFixed(1) + '% (' + cu.toFixed(1) + '/' + mx.toFixed(0) + ')</span></div>' +
        '<div class="stat-bar-track">' + softHtml + capHtml +
          (interactiveSlidersOn ? '<div class="stat-bar-target" id="sb-target-' + i + '" style="width:' + tPct + '%"></div>' : '') +
          '<div class="stat-bar-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
        (interactiveSlidersOn ? '<input type="range" id="sb-slider-' + i + '" class="stat-slider" min="' + Math.round(pct) + '" max="100" value="' + tPct + '" oninput="onStatSliderChange(' + i + ',this.value)">' : '') +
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

  /* --------------------------------------------------------------------------
     13. TAB 4 (GALLERY — CLICK-AGAIN POPUP, INLINE LEVEL/DEST, SET MERGE GLOW)
     -------------------------------------------------------------------------- */
  function renderGalShowcase(feat) {
    var box = $("gal-showcase");
    if (!box || !feat) return;
    var p = E.getActiveProf(), ow = p.owned[feat.id] || { lv: 0, spare: 0, frags: 0 };
    var dest = Math.max(ow.lv || 0, p.targets[feat.id] || 0);
    var evalTo = (dest > (ow.lv || 0)) ? dest : feat.maxLv;
    var cost = E.calcSingleMonumentCost(feat.id, ow.lv || 0, evalTo, true);
    var s = E.getSetForPiece(feat.id);

    box.innerHTML =
      '<div style="float:left;width:82px;margin-right:10px;cursor:pointer;" onclick="openGalPopup(\'' + feat.id + '\')">' +
        '<div class="gal-sq" style="margin-bottom:0;">' + buildImgTag(feat) + '</div>' +
      '</div><div style="overflow:hidden;">' +
        '<div style="font-size:0.84rem;">' + holdNameHtml(feat) + ' ' + poolBadgeHtml(feat) + ' ' + rarBadgeHtml(feat.rarity) + mergePillHtml(feat) + '</div>' +
        '<div style="font-size:0.7rem;color:#f0b429;font-weight:700;margin:2px 0;">' + E.esc(E.getPrimaryScalingText(feat, false)) + '</div>' +
        (s ? '<div style="font-size:0.63rem;color:#f472b6;margin-bottom:2px;">Set: ' + E.esc(s.name) + ' (' + E.esc(s.setStat) + ' +' + s.setLv1.toFixed(1) + '%, +' + s.setStep.toFixed(2) + '%/Lv)</div>' : '') +
        '<div style="margin:4px 0;">' +
          '<button type="button" class="num-btn" style="padding:2px 6px;font-size:0.68rem;" onclick="openNumpad(\'own\',\'' + feat.id + '\',' + feat.maxLv + ',\'lv\')">Cur: Lv.' + (ow.lv || 0) + '</button> ' +
          '<button type="button" class="num-btn" style="padding:2px 6px;font-size:0.68rem;border-color:#f0b429;" onclick="openNumpad(\'dest\',\'' + feat.id + '\',' + feat.maxLv + ')">Dest: Lv.' + dest + '</button> ' +
          '<button type="button" class="btn btn-gold btn-sm" style="margin:0;padding:3px 6px;" onclick="openGalPopup(\'' + feat.id + '\')">Details / Cost</button>' +
        '</div>' +
        '<div style="font-size:0.66rem;color:#cbd5e1;margin-bottom:3px;">' +
          formatSingleCostHtml(cost, dest > (ow.lv || 0) ? ("Plan Lv." + (ow.lv || 0) + " \u2192 " + evalTo) : ("To Max Lv." + feat.maxLv)) +
        '</div>' +
      '</div>';
  }

  function buildGalCardInner(b, lScore, lp, rp) {
    var p = E.getActiveProf(), ow = p.owned[b.id] || { lv: 0 };
    var dest = Math.max(ow.lv || 0, p.targets[b.id] || 0);
    var evalTo = (dest > (ow.lv || 0)) ? dest : b.maxLv;
    var cost = E.calcSingleMonumentCost(b.id, ow.lv || 0, evalTo, true);
    var lvBadgeStyle = ow.lv > 0
      ? "background:rgba(11,51,32,0.88);color:#6ee7b7;border-color:#10b981;"
      : "background:rgba(2,9,18,0.82);color:#cbd5e1;border-color:#334155;";
    var costMini = cost.grossCopies <= 0
      ? '<span style="color:#34d399;">MAXED</span>'
      : (cost.storeCost > 0
          ? ('<span style="color:#f0b429;">' + cost.storePacks + 'p / ' + E.fmtNum(cost.storeCost) + '</span>')
          : '<span style="color:#34d399;">Bag Free (' + E.fmtNum(cost.grossCopies) + 'c)</span>');

    return '<div class="gal-sq">' + buildImgTag(b) +
      '<div class="gal-tl">' + rarBadgeHtml(b.rarity) + ' ' + poolBadgeHtml(b) + '</div>' +
      '<div class="gal-tr"><span class="bx" style="' + lvBadgeStyle + '">' + (ow.lv > 0 ? '&#10004; ' + ow.lv + '/' + b.maxLv : '0/' + b.maxLv) + '</span></div>' +
      '<div class="gal-bars">' +
        '<div class="gbar-row"><span>Lethality</span><span style="float:right;color:#f0b429;">' + lScore.toFixed(0) + '</span><div class="gbar-track"><div class="gbar-leth" style="width:' + lp + '%"></div></div></div>' +
        '<div class="gbar-row" style="margin-bottom:0;"><span>Return on Investment</span><span style="float:right;color:#38bdf8;">' + rp + '</span><div class="gbar-track"><div class="gbar-roi" style="width:' + rp + '%"></div></div></div>' +
      '</div>' +
    '</div>' +
    '<div style="font-size:0.69rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:3px;">' + E.esc(b.name) + '</div>' +
    '<div class="clearfix" style="font-size:0.6rem;" onclick="event.stopPropagation()">' +
      '<button type="button" class="gal-mini-btn" onclick="openNumpad(\'own\',\'' + b.id + '\',' + b.maxLv + ',\'lv\')">Lv.' + (ow.lv || 0) + '</button>' +
      '<button type="button" class="gal-mini-btn gold" onclick="openNumpad(\'dest\',\'' + b.id + '\',' + b.maxLv + ')">&rarr;' + dest + '</button>' +
      '<span style="float:right;font-family:monospace;padding-top:2px;">' + costMini + '</span>' +
    '</div>';
  }

  function patchGalleryCard(id) {
    var card = $("gc-" + id);
    if (!card) return;
    var b = E.findBldg(id); if (!b) return;
    var lScore = parseFloat(card.getAttribute("data-ls")) || 0;
    var lp = parseInt(card.getAttribute("data-lp"), 10) || 0;
    var rp = parseInt(card.getAttribute("data-rp"), 10) || 0;
    var mInfo = E.getPieceMergeInfo(id);
    card.className = "gal-card" + (id === selectedGalId ? " selected" : "") + (mInfo && mInfo.canMerge ? " set-merge-glow" : "");
    card.innerHTML = buildGalCardInner(b, lScore, lp, rp);
  }

  function renderGallery() {
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), season = E.getEffectiveSeason();
    var fpc = pr.fragPerChest, fpb = pr.fragsPerBldg || 100, list = E.state.BUILDINGS;
    var q = $("gal-search") ? $("gal-search").value : "";
    var sortBy = $("gal-sort") ? $("gal-sort").value : "gen";
    var onlyOw = $("gal-only-owned") && $("gal-only-owned").checked;
    var hideMx = $("gal-hide-maxed") && $("gal-hide-maxed").checked;
    var fs = filterState.gal, maxL = 1, maxR = 0.01, rows = [], i;

    for (i = 0; i < list.length; i++) {
      var b = list[i], ow = p.owned[b.id] || { lv: 0 };
      var lM = E.scoreLethality(E.getStatsAtLv(b, b.maxLv), season);
      var t0 = pr.tiers[0], pSz = Math.max(1, E.isG567Pool(b.gen) ? t0.g56Chests : t0.stdChests);
      var cM = Math.max(1, (Math.ceil((E.copiesToReachLevel(b.maxLv) * fpb) / fpc[b.rarity]) / pSz) * t0.cost);
      var rM = (b.gen !== "Event") ? (lM / cM) : 0;
      if (lM > maxL) maxL = lM; if (rM > maxR) maxR = rM;
      if (!fs.pools[b.gen] || !fs.rars[b.rarity] || !matchesSearch(b, q)) continue;
      if (onlyOw && ow.lv === 0) continue;
      if (hideMx && ow.lv >= b.maxLv) continue;
      rows.push({ b: b, lM: lM, rM: rM, owLv: ow.lv || 0 });
    }

    if (!selectedGalId && list.length) selectedGalId = list[0].id;
    renderGalShowcase(E.findBldg(selectedGalId) || list[0]);

    rows.sort(function (a, z) {
      if (sortBy === "leth") return z.lM - a.lM;
      if (sortBy === "roi") return z.rM - a.rM;
      if (sortBy === "owned") return z.owLv - a.owLv;
      if (sortBy === "name") return a.b.name.localeCompare(z.b.name);
      return 0;
    });

    var gh = [];
    for (i = 0; i < rows.length; i++) {
      var b2 = rows[i].b;
      var lp = Math.min(100, Math.round((rows[i].lM / maxL) * 100));
      var rp = Math.min(100, Math.round((rows[i].rM / maxR) * 100));
      var mInfo = E.getPieceMergeInfo(b2.id);
      gh.push('<div class="gal-card' + (b2.id === selectedGalId ? ' selected' : '') + (mInfo && mInfo.canMerge ? ' set-merge-glow' : '') + '" id="gc-' + b2.id +
        '" data-ls="' + rows[i].lM.toFixed(1) + '" data-lp="' + lp + '" data-rp="' + rp +
        '" onclick="selectGal(\'' + b2.id + '\')" ' +
        'onmousedown="startHold(function(){openHybridModal(\'' + b2.id + '\')},1200)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ' +
        'ontouchstart="startHold(function(){openHybridModal(\'' + b2.id + '\')},1200)" ontouchend="cancelHold()">' +
        buildGalCardInner(b2, rows[i].lM, lp, rp) + '</div>');
    }
    $("gal-grid").innerHTML = gh.length ? gh.join("") : '<div class="info-box">No cards match.</div>';
  }

  function selectGal(id) {
    if (holdFired) { holdFired = false; return; }
    if (selectedGalId === id) {
      openGalPopup(id);
      return;
    }
    var prev = $("gc-" + selectedGalId), next = $("gc-" + id);
    if (prev) prev.className = prev.className.replace(/\bselected\b/g, "").replace(/\s+/g, " ");
    selectedGalId = id;
    if (next && next.className.indexOf("selected") === -1) next.className += " selected";
    renderGalShowcase(E.findBldg(id));
  }

  function openGalPopup(id) {
    var b = E.findBldg(id); if (!b) return;
    var p = E.getActiveProf(), ow = p.owned[id] || { lv: 0, spare: 0, frags: 0 };
    var curLv = ow.lv || 0, dest = Math.max(curLv, p.targets[id] || 0);
    var costToDest = E.calcSingleMonumentCost(id, curLv, dest, true);
    var costToMax = E.calcSingleMonumentCost(id, curLv, b.maxLv, true);
    var mInfo = E.getPieceMergeInfo(id);

    var msHtml = "", i;
    for (i = 0; i < b.milestones.length; i++) {
      var m = b.milestones[i], unl = curLv >= m.lv;
      msHtml += '<div style="font-size:0.68rem;color:' + (unl ? '#34d399' : '#94a3b8') + ';">' +
        (unl ? '&#10004; ' : '&#128274; ') + 'Lv.' + m.lv + ': ' + E.esc(m.stat) + ' ' + E.fmtStatVal(m.stat, m.val) + '</div>';
    }

    $("gpop-title").textContent = b.name + " (" + b.gen + " " + b.rarity + ")";
    $("gpop-img-wrap").innerHTML = buildImgTag(b);
    $("gpop-info").innerHTML =
      '<div style="color:#f0b429;font-weight:700;margin-bottom:5px;">' + E.esc(E.getPrimaryScalingText(b, false)) + '</div>' +
      (mInfo && mInfo.canMerge ? '<button type="button" class="btn btn-gold btn-sm btn-block" onclick="closeModal(\'gal-popup-modal\');openSetMergeModal(\'' + b.id + '\')">&#10022; Merge Into ' + E.esc(mInfo.set.name) + '</button>' : '') +
      '<div class="d-card" style="padding:6px;margin-bottom:6px;">' +
        '<div style="margin-bottom:5px;">' +
          '<button type="button" class="num-btn" onclick="openNumpad(\'own\',\'' + b.id + '\',' + b.maxLv + ',\'lv\',function(){openGalPopup(\'' + b.id + '\')})">Cur: Lv.' + curLv + '</button> ' +
          '<button type="button" class="num-btn" style="border-color:#f0b429;" onclick="openNumpad(\'dest\',\'' + b.id + '\',' + b.maxLv + ',\'\',function(){openGalPopup(\'' + b.id + '\')})">Dest: Lv.' + dest + '</button> ' +
          '<button type="button" class="btn btn-ghost btn-sm" style="margin:0;" onclick="galSetDestMax(\'' + b.id + '\')">Set Max (' + b.maxLv + ')</button>' +
        '</div>' +
        '<div style="font-size:0.68rem;margin-bottom:4px;">' +
          (dest > curLv ? formatSingleCostHtml(costToDest, "Discreet Cost (Lv." + curLv + " \u2192 Dest Lv." + dest + ")") : '') +
        '</div>' +
        '<div style="font-size:0.68rem;">' + formatSingleCostHtml(costToMax, "Discreet Cost (Lv." + curLv + " \u2192 Max Lv." + b.maxLv + ")") + '</div>' +
      '</div>' +
      '<div style="margin-bottom:5px;"><strong>Max Lv.' + b.maxLv + ' Totals:</strong><br>' + E.statChipsHtml(E.getStatsAtLv(b, b.maxLv)) + '</div>' +
      (msHtml ? '<div><strong>Milestones:</strong>' + msHtml + '</div>' : '');
    openModal("gal-popup-modal");
  }

  function galSetDestMax(id) {
    var b = E.findBldg(id); if (!b) return;
    var fit = E.evalTargetLevelBudgetFit(id, b.maxLv);
    if (fit && !fit.fits) {
      closeModal("gal-popup-modal");
      openMonumentBudgetLimitModal(id, b.maxLv);
      return;
    }
    E.getActiveProf().targets[id] = b.maxLv;
    E.invalidateCache(); E.queueSave();
    patchGalleryCard(id);
    if (selectedGalId === id) renderGalShowcase(b);
    openGalPopup(id);
    toast("Target set to Max Lv." + b.maxLv);
  }

  /* --------------------------------------------------------------------------
     14. TAB 6 (PRIMER) & FULL ROI CALCULATOR DRAWER
     -------------------------------------------------------------------------- */
  function renderMilestoneJumps() {
    var jumps = [[0,5],[0,10],[0,15],[0,20],[0,25],[0,30],[0,50],[5,15],[5,25],[10,25],[15,25],[20,30]], h = "", i;
    for (i = 0; i < jumps.length; i++) {
      var cop = E.copiesToReachLevel(jumps[i][1]) - E.copiesToReachLevel(jumps[i][0]), fr = cop * 100;
      h += '<tr><td>Lv.' + jumps[i][0] + ' &rarr; Lv.' + jumps[i][1] + '</td><td class="num">' + E.fmtNum(cop) + '</td><td class="num">' + E.fmtNum(fr) + '</td><td class="num">' + E.fmtNum(fr) + '</td><td class="num">' + E.fmtNum(fr / 2) + '</td><td class="num">' + E.fmtNum(fr / 10) + '</td></tr>';
    }
    if ($("milestone-jump-tbody")) $("milestone-jump-tbody").innerHTML = h;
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
    if ($("roi-arc")) $("roi-arc").setAttribute("stroke-dashoffset", Math.round(274 - (gr.stagePct / 100) * 274));
    if ($("roi-pct-txt")) $("roi-pct-txt").textContent = gr.stagePct.toFixed(1) + "%";
    if ($("roi-sub-txt")) $("roi-sub-txt").innerHTML = "Choice Eff: <strong>" + gr.choiceEff.toFixed(1) + "%</strong> &bull; Leth: " + gr.curLeth.toFixed(1);

    var goal = $("roi-goal-sel") ? $("roi-goal-sel").value : "pvp_lethality";
    var scope = $("roi-scope-sel") ? $("roi-scope-sel").value : "ALL";
    var useInv = !$("roi-use-inv") || $("roi-use-inv").checked;

    var budgets = [customTier1Usd, 5, 10, 25, 50], h = "", i;
    lastRoiPlans = [];
    for (i = 0; i < budgets.length; i++) {
      var pl = E.runFullRoiOptimizer({
        budget: budgets[i], budgetType: "usd", goal: goal, poolScope: scope, useInventory: useInv
      });
      lastRoiPlans.push(pl);
      var holdAttr = (i === 0) ? ' onmousedown="startHold(function(){openNumpad(\'roi_usd\',\'tier1\',99999)},600)" onmouseup="cancelHold()" onmouseleave="cancelHold()" ontouchstart="startHold(function(){openNumpad(\'roi_usd\',\'tier1\',99999)},600)" ontouchend="cancelHold()" oncontextmenu="openNumpad(\'roi_usd\',\'tier1\',99999);return false;"' : '';
      var packsLbl = pl.totPacks > 0 ? (' &bull; ' + pl.totPacks + ' pack(s), $' + pl.spentUsd.toFixed(2)) : ' &bull; Free Stock';
      h += '<div class="tier-card" onclick="inspectRoiTier(' + i + ')"' + holdAttr + '>' +
        '<div class="clearfix"><strong>$' + budgets[i] + ' USD' + (i === 0 ? ' (Hold=Custom)' : '') + '</strong><span style="float:right;color:#34d399;font-weight:800;">+' + pl.lethGain.toFixed(1) + ' Leth</span></div>' +
        '<div style="font-size:0.63rem;color:#94a3b8;">' + pl.upgrades.length + ' upgrade(s)' + packsLbl + '</div>' +
        '<div style="color:#cbd5e1;margin-top:2px;font-size:0.67rem;">' + (pl.summary || 'No affordable upgrades in selected scope/generations') + '</div></div>';
    }
    if ($("roi-tiers-box")) $("roi-tiers-box").innerHTML = h;
    if (lastCustomRoiResult) renderRoiDetailBox(lastCustomRoiResult);
  }

  function inspectRoiTier(idx) {
    if (holdFired) { holdFired = false; return; }
    var pl = lastRoiPlans[idx];
    if (!pl) return;
    lastCustomRoiResult = pl;
    renderRoiDetailBox(pl);
  }

  function runCustomRoiFromDrawer() {
    var bAmt = Math.max(0, parseFloat($("roi-custom-budget") ? $("roi-custom-budget").value : 0) || 0);
    var bType = $("roi-budget-unit") ? $("roi-budget-unit").value : "usd";
    var goal = $("roi-goal-sel") ? $("roi-goal-sel").value : "pvp_lethality";
    var scope = $("roi-scope-sel") ? $("roi-scope-sel").value : "ALL";
    var useInv = !$("roi-use-inv") || $("roi-use-inv").checked;

    lastCustomRoiResult = E.runFullRoiOptimizer({
      budget: bAmt, budgetType: bType, goal: goal, poolScope: scope, useInventory: useInv
    });
    renderRoiDetailBox(lastCustomRoiResult);
    toast("ROI Calculated: +" + lastCustomRoiResult.lethGain.toFixed(1) + " Lethality!");
  }

  function renderRoiDetailBox(pl) {
    var box = $("roi-detail-box");
    if (!box || !pl) return;
    var bLines = [], i;
    for (i = 0; i < pl.bundlesSummary.length; i++) {
      var bs = pl.bundlesSummary[i];
      bLines.push("<strong>" + bs.pool + ":</strong> " + bs.packs + " pack(s) [" + bs.breakdown.join("+") + "] = " + E.fmtNum(bs.cost) + " " + E.esc(pl.curr));
    }
    var invStrs = [], k;
    if (pl.invUsed.ownFrags > 0) invStrs.push(E.fmtNum(pl.invUsed.ownFrags) + " own frags");
    for (k in pl.invUsed.rwChests) {
      if (pl.invUsed.rwChests.hasOwnProperty(k) && pl.invUsed.rwChests[k] > 0) {
        invStrs.push(pl.invUsed.rwChests[k] + "x " + (E.RW_CHEST_LBL[k] || k));
      }
    }
    for (k in pl.invUsed.poolChests) {
      if (pl.invUsed.poolChests.hasOwnProperty(k) && pl.invUsed.poolChests[k] > 0) {
        invStrs.push(E.fmtNum(pl.invUsed.poolChests[k]) + " " + k + " chests");
      }
    }

    var upRows = "";
    for (i = 0; i < pl.upgrades.length; i++) {
      var u = pl.upgrades[i];
      upRows += '<div style="padding:3px 0;border-bottom:1px solid #153258;font-size:0.67rem;">' +
        '<strong>' + E.esc(u.name) + '</strong> (' + E.POOL_SHORT[u.gen] + ' ' + E.RAR_SHORT[u.rarity] + '): ' +
        'Lv.' + u.fromLv + ' &rarr; <strong style="color:#f0b429;">Lv.' + u.toLv + '</strong> ' +
        '<span style="float:right;color:#34d399;">+' + u.lethGain.toFixed(1) + 'L</span></div>';
    }

    box.style.display = "block";
    box.innerHTML =
      '<div class="sec-title" style="margin-bottom:4px;">Selected ROI Plan Breakdown</div>' +
      '<div style="font-size:0.68rem;margin-bottom:4px;">' +
        '<strong>Spent:</strong> ' + E.fmtNum(pl.spentUnits) + ' ' + E.esc(pl.curr) + ' (~$' + pl.spentUsd.toFixed(2) + ') &bull; ' +
        '<strong>Gain:</strong> <span style="color:#34d399;">+' + pl.lethGain.toFixed(1) + ' Leth</span>' +
        (pl.setLethGain > 0 ? ' <span style="color:#f472b6;">(incl. +' + pl.setLethGain.toFixed(1) + ' Set!)</span>' : '') +
      '</div>' +
      (invStrs.length ? '<div style="font-size:0.65rem;color:#7dd3fc;margin-bottom:3px;"><strong>Stock Used:</strong> ' + invStrs.join(", ") + '</div>' : '') +
      (bLines.length ? '<div style="font-size:0.65rem;color:#f0b429;margin-bottom:4px;"><strong>Buy:</strong> ' + bLines.join(" | ") + '</div>' : '') +
      '<div style="margin-bottom:5px;">' + E.statChipsHtml(pl.totalDelta) + '</div>' +
      '<div style="max-height:150px;overflow-y:auto;margin-bottom:6px;">' + (upRows || '<span style="color:#64748b;">No upgrades found.</span>') + '</div>' +
      '<button type="button" class="btn btn-gold btn-sm btn-block" onclick="applySelectedRoiPlan()">Load Into Planner &amp; Adopt Checklist</button>';
  }

  function applySelectedRoiPlan() {
    var pl = lastCustomRoiResult;
    if (!pl || !pl.upgrades.length) { toast("Select or calculate a non-empty ROI plan first."); return; }
    var p = E.getActiveProf(), id;
    if (pl.spentUsd > E.getPlanBudgetUsd()) {
      E.setPlanBudgetUsd(Math.ceil(pl.spentUsd * 100) / 100);
    }
    for (id in pl.targets) {
      if (pl.targets.hasOwnProperty(id)) p.targets[id] = pl.targets[id];
    }
    E.invalidateCache(); E.queueSave();
    syncBudgetDisplays();
    closeAllDrawers(); switchTab("planner");
    openAdoptPlanModal();
  }

  /* --------------------------------------------------------------------------
     15. SETTINGS DRAWER: PER-GENERATION TOGGLES, 6-TIER PRICING, ADMIN & R2
     -------------------------------------------------------------------------- */
  function switchDSub(name) {
    if ((name === "admin" || name === "r2") && !E.state.adminActive) name = "prof";
    var subs = ["prof", "season", "io", "admin", "r2"], i;
    for (i = 0; i < subs.length; i++) {
      if ($("dsb-" + subs[i])) $("dsb-" + subs[i]).className = "d-subbtn" + (subs[i] === name ? " active" : "");
      if ($("dsp-" + subs[i])) $("dsp-" + subs[i]).className = "d-subpanel" + (subs[i] === name ? " active" : "");
    }
  }

  function renderGenToggleGrid() {
    var box = $("gen-toggle-grid");
    if (!box) return;
    var h = "", i;
    for (i = 0; i < E.ALL_POOLS.length; i++) {
      var g = E.ALL_POOLS[i], c = E.POOL_SHORT[g], on = E.isGenEnabled(g);
      h += '<button type="button" class="gen-tgl-btn bx-' + c + (on ? ' on' : '') + '" onclick="onToggleGen(\'' + g + '\')">' +
        (on ? '&#10004; ' : '&#10006; ') + (g === "Standard" ? "Std" : g) + '</button>';
    }
    box.innerHTML = h;
  }

  function onToggleGen(gen) {
    E.setGenEnabled(gen, !E.isGenEnabled(gen));
    renderGenToggleGrid();
    renderActiveTab();
    toast((E.isGenEnabled(gen) ? "Enabled " : "Disabled ") + gen + " Generation");
  }

  function onSeasonPresetClick(season) {
    E.applySeasonGenPreset(season);
    if ($("season-sel")) $("season-sel").value = season;
    renderGenToggleGrid();
    renderActiveTab();
    toast("Applied " + season + " generation preset.");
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
    $("adm-id").value = b.id; $("adm-name").value = b.name; $("adm-gen").value = b.gen;
    $("adm-rar").value = b.rarity; $("adm-max").value = b.maxLv;
    if ($("adm-flag")) $("adm-flag").value = String(b.flag || 0);
    $("adm-stat").value = b.baseStat; $("adm-lv1").value = b.baseLv1; $("adm-step").value = b.baseStep;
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
      flag: ($("adm-gen").value === "Event") ? 1 : 0,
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
      if (sc === "global") gOv.customBuildings.push(obj); else pOv.customBuildings.push(obj);
    } else {
      var ex = E.findBldg(id);
      if (ex && ex.isCustom) {
        var lists = [gOv.customBuildings, pOv.customBuildings], li, ci;
        for (li = 0; li < lists.length; li++) {
          for (ci = 0; ci < lists[li].length; ci++) if (lists[li][ci].id === id) lists[li][ci] = obj;
        }
      } else {
        if (sc === "global") gOv.edits[id] = obj; else pOv.edits[id] = obj;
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
    if (!E.state.adminActive) { openHybridModal(id); return; }
    var b = E.findBldg(id); if (!b) return;
    $("asm-id").value = b.id; $("asm-name").value = b.name; $("asm-gen").value = b.gen;
    $("asm-rar").value = b.rarity; $("asm-max").value = b.maxLv; $("asm-stat").value = b.baseStat;
    $("asm-lv1").value = b.baseLv1; $("asm-step").value = b.baseStep;
    openModal("admin-stat-modal");
  }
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

  /* --------------------------------------------------------------------------
     16. PROFILE SYNC, PRICING SYNC, BACKUP & CLOUDFLARE R2
     -------------------------------------------------------------------------- */
  function loadActiveProfileToUI() {
    E.rebuildBuildings();
    populateBldgSelects();
    var p = E.getActiveProf(), pr = E.getEffectivePricing(), sd = E.state.storeData, i;
    for (i = 0; i < E.PURCHASABLE_POOLS.length; i++) {
      var pk = E.PURCHASABLE_POOLS[i], el = $("btn-ch-" + pk);
      if (el) el.textContent = E.fmtNum((p.chests && p.chests[pk]) || 0);
    }
    for (i = 0; i < E.RW_KEYS.length; i++) {
      var rel = $("btn-rw-" + E.RW_KEYS[i]);
      if (rel) rel.textContent = E.fmtNum((p.rwChests && p.rwChests[E.RW_KEYS[i]]) || 0);
    }
    syncBudgetDisplays();
    if ($("season-sel")) $("season-sel").value = p.season || "ENDGAME";
    if ($("cfg-scheme")) $("cfg-scheme").value = pr.mode || "bundle";
    if ($("cfg-flex-mode")) $("cfg-flex-mode").checked = !!p.flexMode;
    if ($("cfg-curr")) $("cfg-curr").value = pr.curr || "Diamonds";
    if ($("cfg-usd")) $("cfg-usd").value = pr.usdPerUnit || 0.01;
    if ($("cfg-fg")) $("cfg-fg").value = pr.fragPerChest.Gold || 1;
    if ($("cfg-fp")) $("cfg-fp").value = pr.fragPerChest.Purple || 2;
    if ($("cfg-fb")) $("cfg-fb").value = pr.fragPerChest.Blue || 10;
    if ($("cfg-rw1")) $("cfg-rw1").value = pr.rewardChests.var1Frags || 20;
    if ($("cfg-rw2")) $("cfg-rw2").value = pr.rewardChests.var2Frags || 5;
    if ($("cfg-rw3")) $("cfg-rw3").value = pr.rewardChests.var3Frags || 5;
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
    renderGenToggleGrid();
    if ($("cfg-offline-img")) $("cfg-offline-img").checked = !!sd.imgCfg.offlineOnly;
    if ($("img-dir-loc")) $("img-dir-loc").value = sd.imgCfg.local || "skyloft_img/";
    if ($("img-dir-gh")) $("img-dir-gh").value = sd.imgCfg.gh || "https://thebr0kenst4r.github.io/KoA/guides/skyloft_img/";
    if ($("img-dir-r2")) $("img-dir-r2").value = sd.imgCfg.r2 || "";
    if ($("gen-notes-ta")) $("gen-notes-ta").value = p.generalNotes || "";
    if ($("prof-name-in")) $("prof-name-in").value = p.name || "Default Lord";
    if ($("prof-lock-chk")) $("prof-lock-chk").checked = !!p.passHash;
    if ($("prof-pass-in")) $("prof-pass-in").style.display = p.passHash ? "block" : "none";
    if ($("hdr-lord")) $("hdr-lord").textContent = "Lord: " + (p.name || "Default Lord");

    var sel = $("prof-sel"), ks = Object.keys(sd.profiles), h = "";
    for (i = 0; i < ks.length; i++) {
      h += '<option value="' + ks[i] + '"' + (ks[i] === sd.activeProf ? ' selected' : '') + '>' +
        E.esc(sd.profiles[ks[i]].name) + (sd.profiles[ks[i]].passHash ? ' [Locked]' : '') + '</option>';
    }
    if (sel) sel.innerHTML = h;
    renderHistoryList();
    loadTabBldgNote();
  }

  function onPricingChange() {
    var p = E.getActiveProf(), sc = $("cfg-price-scope") ? $("cfg-price-scope").value : "profile";
    p.season = $("season-sel").value;
    p.flexMode = $("cfg-flex-mode").checked;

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
    E.invalidateCache(); E.queueSave(); renderActiveTab();
  }

  function resetPricingDefault() {
    var p = E.getActiveProf();
    p.overrides.pricing = null;
    if (E.state.adminActive) E.state.storeData.globalOverrides.pricing = E.getDefaultPricing();
    E.invalidateCache(); loadActiveProfileToUI(); E.queueSave(); renderActiveTab();
    toast("Pricing reset to defaults.");
  }

  function onImgDirChange() {
    resolvedImgBase = "";
    E.state.storeData.imgCfg = {
      local: $("img-dir-loc").value || "skyloft_img/",
      gh: $("img-dir-gh").value || "https://thebr0kenst4r.github.io/KoA/guides/skyloft_img/",
      r2: $("img-dir-r2").value || "",
      offlineOnly: $("cfg-offline-img").checked
    };
    E.queueSave(); renderActiveTab();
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
    E.invalidateCache(); loadActiveProfileToUI(); E.persistDiskNow(); renderActiveTab(); toast("Switched profile.");
  }
  function createNewProfile() {
    var sd = E.state.storeData, id = "p_" + (new Date().getTime());
    sd.profiles[id] = E.createBlankProfile("Lord #" + (Object.keys(sd.profiles).length + 1));
    sd.activeProf = id;
    E.invalidateCache(); loadActiveProfileToUI(); E.persistDiskNow(); renderActiveTab(); toast("Created blank profile.");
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
    p.owned = {}; p.targets = {}; p.mergedSets = {};
    p.chests = { Standard: 0, G1: 0, G2: 0, G3: 0, G4: 0, G5: 0, G6: 0, G7: 0 };
    for (i = 0; i < E.RW_KEYS.length; i++) p.rwChests[E.RW_KEYS[i]] = 0;
    E.invalidateCache(); loadActiveProfileToUI(); E.queueSave(); renderActiveTab(); toast("Profile status reset.");
  }

  function exportBackup(ext) {
    var safe = E.cloneObj(E.state.storeData);
    delete safe.isAdmin;
    var fence = "\x60\x60\x60";
    var txt = (ext === "md")
      ? ("# Skyloft Garden Backup\n\n" + fence + "json\n" + JSON.stringify(safe, null, 2) + "\n" + fence + "\n")
      : JSON.stringify(safe, null, 2);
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
        E.persistDiskNow(); E.loadFromDisk(); loadActiveProfileToUI(); renderActiveTab();
        if (msg) msg.textContent = "Loaded from R2!";
        toast("Loaded from R2!");
      } else {
        if (msg) msg.textContent = "Saved (" + (scope || "profile") + ") to R2!";
        toast("Saved to R2!");
      }
    });
  }

  /* --------------------------------------------------------------------------
     17. BROKEN STAR SONIC LAB + OFFLINE LOCAL-DISK PLAYLIST
     -------------------------------------------------------------------------- */
  var BS_TOKEN_URL = "https://mz-site-audio.aerith.workers.dev/token";
  var BS_CLOUD_TRACKS = [
    { audioId: "quasar-heart", title: "Quasar Heart (Radio Mix)", album: "Cosmic Anomalies // 138 BPM", dur: "3:56", note: 220.0, isLocal: false },
    { audioId: "shifting-constellations", title: "Shifting Constellations", album: "Stellar Frontier // 103 BPM", dur: "5:39", note: 196.0, isLocal: false },
    { audioId: "escape-velocity", title: "Escape Velocity (Frontier Mix)", album: "Stellar Frontier // 140 BPM", dur: "5:19", note: 246.94, isLocal: false },
    { audioId: "solar-prominence", title: "Solar Prominence", album: "Stellar Frontier // 144 BPM", dur: "5:24", note: 261.63, isLocal: false },
    { audioId: "chapter-i", title: "Chapter I - Initialization", album: "Aurora // 145 BPM", dur: "4:57", note: 174.61, isLocal: false },
    { audioId: "quantum-entanglement", title: "Quantum Entanglement", album: "Stellar Frontier // 131 BPM", dur: "5:27", note: 233.08, isLocal: false }
  ];

  var bsLocalTracks = [];
  var bsIdx = 0, bsPlaying = false, bsStreamReady = false, bsUseSynth = false;
  var bsRepeatMode = "all";
  var bsShuffle = false;
  var bsCtx = null, bsGain = null, bsSynthTimer = null, bsStep = 0;

  function getActivePlaylist() {
    if (bsLocalTracks.length > 0 && (navigator.onLine === false || E.state.storeData.imgCfg.offlineOnly)) {
      return bsLocalTracks;
    }
    return bsLocalTracks.concat(BS_CLOUD_TRACKS);
  }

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

  function bsAddLocalFiles(fileList) {
    if (!fileList || !fileList.length) return;
    var i, added = 0;
    for (i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      if (!f) continue;
      var url = URL.createObjectURL(f);
      var cleanName = String(f.name || "Local Track").replace(/\.[^.]+$/, "");
      bsLocalTracks.push({
        title: cleanName,
        album: "Local Disk // Offline Playlist",
        dur: "LOCAL",
        blobUrl: url,
        isLocal: true,
        note: 220.0
      });
      added++;
    }
    if ($("bs-local-files")) $("bs-local-files").value = "";
    if (added > 0) {
      bsIdx = 0;
      renderBsTrackList();
      toast("Added " + added + " local song(s) to playlist!");
    }
  }

  function bsRemoveLocalTrack(localIndex) {
    if (localIndex < 0 || localIndex >= bsLocalTracks.length) return;
    var removed = bsLocalTracks.splice(localIndex, 1)[0];
    if (removed && removed.blobUrl) {
      try { URL.revokeObjectURL(removed.blobUrl); } catch (e) {}
    }
    var list = getActivePlaylist();
    if (bsIdx >= list.length) bsIdx = Math.max(0, list.length - 1);
    renderBsTrackList();
    toast("Removed track from local playlist.");
  }

  function bsClearLocalTracks() {
    var i;
    for (i = 0; i < bsLocalTracks.length; i++) {
      if (bsLocalTracks[i].blobUrl) { try { URL.revokeObjectURL(bsLocalTracks[i].blobUrl); } catch (e) {} }
    }
    bsLocalTracks = [];
    bsIdx = 0;
    bsPause();
    renderBsTrackList();
    toast("Cleared local disk tracks.");
  }

  function bsCycleRepeat() {
    bsRepeatMode = (bsRepeatMode === "off") ? "all" : (bsRepeatMode === "all" ? "one" : "off");
    updateBsModeBtns();
    toast("Repeat: " + bsRepeatMode.toUpperCase());
  }

  function bsToggleShuffle() {
    bsShuffle = !bsShuffle;
    updateBsModeBtns();
    toast("Shuffle: " + (bsShuffle ? "ON" : "OFF"));
  }

  function updateBsModeBtns() {
    if ($("bs-repeat-btn")) {
      $("bs-repeat-btn").textContent = "Rep: " + bsRepeatMode.toUpperCase();
      $("bs-repeat-btn").className = "btn btn-sm " + (bsRepeatMode !== "off" ? "btn-gold" : "btn-ghost");
    }
    if ($("bs-shuffle-btn")) {
      $("bs-shuffle-btn").textContent = "Shuf: " + (bsShuffle ? "ON" : "OFF");
      $("bs-shuffle-btn").className = "btn btn-sm " + (bsShuffle ? "btn-gold" : "btn-ghost");
    }
  }

  function renderBsTrackList() {
    var list = getActivePlaylist();
    if (bsIdx >= list.length) bsIdx = 0;
    var h = "", i;
    for (i = 0; i < list.length; i++) {
      var t = list[i];
      var rmBtn = t.isLocal
        ? ' <button type="button" class="btn btn-danger btn-sm" style="float:right;padding:1px 5px;margin:0 0 0 5px;" onclick="event.stopPropagation();bsRemoveLocalTrack(' + i + ')">&#10005;</button>'
        : '';
      h += '<div class="bs-track-row' + (i === bsIdx ? ' active' : '') + '" onclick="bsSelectTrack(' + i + ')">' +
        '<div class="clearfix">' + rmBtn +
        '<strong style="color:' + (i === bsIdx ? '#00f0ff' : '#f8fafc') + ';">' + (i < 9 ? '0' : '') + (i + 1) + '. ' + E.esc(t.title) + '</strong>' +
        '<span style="float:right;color:#94a3b8;font-family:monospace;">' + t.dur + '</span></div>' +
        '<div style="font-size:0.62rem;color:#94a3b8;">' + E.esc(t.album) + '</div></div>';
    }
    if ($("bs-track-list")) $("bs-track-list").innerHTML = h;
    if (list[bsIdx]) {
      if ($("bs-now-title")) $("bs-now-title").textContent = (bsIdx < 9 ? "0" : "") + (bsIdx + 1) + ". " + list[bsIdx].title;
      if ($("bs-now-album")) $("bs-now-album").textContent = list[bsIdx].album;
    }
    if ($("bs-clear-local-btn")) $("bs-clear-local-btn").style.display = bsLocalTracks.length > 0 ? "inline-block" : "none";
    updateBsModeBtns();
  }

  function bsSelectTrack(i) {
    var list = getActivePlaylist();
    if (!list.length) return;
    bsIdx = (i + list.length) % list.length;
    bsStreamReady = false; bsUseSynth = false;
    var au = $("bs-audio"); if (au) { au.pause(); au.removeAttribute("src"); }
    bsStopSynth(); renderBsTrackList(); bsPlay();
  }

  function bsPrev() { bsSelectTrack(bsIdx - 1); }

  function bsNext(fromEnded) {
    var list = getActivePlaylist();
    if (!list.length) return;
    if (fromEnded && bsRepeatMode === "one") { bsSelectTrack(bsIdx); return; }
    if (bsShuffle && list.length > 1) {
      var rnd = bsIdx;
      while (rnd === bsIdx) rnd = Math.floor(Math.random() * list.length);
      bsSelectTrack(rnd);
      return;
    }
    if (fromEnded && bsRepeatMode === "off" && bsIdx >= list.length - 1) { bsPause(); return; }
    bsSelectTrack(bsIdx + 1);
  }

  function bsTogglePlay() { if (bsPlaying) bsPause(); else bsPlay(); }
  function bsSetVol(v) {
    var vol = parseFloat(v) || 0.7, au = $("bs-audio");
    if (au) au.volume = vol;
    if (bsGain && bsCtx) bsGain.gain.value = vol * 0.18;
  }

  function bsStartSynth(rootFreq) {
    bsStopSynth(); bsUseSynth = true;
    if ($("bs-mode-badge")) $("bs-mode-badge").textContent = "OFFLINE SYNTH PREVIEW";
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
      osc.frequency.setValueAtTime((rootFreq || 220) * ratios[bsStep % ratios.length], now);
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
    var list = getActivePlaylist();
    if (!list.length) return;
    if (bsIdx >= list.length) bsIdx = 0;
    bsPlaying = true;
    if ($("bs-play-btn")) $("bs-play-btn").innerHTML = "&#10074;&#10074; Pause";
    var tr = list[bsIdx], au = $("bs-audio");

    if (tr.isLocal && tr.blobUrl && au) {
      bsStopSynth(); bsUseSynth = false;
      if (au.src !== tr.blobUrl) au.src = tr.blobUrl;
      au.volume = parseFloat($("bs-vol").value) || 0.7;
      bsStreamReady = true;
      if ($("bs-mode-badge")) $("bs-mode-badge").textContent = "LOCAL DISK PLAYLIST";
      try { var pl = au.play(); if (pl && pl.catch) pl.catch(function () { bsStartSynth(220); }); } catch (e) { bsStartSynth(220); }
      return;
    }

    if (navigator.onLine === false || E.state.storeData.imgCfg.offlineOnly) {
      bsStartSynth(tr.note);
      return;
    }

    if (bsStreamReady && au && au.src) {
      if ($("bs-mode-badge")) $("bs-mode-badge").textContent = "SECURE WORKER STREAM";
      try { var pr = au.play(); if (pr && pr.catch) pr.catch(function () { bsStartSynth(tr.note); }); } catch (e2) { bsStartSynth(tr.note); }
      return;
    }
    if ($("bs-mode-badge")) $("bs-mode-badge").textContent = "REQUESTING ONE-TIME TOKEN...";
    var xhr = new XMLHttpRequest();
    xhr.open("POST", BS_TOKEN_URL, true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (!bsPlaying || getActivePlaylist()[bsIdx] !== tr) return;
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            var d = JSON.parse(xhr.responseText);
            if (d && d.url && au) {
              au.src = d.url; au.volume = parseFloat($("bs-vol").value) || 0.7;
              bsStreamReady = true;
              if ($("bs-mode-badge")) $("bs-mode-badge").textContent = "SECURE WORKER STREAM";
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
    bsPlaying = false;
    if ($("bs-play-btn")) $("bs-play-btn").innerHTML = "&#9654; Play";
    bsStopSynth();
    var au = $("bs-audio");
    if (au) au.pause();
  }

  /* --------------------------------------------------------------------------
     18. NAVIGATION, BOOTSTRAP & GLOBAL BINDINGS
     -------------------------------------------------------------------------- */
  function switchTab(name) {
    activeTab = name;
    var tabs = ["status", "planner", "grading", "gallery", "notes", "primer"], i;
    for (i = 0; i < tabs.length; i++) {
      if ($("nav-" + tabs[i])) $("nav-" + tabs[i]).className = "tab-btn" + (tabs[i] === name ? " active" : "");
      if ($("tab-" + tabs[i])) $("tab-" + tabs[i]).className = "tab-panel" + (tabs[i] === name ? " active" : "");
    }
    renderActiveTab();
  }

  function jumpPool(poolName) {
    var sc = (activeTab === "planner") ? "pl" : (activeTab === "gallery" ? "gal" : "st");
    if (sc === "st" && activeTab !== "status") switchTab("status");
    for (var i = 0; i < E.ALL_POOLS.length; i++) {
      filterState[sc].pools[E.ALL_POOLS[i]] = (E.ALL_POOLS[i] === poolName) ? 1 : 0;
    }
    renderFilterChips(sc);
    renderActiveTab();
  }

  function renderActiveTab() {
    if (activeTab === "status") renderStatus();
    else if (activeTab === "planner") renderPlanner();
    else if (activeTab === "grading") renderGrading();
    else if (activeTab === "gallery") renderGallery();
  }

  function init() {
    E = global.SKYLOFT_ENGINE;
    if (!E) { toast("Engine module missing."); return; }
    lastOrientation = isPortraitMode();
    E.loadFromDisk();
    buildTierEditorHtml();
    buildAdminMilestoneFields();
    applyTheme(E.state.storeData.theme || "default");
    applyLiteMode();
    updateMusicHandleUI();

    var bsAu = $("bs-audio");
    if (bsAu) {
      bsAu.addEventListener("ended", function () { bsNext(true); });
      bsAu.addEventListener("timeupdate", function () {
        if (bsAu.duration && !bsUseSynth) {
          var m = Math.floor(bsAu.currentTime / 60), s = Math.floor(bsAu.currentTime % 60);
          if ($("bs-time-lbl")) $("bs-time-lbl").textContent = m + ":" + (s < 10 ? "0" : "") + s;
        }
      });
      bsAu.addEventListener("error", function () {
        bsStreamReady = false;
        if (bsPlaying) bsStartSynth(220);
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

  var api = {
    version: "4.0.0-ui",
    init: init, toast: toast, openModal: openModal, closeModal: closeModal,
    openLeftDrawer: openLeftDrawer, openRoiDrawer: openRoiDrawer, closeAllDrawers: closeAllDrawers,
    startHold: startHold, cancelHold: cancelHold,
    openNumpad: openNumpad, npSetVal: npSetVal, npPickMilestone: npPickMilestone, npDigit: npDigit, npAdd: npAdd, npClear: npClear, npBack: npBack, npMax: npMax, closeNumpad: closeNumpad,
    openMonumentBudgetLimitModal: openMonumentBudgetLimitModal, openSliderBudgetLimitModal: openSliderBudgetLimitModal,
    blmApplyOption: blmApplyOption, blmApplyCustomBudget: blmApplyCustomBudget,
    openSetMergeModal: openSetMergeModal, confirmSetMerge: confirmSetMerge, unmergeSetPiece: unmergeSetPiece, toggleSetCard: toggleSetCard,
    openAdoptPlanModal: openAdoptPlanModal, copyAdoptChecklist: copyAdoptChecklist, confirmAdoptPlanApply: confirmAdoptPlanApply,
    openHybridModal: openHybridModal, hybEditField: hybEditField, hybOpenMerge: hybOpenMerge, hybToggleEnabled: hybToggleEnabled, hybSaveNote: hybSaveNote, hybOpenAdmin: hybOpenAdmin,
    applyTheme: applyTheme, toggleAmbientFx: toggleAmbientFx, toggleLiteMode: toggleLiteMode,
    unlockAdminKey: unlockAdminKey, unlockAdminFromStartup: unlockAdminFromStartup, exitAdminMode: exitAdminMode,
    onStartupModeChange: onStartupModeChange, toggleStartupAdv: toggleStartupAdv, onCastleLevelChange: onCastleLevelChange,
    onSavedAcctSelect: onSavedAcctSelect, checkStartupUsername: checkStartupUsername, deleteAccountFromStartup: deleteAccountFromStartup, completeStartup: completeStartup,
    imgOk: imgOk, imgErr: imgErr, toggleMonumentUI: toggleMonumentUI, onNameHold: onNameHold, openMsOverlay: openMsOverlay,
    toggleChip: toggleChip, toggleAllChips: toggleAllChips, toggleGrp: toggleGrp, toggleChestTray: toggleChestTray, toggleFilterTray: toggleFilterTray,
    renderStatus: renderStatus, renderPlanner: renderPlanner, stepPlannerDest: stepPlannerDest, applyPlannerToOwned: applyPlannerToOwned, resetPlannerTargets: resetPlannerTargets,
    onGradeStageSelect: onGradeStageSelect, setStageClean: setStageClean, toggleInteractiveSliders: toggleInteractiveSliders,
    resetInteractiveSliders: resetInteractiveSliders, onStatSliderChange: onStatSliderChange, applyInteractivePlan: applyInteractivePlan,
    setGraphMetric: setGraphMetric, recordHistorySnapshot: recordHistorySnapshot, deleteHistoryEntry: deleteHistoryEntry,
    renderGallery: renderGallery, selectGal: selectGal, openGalPopup: openGalPopup, galSetDestMax: galSetDestMax, switchPrimerSub: switchPrimerSub,
    renderRoiDrawer: renderRoiDrawer, inspectRoiTier: inspectRoiTier, runCustomRoiFromDrawer: runCustomRoiFromDrawer, applySelectedRoiPlan: applySelectedRoiPlan,
    switchDSub: switchDSub, onToggleGen: onToggleGen, onSeasonPresetClick: onSeasonPresetClick,
    loadBldgIntoAdminEditor: loadBldgIntoAdminEditor, saveAdminEditorBldg: saveAdminEditorBldg,
    revertAdminBldgOverride: revertAdminBldgOverride, deleteAdminCustomBldg: deleteAdminCustomBldg,
    openAdminStatModal: openAdminStatModal, saveAdminStatModal: saveAdminStatModal,
    onPricingChange: onPricingChange, resetPricingDefault: resetPricingDefault, onImgDirChange: onImgDirChange,
    onGenNotesInput: onGenNotesInput, loadTabBldgNote: loadTabBldgNote, saveTabBldgNote: saveTabBldgNote,
    saveAllNow: saveAllNow, switchProfile: switchProfile, createNewProfile: createNewProfile, toggleProfPassIn: toggleProfPassIn,
    openDeleteProfileModal: openDeleteProfileModal, confirmDeleteProfileFinal: confirmDeleteProfileFinal,
    promptClearStatus: promptClearStatus, confirmClearStatus: confirmClearStatus,
    exportBackup: exportBackup, importBackupFile: importBackupFile, r2Sync: r2Sync,
    toggleBrokenStarSecret: toggleBrokenStarSecret, hideMusicSecret: hideMusicSecret, openMusicDrawer: openMusicDrawer,
    bsAddLocalFiles: bsAddLocalFiles, bsRemoveLocalTrack: bsRemoveLocalTrack, bsClearLocalTracks: bsClearLocalTracks,
    bsCycleRepeat: bsCycleRepeat, bsToggleShuffle: bsToggleShuffle,
    bsSelectTrack: bsSelectTrack, bsPrev: bsPrev, bsNext: bsNext, bsTogglePlay: bsTogglePlay, bsSetVol: bsSetVol,
    switchTab: switchTab, jumpPool: jumpPool, renderActiveTab: renderActiveTab
  };

  global.SKYLOFT_UI = api;
  for (var fn in api) {
    if (api.hasOwnProperty(fn) && typeof api[fn] === "function") {
      global[fn] = api[fn];
    }
  }
})(window);