const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(1);
}

var txHtml = fs.readFileSync("my-transactions.html", "utf8");
txHtml = txHtml.replace(/<script id="fcMarkedBadgeFix">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<script id="fcForceHideCornerBadge">[\s\S]*?<\/script>/gi, "");

var lines = [
  '<script id="fcForceHideCornerBadge">',
  '(function () {',
  '  function applyBadgeVisibility() {',
  '    var profBtn = document.getElementById("profileButton") || document.querySelector(".profile-box");',
  '    var dropdown = document.getElementById("profileDropdown") || document.querySelector(".profile-dropdown");',
  '    if (!profBtn || !dropdown) return;',
  '    var isOpen = !dropdown.hasAttribute("hidden") && window.getComputedStyle(dropdown).display !== "none" && window.getComputedStyle(dropdown).visibility !== "hidden";',
  '    if (isOpen) {',
  '      profBtn.style.setProperty("opacity", "0", "important");',
  '      profBtn.style.setProperty("visibility", "hidden", "important");',
  '      profBtn.style.setProperty("pointer-events", "none", "important");',
  '    } else {',
  '      profBtn.style.setProperty("opacity", "1", "important");',
  '      profBtn.style.setProperty("visibility", "visible", "important");',
  '      profBtn.style.setProperty("pointer-events", "auto", "important");',
  '    }',
  '  }',
  '  document.addEventListener("click", function () {',
  '    applyBadgeVisibility();',
  '    setTimeout(applyBadgeVisibility, 20);',
  '    setTimeout(applyBadgeVisibility, 120);',
  '  }, true);',
  '  var dd = document.getElementById("profileDropdown") || document.querySelector(".profile-dropdown");',
  '  if (dd && typeof MutationObserver === "function") {',
  '    var obs = new MutationObserver(applyBadgeVisibility);',
  '    obs.observe(dd, { attributes: true, attributeFilter: ["hidden", "style", "class"] });',
  '  }',
  '  window.addEventListener("DOMContentLoaded", applyBadgeVisibility);',
  '  window.addEventListener("load", applyBadgeVisibility);',
  '  setTimeout(applyBadgeVisibility, 250);',
  '})();',
  '</script>'
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, lines + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("FORCE HIDE CORNER BADGE APPLIED ON my-transactions.html");
