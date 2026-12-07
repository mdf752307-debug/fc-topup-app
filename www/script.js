import { supabase } from "./supabase.js";

(function () {
  try {
    function applyThemeSafe(isDark) {
      document.documentElement.classList.toggle("dark-mode", !!isDark);
      document.body && document.body.classList.toggle("dark-mode", !!isDark);
      var btn = document.getElementById("themeToggle");
      var txt = btn ? btn.querySelector(".theme-toggle-text") : null;
      if (txt) txt.textContent = isDark ? "Dark Mode" : "White Mode";
      if (btn) btn.setAttribute("aria-label", isDark ? "Switch to white mode" : "Switch to dark mode");
    }
    var saved = null;
    try { saved = localStorage.getItem("primeTopUpTheme"); } catch (e) {}
    applyThemeSafe(saved === "dark");
    document.addEventListener("click", function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest("#themeToggle") : null;
      if (!btn) return;
      var nextDark = !document.documentElement.classList.contains("dark-mode");
      applyThemeSafe(nextDark);
      try { localStorage.setItem("primeTopUpTheme", nextDark ? "dark" : "light"); } catch (e) {}
    });
  } catch (e) {}
})();

const themeToggle = document.getElementById("themeToggle");
const themeText = themeToggle?.querySelector(".theme-toggle-text");

function applyTheme(isDark) {
  document.documentElement.classList.toggle("dark-mode", isDark);

  if (themeText) {
    themeText.textContent = isDark ? "Dark Mode" : "White Mode";
  }

  if (themeToggle) {
    themeToggle.setAttribute(
      "aria-label",
      isDark ? "Switch to white mode" : "Switch to dark mode"
    );
  }
}

const savedTheme = localStorage.getItem("primeTopUpTheme");
applyTheme(savedTheme === "dark");

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const isDark = !document.documentElement.classList.contains("dark-mode");

    applyTheme(isDark);
    localStorage.setItem("primeTopUpTheme", isDark ? "dark" : "light");
  });
}

/* =========================
   SUPABASE AUTH + PROFILE MENU
   ========================= */

const loginButton = document.getElementById("loginButton");
const bottomNav = document.getElementById("bottomNav");
const addMoneyNav = document.getElementById("addMoneyNav");

/* BOTTOM NAV ACTIVE STATE */
if (bottomNav) {
  bottomNav.addEventListener("click", (event) => {
    const item = event.target.closest("a");

    if (!item || !bottomNav.contains(item) || item.hidden) return;

    bottomNav.querySelectorAll("a").forEach((link) => {
      link.classList.toggle("active", link === item);
    });
  });
}

const loggedUser = document.getElementById("loggedUser");
const headerAvatar = document.getElementById("headerAvatar");
const profileFallback = document.getElementById("profileFallback");

const profileButton = document.getElementById("profileButton");
const profileDropdown = document.getElementById("profileDropdown");
const logoutButton = document.getElementById("logoutButton");

const dropdownAvatar = document.getElementById("dropdownAvatar");
const dropdownAvatarFallback = document.getElementById("dropdownAvatarFallback");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");

function closeProfileMenu() {
  if (!profileDropdown) return;

  profileDropdown.hidden = true;
  document.body.classList.remove("profile-menu-open");
}

function openProfileMenu() {
  if (!profileDropdown) return;

  profileDropdown.hidden = false;
  document.body.classList.add("profile-menu-open");
}

function toggleProfileMenu() {
  if (!profileDropdown) return;

  if (profileDropdown.hidden) {
    openProfileMenu();
  } else {
    closeProfileMenu();
  }
}

function getUserDisplayName(user) {
  const metadata = user?.user_metadata || {};

  return (
    metadata.full_name ||
    metadata.name ||
    metadata.user_name ||
    metadata.username ||
    user?.email?.split("@")[0] ||
    "User"
  );
}

function getUserAvatar(user) {
  const metadata = user?.user_metadata || {};

  return (
    metadata.avatar_url ||
    metadata.picture ||
    metadata.avatar ||
    ""
  );
}

function updateProfileInformation(user) {
  if (!user) return;

  const name = getUserDisplayName(user);
  const email = user.email || "";
  const avatarUrl = getUserAvatar(user);

  if (profileName) {
    profileName.textContent = name;
  }

  if (profileEmail) {
    profileEmail.textContent = email;
  }

  if (dropdownAvatar) {
    if (avatarUrl) {
      dropdownAvatar.src = avatarUrl;
      dropdownAvatar.hidden = false;

      if (dropdownAvatarFallback) {
        dropdownAvatarFallback.hidden = true;
      }

      dropdownAvatar.onerror = () => {
        dropdownAvatar.hidden = true;
        dropdownAvatar.removeAttribute("src");

        if (dropdownAvatarFallback) {
          dropdownAvatarFallback.hidden = false;
        }
      };
    } else {
      dropdownAvatar.hidden = true;
      dropdownAvatar.removeAttribute("src");

      if (dropdownAvatarFallback) {
        dropdownAvatarFallback.hidden = false;
      }
    }
  }

  if (headerAvatar) {
    if (avatarUrl) {
      headerAvatar.src = avatarUrl;
      headerAvatar.hidden = false;

      if (profileFallback) {
        profileFallback.hidden = true;
      }

      headerAvatar.onerror = () => {
        headerAvatar.hidden = true;
        headerAvatar.removeAttribute("src");

        if (profileFallback) {
          profileFallback.hidden = false;
        }
      };
    } else {
      headerAvatar.hidden = true;
      headerAvatar.removeAttribute("src");

      if (profileFallback) {
        profileFallback.hidden = false;
      }
    }
  }
}

function updateHeaderAuth(session) {
  const user = session?.user;

  if (bottomNav) {
    bottomNav.classList.toggle("logged-in", !!user);
  }

  if (addMoneyNav && addMoneyNav.hidden !== !user) {
    addMoneyNav.hidden = !user;
  }

  document.querySelectorAll(".guest-nav-item").forEach((item) => {
    if (item.hidden !== !!user) item.hidden = !!user;
  });

  document.querySelectorAll(".member-nav-item").forEach((item) => {
    item.hidden = !user;
  });

  if (!user) {
    if (loginButton) {
      loginButton.hidden = false;
    }

    if (loggedUser) {
      loggedUser.hidden = true;
    }

    if (headerAvatar) {
      headerAvatar.hidden = true;
      headerAvatar.removeAttribute("src");
    }

    if (profileFallback) {
      profileFallback.hidden = false;
    }

    closeProfileMenu();
    return;
  }

  if (loginButton) {
    loginButton.hidden = true;
  }

  if (loggedUser) {
    loggedUser.hidden = false;
  }

  updateProfileInformation(user);
}

function getCachedSupabaseSession() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
        const parsed = JSON.parse(localStorage.getItem(key) || "null");
        const session = parsed?.session || parsed;
        if (session?.user) return session;
      }
    }
  } catch (err) {}
  return null;
}

async function initializeAuthHeader() {
  const cachedSession = getCachedSupabaseSession();
  if (cachedSession) {
    updateHeaderAuth(cachedSession);
    document.documentElement.classList.remove("auth-loading");
  }
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error("Supabase session error:", error);
      updateHeaderAuth(null);
      return;
    }

    updateHeaderAuth(data.session);
  } catch (error) {
    console.error("Supabase session error:", error);
    updateHeaderAuth(null);
  } finally {
    document.documentElement.classList.remove("auth-loading");
  }
}

/* PROFILE BUTTON */

if (profileButton) {
  profileButton.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleProfileMenu();
  });
}

/* PROFILE MENU CLICK */

if (profileDropdown) {
  profileDropdown.addEventListener("click", (event) => {
    event.stopPropagation();
  });
}

/* OUTSIDE CLICK CLOSE */

document.addEventListener("click", () => {
  closeProfileMenu();
});

/* ESC CLOSE */

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeProfileMenu();
  }
});

/* PROFILE MENU ITEMS */

const profileMenuItems = document.querySelectorAll(".dropdown-item[data-profile-action]");

profileMenuItems.forEach((item) => {
  item.addEventListener("click", (event) => {
    const action = item.dataset.profileAction;

    if (action === "contact") {
      closeProfileMenu();
      return;
    }

    if (action === "money") {
      closeProfileMenu();
      return;
    }

    if (action === "orders") {
      closeProfileMenu();
      return;
    }

    if (action === "codes") {
      closeProfileMenu();
      return;
    }

    if (action === "account") {
      closeProfileMenu();
      window.location.href = "my-account.html";
      return;
    }

    event.preventDefault();
    closeProfileMenu();

    const messages = {
      transaction: "My Transaction"
    };

    const title = messages[action];

    if (title) {
      window.setTimeout(() => {
        alert(title + " — এই sectionটি পরবর্তী ধাপে connect করা হবে।");
      }, 100);
    }
  });
});

/* LOGOUT */

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error);

      logoutButton.disabled = false;
      logoutButton.textContent = "↪ Logout";
      return;
    }

    closeProfileMenu();
    updateHeaderAuth(null);

    window.location.reload();
  });
}

supabase.auth.onAuthStateChange((_event, session) => {
  updateHeaderAuth(session);
});

initializeAuthHeader();

/* =========================
   SUPABASE STORAGE BANNERS
   ========================= */

async function loadStorageBanners() {
  const track = document.getElementById("heroTrack");
  const dotsBox = document.getElementById("heroDots");
  if (!track || !dotsBox) return;

  const filenames = ["banner-1.png", "banner-2.png"];

  track.replaceChildren();
  dotsBox.replaceChildren();

  filenames.forEach((filename, index) => {
    const slide = document.createElement("div");
    slide.className = `hero-slide${index === 0 ? " active" : ""}`;

    const link = document.createElement("a");
    link.href = "#ff";
    link.setAttribute("aria-label", `FC Top Up Banner ${index + 1}`);

    const img = document.createElement("img");
    img.className = "hero-banner-image";
    img.alt = `FC Top Up promotional banner ${index + 1}`;
    img.src = `assets/${filename}`;

    link.append(img);
    slide.append(link);
    track.append(slide);

    const dot = document.createElement("button");
    dot.className = `hero-dot${index === 0 ? " active" : ""}`;
    dot.type = "button";
    dot.setAttribute("aria-label", `Banner ${index + 1}`);
    dotsBox.append(dot);
  });

  initializeHeroSlider();
}

function initializeHeroSlider() {
  const slides = document.querySelectorAll(".hero-slide");
  const dots = document.querySelectorAll(".hero-dot");
  const hero = document.querySelector(".hero-slides");

  let currentSlide = 0;
  let slideTimer;

  function showSlide(index) {
    if (!slides.length) return;

    currentSlide = (index + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      slide.classList.toggle("active", i === currentSlide);
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle("active", i === currentSlide);
    });
  }

  function startAutoSlide() {
    clearInterval(slideTimer);

    if (slides.length > 1) {
      slideTimer = setInterval(() => {
        showSlide(currentSlide + 1);
      }, 4000);
    }
  }

  dots.forEach((dot, index) => {
    dot.addEventListener("click", () => {
      showSlide(index);
      startAutoSlide();
    });
  });

  let touchStartX = 0;

  if (hero) {
    hero.addEventListener("touchstart", e => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    hero.addEventListener("touchend", e => {
      const distance = e.changedTouches[0].screenX - touchStartX;

      if (Math.abs(distance) > 50) {
        showSlide(currentSlide + (distance < 0 ? 1 : -1));
        startAutoSlide();
      }
    }, { passive: true });
  }

  showSlide(0);
  startAutoSlide();
}

loadStorageBanners();

/* =========================
   BUY MODAL
   ========================= */

const modal = document.getElementById("buyModal");
const title = document.getElementById("modalTitle");
const price = document.getElementById("modalPrice");
const uid = document.getElementById("uid");

document.querySelectorAll(".product").forEach((card) => {
  card.addEventListener("click", () => {
    if (!modal || !title || !price || !uid) return;

    title.textContent = card.dataset.name;
    price.textContent = "৳ " + card.dataset.price;
    uid.value = "";

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");

    setTimeout(() => uid.focus(), 80);
  });
});

function closeModal() {
  if (!modal) return;

  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");
}

const closeButton = document.querySelector(".close");

if (closeButton) {
  closeButton.addEventListener("click", closeModal);
}

if (modal) {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });
}

/* =========================
   FREE FIRE PLAYER CHECK
   ========================= */

const continueBtn = document.getElementById("continueBtn");
const playerResult = document.getElementById("playerResult");

const GAMES_KINBO_API_KEY = "8MRdQ7MDcZ9YaXYaDU4-XU5vmnN7WfdxDPscMjr-HWQ";

if (continueBtn && uid && playerResult) {
  continueBtn.addEventListener("click", async () => {
    const value = uid.value.trim();

    if (!value) {
      playerResult.textContent = "দয়া করে আপনার Free Fire UID লিখুন।";
      playerResult.className = "player-result error";
      return;
    }

    continueBtn.disabled = true;
    continueBtn.textContent = "Checking...";
    playerResult.textContent = "Player তথ্য খোঁজা হচ্ছে...";
    playerResult.className = "player-result loading";

    try {
      const apiUrl =
        "https://api.gameskinbo.com/ff-info/get?uid=" +
        encodeURIComponent(value) +
        "&region=BD";

      const response = await fetch(apiUrl, {
        method: "GET",
        headers: {
          "x-api-key": GAMES_KINBO_API_KEY
        }
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.message || "Player তথ্য পাওয়া যায়নি।"
        );
      }

      const playerName = result?.AccountInfo?.AccountName || "";

      if (!playerName) {
        throw new Error("Player পাওয়া যায়নি। UID আবার যাচাই করুন।");
      }

      playerResult.innerHTML =
        "<strong>✓ Player Found</strong><br>" +
        "<span>Player Name: " +
        String(playerName)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#039;") +
        "</span>";

      playerResult.className = "player-result success";

    } catch (error) {
      console.error("GamesKinbo API error:", error);

      playerResult.textContent =
        error.message || "Player তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।";
      playerResult.className = "player-result error";

    } finally {
      continueBtn.disabled = false;
    }
  });
}

/* =========================
   NOTICE CLOSE
   ========================= */

const noticeButton = document.querySelector(".notice button");

if (noticeButton) {
  noticeButton.addEventListener("click", (e) => {
    e.currentTarget.parentElement.remove();
  });
}

/* REFRESH COVER LIFECYCLE V3 */

const pageRefreshCover = document.getElementById("pageRefreshCover");

function showPageRefreshCover() {
  pageRefreshCover?.classList.add("visible");
}

function hidePageRefreshCover() {
  pageRefreshCover?.classList.remove("visible");
}

window.addEventListener("beforeunload", showPageRefreshCover);
window.addEventListener("load", hidePageRefreshCover, { once: true });
window.addEventListener("pageshow", hidePageRefreshCover);

/* BLUR_NAV_TRANSITION_V1 */
(function(){const overlay=document.createElement("div");overlay.className="page-blur-transition";overlay.setAttribute("aria-hidden","true");overlay.innerHTML="<div class=\"page-blur-spinner\"></div>";document.addEventListener("DOMContentLoaded",()=>{if(document.body&&!document.querySelector(".page-blur-transition"))document.body.appendChild(overlay);});function showBlurTransition(){if(!document.body.contains(overlay))document.body.appendChild(overlay);overlay.classList.add("is-active");}window.addEventListener("pageshow",()=>{overlay.classList.remove("is-active");});window.addEventListener("beforeunload",()=>{showBlurTransition();});document.addEventListener("click",(e)=>{const link=e.target.closest("a[href]");if(!link)return;const href=link.getAttribute("href")||"";if(!href||href.startsWith("#")||href.startsWith("javascript:")||link.target==="_blank")return;if(href.includes(".html")||!href.startsWith("http")||href.startsWith(window.location.origin)){showBlurTransition();}});})();

/* CATEGORY_ORDER_VIEW_V1 */
(function () {
  const PACKAGES_BY_CAT = {
    "Weekly & Monthly Offer": [
      ["Weekly", "158 TK", 158],
      ["2X Weekly", "316 TK", 316],
      ["3X Weekly", "474 TK", 474],
      ["5X Weekly", "790 TK", 790],
      ["10x Weekly", "1580 TK", 1580],
      ["Monthly", "785 TK", 785],
      ["2X Monthly", "1570 TK", 1570],
      ["3x Monthly", "2355 TK", 2355],
      ["4X Monthly", "3140 TK", 3140],
      ["5X Monthly", "3925 TK", 3925],
      ["1Weekly + 1Monthly", "948 TK", 948],
      ["4Weekly + 1Monthly", "1420 TK", 1420],
      ["5x Weekly + 1x Monthly", "1570 TK", 1570],
      ["10x Weekly + 2x Monthly", "3140 TK", 3140]
    ],
    "FF UID Top Up BD": [
      ["25 Diamonds", "25 TK", 25],
      ["50 Diamonds", "45 TK", 45],
      ["115 Diamonds", "85 TK", 85],
      ["240 Diamonds", "170 TK", 170],
      ["480 Diamonds", "340 TK", 340],
      ["1250 Diamonds", "860 TK", 860]
    ],
    "Level Up Pass": [
      ["Level 6 Pass", "55 TK", 55],
      ["Level 10 Pass", "95 TK", 95],
      ["Level 20 Pass", "180 TK", 180],
      ["Full Level Up Pass", "520 TK", 520]
    ],
    "Weekly Lite BD": [
      ["Weekly Lite", "55 TK", 55],
      ["2x Weekly Lite", "110 TK", 110]
    ],
    "FF UID Indonesia": [
      ["70 Diamonds", "110 TK", 110],
      ["140 Diamonds", "215 TK", 215],
      ["355 Diamonds", "520 TK", 520],
      ["720 Diamonds", "1040 TK", 1040]
    ]
  };
  const modal = document.getElementById("categoryOrderView");
  if (!modal) return;
  const closeBtn = document.getElementById("closeOrderViewBtn");
  const topTitle = document.getElementById("orderViewTitleLabel");
  const heroImg = document.getElementById("orderHeroImg");
  const heroTitle = document.getElementById("orderHeroTitle");
  const pkgGrid = document.getElementById("rechargePackageGrid");
  const reqAmtEl = document.getElementById("orderRequiredAmount");
  const balEl = document.getElementById("orderWalletBalance");
  const uidInput = document.getElementById("gameUidInput");
  const checkBtn = document.getElementById("checkUidNameBtn");
  const uidStatus = document.getElementById("uidCheckStatus");
  const buyBtn = document.getElementById("orderBuyNowBtn");
  const actionMsg = document.getElementById("orderActionMsg");
  let selectedPrice = 0;
  let selectedPkgName = "";
  let selectedPay = "wallet";
  function getWalletNum() {
    var hb = document.getElementById("headerBalance");
    var raw = hb ? hb.textContent : (balEl ? balEl.textContent : "0");
    var num = parseFloat(String(raw || "0").replace(/[^0-9.]/g, ""));
    return isNaN(num) ? 0 : num;
  }
  function syncBuyOrAddMoneyBtn() {
    if (!buyBtn) return;
    if (selectedPay === "instant") {
      buyBtn.textContent = "Buy Now";
      buyBtn.setAttribute("data-mode", "buy");
      return;
    }
    var bal = getWalletNum();
    if (bal >= selectedPrice && selectedPrice > 0) {
      buyBtn.textContent = "Buy Now";
      buyBtn.setAttribute("data-mode", "buy");
    } else {
      buyBtn.textContent = "Add Money";
      buyBtn.setAttribute("data-mode", "add-money");
    }
  }
  function syncBalance() {
    const hb = document.getElementById("headerBalance");
    if (hb && balEl) balEl.textContent = hb.textContent.trim() || "৳ 0.00";
  }
  function renderPackages(cat, imgSrc) {
    const list = PACKAGES_BY_CAT[cat] || PACKAGES_BY_CAT["Weekly & Monthly Offer"];
    pkgGrid.innerHTML = "";
    selectedPrice = 0;
    selectedPkgName = "";
    if (reqAmtEl) reqAmtEl.textContent = "৳ 0";
    list.forEach(function (item, idx) {
      const name = item[0];
      const priceLabel = item[1];
      const numPrice = item[2];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "order-pkg-btn" + (idx === 0 ? " is-selected" : "");
      btn.innerHTML = "<span>" + name + "</span><span class=\"order-pkg-price\">" + priceLabel + "</span>";
      btn.addEventListener("click", function () {
        pkgGrid.querySelectorAll(".order-pkg-btn").forEach(function (b) { b.classList.remove("is-selected"); });
        btn.classList.add("is-selected");
        selectedPkgName = name;
        selectedPrice = numPrice;
        if (reqAmtEl) reqAmtEl.textContent = "৳ " + numPrice;
        syncBuyOrAddMoneyBtn();
      });
      pkgGrid.appendChild(btn);
      if (idx === 0) {
        selectedPkgName = name;
        selectedPrice = numPrice;
        if (reqAmtEl) reqAmtEl.textContent = "৳ " + numPrice;
        syncBuyOrAddMoneyBtn();
      }
    });
    if (heroImg && imgSrc) heroImg.src = imgSrc;
  }
  function openForCard(card) {
    const cat = (card.getAttribute("data-category") || card.textContent || "Weekly/Monthly Offer").trim();
    const img = card.querySelector("img");
    const src = img ? img.getAttribute("src") : "assets/weekly-monthly.jpg";
    if (topTitle) topTitle.textContent = cat;
    if (heroTitle) heroTitle.textContent = cat;
    if (uidStatus) uidStatus.textContent = "";
    if (actionMsg) actionMsg.textContent = "";
    syncBalance();
    renderPackages(cat, src);
    syncBuyOrAddMoneyBtn();
    modal.hidden = false;
  }
  document.addEventListener("click", function (e) {
    const card = e.target.closest(".category-card, .product");
    const productsWrap = document.getElementById("products");
    if (!card || !productsWrap || !productsWrap.contains(card)) return;
    e.preventDefault();
    openForCard(card);
  });
  if (closeBtn) closeBtn.addEventListener("click", function () { modal.hidden = true; });
  function syncPayCheck() {
    modal.querySelectorAll(".order-pay-card").forEach(function (b) {
      var existing = b.querySelector(".order-pay-check");
      if (b.classList.contains("is-selected")) {
        if (!existing) {
          var badge = document.createElement("span");
          badge.className = "order-pay-check";
          badge.textContent = "✓";
          b.insertBefore(badge, b.firstChild);
        }
      } else if (existing) {
        existing.remove();
      }
    });
  }
  syncPayCheck();
  modal.querySelectorAll(".order-pay-card").forEach(function (btn) {
    btn.addEventListener("click", function () {
      modal.querySelectorAll(".order-pay-card").forEach(function (b) { b.classList.remove("is-selected"); });
      btn.classList.add("is-selected");
      selectedPay = btn.getAttribute("data-pay") || "wallet";
      syncPayCheck();
      syncBuyOrAddMoneyBtn();
    });
  });
  if (checkBtn) checkBtn.addEventListener("click", function () {
    const uid = (uidInput ? uidInput.value : "").trim();
    if (!uid) {
      if (uidStatus) uidStatus.textContent = "আগে গেমের আইডি কোড লিখুন।";
      return;
    }
    if (uidStatus) uidStatus.textContent = "";
      if (checkBtn) {
        checkBtn.disabled = true;
        checkBtn.textContent = "চেক করা হচ্ছে...";
      }
      fetch("https://auraffxserverinfocheckerapi.onrender.com/api/player?uid=" + encodeURIComponent(uid))
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (data) {
          var playerName = "";
          var fromFields = "";
          if (data && Array.isArray(data.all_fields)) {
            var hit = data.all_fields.find(function (f) {
              return f && ["nickname", "nick_name", "name", "player_name", "username"].indexOf(String(f.key || "").toLowerCase()) !== -1 && f.value;
            });
            if (hit) fromFields = String(hit.value);
          }
          playerName =
            (data && (data.nickname || data.nick_name || data.name || data.player_name || data.username)) ||
            (data && data.data && (data.data.nickname || data.data.name || data.data.player_name)) ||
            (data && data.player && (data.player.nickname || data.player.name)) ||
            fromFields ||
            "";
          if (checkBtn) {
            checkBtn.textContent = playerName ? playerName : "আপনার গেম আইডির নাম চেক করুন";
          }
          if (!playerName && uidStatus) {
            uidStatus.textContent = "নাম পাওয়া যায়নি।";
          }
        })
        .catch(function () {
          if (checkBtn) checkBtn.textContent = "আপনার গেম আইডির নাম চেক করুন";
          if (uidStatus) uidStatus.textContent = "নাম চেক করা যায়নি।";
        })
        .finally(function () {
          if (checkBtn) checkBtn.disabled = false;
        });
  });
  if (buyBtn) buyBtn.addEventListener("click", function () {
    syncBuyOrAddMoneyBtn();
    if (actionMsg) actionMsg.textContent = "";
    if (!selectedPkgName || selectedPrice <= 0) {
      if (actionMsg) actionMsg.textContent = "আগে একটি প্যাকেজ সিলেক্ট করুন।";
      return;
    }
    const uid = (uidInput ? uidInput.value : "").trim();
    if (!uid) {
      if (actionMsg) actionMsg.textContent = "আগে গেমের আইডি কোড দিন।";
      return;
    }
    if (selectedPay === "instant") {
      window.location.href = "add-money.html";
      return;
    }
    if (buyBtn.getAttribute("data-mode") === "add-money") {
      window.location.href = "add-money.html";
      return;
    }
    if (actionMsg) actionMsg.textContent = selectedPkgName + " (Wallet Pay) — UID " + uid + " অর্ডার প্রস্তুত।";
  });
})();
