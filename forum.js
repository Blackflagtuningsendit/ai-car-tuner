(function () {
  var status = document.getElementById("forum-status");
  var listView = document.getElementById("forum-list");
  var threadView = document.getElementById("forum-thread");
  var threadsEl = document.getElementById("threads");
  var threadEl = document.getElementById("thread");
  var repliesEl = document.getElementById("replies");
  var kind = "";
  var openId = "";

  function show(message) {
    status.textContent = message || "";
  }

  function when(value) {
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString();
  }

  function kindLabel(value) {
    return value === "build" ? "Build" : "Question";
  }

  async function api(path, options) {
    var res = await fetch(path, Object.assign({ credentials: "same-origin" }, options || {}));
    var data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    if (res.status === 401) {
      window.location.href = "/account.html?next=" + encodeURIComponent(location.pathname + location.search + location.hash);
      throw new Error("Sign in first.");
    }
    if (!res.ok) throw new Error(data.error || "That did not work.");
    return data;
  }

  function addText(parent, tag, text, className) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function paintList(threads) {
    threadsEl.replaceChildren();
    if (!threads.length) {
      addText(threadsEl, "p", "No posts yet. Start one.", "note");
      return;
    }
    threads.forEach(function (thread) {
      var card = document.createElement("article");
      card.className = "card forum-card";
      var button = document.createElement("button");
      button.type = "button";
      button.className = "forum-open";
      button.addEventListener("click", function () { openThread(thread.id); });
      addText(button, "span", kindLabel(thread.kind), "forum-kind");
      addText(button, "b", thread.title);
      addText(button, "span", thread.login + " · " + when(thread.created_at) + " · " + thread.replies + " replies", "note");
      card.appendChild(button);
      threadsEl.appendChild(card);
    });
  }

  function paintThread(thread) {
    threadEl.replaceChildren();
    addText(threadEl, "span", kindLabel(thread.kind), "forum-kind");
    addText(threadEl, "h2", thread.title);
    addText(threadEl, "p", thread.login + " · " + when(thread.created_at), "note");
    addText(threadEl, "p", thread.body, "forum-body");
    repliesEl.replaceChildren();
    (thread.replies || []).forEach(function (reply) {
      var card = document.createElement("article");
      card.className = "card";
      addText(card, "p", reply.login + " · " + when(reply.created_at), "note");
      addText(card, "p", reply.body, "forum-body");
      repliesEl.appendChild(card);
    });
  }

  async function loadList() {
    openId = "";
    listView.hidden = false;
    threadView.hidden = true;
    show("Loading posts…");
    var query = kind ? "?kind=" + encodeURIComponent(kind) : "";
    var data = await api("/api/forum" + query);
    paintList(data.threads || []);
    show("");
  }

  async function openThread(id) {
    openId = id;
    listView.hidden = true;
    threadView.hidden = false;
    show("Loading the post…");
    var thread = await api("/api/forum/" + encodeURIComponent(id));
    paintThread(thread);
    show("");
    if (location.hash !== "#thread=" + id) history.replaceState(null, "", "#thread=" + id);
  }

  document.querySelectorAll("[data-kind]").forEach(function (button) {
    button.addEventListener("click", function () {
      kind = button.getAttribute("data-kind") || "";
      loadList().catch(function (err) { show(err.message); });
    });
  });

  document.getElementById("new-thread").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var form = ev.target;
    show("Posting…");
    try {
      var thread = await api("/api/forum", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: form.kind.value,
          title: form.title.value,
          body: form.body.value
        })
      });
      form.reset();
      await openThread(thread.id);
    } catch (err) {
      show(err.message);
    }
  });

  document.getElementById("new-reply").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var form = ev.target;
    show("Replying…");
    try {
      var thread = await api("/api/forum/" + encodeURIComponent(openId) + "/replies", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: form.body.value })
      });
      form.reset();
      paintThread(thread);
      show("");
    } catch (err) {
      show(err.message);
    }
  });

  document.getElementById("back").addEventListener("click", function () {
    history.replaceState(null, "", location.pathname);
    loadList().catch(function (err) { show(err.message); });
  });

  var hash = location.hash.match(/^#thread=([a-f0-9]+)$/);
  (hash ? openThread(hash[1]) : loadList()).catch(function (err) { show(err.message); });
})();
