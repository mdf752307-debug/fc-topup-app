const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(1);
}

var txHtml = fs.readFileSync("my-transactions.html", "utf8");

// Remove all previously injected header/menu wrappers and scripts
txHtml = txHtml.replace(/<div id="fcNativeTopHeader"[\s\S]*?<\/div>\s*/gi, "");
txHtml = txHtml.replace(/<script id="fcNativeTopHeaderSync">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<script id="fcTxForceRender">[\s\S]*?<\/script>/gi, "");
txHtml = txHtml.replace(/<style id="fcCleanTxHeaderCss">[\s\S]*?<\/style>/gi, "");
txHtml = txHtml.replace(/<style id="fcIdxStylesForTx">[\s\S]*?<\/style>/gi, "");

// Clean any accidental sidebar menu items if they were injected at top
txHtml = txHtml.replace(/<body([^>]*)>[\s\S]*?(?=<div id="fcMyTxCardsWrap"|<main|<section|<div class="container|<div style="max-width:520px)/i, function (m) {
  var bodyTag = m.match(/<body[^>]*>/i);
  return bodyTag ? bodyTag[0] + "\n" : "<body>\n";
});

var cleanTopHeader = [
  '<div id="fcTopBarOnly" style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:#ffffff;border-bottom:1px solid #eef2f6;position:sticky;top:0;z-index:100;">',
  '  <a href="index.html" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-weight:800;font-size:19px;letter-spacing:-0.3px;">',
  '    <span style="color:#0284c7;">FC</span><span style="color:#2563eb;">TOP UP</span>',
  '  </a>',
  '  <div style="display:flex;align-items:center;gap:10px;">',
  '    <div style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:#f8fafc;border:1.5px solid #3b82f6;box-shadow:0 2px 6px rgba(37,99,235,0.08);">',
  '      <span style="width:24px;height:24px;border-radius:999px;background:#2563eb;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">৳</span>',
  '      <div style="line-height:1.1;">',
  '        <div style="font-size:10px;color:#64748b;font-weight:600;">Balance</div>',
  '        <div id="fcTopBalText" style="font-size:13px;color:#0f172a;font-weight:800;">৳ 0</div>',
  '      </div>',
  '    </div>',
  '    <a id="fcTopProfBadge" href="my-account.html" style="width:38px;height:38px;border-radius:999px;background:#be185d;color:#ffffff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;text-decoration:none;border:2px solid #fbcfe8;">F</a>',
  '  </div>',
  '</div>'
].join("\n");

var topScript = [
  '<script id="fcTopBarOnlyScript">',
  '(function () {',
  '  function getSb() { return window.supabaseClient || window.supabase || window._supabase || null; }',
  '  function getActiveUser() {',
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
  '  async function syncAll() {',
  '    var u = getActiveUser();',
  '    if (u) {',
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
  '      var badge = document.getElementById("fcTopProfBadge");',
  '      if (badge) badge.textContent = (u.name || u.email || "U").trim().charAt(0).toUpperCase() || "U";',
  '      var balEl = document.getElementById("fcTopBalText");',
  '      if (balEl) balEl.textContent = "৳ " + bal.toFixed(0);',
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
  '    var wrap = document.getElementById("fcMyTxCardsWrap");',
  '    if (!wrap) {',
  '      wrap = document.createElement("div");',
  '      wrap.id = "fcMyTxCardsWrap";',
  '      document.body.appendChild(wrap);',
  '    }',
  '    wrap.style.cssText = "display:block !important;visibility:visible !important;opacity:1 !important;max-width:520px;margin:20px auto 95px;padding:0 14px;";',
  '    if (!items.length) {',
  '      wrap.innerHTML = "<div style=\\"background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:34px 20px;text-align:center;box-shadow:0 2px 10px rgba(15,23,42,.05);\\"><div style=\\"font-size:17px;font-weight:700;color:#0f172a;margin-bottom:6px;\\">No data found</div><div style=\\"font-size:13px;color:#64748b;\\">এই অ্যাকাউন্টে এখনো কোনো ট্রানজেকশন হিস্টোরি নেই।</div></div>";',
  '      return;',
  '    }',
  '    wrap.innerHTML = items.map(function (tx) {',
  '      var st = String(tx.status || "pending").toLowerCase();',
  '      var done = st === "completed" || st === "approved" || st === "success";',
  '      var bg = done ? "#dcfce7" : "#fef3c7";',
  '      var col = done ? "#15803d" : "#b45309";',
  '      var lbl = done ? "✓ Completed" : "Pending";',
  '      return "<div style=\\"background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 2px 8px rgba(15,23,42,.04);\\"><div style=\\"display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid #f1f5f9;\\"><strong style=\\"font-size:15px;color:#0f172a;\\">" + (tx.id || "Transaction") + "</strong><span style=\\"padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;background:" + bg + ";color:" + col + ";\\">" + lbl + "</span></div><div style=\\"padding-top:10px;display:flex;flex-direction:column;gap:8px;font-size:13.5px;\\"><div style=\\"display:flex;justify-content:space-between;\\"><span style=\\"color:#64748b;\\">Method</span><strong style=\\"color:#0f172a;\\">" + (tx.method || "Add Money") + "</strong></div><div style=\\"display:flex;justify-content:space-between;\\"><span style=\\"color:#64748b;\\">Amount</span><strong style=\\"color:#0f172a;\\">৳" + Number(tx.amount || 0).toFixed(2) + "</strong></div></div></div>";',
  '    }).join("");',
  '  }',
  '  syncAll();',
  '  window.addEventListener("DOMContentLoaded", syncAll);',
  '  window.addEventListener("load", syncAll);',
  '  setTimeout(syncAll, 250);',
  '})();',
  '</script>'
].join("\n");

if (/<body[^>]*>/i.test(txHtml)) {
  txHtml = txHtml.replace(/<body([^>]*)>/i, "<body$1>\n" + cleanTopHeader);
} else {
  txHtml = cleanTopHeader + "\n" + txHtml;
}

if (/<\/body>/i.test(txHtml)) {
  txHtml = txHtml.replace(/<\/body>/i, topScript + "\n</body>");
} else {
  txHtml = txHtml + "\n" + topScript;
}

fs.writeFileSync("my-transactions.html", txHtml);
console.log("ONLY TOP HEADER + BALANCE + PROFILE BADGE APPLIED");
