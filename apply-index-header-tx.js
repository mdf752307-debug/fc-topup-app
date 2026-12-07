const fs = require("fs");

if (!fs.existsSync("index.html") || !fs.existsSync("my-transactions.html")) {
  console.log("index.html or my-transactions.html missing");
  process.exit(0);
}

var idxHtml = fs.readFileSync("index.html", "utf8");
var txHtml = fs.readFileSync("my-transactions.html", "utf8");

// Extract <header> or top bar from index.html
var headerMatch = idxHtml.match(/<header[\s\S]*?<\/header>/i);
var topBarHtml = headerMatch ? headerMatch[0] : "";

if (!topBarHtml) {
  var bodyStartMatch = idxHtml.match(/<body[^>]*>\s*([\s\S]*?)(?=<div[^>]*class="[^"]*(?:banner|hero|slider|carousel|mode)[^"]*")/i);
  if (bodyStartMatch && bodyStartMatch[1] && bodyStartMatch[1].trim().length > 20) {
    topBarHtml = bodyStartMatch[1].trim();
  }
}

// Copy <link rel="stylesheet"> and <style> from index.html if missing in my-transactions.html
var links = idxHtml.match(/<link[^>]*rel=["']?stylesheet["']?[^>]*>/gi) || [];
links.forEach(function (lnk) {
  if (txHtml.indexOf(lnk) === -1 && /<\/head>/i.test(txHtml)) {
    txHtml = txHtml.replace(/<\/head>/i, lnk + "\n</head>");
  }
});

var idxStyles = idxHtml.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
if (idxStyles.length > 0 && txHtml.indexOf("fcIndexHeaderStyle") === -1) {
  var combinedStyle = '<style id="fcIndexHeaderStyle">\n' + idxStyles.map(function (s) {
    return s.replace(/^<style[^>]*>|<\/style>$/gi, "");
  }).join("\n") + "\n</style>";
  if (/<\/head>/i.test(txHtml)) {
    txHtml = txHtml.replace(/<\/head>/i, combinedStyle + "\n</head>");
  }
}

// Clean old injected headers/scripts from my-transactions.html
txHtml = txHtml.replace(/<div id="fcCopiedIndexHeader"[\s\S]*?<\/div>\s*/gi, "");
txHtml = txHtml.replace(/<script id="fcIndexHeaderSyncTx">[\s\S]*?<\/script>/gi, "");

if (topBarHtml) {
  var wrappedHeader = '<div id="fcCopiedIndexHeader" style="width:100%;position:sticky;top:0;z-index:50;background:#fff;">' + topBarHtml + "</div>";
  txHtml = txHtml.replace(/<body([^>]*)>/i, "<body$1>\n" + wrappedHeader);
}

var syncLines = [
  "<script id=\"fcIndexHeaderSyncTx\">",
  "(function () {",
  "  function getSb() {",
  "    return window.supabaseClient || window.supabase || window._supabase || null;",
  "  }",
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
  "  async function updateTopBar() {",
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
  "    var initial = (u.name || u.email || \"U\").trim().charAt(0).toUpperCase() || \"U\";",
  "    var box = document.getElementById(\"fcCopiedIndexHeader\") || document.body;",
  "    Array.from(box.querySelectorAll(\"a, button, span, div\")).forEach(function (el) {",
  "      if (el.children.length > 2) return;",
  "      var txt = (el.innerText || el.textContent || \"\").trim();",
  "      if (/^login$/i.test(txt) && el.children.length === 0) {",
  "        el.textContent = initial;",
  "      }",
  "      if (/balance/i.test(txt) && /৳/.test(txt) && el.children.length <= 2) {",
  "        el.innerHTML = el.innerHTML.replace(/৳\\s*[\\d,.]+/i, \"৳\" + bal.toFixed(0));",
  "      }",
  "    });",
  "  }",
  "  updateTopBar();",
  "  window.addEventListener(\"DOMContentLoaded\", updateTopBar);",
  "  window.addEventListener(\"load\", updateTopBar);",
  "  setTimeout(updateTopBar, 250);",
  "})();",
  "</script>"
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, syncLines + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("APPLIED INDEX HEADER TO my-transactions.html");
