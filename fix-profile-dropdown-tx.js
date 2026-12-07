const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(1);
}

var txHtml = fs.readFileSync("my-transactions.html", "utf8");
txHtml = txHtml.replace(/<script id="fcProfileDropdownTx">[\s\S]*?<\/script>/gi, "");

var lines = [
  '<script id="fcProfileDropdownTx">',
  '(function () {',
  '  function bindProfileMenu() {',
  '    var profBtn = document.getElementById("profileButton") || document.querySelector(".profile-box");',
  '    var dropdown = document.getElementById("profileDropdown") || document.querySelector(".profile-dropdown");',
  '    if (!profBtn || !dropdown) return;',
  '    if (profBtn.dataset.fcMenuBound === "1") return;',
  '    profBtn.dataset.fcMenuBound = "1";',
  '',
  '    dropdown.style.zIndex = "999";',
  '',
  '    profBtn.addEventListener("click", function (e) {',
  '      e.preventDefault();',
  '      e.stopPropagation();',
  '      var isHidden = dropdown.hasAttribute("hidden") || window.getComputedStyle(dropdown).display === "none";',
  '      if (isHidden) {',
  '        dropdown.removeAttribute("hidden");',
  '        dropdown.style.display = "block";',
  '      } else {',
  '        dropdown.setAttribute("hidden", "");',
  '        dropdown.style.display = "none";',
  '      }',
  '    });',
  '',
  '    dropdown.addEventListener("click", function (e) {',
  '      e.stopPropagation();',
  '    });',
  '',
  '    document.addEventListener("click", function () {',
  '      dropdown.setAttribute("hidden", "");',
  '      dropdown.style.display = "none";',
  '    });',
  '',
  '    var logoutBtn = document.getElementById("logoutButton") || dropdown.querySelector(".dropdown-logout");',
  '    if (logoutBtn && logoutBtn.dataset.fcLogoutBound !== "1") {',
  '      logoutBtn.dataset.fcLogoutBound = "1";',
  '      logoutBtn.addEventListener("click", function () {',
  '        try {',
  '          localStorage.removeItem("fc_active_user");',
  '          Object.keys(localStorage).forEach(function (k) {',
  '            if (/sb-.*-auth-token|supabase\\.auth\\.token/i.test(k)) localStorage.removeItem(k);',
  '          });',
  '        } catch (_) {}',
  '        window.location.href = "index.html";',
  '      });',
  '    }',
  '  }',
  '',
  '  bindProfileMenu();',
  '  window.addEventListener("DOMContentLoaded", bindProfileMenu);',
  '  window.addEventListener("load", bindProfileMenu);',
  '  setTimeout(bindProfileMenu, 300);',
  '})();',
  '</script>'
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, lines + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("PROFILE DROPDOWN CLICK TOGGLE APPLIED ON my-transactions.html");
