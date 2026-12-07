const fs = require("fs");

if (!fs.existsSync("index.html") || !fs.existsSync("my-transactions.html")) {
  console.log("Missing index.html or my-transactions.html");
  process.exit(1);
}

var idxHtml = fs.readFileSync("index.html", "utf8");
var txHtml = fs.readFileSync("my-transactions.html", "utf8");

// 1. Remove all previous injected header wrappers and sync scripts from my-transactions.html
txHtml = txHtml.replace(/<div id="fcCopiedIndexHeader"[\s\S]*?<\/div>\s*/gi, "");
txHtml = txHtml.replace(/<script id="fcIndexHeaderSyncTx">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<script id="fcTxHeaderSync">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<style id="fcIdxStylesForTx">[\s\S]*?<\/style>/gi, "");
txHtml = txHtml.replace(/<style id="fcIndexHeaderStyle">[\s\S]*?<\/style>/gi, "");

// Remove any existing top header/navbar block before main content in my-transactions.html
txHtml = txHtml.replace(/<header[\s\S]*?<\/header>/gi, "");
txHtml = txHtml.replace(/<div[^>]*(?:id|class)=["'][^"']*(?:top-?bar|site-?header|main-?header|app-?header|navbar)[^"']*["'][\s\S]*?<\/div>\s*<\/div>/gi, "");

// 2. Inspect index.html to extract exact top header block
var idxTopBlock = "";
var hTagMatch = idxHtml.match(/<header[\s\S]*?<\/header>/i);
if (hTagMatch) {
  idxTopBlock = hTagMatch[0];
} else {
  var bodyMatch = idxHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch && bodyMatch[1]) {
    var bStr = bodyMatch[1];
    // Locate where "Balance" or "FC TOP UP" appears near top of body
    var balPos = bStr.search(/balance/i);
    if (balPos !== -1) {
      var startSearch = bStr.slice(0, balPos);
      var openDivIdx = startSearch.lastIndexOf("<div");
      if (openDivIdx !== -1) {
        // Walk balanced <div>...</div> from openDivIdx
        var depth = 0;
        var pos = openDivIdx;
        var foundEnd = -1;
        while (pos < bStr.length) {
          var nextOpen = bStr.indexOf("<div", pos);
          var nextClose = bStr.indexOf("</div>", pos);
          if (nextClose === -1) break;
          if (nextOpen !== -1 && nextOpen < nextClose) {
            depth++;
            pos = nextOpen + 4;
          } else {
            depth--;
            pos = nextClose + 6;
            if (depth <= 0) {
              foundEnd = pos;
              break;
            }
          }
        }
        if (foundEnd > openDivIdx) {
          idxTopBlock = bStr.slice(openDivIdx, foundEnd).trim();
        }
      }
    }
  }
}

console.log("INDEX TOP HEADER FOUND:", idxTopBlock ? "YES (" + idxTopBlock.length + " chars)" : "NO");

// 3. Copy stylesheets and style tags from index.html into my-transactions.html <head>
var cssLinks = idxHtml.match(/<link[^>]*rel=["']?stylesheet["']?[^>]*>/gi) || [];
cssLinks.forEach(function (lnk) {
  if (txHtml.indexOf(lnk) === -1 && /<\/head>/i.test(txHtml)) {
    txHtml = txHtml.replace(/<\/head>/i, lnk + "\n</head>");
  }
});

var styleBlocks = idxHtml.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
if (styleBlocks.length > 0 && /<\/head>/i.test(txHtml)) {
  var mergedCss = '<style id="fcCleanTxHeaderCss">\n' +
    styleBlocks.map(function (s) { return s.replace(/^<style[^>]*>|<\/style>$/gi, ""); }).join("\n") +
    "\n#fcCleanTxHeader{width:100%;background:#ffffff;border-bottom:1px solid #eef2f6;position:sticky;top:0;z-index:100;}\n</style>";
  txHtml = txHtml.replace(/<\/head>/i, mergedCss + "\n</head>");
}

// 4. Insert clean header right after <body>
if (idxTopBlock) {
  var cleanHeaderHtml = '<div id="fcCleanTxHeader">' + idxTopBlock + "</div>";
  txHtml = txHtml.replace(/<body([^>]*)>/i, "<body$1>\n" + cleanHeaderHtml);
}

// 5. Add clean runtime sync for active user balance and profile initial
var syncCode = [
  "<script id=\"fcCleanTxHeaderSync\">",
  "(function () {",
  "  function getSb() {",
  "    return window.supabaseClient || window.supabase || window._supabase || null;",
  "  }",
  "  function readUser() {",
  "    try {",
  "      var raw = localStorage.getItem(\"fc_active_user\");",
  "      if (raw) {",
  "        var u = JSON.parse(raw);",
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
  "  async function refreshHeader() {",
  "    var u = readUser();",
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
  "    var root = document.getElementById(\"fcCleanTxHeader\") || document.body;",
  "    Array.from(root.querySelectorAll(\"a, button, span, div\")).forEach(function (el) {",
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
  "  refreshHeader();",
  "  window.addEventListener(\"DOMContentLoaded\", refreshHeader);",
  "  window.addEventListener(\"load\", refreshHeader);",
  "  setTimeout(refreshHeader, 250);",
  "})();",
  "</script>"
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, syncCode + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("REBUILT CLEAN HEADER ON my-transactions.html");
