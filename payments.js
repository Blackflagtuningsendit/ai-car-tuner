/* Stripe Payment Links — same Stripe account as yournightpages.com (Thottie & Wolf).
   Paste each buy.stripe.com / payment link URL after you create it in the Dashboard.
   Leave blank to fall back to emailing scott@blackflagtuning.com. */
window.BF_PAY = {
  desk: "",
  log: "",
  street: "",
  sendit: "",
  revision: "",
  shopday: "",
  pack50: "",
  pack100: "",
  pack250: "",
  unlimited: "",
  partner_standard: "",
  partner_premium: "",
  manufacturer: ""
};

window.BF_PAY_LABELS = {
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

  function pay(key) {
    var url = (window.BF_PAY && window.BF_PAY[key]) || "";
    var label = (window.BF_PAY_LABELS && window.BF_PAY_LABELS[key]) || key;
    if (url) {
      window.location.href = url;
      return;
    }
    var body = [
      "I want to pay for: " + label,
      "",
      "Use the same Stripe account as YourNightPages.",
      "Please send the checkout link or confirm when Payment Links are live.",
      "",
      "My email: "
    ].join("\n");
    window.location.href =
      "mailto:" + mail +
      "?subject=" + encodeURIComponent("Pay — " + label) +
      "&body=" + encodeURIComponent(body);
  }

  document.addEventListener("click", function (ev) {
    var el = ev.target.closest && ev.target.closest("[data-pay]");
    if (!el) return;
    ev.preventDefault();
    pay(el.getAttribute("data-pay"));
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
