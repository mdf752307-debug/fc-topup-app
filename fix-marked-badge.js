const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(1);
}

var txHtml = fs.readFileSync("my-transactions.html", "utf8");
txHtml = txHtml.replace(/<script id="fcSingleProfileIcon">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<script id="fcMarkedBadgeFix">[\s\S]*?<\/script>/gi, "");

var lines = [
  '<script id="fcMarkedBadgeFix">',
  '(function () {',
  '  function syncTriggerWithMenu() {',
  '    var profBtn = document.getElementById("profileButton") || document.querySelector(".profile-box");',
  '    var dropdown = document.getElementById("profileDropdown") || document.querySelector(".profile-dropdown");',
  '    if (!profBtn || !dropdown) return;',
  '    var isOpen = !dropdown.hasAttribute("hidden") && window.getComputedStyle(dropdown).display !== "none";',
  '    if (isOpen) {',
  '      profBtn.style.opacity = "0";',
  '      profBtn.style.pointerEvents = "none";',
  '    } else {',
  '      profBtn.style.opacity = "1";',
  '      profBtn.style.pointerEvents = "auto";',
  '    }',
  '  }',
  '  document.addEventListener("click", function () { setTimeout(syncTriggerWithMenu, 15); });',
  '  window.addEventListener("DOMContentLoaded", syncTriggerWithMenu);',
  '  window.addEventListener("load", syncTriggerWithMenu);',
  '  setTimeout(syncTriggerWithMenu, 250);',
  '})();',
  '</script>'
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, lines + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("MARKED CORNER BADGE HIDDEN WHEN MENU IS OPEN");
