/* Black Flag Tuning — affiliate link config.
 *
 * This is the only file to edit when a program is approved.
 * Leave a value as "" and that retailer's buttons stay on the plain
 * product URL. Put an ID in and every catalog buy link picks it up
 * on the next page load. No other file needs to change.
 *
 * Programs are not approved yet, so every ID is empty.
 *
 *   amazon.tag         Amazon Associates tag, e.g. "blackflagtuning-20"
 *   summit.impactBase  Impact deep-link base for Summit Racing.
 *                      Example: "https://summitracing.pxf.io/c/PUBLISHER/AD"
 *                      The product URL is appended as ?u=<encoded>.
 *   jegs.impactBase    Impact deep-link base for JEGS. Same shape.
 *   realtruck.impactBase  Impact deep-link base for RealTruck. Same shape.
 *   cjponyparts.cjBase CJ deep-link base for CJ Pony Parts.
 *                      Example: "https://www.anrdoezrs.net/click-PUBLISHER-AD"
 *                      The product URL is appended as ?url=<encoded>.
 *
 * Bases must start with https://. A blank or non-https base is ignored
 * and the original retailer URL is used.
 */
(function (window, document) {
  window.BFT_AFFILIATE = {
    amazon: {
      tag: ""
    },
    summit: {
      impactBase: "",
      urlParam: "u"
    },
    jegs: {
      impactBase: "",
      urlParam: "u"
    },
    realtruck: {
      impactBase: "",
      urlParam: "u"
    },
    cjponyparts: {
      cjBase: "",
      urlParam: "url"
    }
  };

  function clean(value) {
    return String(value == null ? "" : value).replace(/^\s+|\s+$/g, "");
  }

  function hostOf(url) {
    var match = String(url).match(/^https?:\/\/([^/?#]+)/i);
    if (!match) return "";
    return match[1].replace(/^www\./i, "").toLowerCase();
  }

  function isHost(hostname, domain) {
    return hostname === domain || hostname.slice(-(domain.length + 1)) === "." + domain;
  }

  function withQuery(base, param, value) {
    var join = base.indexOf("?") === -1 ? "?" : "&";
    return base + join + encodeURIComponent(param) + "=" + encodeURIComponent(value);
  }

  function httpsBase(value) {
    var base = clean(value);
    if (base.indexOf("https://") !== 0) return "";
    return base;
  }

  function amazonUrl(url, tag) {
    if (!tag) return url;
    try {
      var parsed = new URL(url);
      parsed.searchParams.set("tag", tag);
      return parsed.toString();
    } catch (err) {
      return url;
    }
  }

  window.BFT_wrapBuyUrl = function (raw) {
    var url = clean(raw);
    if (url.indexOf("https://") !== 0 && url.indexOf("http://") !== 0) return raw;
    var cfg = window.BFT_AFFILIATE || {};
    var hostname = hostOf(url);

    if (isHost(hostname, "amazon.com")) {
      return amazonUrl(url, clean(cfg.amazon && cfg.amazon.tag));
    }
    if (isHost(hostname, "summitracing.com")) {
      var summit = httpsBase(cfg.summit && cfg.summit.impactBase);
      if (!summit) return url;
      return withQuery(summit, clean(cfg.summit.urlParam) || "u", url);
    }
    if (isHost(hostname, "jegs.com")) {
      var jegs = httpsBase(cfg.jegs && cfg.jegs.impactBase);
      if (!jegs) return url;
      return withQuery(jegs, clean(cfg.jegs.urlParam) || "u", url);
    }
    if (isHost(hostname, "realtruck.com")) {
      var realtruck = httpsBase(cfg.realtruck && cfg.realtruck.impactBase);
      if (!realtruck) return url;
      return withQuery(realtruck, clean(cfg.realtruck.urlParam) || "u", url);
    }
    if (isHost(hostname, "cjponyparts.com")) {
      var cj = httpsBase(cfg.cjponyparts && cfg.cjponyparts.cjBase);
      if (!cj) return url;
      return withQuery(cj, clean(cfg.cjponyparts.urlParam) || "url", url);
    }
    return url;
  };

  var applied = false;
  function applyBuyLinks() {
    if (applied || typeof window.BFT_wrapBuyUrl !== "function") return;
    applied = true;
    var links = document.querySelectorAll("a[data-buy]");
    for (var i = 0; i < links.length; i++) {
      var raw = links[i].getAttribute("href");
      if (!raw) continue;
      var next = window.BFT_wrapBuyUrl(raw);
      if (next) links[i].href = next;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyBuyLinks);
  } else {
    applyBuyLinks();
  }
})(window, document);
