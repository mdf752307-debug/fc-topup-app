const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(0);
}

var donorFile = fs.existsSync("my-orders.html") ? "my-orders.html" : (fs.existsSync("index.html") ? "index.html" : "");
var txHtml = fs.readFileSync("my-transactions.html", "utf8");

if (donorFile) {
  var donorHtml = fs.readFileSync(donorFile, "utf8");
  var headerMatch = donorHtml.match(/<header[\s\S]*?<\/header>/i);
  var txHeaderMatch = txHtml.match(/<header[\s\S]*?<\/header>/i);
  if (headerMatch && txHeaderMatch) {
    txHtml = txHtml.replace(/<header[\s\S]*?<\/header>/i, headerMatch[0]);
  }
}

txHtml = txHtml.replace(/<script id="fcTxHeaderSync">[\s\S]*?<\/script>/gi, "");

var syncScript = [
  "<script id=\"fcTxHeaderSync\">",
  "(function () {",
  "  function getSb() {",
  "    return window.supabaseClient || window.supabase || window._supabase || null;",
  "  }",
  "",
  "  function getUser() {",
  "    try {",
  "      var r = localStorage.getItem(\"fc_active_user\");",
  "      if (r) {",
  "        var u = JSON.parse(r);",
  "        if (u && (u.id || u.email)) {",
  "          return {",
  "            id: String(u.id || u.email).trim(),",
  "            email: String(u.email || \"\").trim().toLowerCase(),",
  "            name: String(u.name || (u.email ? u.email.split(\"@\")[0] : \"User\")).trim(),",
  "            balance: Number(u.balance || 0)",
  "          };",
  "        }",
  "      }",
  "    } catch (_) {}",
  "    for (var i = 0; i < localStorage.length; i++) {",
  "      var k = localStorage.key(i) || \"\";",
  "      if (/sb-.*-auth-token|supabase\\.auth\\.token/i.test(k)) {",
  "        try {",
  "          var p = JSON.parse(localStorage.getItem(k) || \"null\");",
  "          var usr = (p && (p.user || (p.currentSession && p.currentSession.user) || (p.session && p.session.user))) || null;",
  "          if (usr && (usr.id || usr.email)) {",
  "            var info = {",
  "              id: String(usr.id || usr.email).trim(),",
  "              email: String(usr.email || \"\").trim().toLowerCase(),",
  "              name: String((usr.user_metadata && (usr.user_metadata.full_name || usr.user_metadata.name)) || (usr.email ? usr.email.split(\"@\")[0] : \"User\")).trim(),",
  "              balance: 0",
  "            };",
  "            localStorage.setItem(\"fc_active_user\", JSON.stringify(info));",
  "            return info;",
  "          }",
  "        } catch (_) {}",
  "      }",
  "    }",
  "    return null;",
  "  }",
  "",
  "  async function syncHeader() {",
  "    var u = getUser();",
  "    if (!u) return;",
  "    var bal = Number(u.balance || 0);",
  "    var sb = getSb();",
  "    if (u.id && sb && typeof sb.from === \"function\") {",
  "      try {",
  "        var res = await sb.from(\"user_profiles\").select(\"balance, full_name\").eq(\"id\", u.id).maybeSingle();",
  "        if (res && res.data) {",
  "          if (res.data.balance !== undefined && res.data.balance !== null) bal = Number(res.data.balance) || 0;",
  "          if (res.data.full_name) u.name = String(res.data.full_name);",
  "          u.balance = bal;",
  "          localStorage.setItem(\"fc_active_user\", JSON.stringify(u));",
  "        }",
  "      } catch (_) {}",
  "    }",
  "",
  "    var initial = (u.name || u.email || \"U\").trim().charAt(0).toUpperCase() || \"U\";",
  "    var header = document.querySelector(\"header\") || document.body;",
  "    Array.from(header.querySelectorAll(\"a, button, span, div\")).forEach(function (el) {",
  "      if (el.children.length > 2) return;",
  "      var rawTxt = (el.innerText || el.textContent || \"\").trim();",
  "      if (/^login$/i.test(rawTxt) && el.children.length === 0) {",
  "        el.textContent = initial;",
  "      }",
  "      if (/balance/i.test(rawTxt) && /৳/.test(rawTxt) && el.children.length <= 2) {",
  "        el.innerHTML = el.innerHTML.replace(/৳\\s*[\\d,.]+/i, \"৳\" + bal.toFixed(0));",
  "      }",
  "    });",
  "  }",
  "",
  "  syncHeader();",
  "  window.addEventListener(\"DOMContentLoaded\", syncHeader);",
  "  window.addEventListener(\"load\", syncHeader);",
  "  setTimeout(syncHeader, 300);",
  "})();",
  "</script>"
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, syncScript + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("RESTORED WEBSITE HEADER, BALANCE & PROFILE ON my-transactions.html");
