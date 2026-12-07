const fs = require("fs");

if (!fs.existsSync("index.html") || !fs.existsSync("my-transactions.html")) {
  console.log("Missing index.html or my-transactions.html");
  process.exit(1);
}

var idxHtml = fs.readFileSync("index.html", "utf8");
var txHtml = fs.readFileSync("my-transactions.html", "utf8");

var headerMatch = idxHtml.match(/<header\b[^>]*class=["'][^"']*site-header[^"']*["'][^>]*>[\s\S]*?<\/header>/i) || idxHtml.match(/<header[\s\S]*?<\/header>/i);
if (!headerMatch) {
  console.log("Could not find <header> in index.html");
  process.exit(1);
}
var realHeader = headerMatch[0];

// Clean previous injected headers/controllers from my-transactions.html
txHtml = txHtml.replace(/<div id="fcCleanTopHeader"[\s\S]*?<\/div>\s*/gi, "");
txHtml = txHtml.replace(/<header[\s\S]*?<\/header>/gi, "");
txHtml = txHtml.replace(/<script id="fcCleanTxController">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<script id="fcRealHeaderSync">[\s\S]*?<\/script>/gi, "");

// Ensure style.css is loaded in <head>
if (!/href=["']style\.css["']/i.test(txHtml)) {
  txHtml = txHtml.replace(/<\/head>/i, '<link rel="stylesheet" href="style.css">\n</head>');
}

// Insert exact <header class="site-header"> right after <body>
txHtml = txHtml.replace(/<body([^>]*)>/i, "<body$1>\n" + realHeader);

// Ensure #fcTxMainArea exists
if (txHtml.indexOf('id="fcTxMainArea"') === -1) {
  txHtml = txHtml.replace(/<\/body>/i, '<main id="fcTxMainArea" style="box-sizing:border-box;width:100%;max-width:520px;margin:18px auto 90px;padding:0 14px;"></main>\n</body>');
}

var scriptLines = [
  '<script id="fcRealHeaderSync">',
  '(function () {',
  '  function getSb() { return window.supabaseClient || window.supabase || window._supabase || null; }',
  '  function getUser() {',
  '    try {',
  '      var r = localStorage.getItem("fc_active_user");',
  '      if (r) {',
  '        var u = JSON.parse(r);',
  '        if (u && (u.id || u.email)) {',
  '          return { id: String(u.id || u.email).trim(), email: String(u.email || "").trim().toLowerCase(), name: String(u.name || (u.email ? u.email.split("@")[0] : "User")).trim(), balance: Number(u.balance || 0) };',
  '        }',
  '      }',
  '    } catch (_) {}',
  '    for (var i = 0; i < localStorage.length; i++) {',
  '      var k = localStorage.key(i) || "";',
  '      if (/sb-.*-auth-token|supabase\\.auth\\.token/i.test(k)) {',
  '        try {',
  '          var p = JSON.parse(localStorage.getItem(k) || "null");',
  '          var usr = (p && (p.user || (p.currentSession && p.currentSession.user) || (p.session && p.session.user))) || null;',
  '          if (usr && (usr.id || usr.email)) {',
  '            var info = { id: String(usr.id || usr.email).trim(), email: String(usr.email || "").trim().toLowerCase(), name: String((usr.user_metadata && (usr.user_metadata.full_name || usr.user_metadata.name)) || (usr.email ? usr.email.split("@")[0] : "User")).trim(), balance: 0 };',
  '            localStorage.setItem("fc_active_user", JSON.stringify(info));',
  '            return info;',
  '          }',
  '        } catch (_) {}',
  '      }',
  '    }',
  '    return null;',
  '  }',
  '  function isMine(tx, u) {',
  '    if (!tx || typeof tx !== "object" || !u) return false;',
  '    var uid = String(u.id || "").trim().toLowerCase();',
  '    var em = String(u.email || "").trim().toLowerCase();',
  '    var tUid = String(tx.user_id || "").trim().toLowerCase();',
  '    var tOwn = String(tx.owner_key || "").trim().toLowerCase();',
  '    var tEm = String(tx.user_email || tx.email || "").trim().toLowerCase();',
  '    return Boolean((uid && (tUid === uid || tOwn === uid)) || (em && (tEm === em || tOwn === em)));',
  '  }',
  '  function readTx(u) {',
  '    if (!u) return [];',
  '    var key = "fc_tx_v2__" + encodeURIComponent(String(u.id || u.email).trim().toLowerCase());',
  '    try {',
  '      var arr = JSON.parse(localStorage.getItem(key) || "[]");',
  '      return Array.isArray(arr) ? arr.filter(function (x) { return isMine(x, u); }) : [];',
  '    } catch (_) { return []; }',
  '  }',
  '  function writeTx(u, list) {',
  '    if (!u) return;',
  '    var key = "fc_tx_v2__" + encodeURIComponent(String(u.id || u.email).trim().toLowerCase());',
  '    var clean = (Array.isArray(list) ? list : []).filter(function (x) { return isMine(x, u); });',
  '    localStorage.setItem(key, JSON.stringify(clean));',
  '  }',
  '  async function syncPage() {',
  '    document.documentElement.classList.remove("auth-loading");',
  '    var u = getUser();',
  '    var loginBtn = document.getElementById("loginButton");',
  '    var loggedUser = document.getElementById("loggedUser");',
  '    if (u) {',
  '      if (loginBtn) loginBtn.hidden = true;',
  '      if (loggedUser) loggedUser.hidden = false;',
  '      var bal = Number(u.balance || 0);',
  '      var sb = getSb();',
  '      if (u.id && sb && typeof sb.from === "function") {',
  '        try {',
  '          var pr = await sb.from("user_profiles").select("balance, full_name").eq("id", u.id).maybeSingle();',
  '          if (pr && pr.data) {',
  '            if (pr.data.balance !== undefined && pr.data.balance !== null) bal = Number(pr.data.balance) || 0;',
  '            if (pr.data.full_name) u.name = String(pr.data.full_name);',
  '            u.balance = bal;',
  '            localStorage.setItem("fc_active_user", JSON.stringify(u));',
  '          }',
  '        } catch (_) {}',
  '      }',
  '      var hb = document.getElementById("headerBalance");',
  '      if (hb) hb.textContent = "৳ " + bal.toFixed(0);',
  '      var ch = (u.name || u.email || "U").trim().charAt(0).toUpperCase() || "U";',
  '      var pf = document.getElementById("profileFallback");',
  '      if (pf) pf.textContent = ch;',
  '      var df = document.getElementById("dropdownAvatarFallback");',
  '      if (df) df.textContent = ch;',
  '      var pn = document.getElementById("profileName");',
  '      if (pn) pn.textContent = u.name || "User";',
  '      var pe = document.getElementById("profileEmail");',
  '      if (pe) pe.textContent = u.email || "";',
  '    } else {',
  '      if (loginBtn) loginBtn.hidden = false;',
  '      if (loggedUser) loggedUser.hidden = true;',
  '    }',
  '    var items = u ? readTx(u) : [];',
  '    var sb2 = getSb();',
  '    if (u && u.id && sb2 && typeof sb2.from === "function") {',
  '      try {',
  '        var tr = await sb2.from("transactions").select("*").eq("user_id", u.id).order("created_at", { ascending: false });',
  '        if (tr && Array.isArray(tr.data)) {',
  '          var mine = tr.data.filter(function (x) { return isMine(x, u); });',
  '          var map = new Map();',
  '          mine.concat(items).forEach(function (x) { if (x && x.id) map.set(String(x.id), x); });',
  '          items = Array.from(map.values());',
  '          writeTx(u, items);',
  '        }',
  '      } catch (_) {}',
  '    }',
  '    var mainArea = document.getElementById("fcTxMainArea");',
  '    if (!mainArea) return;',
  '    if (!items.length) {',
  '      mainArea.innerHTML = "<div style=\\"background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:34px 20px;text-align:center;box-shadow:0 2px 10px rgba(15,23,42,.05);\\"><div style=\\"font-size:17px;font-weight:700;color:#0f172a;margin-bottom:6px;\\">No data found</div><div style=\\"font-size:13px;color:#64748b;\\">এই অ্যাকাউন্টে এখনো কোনো ট্রানজেকশন হিস্টোরি নেই।</div></div>";',
  '      return;',
  '    }',
  '    mainArea.innerHTML = items.map(function (tx) {',
  '      var st = String(tx.status || "pending").toLowerCase();',
  '      var done = st === "completed" || st === "approved" || st === "success";',
  '      var bg = done ? "#dcfce7" : "#fef3c7";',
  '      var col = done ? "#15803d" : "#b45309";',
  '      var lbl = done ? "✓ Completed" : "Pending";',
  '      return "<div style=\\"background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 2px 8px rgba(15,23,42,.04);\\"><div style=\\"display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid #f1f5f9;\\"><strong style=\\"font-size:15px;color:#0f172a;\\">" + (tx.id || "Transaction") + "</strong><span style=\\"padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;background:" + bg + ";color:" + col + ";\\">" + lbl + "</span></div><div style=\\"padding-top:10px;display:flex;flex-direction:column;gap:8px;font-size:13.5px;\\"><div style=\\"display:flex;justify-content:space-between;\\"><span style=\\"color:#64748b;\\">Method</span><strong style=\\"color:#0f172a;\\">" + (tx.method || "Add Money") + "</strong></div><div style=\\"display:flex;justify-content:space-between;\\"><span style=\\"color:#64748b;\\">Amount</span><strong style=\\"color:#0f172a;\\">৳" + Number(tx.amount || 0).toFixed(2) + "</strong></div></div></div>";',
  '    }).join("");',
  '  }',
  '  syncPage();',
  '  window.addEventListener("DOMContentLoaded", syncPage);',
  '  window.addEventListener("load", syncPage);',
  '  setTimeout(syncPage, 250);',
  '})();',
  '</script>'
].join("\n");

txHtml = txHtml.replace(/<\/body>/i, scriptLines + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("APPLIED REAL <header class=\"site-header\"> TO my-transactions.html");
