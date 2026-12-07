const fs = require("fs");

if (!fs.existsSync("my-transactions.html")) {
  console.log("my-transactions.html not found");
  process.exit(1);
}

var idxHtml = fs.existsSync("index.html") ? fs.readFileSync("index.html", "utf8") : "";
var txHtml = fs.readFileSync("my-transactions.html", "utf8");

// Remove old wrappers and scripts
txHtml = txHtml.replace(/<div id="fcCleanTxHeader"[\s\S]*?<\/div>\s*/gi, "");
txHtml = txHtml.replace(/<script id="fcCleanTxHeaderSync">[\s\S]*?<\/script>/gi, "");

// Try extracting top bar from index.html
var headerHtml = "";
var hMatch = idxHtml.match(/<header[\s\S]*?<\/header>/i);
if (hMatch) {
  headerHtml = hMatch[0];
} else if (idxHtml) {
  var bodyPart = idxHtml.split(/<body[^>]*>/i)[1] || "";
  var lines = bodyPart.split(/\r?\n/);
  var collected = [];
  var depth = 0;
  var started = false;

  for (var i = 0; i < lines.length && i < 120; i++) {
    var ln = lines[i];
    if (!started && (/FC\s*TOP\s*UP/i.test(ln) || /balance/i.test(ln) || /<div/i.test(ln))) {
      started = true;
    }
    if (started) {
      collected.push(ln);
      var opens = (ln.match(/<div\b/gi) || []).length;
      var closes = (ln.match(/<\/div>/gi) || []).length;
      depth += (opens - closes);
      if (depth <= 0 && collected.join("\n").length > 80) {
        break;
      }
      if (/banner|slider|carousel|white\s*mode|dark\s*mode|special\s*offer/i.test(ln) && collected.length > 2) {
        collected.pop();
        break;
      }
    }
  }
  headerHtml = collected.join("\n").trim();
}

// Fallback clean top bar matching index.html header style if extraction is too short
if (!headerHtml || headerHtml.length < 60) {
  headerHtml = [
    '<div id="fcNativeTopHeader" style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:#ffffff;border-bottom:1px solid #eef2f6;position:sticky;top:0;z-index:100;">',
    '  <a href="index.html" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-weight:800;font-size:19px;letter-spacing:-0.3px;">',
    '    <span style="color:#0284c7;">FC</span><span style="color:#2563eb;">TOP UP</span>',
    '  </a>',
    '  <div style="display:flex;align-items:center;gap:10px;">',
    '    <div id="fcHeaderBalanceBox" style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:#f8fafc;border:1.5px solid #3b82f6;box-shadow:0 2px 6px rgba(37,99,235,0.08);">',
    '      <span style="width:24px;height:24px;border-radius:999px;background:#2563eb;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">৳</span>',
    '      <div style="line-height:1.1;">',
    '        <div style="font-size:10px;color:#64748b;font-weight:600;">Balance</div>',
    '        <div id="fcHeaderBalanceVal" style="font-size:13px;color:#0f172a;font-weight:800;">৳ 0</div>',
    '      </div>',
    '    </div>',
    '    <a id="fcHeaderProfileBadge" href="my-account.html" style="width:38px;height:38px;border-radius:999px;background:#be185d;color:#ffffff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;text-decoration:none;border:2px solid #fbcfe8;">F</a>',
    '  </div>',
    '</div>'
  ].join("\n");
} else {
  headerHtml = '<div id="fcNativeTopHeader" style="width:100%;background:#ffffff;border-bottom:1px solid #eef2f6;position:sticky;top:0;z-index:100;">' + headerHtml + '</div>';
}

var syncScript = [
  '<script id="fcNativeTopHeaderSync">',
  '(function () {',
  '  function getSb() { return window.supabaseClient || window.supabase || window._supabase || null; }',
  '  function readActiveUser() {',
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
  '  async function applyHeaderState() {',
  '    var u = readActiveUser();',
  '    if (!u) return;',
  '    var bal = Number(u.balance || 0);',
  '    var sb = getSb();',
  '    if (u.id && sb && typeof sb.from === "function") {',
  '      try {',
  '        var res = await sb.from("user_profiles").select("balance, full_name").eq("id", u.id).maybeSingle();',
  '        if (res && res.data) {',
  '          if (res.data.balance !== undefined && res.data.balance !== null) bal = Number(res.data.balance) || 0;',
  '          if (res.data.full_name) u.name = String(res.data.full_name);',
  '          u.balance = bal;',
  '          localStorage.setItem("fc_active_user", JSON.stringify(u));',
  '        }',
  '      } catch (_) {}',
  '    }',
  '    var ch = (u.name || u.email || "U").trim().charAt(0).toUpperCase() || "U";',
  '    var badge = document.getElementById("fcHeaderProfileBadge");',
  '    if (badge) badge.textContent = ch;',
  '    var balVal = document.getElementById("fcHeaderBalanceVal");',
  '    if (balVal) balVal.textContent = "৳ " + bal.toFixed(0);',
  '    var root = document.getElementById("fcNativeTopHeader") || document.body;',
  '    Array.from(root.querySelectorAll("a, button, span, div")).forEach(function (el) {',
  '      if (el.children.length > 2) return;',
  '      var txt = (el.innerText || el.textContent || "").trim();',
  '      if (/^login$/i.test(txt) && el.children.length === 0) el.textContent = ch;',
  '      if (/balance/i.test(txt) && /৳/.test(txt) && el.children.length <= 2) {',
  '        el.innerHTML = el.innerHTML.replace(/৳\\s*[\\d,.]+/i, "৳ " + bal.toFixed(0));',
  '      }',
  '    });',
  '  }',
  '  applyHeaderState();',
  '  window.addEventListener("DOMContentLoaded", applyHeaderState);',
  '  window.addEventListener("load", applyHeaderState);',
  '  setTimeout(applyHeaderState, 250);',
  '})();',
  '</script>'
].join("\n");

txHtml = txHtml.replace(/<body([^>]*)>/i, "<body$1>\n" + headerHtml);
txHtml = txHtml.replace(/<\/body>/i, syncScript + "\n</body>");
fs.writeFileSync("my-transactions.html", txHtml);
console.log("FORCE HEADER APPLIED TO my-transactions.html");
