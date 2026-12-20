(function () {
  var status = document.getElementById("account-status");
  var signedOut = document.getElementById("signed-out");
  var signedIn = document.getElementById("signed-in");
  var who = document.getElementById("who");

  function show(message) {
    status.textContent = message || "";
  }

  function nextPath() {
    var next = new URLSearchParams(location.search).get("next") || "";
    if (next.charAt(0) !== "/" || next.charAt(1) === "/" || next.indexOf("\\") !== -1) return "";
    if (next === "/account" || next.indexOf("/account.html") === 0 || next.indexOf("/account?") === 0) return "";
    return next;
  }

  function paint(account) {
    var title = document.getElementById("account-title");
    var lede = document.getElementById("account-lede");
    if (!account) {
      signedOut.hidden = false;
      signedIn.hidden = true;
      title.textContent = "Create a free account to use the shop.";
      lede.textContent = "The shop, the desk, the parts catalog, and the forum stay closed until you sign in. Use a username or your email. The password needs at least 12 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.";
      return;
    }
    signedOut.hidden = true;
    signedIn.hidden = false;
    title.textContent = "You are signed in.";
    lede.textContent = "The shop, the desk, and the forum are open on this account.";
    who.textContent = account.login + " · " + account.email;
    var next = nextPath();
    if (next) window.location.replace(next);
  }

  async function post(path, body) {
    var res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body || {})
    });
    var data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    if (!res.ok) throw new Error(data.error || "That did not work.");
    return data;
  }

  async function refresh() {
    var res = await fetch("/api/me", { credentials: "same-origin" });
    if (!res.ok) {
      paint(null);
      return;
    }
    paint(await res.json());
  }

  document.getElementById("signup").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var form = ev.target;
    show("Creating the account…");
    try {
      var account = await post("/api/signup", {
        login: form.login.value,
        email: form.email.value,
        password: form.password.value,
        confirm: form.confirm.value
      });
      show("");
      paint(account);
    } catch (err) {
      show(err.message);
    }
  });

  document.getElementById("login").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var form = ev.target;
    show("Signing in…");
    try {
      var account = await post("/api/login", {
        login: form.login.value,
        password: form.password.value
      });
      show("");
      paint(account);
    } catch (err) {
      show(err.message);
    }
  });

  document.getElementById("logout").addEventListener("click", async function () {
    await post("/api/logout", {});
    if (navigator.serviceWorker) {
      var regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(function (reg) { return reg.unregister(); }));
    }
    if (window.caches) {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (key) { return caches.delete(key); }));
    }
    paint(null);
    show("Signed out.");
  });

  document.getElementById("billing").addEventListener("click", async function () {
    show("Opening billing…");
    try {
      var data = await post("/api/portal", {});
      if (data.url) window.location.href = data.url;
    } catch (err) {
      show(err.message);
    }
  });

  refresh().catch(function () { paint(null); });
})();
