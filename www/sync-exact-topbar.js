const fs = require("fs");

if (!fs.existsSync("index.html") || !fs.existsSync("my-transactions.html")) {
  console.log("Missing index.html or my-transactions.html");
  process.exit(0);
}

var idxHtml = fs.readFileSync("index.html", "utf8");
var txHtml = fs.readFileSync("my-transactions.html", "utf8");

// Remove any previously injected wrapper/scripts in my-transactions.html
txHtml = txHtml.replace(/<div id="fcCopiedIndexHeader"[\s\S]*?<\/script>\s*/gi, "");
txHtml = txHtml.replace(/<script id="fcIndexHeaderSyncTx">[\s\S]*?<\/script>/gi, "");

// Extract top bar from index.html: either <header> or first block containing FC TOP UP / Balance
var topBar = "";
var hMatch = idxHtml.match(/<header[\s\S]*?<\/header>/i);
if (hMatch) {
  topBar = hMatch[0];
} else {
  var bodyMatch = idxHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch && bodyMatch[1]) {
    var bContent = bodyMatch[1];
    // Find top-level div before main banner/slider/carousel/mode switcher
    var cutIdx = bContent.search(/class=["'][^"']*(?:banner|slider|carousel|hero|white-mode|dark-mode|mode-toggle)[^"']*["']/i);
    var headSlice = cutIdx > 0 ? bContent.slice(0, cutIdx) : bContent.slice(0, 2500);
    var lastDivClose = headSlice.lastIndexOf("</div>");
    if (lastDivClose > 0) {
      topBar = headSlice.slice(0, lastDivClose + 6).trim();
    }
  }
}

// Remove old top header inside my-transactions.html if present
txHtml = txHtml.replace(/<header[\s\S]*?<\/header>/gi, "");
txHtml = txHtml.replace(/<div[^>]*class=["'][^"']*(?:top-bar|topbar|site-header|main-header|navbar)[^"']*["'][\s\S]*?<\/div>\s*<\/div>/gi, "");

// Copy stylesheets and style blocks from index.html
var cssLinks = idxHtml.match(/<link[^>]*rel=["']?stylesheet["']?[^>]*>/gi) || [];
cssLinks.forEach(function (lnk) {
  if (txHtml.indexOf(lnk) === -1 && /<\/head>/i.test(txHtml)) {
    txHtml = txHtml.replace(/<\/head>/i, lnk + "\n</head>");
  }
});

var styleBlocks = idxHtml.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
if (styleBlocks.length > 0 && txHtml.indexOf("fcIdxStylesForTx") === -1) {
  var mergedStyle = '<style id="fcIdxStylesForTx">\n' + styleBlocks.map(function (s) {
    return s.replace(/^<style[^>]*>|<\/style>$/gi, "");
  }).join("\n") + "\n</style>";
  if (/<\/head>/i.test(txHtml)) {
    txHtml = txHtml.replace(/<\/head>/i, mergedStyle + "\n</head>");
  }
}

if (topBar) {
  txHtml = txHtml.replace(/<body([^>]*)>/i, "<body$1>\n" + topBar);
}

var syncScript = [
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
  "  async function syncTopBar() {",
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
  "    var ch = (u.name || u.email || \"U\").trim().charAt(0).toUpperCase() || \"U\";",
  "    Array.from(document.querySelectorAll(\"a, button, span, div\")).forEach(function (el) {",
  "      if (el.children.length > 2) return;",
  "      var txt = (el.innerText || el.textContent || \"\").trim();",
  "      if (/^login$/i.test(txt) && el.children.length === 0) {",
  "        el.textContent = ch;",
  "      }",
  "      if (/balance/i.test(txt) && /৳/.test(txt) && el.children.length <= 2) {",
  "        el.innerHTML = el.innerHTML.replace(/৳\\s*[\\d,.]+/i, \"৳\" + bal.toFixed(0));",
  "      }",
  "    });",
  "  }",
  "  syncTopBar();",
  "  window.addEventListener(\"DOMContentLoaded\", syncTopBar);",
  "  window.addEventListener(\"load\", syncTopBar);",
  "  setTimeout(syncTopBar, 250);",
  "})();",
  "</script>"
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, syncScript + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("EXACT INDEX TOPBAR APPLIED TO my-transactions.html");
