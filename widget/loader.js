// widget/loader.js: served from Tidings' CDN. Must never break or slow the host page (NFR1).
(function () {
  "use strict";
  try {
    var script = document.currentScript;
    var projectKey = script && script.getAttribute("data-project");
    if (!projectKey || window.__tidingsLoaded) return; // misconfigured or loaded twice
    window.__tidingsLoaded = true;

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, 3000);

    fetch("https://api.tidings.example/widget/v1/projects/" +
          encodeURIComponent(projectKey) + "/entries",
          { signal: controller ? controller.signal : undefined, credentials: "omit" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        clearTimeout(timer);
        if (data && data.entries) render(data.entries);
      })
      .catch(function () { /* network error, timeout, bad JSON: show nothing */ });
  } catch (e) {
    /* never let an exception escape into the host page */
  }

  function render(entries) {
    try {
      var host = document.createElement("div");
      var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host; // isolate styles
      root.textContent = entries.length + " updates"; // real rendering omitted
      document.body.appendChild(host);
    } catch (e) { /* a rendering bug hides the widget, nothing more */ }
  }
})();
