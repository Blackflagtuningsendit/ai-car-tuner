/* Shared paywall helpers. Reuses the existing $10 gauges and $20 diagnostics unlocks. */
(function (root) {
  "use strict";

  var state = {
    signed_in: false,
    capabilities: { gauges: false, diagnostics: false, datalogging: false, tune_management: false }
  };

  async function api(path, opts) {
    var res = await fetch(path, Object.assign({
      credentials: "same-origin",
      headers: { "content-type": "application/json" }
    }, opts || {}));
    var data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    return { res: res, data: data };
  }

  async function refresh() {
    var got = await api("/api/entitlements");
    state.signed_in = !!got.data.signed_in;
    state.capabilities = got.data.capabilities || state.capabilities;
    state.plans = got.data.plans || [];
    return state;
  }

  function lockCard(opts) {
    var next = opts.next || location.pathname;
    return '<section class="lock-card card"><p class="eyebrow">Locked</p><h2>' + esc(opts.title) + "</h2><p>" +
      esc(opts.blurb) + "</p><ul>" + (opts.items || []).map(function (item) {
        return "<li>" + esc(item) + "</li>";
      }).join("") + "</ul>" +
      '<div class="actions lock-actions">' +
        '<button class="btn" type="button" data-unlock="' + esc(opts.plan) + '">' + esc(opts.planLabel) + "</button>" +
        (state.signed_in ? "" : '<a class="ghost" href="/account?next=' + encodeURIComponent(next) + '">Sign in</a>') +
      "</div>" +
      '<p class="hint">Uses the existing Black Flag checkout. After unlock you land back here.</p></section>';
  }

  async function startCheckout(plan, next) {
    if (!state.signed_in) {
      location.href = "/account?next=" + encodeURIComponent(next || location.pathname);
      return;
    }
    var ret = location.origin + (next || location.pathname) + (String(next || "").indexOf("?") >= 0 ? "&" : "?") + "paid=1";
    var got = await api("/api/checkout", {
      method: "POST",
      body: JSON.stringify({
        lookup_key: plan,
        return_to: ret,
        cancel_url: location.href,
        test_code: sessionStorage.getItem("bf_test_code") || ""
      })
    });
    if (got.res.status === 401) {
      location.href = "/account?next=" + encodeURIComponent(next || location.pathname);
      return;
    }
    if (got.data.url) {
      location.href = got.data.url;
      return;
    }
    if (got.data.granted) {
      await refresh();
      location.reload();
      return;
    }
    alert(got.data.error || "Checkout is not ready yet");
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest && ev.target.closest("[data-unlock]");
    if (!btn) return;
    ev.preventDefault();
    startCheckout(btn.getAttribute("data-unlock"), location.pathname + location.search);
  });

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  root.BFTGate = {
    refresh: refresh,
    lockCard: lockCard,
    startCheckout: startCheckout,
    state: function () { return state; },
    api: api
  };
})(window);
