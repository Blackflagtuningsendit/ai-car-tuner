/* Black Flag checkout — posts to Cloudflare Pages Function /api/checkout
   (same Stripe account as yournightpages.com via STRIPE_SECRET_KEY). */
window.BF_PAY_LABELS = {
  gauges_pro: "Live gauges and timers — $10",
  obd_diagnostics: "OBD-II diagnostics — $20",
  obd_datalogging: "Cloud datalogging — $20",
  obd_tunes: "Tune management — $20",
  desk: "Desk — $50",
  log: "Log review — $175",
  street: "Street file — $495",
  sendit: "Send It — $795",
  revision: "Extra revision — $125",
  shopday: "Shop day — $1,150",
  pack50: "50-file pack — $17,500",
  pack100: "100-file pack — $27,500",
  pack250: "250-file pack — $49,500",
  unlimited: "Unlimited seat — $7,500 / year",
  partner_standard: "Partner Standard — $295 / year",
  partner_premium: "Partner Premium — $795 / year",
  manufacturer: "Manufacturer sponsor — $4,500 / year"
};

(function () {
  var mail = "scott@blackflagtuning.com";

  async function pay(key, el) {
    var label = window.BF_PAY_LABELS[key] || key;
    var original = el && el.textContent;
    if (el) {
      el.setAttribute("aria-disabled", "true");
      if ("textContent" in el) el.textContent = "Starting checkout…";
    }
    try {
      var codeEl = document.getElementById("test-code");
      var typed = codeEl && "value" in codeEl ? String(codeEl.value || "").trim() : "";
      var testCode = typed || sessionStorage.getItem("bf_test_code") || "";
      var res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ lookup_key: key, test_code: testCode })
      });
      if (res.status === 401) {
        window.location.href = "/account?next=" + encodeURIComponent(location.pathname + location.search + location.hash);
        return;
      }
      var data = {};
      try { data = await res.json(); } catch (e) { data = {}; }
      if (res.ok && data.granted) {
        if (testCode) sessionStorage.setItem("bf_test_code", testCode);
        var granted = document.createElement("div");
        granted.className = "paid-banner";
        granted.innerHTML = "<b>" + (data.plan || label) + " is yours.</b> The test code granted it. Nothing was charged.";
        var host = document.querySelector("main");
        if (host) host.insertBefore(granted, host.firstChild);
        return;
      }
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error(data.error || "Checkout is not ready yet.");
    } catch (err) {
      var body = [
        "I want to pay for: " + label,
        "",
        "Checkout API said: " + (err.message || "unavailable"),
        "",
        "My email: "
      ].join("\n");
      window.location.href =
        "mailto:" + mail +
        "?subject=" + encodeURIComponent("Pay — " + label) +
        "&body=" + encodeURIComponent(body);
    } finally {
      if (el) {
        el.removeAttribute("aria-disabled");
        if (original != null) el.textContent = original;
      }
    }
  }

  document.addEventListener("click", function (ev) {
    var el = ev.target.closest && ev.target.closest("[data-pay]");
    if (!el) return;
    ev.preventDefault();
    pay(el.getAttribute("data-pay"), el);
  });

  if (/[?&]paid=1(?:&|$)/.test(location.search)) {
    var banner = document.createElement("div");
    banner.className = "paid-banner";
    banner.innerHTML =
      "<b>Payment received.</b> Stripe emailed your receipt. Reply to scott@blackflagtuning.com with the vehicle or listing details so we can start.";
    var main = document.querySelector("main");
    if (main) main.insertBefore(banner, main.firstChild);
  }
})();
