/* Year / make / model / engine fitment picker data.
 * Loads desk/data/ymm/index.json first, then one year file at a time.
 * Platform specs come from tuning_platforms.json. Blank source fields stay blank.
 */
(function (root) {
  const CAT_RANK = {
    american_muscle: 1,
    sport_compact: 2,
    euro_performance: 3,
    other: 4
  };
  const CAT_LABEL = {
    american_muscle: "American muscle",
    sport_compact: "Sport compact",
    euro_performance: "Euro performance",
    other: "Other"
  };

  const cache = {
    index: null,
    years: {},
    platforms: null,
    loadingIndex: null,
    loadingYear: {},
    loadingPlatforms: null
  };

  function listed(value) {
    const text = String(value == null ? "" : value).trim();
    return text ? text : "not listed";
  }

  function catRank(cat) {
    return CAT_RANK[cat] || 4;
  }

  function catLabel(cat) {
    return CAT_LABEL[cat] || CAT_LABEL.other;
  }

  function norm(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function compact(value) {
    return norm(value).replace(/\s+/g, "");
  }

  function parseDispList(text) {
    const found = [];
    const re = /(\d+(?:\.\d+)?)\s*(?:l\b)?/gi;
    let match;
    const raw = String(text || "");
    while ((match = re.exec(raw))) {
      const n = parseFloat(match[1]);
      if (n >= 0.6 && n <= 9.0) found.push(n);
    }
    return found;
  }

  function engineDisp(engineLabel) {
    const match = String(engineLabel || "").match(/(\d+(?:\.\d+)?)\s*L/i);
    return match ? parseFloat(match[1]) : null;
  }

  function engineInduction(engineLabel) {
    const text = String(engineLabel || "").toLowerCase();
    if (text.indexOf("supercharg") !== -1) return "supercharged";
    if (text.indexOf("turbo") !== -1) return "turbo";
    if (text.indexOf("electric") !== -1) return "electric";
    return "na";
  }

  function platformInduction(text) {
    const value = String(text || "").toLowerCase();
    if (!value) return "";
    if (value.indexOf("supercharg") !== -1) return "supercharged";
    if (value.indexOf("twin") !== -1 || value.indexOf("turbo") !== -1) return "turbo";
    if (value.indexOf("naturally") !== -1) return "na";
    return "";
  }

  function makeMatches(platformMake, vehicleMake, platformModel, vehicleModel) {
    const a = compact(platformMake);
    const b = compact(vehicleMake);
    if (!a || !b) return false;
    if (a === b) return true;
    if ((a === "dodge" || a === "ram") && (b === "dodge" || b === "ram")) {
      const models = compact(platformModel) + compact(vehicleModel);
      return models.indexOf("1500") !== -1 || models.indexOf("ram1500") !== -1;
    }
    return false;
  }

  function aliasModels(make, model) {
    const makeKey = compact(make);
    const modelKey = compact(model);
    const aliases = [modelKey];
    if (modelKey === "f150" || modelKey === "f150lightning") aliases.push("f150", "f150lightning");
    if (makeKey === "ram" && (modelKey === "1500" || modelKey === "ram1500")) aliases.push("1500", "ram1500");
    if (makeKey === "dodge" && modelKey.indexOf("ram1500") !== -1) aliases.push("ram1500", "1500");
    if (modelKey === "impreza" || modelKey === "wrx" || modelKey === "imprezawrx" || modelKey === "imprezawrxsti" || modelKey === "wrxsti" || modelKey === "imprezaoutbacksport") {
      aliases.push("impreza", "wrx", "imprezawrx", "wrxsti", "imprezawrxsti", "imprezaoutbacksport");
    }
    if (modelKey === "golfgti" || modelKey === "gti" || modelKey === "golfr" || modelKey === "golf") {
      aliases.push("golfgti", "gti", "golfr", "golf");
    }
    if (modelKey === "mx5" || modelKey === "mx5miata" || modelKey === "miata") aliases.push("mx5", "mx5miata", "miata");
    if (modelKey === "86" || modelKey === "gr86") aliases.push("86", "gr86");
    if (modelKey === "supra" || modelKey === "grsupra") aliases.push("supra", "grsupra");
    if (modelKey === "cooper" || modelKey === "johncooperworks") aliases.push("cooper", "johncooperworks");
    if (makeKey === "bmw" && (modelKey === "m" || modelKey === "m2" || modelKey === "m3" || modelKey === "m4")) {
      aliases.push("m", "m2", "m3", "m4");
    }
    if (modelKey === "silverado1500" || modelKey === "silverado") aliases.push("silverado", "silverado1500");
    return aliases;
  }

  function modelMatches(platform, vehicleMake, vehicleModel) {
    const left = aliasModels(platform.make, platform.model);
    const right = aliasModels(vehicleMake, vehicleModel);
    for (let i = 0; i < left.length; i++) {
      if (right.indexOf(left[i]) !== -1) return true;
    }
    const a = compact(platform.model);
    const b = compact(vehicleModel);
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.indexOf(b) !== -1 || b.indexOf(a) !== -1) {
      if (Math.min(a.length, b.length) >= 3) return true;
    }
    return false;
  }

  function dispMatches(platformDisp, engineLabel) {
    const want = engineDisp(engineLabel);
    if (want == null) return true;
    const listedDisp = parseDispList(platformDisp);
    if (!listedDisp.length) return true;
    return listedDisp.some((n) => Math.abs(n - want) < 0.06);
  }

  function inductionMatches(platformInd, engineLabel) {
    const want = engineInduction(engineLabel);
    const got = platformInduction(platformInd);
    if (!got || want === "electric") return true;
    return got === want;
  }

  function matchPlatforms(platforms, selection) {
    if (!platforms || !selection) return [];
    const year = Number(selection.year);
    const make = selection.make;
    const model = selection.model;
    const engine = selection.engine || "";
    if (!year || !make || !model) return [];
    return platforms.filter((row) => {
      if (year < row.year_start || year > row.year_end) return false;
      if (!makeMatches(row.make, make, row.model, model)) return false;
      if (!modelMatches(row, make, model)) return false;
      if (engine && !dispMatches(row.displacement_l, engine)) return false;
      if (engine && !inductionMatches(row.induction, engine)) return false;
      if (compact(make) === "bmw" && compact(model) === "m") {
        const pModel = compact(row.model);
        if (pModel.charAt(0) !== "m") return false;
      }
      if (compact(model) === "wrx" && engine) {
        const disp = engineDisp(engine);
        const pModel = compact(row.model);
        if (disp != null && Math.abs(disp - 2.5) < 0.06 && pModel === "wrx") return false;
        if (disp != null && Math.abs(disp - 2.0) < 0.06 && (pModel === "wrxsti" || pModel === "imprezawrxsti")) return false;
      }
      return true;
    });
  }

  function dataUrl(path) {
    return path;
  }

  function fetchJson(path) {
    return fetch(dataUrl(path), { credentials: "same-origin" }).then((response) => {
      if (response.status === 401) {
        window.location.href = "/account.html?next=" + encodeURIComponent(location.pathname + location.search + location.hash);
        throw new Error("Sign in first.");
      }
      if (!response.ok) throw new Error("Fitment data did not load.");
      return response.json();
    });
  }

  function loadIndex() {
    if (cache.index) return Promise.resolve(cache.index);
    if (cache.loadingIndex) return cache.loadingIndex;
    cache.loadingIndex = fetchJson("data/ymm/index.json").then((data) => {
      cache.index = data;
      return data;
    });
    return cache.loadingIndex;
  }

  function loadYear(year) {
    const key = String(year);
    if (cache.years[key]) return Promise.resolve(cache.years[key]);
    if (cache.loadingYear[key]) return cache.loadingYear[key];
    cache.loadingYear[key] = fetchJson("data/ymm/" + key + ".json").then((data) => {
      cache.years[key] = data;
      return data;
    });
    return cache.loadingYear[key];
  }

  function loadPlatforms() {
    if (cache.platforms) return Promise.resolve(cache.platforms);
    if (cache.loadingPlatforms) return cache.loadingPlatforms;
    cache.loadingPlatforms = fetchJson("data/tuning_platforms.json").then((data) => {
      cache.platforms = (data && data.platforms) || [];
      return cache.platforms;
    });
    return cache.loadingPlatforms;
  }

  function yearData(year) {
    return cache.years[String(year)] || null;
  }

  function makesFor(year) {
    const data = yearData(year);
    return data && data.makes ? data.makes : [];
  }

  function modelsFor(year, makeSlug) {
    const make = makesFor(year).find((item) => item.slug === makeSlug);
    return make ? make.models : [];
  }

  function enginesFor(year, makeSlug, modelSlug) {
    const model = modelsFor(year, makeSlug).find((item) => item.slug === modelSlug);
    return model ? model.engines : [];
  }

  function findMake(year, makeSlug) {
    return makesFor(year).find((item) => item.slug === makeSlug) || null;
  }

  function findModel(year, makeSlug, modelSlug) {
    return modelsFor(year, makeSlug).find((item) => item.slug === modelSlug) || null;
  }

  const api = {
    listed: listed,
    catRank: catRank,
    catLabel: catLabel,
    loadIndex: loadIndex,
    loadYear: loadYear,
    loadPlatforms: loadPlatforms,
    yearData: yearData,
    makesFor: makesFor,
    modelsFor: modelsFor,
    enginesFor: enginesFor,
    findMake: findMake,
    findModel: findModel,
    matchPlatforms: matchPlatforms,
    engineDisp: engineDisp,
    engineInduction: engineInduction,
    get index() { return cache.index; },
    get platforms() { return cache.platforms; }
  };

  root.BFTFitment = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
