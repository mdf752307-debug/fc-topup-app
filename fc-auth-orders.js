
(function hardCleanTxEveryLoad() {
  try {
    const del = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k === "fc_wiped_all_tx_v2" ||
        k === "fc_wiped_all_tx_v3" ||
        /^fc_tx_v2__/i.test(k) ||
        /tx|trx|transaction|payment|history|money|bkash|nagad|rocket|upay/i.test(k)
      ) {
        if (!/auth-token|supabase.auth.token|fc_active_user|fc_orders_v2__/i.test(k)) {
          del.push(k);
        }
      }
    }
    del.forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });

    for (let j = sessionStorage.length - 1; j >= 0; j--) {
      const sk = sessionStorage.key(j);
      if (sk && !/auth-token|supabase.auth.token|fc_active_user/i.test(sk)) {
        try { sessionStorage.removeItem(sk); } catch (_) {}
      }
    }
    localStorage.setItem("fc_wiped_all_tx_v3", "1");
  } catch (_) {}
})();


(function () {
  if (window.__fcHardIsolateLoaded) return;
  window.__fcHardIsolateLoaded = true;

  const origGetItem = localStorage.getItem.bind(localStorage);
  const origSetItem = localStorage.setItem.bind(localStorage);
  const origRemoveItem = localStorage.removeItem.bind(localStorage);

  function getSupabase() {
    return window.supabaseClient || window.supabase || window._supabase || null;
  }

  function extractUserFromAuthPayload(raw) {
    if (!raw) return null;
    try {
      const p = typeof raw === "string" ? JSON.parse(raw) : raw;
      const u = p?.user || p?.currentSession?.user || p?.session?.user || p?.data?.user || null;
      if (u && (u.id || u.email)) {
        return {
          id: String(u.id || u.email).trim(),
          email: String(u.email || "").trim().toLowerCase(),
          name: String(u.user_metadata?.full_name || u.user_metadata?.name || u.email?.split("@")[0] || "User").trim(),
          avatar: String(u.user_metadata?.avatar_url || u.user_metadata?.picture || "").trim()
        };
      }
    } catch (_) {}
    return null;
  }

  function findSupabaseUserInStorage() {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (/sb-.*-auth-token|supabase\.auth\.token/i.test(k)) {
        const u = extractUserFromAuthPayload(origGetItem(k));
        if (u) return u;
      }
    }
    return null;
  }

  function getActiveUserSync() {
    const sbUser = findSupabaseUserInStorage();
    if (sbUser) {
      try {
        const prev = JSON.parse(origGetItem("fc_active_user") || "null");
        if (!prev || String(prev.id).toLowerCase() !== sbUser.id.toLowerCase() || String(prev.email).toLowerCase() !== sbUser.email) {
          origSetItem("fc_active_user", JSON.stringify(sbUser));
        }
      } catch (_) {
        origSetItem("fc_active_user", JSON.stringify(sbUser));
      }
      return sbUser;
    }

    try {
      const raw = origGetItem("fc_active_user");
      if (raw) {
        const u = JSON.parse(raw);
        if (u && (u.id || u.email)) {
          return {
            id: String(u.id || u.email).trim(),
            email: String(u.email || "").trim().toLowerCase(),
            name: String(u.name || "User").trim(),
            avatar: String(u.avatar || "").trim()
          };
        }
      }
    } catch (_) {}
    return null;
  }

  async function resolveCurrentUser() {
    const syncU = getActiveUserSync();
    const sb = getSupabase();
    if (sb && sb.auth && typeof sb.auth.getUser === "function") {
      try {
        const { data } = await sb.auth.getUser();
        if (data && data.user) {
          const u = {
            id: String(data.user.id || data.user.email).trim(),
            email: String(data.user.email || "").trim().toLowerCase(),
            name: String(data.user.user_metadata?.full_name || data.user.email?.split("@")[0] || "User").trim(),
            avatar: String(data.user.user_metadata?.avatar_url || "").trim()
          };
          origSetItem("fc_active_user", JSON.stringify(u));
          return u;
        } else if (!syncU) {
          origRemoveItem("fc_active_user");
          return null;
        }
      } catch (_) {}
    }
    return syncU;
  }

  function isOwnedByUser(entry, user) {
    if (!entry || typeof entry !== "object" || !user) return false;
    const uid = String(user.id || "").trim().toLowerCase();
    const email = String(user.email || "").trim().toLowerCase();
    if (!uid && !email) return false;

    const eUid = String(entry.user_id || "").trim().toLowerCase();
    const eOwner = String(entry.owner_key || "").trim().toLowerCase();
    const eEmail = String(entry.user_email || entry.email || "").trim().toLowerCase();

    return Boolean(
      (uid && (eUid === uid || eOwner === uid)) ||
      (email && (eEmail === email || eOwner === email))
    );
  }

  function bucketKey(prefix, user) {
    const tag = String(user?.id || user?.email || "").trim().toLowerCase();
    return tag ? `${prefix}__${encodeURIComponent(tag)}` : "";
  }

  function readBucket(prefix, user) {
    const key = bucketKey(prefix, user);
    if (!key) return [];
    try {
      const parsed = JSON.parse(origGetItem(key) || "[]");
      return Array.isArray(parsed) ? parsed.filter((item) => isOwnedByUser(item, user)) : [];
    } catch (_) {
      return [];
    }
  }

  function writeBucket(prefix, user, list) {
    const key = bucketKey(prefix, user);
    if (!key) return;
    const clean = (Array.isArray(list) ? list : []).filter((item) => isOwnedByUser(item, user));
    origSetItem(key, JSON.stringify(clean));
  }

  async function syncProfileToSupabase(user) {
    if (!user || !user.id) return;
    const sb = getSupabase();
    if (!sb || typeof sb.from !== "function") return;
    try {
      await sb.from("user_profiles").upsert({
        id: user.id,
        email: user.email || `${user.id}@local.user`,
        full_name: user.name || "User",
        avatar_url: user.avatar || ""
      }, { onConflict: "id" });
    } catch (_) {}
  }

  async function syncOrderToSupabase(order, user) {
    if (!order || !user || !user.id) return;
    const sb = getSupabase();
    if (!sb || typeof sb.from !== "function") return;
    try {
      await sb.from("orders").upsert({
        id: String(order.id),
        user_id: user.id,
        user_email: user.email || "",
        package_name: String(order.package_name || "Add Money"),
        amount: Number(order.amount || 0),
        player_id: String(order.player_id || "-"),
        trx_id: String(order.trx_id || ""),
        status: String(order.status || "pending").toLowerCase(),
        updated_at: new Date().toISOString()
      }, { onConflict: "id" });
    } catch (_) {}
  }

  const ORDER_KEYS = new Set(["fc_instant_orders", "fc_orders", "orders"]);
  const TX_KEYS = new Set([
    "fc_transactions",
    "transactions",
    "fc_payment_history",
    "payment_history",
    "bkash_transactions",
    "nagad_transactions",
    "rocket_transactions",
    "upay_transactions"
  ]);

  // Intercept setItem so orders/transactions always belong strictly to the active user
  localStorage.setItem = function (key, value) {
    if (/sb-.*-auth-token|supabase\.auth\.token/i.test(key)) {
      origSetItem(key, value);
      const authUser = extractUserFromAuthPayload(value);
      if (authUser) {
        origSetItem("fc_active_user", JSON.stringify(authUser));
        syncProfileToSupabase(authUser);
      }
      return;
    }

    if (ORDER_KEYS.has(key)) {
      const u = getActiveUserSync();
      if (!u) return;
      try {
        const incoming = JSON.parse(value || "[]");
        if (Array.isArray(incoming)) {
          const existing = readBucket("fc_orders_v2", u);
          const map = new Map();
          existing.forEach((o) => { if (o && o.id) map.set(String(o.id), o); });

          incoming.forEach((raw) => {
            if (!raw || typeof raw !== "object") return;
            const hasExplicitOtherOwner =
              (raw.user_id && String(raw.user_id).trim().toLowerCase() !== String(u.id).toLowerCase()) ||
              (raw.user_email && String(raw.user_email).trim().toLowerCase() !== u.email) ||
              (raw.owner_key &&
                String(raw.owner_key).trim().toLowerCase() !== String(u.id).toLowerCase() &&
                String(raw.owner_key).trim().toLowerCase() !== u.email);
            if (hasExplicitOtherOwner) return;

            const item = {
              ...raw,
              id: String(raw.id || ("Order #" + Math.floor(100000 + Math.random() * 900000))),
              user_id: u.id || u.email,
              user_email: u.email || "",
              owner_key: u.id || u.email,
              created_at: raw.created_at || new Date().toISOString(),
              updated_at: raw.updated_at || new Date().toISOString()
            };
            map.set(item.id, item);
          });

          const merged = Array.from(map.values());
          writeBucket("fc_orders_v2", u, merged);
          merged.slice(0, 3).forEach((o) => syncOrderToSupabase(o, u));
        }
      } catch (_) {}
      return;
    }

    if (TX_KEYS.has(key)) {
      const u = getActiveUserSync();
      if (!u) return;
      try {
        const incoming = JSON.parse(value || "[]");
        if (Array.isArray(incoming)) {
          const existing = readBucket("fc_tx_v2", u);
          const map = new Map();
          existing.forEach((t, idx) => map.set(String(t?.id || t?.trx_id || idx), t));

          incoming.forEach((raw, idx) => {
            if (!raw || typeof raw !== "object") return;
            const hasExplicitOtherOwner =
              (raw.user_id && String(raw.user_id).trim().toLowerCase() !== String(u.id).toLowerCase()) ||
              (raw.user_email && String(raw.user_email).trim().toLowerCase() !== u.email) ||
              (raw.owner_key &&
                String(raw.owner_key).trim().toLowerCase() !== String(u.id).toLowerCase() &&
                String(raw.owner_key).trim().toLowerCase() !== u.email);
            if (hasExplicitOtherOwner) return;

            const item = {
              ...raw,
              id: String(raw.id || raw.trx_id || ("TX-" + Date.now() + "-" + idx)),
              user_id: u.id || u.email,
              user_email: u.email || "",
              owner_key: u.id || u.email,
              created_at: raw.created_at || new Date().toISOString()
            };
            map.set(item.id, item);
          });

          writeBucket("fc_tx_v2", u, Array.from(map.values()));
        }
      } catch (_) {}
      return;
    }

    return origSetItem(key, value);
  };

  // Intercept getItem so legacy page scripts only ever see the active user's own orders/transactions
  localStorage.getItem = function (key) {
    if (ORDER_KEYS.has(key)) {
      const u = getActiveUserSync();
      return JSON.stringify(u ? readBucket("fc_orders_v2", u) : []);
    }
    if (TX_KEYS.has(key)) {
      const u = getActiveUserSync();
      return JSON.stringify(u ? readBucket("fc_tx_v2", u) : []);
    }
    return origGetItem(key);
  };

  window.fcSaveUserOrder = async function (orderData) {
    const u = await resolveCurrentUser();
    if (!u || (!u.id && !u.email)) return null;

    const order = {
      id: String(orderData?.id || ("Order #" + Math.floor(100000 + Math.random() * 900000))).trim(),
      user_id: u.id || u.email,
      user_email: u.email || "",
      owner_key: u.id || u.email,
      package_name: String(orderData?.package_name || "Add Money").trim(),
      amount: Number(String(orderData?.amount ?? 0).replace(/[^\d.]/g, "")) || 0,
      player_id: String(orderData?.player_id || "-").trim(),
      trx_id: String(orderData?.trx_id || "").trim(),
      status: String(orderData?.status || "pending").toLowerCase(),
      created_at: orderData?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const list = readBucket("fc_orders_v2", u).filter((x) => String(x.id) !== order.id);
    list.unshift(order);
    writeBucket("fc_orders_v2", u, list);
    await syncOrderToSupabase(order, u);
    return order;
  };

  function formatDate(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return { date: "06-12-2026", time: "08:45:00 PM" };
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    let h = d.getHours();
    const ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return {
      date: `${dd}-${mm}-${yyyy}`,
      time: `${String(h).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")} ${ap}`
    };
  }

  async function renderMyOrdersPage() {
    if (!/my-orders/i.test(location.pathname)) return;

    const u = await resolveCurrentUser();
    await syncProfileToSupabase(u);

    let orders = [];
    if (u && (u.id || u.email)) {
      orders = readBucket("fc_orders_v2", u);

      const sb = getSupabase();
      if (sb && typeof sb.from === "function" && u.id) {
        try {
          const { data } = await sb
            .from("orders")
            .select("*")
            .eq("user_id", u.id)
            .order("created_at", { ascending: false });
          if (Array.isArray(data)) {
            const ownRemote = data.filter((item) => isOwnedByUser(item, u));
            const map = new Map();
            [...ownRemote, ...orders].forEach((item) => {
              if (item && item.id) map.set(String(item.id), item);
            });
            orders = Array.from(map.values());
            writeBucket("fc_orders_v2", u, orders);
          }
        } catch (_) {}
      }
    }

    const emptyBoxes = [];
    document.querySelectorAll("div, section, article").forEach((el) => {
      if (el === document.body || el === document.documentElement) return;
      const txt = (el.innerText || el.textContent || "").trim();
      if (/no\s+order\s+data\s+found/i.test(txt) && txt.length < 240) {
        const card = el.closest("div[class*='rounded'], div[style*='border-radius'], section") || el;
        if (card && card !== document.body && card !== document.documentElement && !emptyBoxes.includes(card)) {
          emptyBoxes.push(card);
        }
      }
    });

    const heading = Array.from(document.querySelectorAll("h1, h2, h3, div, p, span")).find((el) => {
      if (el.closest("nav, header, footer")) return false;
      const txt = (el.innerText || el.textContent || "").trim();
      return /^my\s+orders$/i.test(txt) && el.children.length === 0;
    });

    let wrap = document.getElementById("instantOrderCardsWrap");

    if (orders.length > 0) {
      emptyBoxes.forEach((box) => box.style.setProperty("display", "none", "important"));
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.id = "instantOrderCardsWrap";
      }
      wrap.style.cssText = "max-width:520px;margin:12px auto 95px;padding:0 12px;";
      wrap.innerHTML = orders.map((item) => {
        const st = String(item.status || "pending").toLowerCase();
        const done = st === "completed" || st === "approved";
        const cDate = formatDate(item.created_at);
        const uDate = formatDate(item.updated_at || item.created_at);
        return `
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 2px 8px rgba(15,23,42,.04);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid #f1f5f9;">
              <strong style="font-size:15px;color:#0f172a;">${item.id || "Order"}</strong>
              <span style="padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;background:${done ? "#dcfce7" : "#fef3c7"};color:${done ? "#15803d" : "#b45309"};">${done ? "✓ Completed" : "Pending"}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px 0;border-bottom:1px solid #f1f5f9;">
              <div>
                <div style="font-size:12px;color:#64748b;">Order Date</div>
                <div style="font-size:12px;font-weight:700;color:#0f172a;">${cDate.date}</div>
                <div style="font-size:11px;color:#64748b;">${cDate.time}</div>
              </div>
              <div>
                <div style="font-size:12px;color:#64748b;">Updated</div>
                <div style="font-size:12px;font-weight:700;color:#0f172a;">${uDate.date}</div>
                <div style="font-size:11px;color:#64748b;">${uDate.time}</div>
              </div>
            </div>
            <div style="padding-top:10px;display:flex;flex-direction:column;gap:8px;font-size:13.5px;">
              <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Package</span><strong style="color:#0f172a;">${item.package_name || "-"}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Total Price</span><strong style="color:#0f172a;">৳${Number(item.amount || 0).toFixed(2)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Player ID</span><strong style="color:#0f172a;">${item.player_id || "-"}</strong></div>
            </div>
          </div>
        `;
      }).join("");

      if (heading && heading.parentNode) {
        heading.insertAdjacentElement("afterend", wrap);
      } else if (emptyBoxes[0] && emptyBoxes[0].parentNode) {
        emptyBoxes[0].parentNode.insertBefore(wrap, emptyBoxes[0]);
      } else {
        document.body.appendChild(wrap);
      }
    } else {
      if (wrap) wrap.remove();
      emptyBoxes.forEach((box) => box.style.removeProperty("display"));
    }
  }

  window.addEventListener("DOMContentLoaded", async () => {
    const u = await resolveCurrentUser();
    await syncProfileToSupabase(u);
    await renderMyOrdersPage();
  });
})();

(function attachMyTransactionsIsolation() {
  if (window.__fcMyTxAttached) return;
  window.__fcMyTxAttached = true;

  function getSb() {
    return window.supabaseClient || window.supabase || window._supabase || null;
  }

  function currentUserSync() {
    try {
      const raw = localStorage.getItem("fc_active_user");
      if (raw) {
        const u = JSON.parse(raw);
        if (u && (u.id || u.email)) {
          return {
            id: String(u.id || u.email).trim(),
            email: String(u.email || "").trim().toLowerCase(),
            name: String(u.name || "User").trim()
          };
        }
      }
    } catch (_) {}
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (/sb-.*-auth-token|supabase\.auth\.token/i.test(k)) {
        try {
          const p = JSON.parse(localStorage.getItem(k) || "null");
          const u = p?.user || p?.currentSession?.user || p?.session?.user;
          if (u && (u.id || u.email)) {
            const info = {
              id: String(u.id || u.email).trim(),
              email: String(u.email || "").trim().toLowerCase(),
              name: String(u.user_metadata?.full_name || u.email?.split("@")[0] || "User").trim()
            };
            localStorage.setItem("fc_active_user", JSON.stringify(info));
            return info;
          }
        } catch (_) {}
      }
    }
    return null;
  }

  function belongsToMe(item, user) {
    if (!item || typeof item !== "object" || !user) return false;
    const uid = String(user.id || "").trim().toLowerCase();
    const email = String(user.email || "").trim().toLowerCase();
    const iUid = String(item.user_id || "").trim().toLowerCase();
    const iOwner = String(item.owner_key || "").trim().toLowerCase();
    const iEmail = String(item.user_email || item.email || "").trim().toLowerCase();
    return Boolean(
      (uid && (iUid === uid || iOwner === uid)) ||
      (email && (iEmail === email || iOwner === email))
    );
  }

  function txKey(user) {
    const tag = String(user?.id || user?.email || "").trim().toLowerCase();
    return tag ? "fc_tx_v2__" + encodeURIComponent(tag) : "";
  }

  function readMyTx(user) {
    const k = txKey(user);
    if (!k) return [];
    try {
      const arr = JSON.parse(localStorage.getItem(k) || "[]");
      return Array.isArray(arr) ? arr.filter((x) => belongsToMe(x, user)) : [];
    } catch (_) {
      return [];
    }
  }

  function writeMyTx(user, list) {
    const k = txKey(user);
    if (!k) return;
    const clean = (Array.isArray(list) ? list : []).filter((x) => belongsToMe(x, user));
    localStorage.setItem(k, JSON.stringify(clean));
  }

  async function saveTxRemote(tx, user) {
    if (!tx || !user || !user.id) return;
    const sb = getSb();
    if (!sb || typeof sb.from !== "function") return;
    try {
      await sb.from("transactions").upsert({
        id: String(tx.id),
        user_id: user.id,
        user_email: user.email || "",
        method: String(tx.method || "Add Money"),
        amount: Number(tx.amount || 0),
        number_or_account: String(tx.number_or_account || ""),
        trx_id: String(tx.trx_id || ""),
        status: String(tx.status || "pending").toLowerCase(),
        updated_at: new Date().toISOString()
      }, { onConflict: "id" });
    } catch (_) {}
  }

  window.fcSaveUserTransaction = async function (txData) {
    const u = currentUserSync();
    if (!u) return null;
    const methodGuess = /bkash/i.test(location.pathname) ? "bKash"
      : /nagad/i.test(location.pathname) ? "Nagad"
      : /rocket/i.test(location.pathname) ? "Rocket"
      : /upay/i.test(location.pathname) ? "Upay"
      : "Add Money";

    const tx = {
      id: String(txData?.id || ("TX-" + Math.floor(100000 + Math.random() * 900000))).trim(),
      user_id: u.id,
      user_email: u.email || "",
      owner_key: u.id,
      method: String(txData?.method || methodGuess).trim(),
      amount: Number(String(txData?.amount ?? 0).replace(/[^\d.]/g, "")) || 0,
      number_or_account: String(txData?.number_or_account || txData?.number || txData?.account || "").trim(),
      trx_id: String(txData?.trx_id || txData?.transaction_id || txData?.trx || "").trim(),
      status: String(txData?.status || "pending").toLowerCase(),
      created_at: txData?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const list = readMyTx(u).filter((x) => String(x.id) !== tx.id);
    list.unshift(tx);
    writeMyTx(u, list);
    await saveTxRemote(tx, u);
    return tx;
  };

  // Capture Add Money / payment form submissions automatically
  if (/add-money|bkash|nagad|rocket|upay|payment/i.test(location.pathname)) {
    document.addEventListener("submit", async (e) => {
      const form = e.target;
      if (!form) return;
      const inputs = Array.from(form.querySelectorAll("input, select"));
      const trxEl = inputs.find((i) => /trx|transaction/i.test((i.name || i.id || i.placeholder || "")));
      const numEl = inputs.find((i) => /number|phone|account|sender/i.test((i.name || i.id || i.placeholder || "")));
      const amtEl = inputs.find((i) => /amount|price|tk|bdt/i.test((i.name || i.id || i.placeholder || "")) || i.type === "number");
      const amt = Number(String(amtEl?.value || 0).replace(/[^\d.]/g, "")) || 0;
      if (amt > 0 || trxEl?.value || numEl?.value) {
        await window.fcSaveUserTransaction({
          amount: amt,
          number_or_account: numEl?.value || "",
          trx_id: trxEl?.value || "",
          status: "pending"
        });
      }
    }, true);
  }

  function fmtDt(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return { date: "06-12-2026", time: "08:49:00 PM" };
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    let h = d.getHours();
    const ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return {
      date: `${dd}-${mm}-${yyyy}`,
      time: `${String(h).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")} ${ap}`
    };
  }

  async function renderMyTransactionsPage() {
    if (!/my-transactions/i.test(location.pathname)) return;
    const u = currentUserSync();
    let items = u ? readMyTx(u) : [];

    const sb = getSb();
    if (u && u.id && sb && typeof sb.from === "function") {
      try {
        const { data } = await sb
          .from("transactions")
          .select("*")
          .eq("user_id", u.id)
          .order("created_at", { ascending: false });
        if (Array.isArray(data)) {
          const mine = data.filter((x) => belongsToMe(x, u));
          const map = new Map();
          [...mine, ...items].forEach((x) => { if (x && x.id) map.set(String(x.id), x); });
          items = Array.from(map.values());
          writeMyTx(u, items);
        }
      } catch (_) {}
    }

    const emptyEls = [];
    document.querySelectorAll("div, section, article").forEach((el) => {
      if (el === document.body || el === document.documentElement) return;
      const txt = (el.innerText || el.textContent || "").trim();
      if (/no\s+(transaction|payment|data)\s*(history)?\s*found/i.test(txt) && txt.length < 240) {
        const box = el.closest("div[class*='rounded'], div[style*='border-radius'], section") || el;
        if (box && box !== document.body && box !== document.documentElement && !emptyEls.includes(box)) {
          emptyEls.push(box);
        }
      }
    });

    const heading = Array.from(document.querySelectorAll("h1, h2, h3, div, p, span")).find((el) => {
      if (el.closest("nav, header, footer")) return false;
      const txt = (el.innerText || el.textContent || "").trim();
      return /^(my\s+transactions?|transaction\s+history)$/i.test(txt) && el.children.length === 0;
    });

    let wrap = document.getElementById("fcMyTxCardsWrap");
    if (items.length > 0) {
      emptyEls.forEach((b) => b.style.setProperty("display", "none", "important"));
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.id = "fcMyTxCardsWrap";
      }
      wrap.style.cssText = "max-width:520px;margin:12px auto 95px;padding:0 12px;";
      wrap.innerHTML = items.map((tx) => {
        const st = String(tx.status || "pending").toLowerCase();
        const done = st === "completed" || st === "approved" || st === "success";
        const dt = fmtDt(tx.created_at);
        return `
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 2px 8px rgba(15,23,42,.04);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid #f1f5f9;">
              <strong style="font-size:15px;color:#0f172a;">${tx.id}</strong>
              <span style="padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;background:${done ? "#dcfce7" : "#fef3c7"};color:${done ? "#15803d" : "#b45309"};">${done ? "✓ Completed" : "Pending"}</span>
            </div>
            <div style="padding-top:10px;display:flex;flex-direction:column;gap:8px;font-size:13.5px;">
              <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Method</span><strong style="color:#0f172a;">${tx.method || "Add Money"}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Amount</span><strong style="color:#0f172a;">৳${Number(tx.amount || 0).toFixed(2)}</strong></div>
              ${tx.trx_id ? `<div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">TrxID</span><strong style="color:#0f172a;">${tx.trx_id}</strong></div>` : ""}
              <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">Date</span><strong style="color:#0f172a;">${dt.date} ${dt.time}</strong></div>
            </div>
          </div>
        `;
      }).join("");

      if (heading && heading.parentNode) {
        heading.insertAdjacentElement("afterend", wrap);
      } else if (emptyEls[0] && emptyEls[0].parentNode) {
        emptyEls[0].parentNode.insertBefore(wrap, emptyEls[0]);
      } else {
        document.body.appendChild(wrap);
      }
    } else {
      if (wrap) wrap.remove();
      emptyEls.forEach((b) => b.style.removeProperty("display"));
    }
  }

  window.addEventListener("DOMContentLoaded", renderMyTransactionsPage);
})();
