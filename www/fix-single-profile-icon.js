const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(1);
}

var txHtml = fs.readFileSync("my-transactions.html", "utf8");
txHtml = txHtml.replace(/<script id="fcSingleProfileIcon">[\s\S]*?<\/script>/gi, "");

var lines = [
  '<script id="fcSingleProfileIcon">',
  '(function () {',
  '  function cleanDuplicateBadgeInDropdown() {',
  '    var dropdown = document.getElementById("profileDropdown") || document.querySelector(".profile-dropdown");',
  '    if (!dropdown) return;',
  '    var profBtn = document.getElementById("profileButton") || document.querySelector(".profile-box");',
  '    if (profBtn && dropdown.contains(profBtn)) {',
  '      profBtn.style.display = "none";',
  '    }',
  '    Array.from(dropdown.querySelectorAll("button, a, span, div")).forEach(function (el) {',
  '      if (el.closest(".profile-user")) return;',
  '      var txt = (el.innerText || el.textContent || "").trim();',
  '      var style = window.getComputedStyle(el);',
  '      var isCornerCircle = (style.position === "absolute" || style.position === "fixed") && parseFloat(style.borderRadius || "0") >= 12;',
  '      if (isCornerCircle || (txt.length === 1 && /^[A-Z0-9♙]$/i.test(txt) && el.offsetWidth <= 52 && el.offsetHeight <= 52)) {',
  '        el.style.display = "none";',
  '        el.hidden = true;',
  '      }',
  '    });',
  '  }',
  '  cleanDuplicateBadgeInDropdown();',
  '  document.addEventListener("click", function () { setTimeout(cleanDuplicateBadgeInDropdown, 10); });',
  '  window.addEventListener("DOMContentLoaded", cleanDuplicateBadgeInDropdown);',
  '  window.addEventListener("load", cleanDuplicateBadgeInDropdown);',
  '})();',
  '</script>'
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, lines + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("DUPLICATE CORNER PROFILE BADGE REMOVED ON my-transactions.html");
