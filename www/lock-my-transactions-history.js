const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html missing");
  process.exit(1);
}

var lockSnippet = [
  "  function lockMainAreaRendering() {",
  "    var area = document.getElementById('fcTxMainArea');",
  "    if (!area || area.dataset.fcLocked === '1') return;",
  "    area.dataset.fcLocked = '1';",
  "    var guardTimer = null;",
  "    var obs = new MutationObserver(function () {",
  "      var txt = (area.innerText || '').trim();",
  "      var list = readStoredTx(getActiveUser());",
  "      if (list.length > 0 && (!txt || /no data found|loading|empty/i.test(txt))) {",
  "        clearTimeout(guardTimer);",
  "        guardTimer = setTimeout(renderCardsNow, 40);",
  "      }",
  "    });",
  "    obs.observe(area, { childList: true, subtree: true, characterData: true });",
  "  }"
].join("\n");

var html = fs.readFileSync("my-transactions.html", "utf8");

html = html.replace(
  /function syncAndRender\(\) \{/,
  lockSnippet + "\n  function syncAndRender() {\n    lockMainAreaRendering();"
);

html = html.replace(
  /<script id="fcProfilePhotoTx">[\s\S]*?<\/script>/gi,
  ""
);

fs.writeFileSync("my-transactions.html", html);
console.log("LOCKED #fcTxMainArea IN my-transactions.html");
