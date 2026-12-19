(function () {
  var status = document.getElementById("account-status");
  var signedOut = document.getElementById("signed-out");
  var signedIn = document.getElementById("signed-in");
  var who = document.getElementById("who");

  function show(message) {
    status.textContent = message || "";
  }

  function paint(account) {
    if (!account) {
      signedOut.hidden = false;
      signedIn.hidden = true;
      return;
    }
    signedOut.hidden = true;
    signedIn.hidden = false;
    who.textContent = account.login + " · " + account.email;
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
