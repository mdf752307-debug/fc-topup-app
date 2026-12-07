import { supabase } from "./supabase.js";

const ADMIN_UID = "9af81682-a23f-4e72-a3bd-3d4b51776107";
const BUCKET = "fc-banners";
const MAX_SIZE = 5 * 1024 * 1024;
const RATIO = 2.5;

const statusEl = document.getElementById("status");
const manager = document.getElementById("bannerManager");
const listEl = document.getElementById("bannerList");
const addButton = document.getElementById("addBanner");
const loginPanel = document.getElementById("adminLoginPanel");
const loginForm = document.getElementById("adminLoginForm");
const loginEmail = document.getElementById("adminEmail");
const loginPassword = document.getElementById("adminPassword");

const toggleAdminPassword = document.getElementById("toggleAdminPassword");

if (toggleAdminPassword && loginPassword) {
  toggleAdminPassword.addEventListener("click", () => {
    const showPassword = loginPassword.type === "password";
    loginPassword.type = showPassword ? "text" : "password";
    const eyeIcon = document.getElementById("adminPasswordEyeIcon");
    if (eyeIcon) {
      eyeIcon.innerHTML = showPassword
        ? '<path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.8"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a10.5 10.5 0 0 0 3.4-.6"/>'
        : '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
    }
    toggleAdminPassword.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
    toggleAdminPassword.setAttribute("aria-pressed", String(showPassword));
  });
}

const loginButton = document.getElementById("adminLoginButton");
const loginMessage = document.getElementById("loginMessage");

const cropEditor = document.getElementById("cropEditor");
const cropStage = document.getElementById("cropStage");
const cropImage = document.getElementById("cropImage");
const cropZoom = document.getElementById("cropZoom");
const cropCancel = document.getElementById("cropCancel");
const cropDone = document.getElementById("cropDone");

let banners = [];
let cropState = null;

function publicUrl(filename) {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return data?.publicUrl || "";
}

async function verifyAdmin() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data?.user || data.user.id !== ADMIN_UID) {
    throw new Error("Admin login required");
  }
}

function clearLocalPreview(preview) {
  if (preview.dataset.localPreviewUrl) {
    URL.revokeObjectURL(preview.dataset.localPreviewUrl);
    delete preview.dataset.localPreviewUrl;
  }
}

function renderBanners() {
  listEl.replaceChildren();

  banners.forEach((filename, index) => {
    const card = document.createElement("article");
    card.className = "banner-card";

    const preview = document.createElement("img");
    preview.className = "preview";
    preview.alt = `Banner ${index + 1}`;
    preview.src = `${publicUrl(filename)}?v=${Date.now()}`;
    preview.onerror = () => {
      if (!preview.dataset.localPreviewUrl) {
        preview.removeAttribute("src");
        preview.alt = "Preview unavailable";
      }
    };

    const actions = document.createElement("div");
    actions.className = "actions";

    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png";
    input.id = `banner-file-${index}`;

    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;

      if (file.type !== "image/png" || !file.name.toLowerCase().endsWith(".png")) {
        statusEl.hidden = false;
        statusEl.textContent = "PNG images only.";
        input.value = "";
        return;
      }

      if (file.size > MAX_SIZE) {
        statusEl.hidden = false;
        statusEl.textContent = "Maximum file size is 5 MB.";
        input.value = "";
        return;
      }

      openCropEditor(file, preview, input);
    });

    const select = document.createElement("button");
    select.type = "button";
    select.textContent = "Select Banner";
    select.addEventListener("click", () => input.click());

    const upload = document.createElement("button");
    upload.type = "button";
    upload.className = "primary";
    upload.textContent = "Upload / Change";

    upload.addEventListener("click", async () => {
      const file = input.files?.[0];
      const croppedBlob = preview._croppedBlob;

      if (!file || !croppedBlob) {
        statusEl.hidden = false;
        statusEl.textContent = "Select, crop, and tap Done first.";
        return;
      }

      if (croppedBlob.size > MAX_SIZE) {
        statusEl.hidden = false;
        statusEl.textContent = "Cropped image exceeds 5 MB. Please crop smaller.";
        return;
      }

      upload.disabled = true;
      statusEl.hidden = false;
      statusEl.textContent = "Uploading banner…";

      try {
        await verifyAdmin();

        const { error } = await supabase.storage.from(BUCKET).upload(filename, croppedBlob, {
          upsert: true,
          contentType: "image/png",
          cacheControl: "0"
        });
        if (error) throw error;

        clearLocalPreview(preview);
        delete preview._croppedBlob;
        preview.src = `${publicUrl(filename)}?v=${Date.now()}`;
        input.value = "";
        statusEl.textContent = "Banner uploaded successfully.";
      } catch (error) {
        console.error(error);
        statusEl.textContent = `Upload failed: ${error.message || "Unknown error"}`;
      } finally {
        upload.disabled = false;
      }
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.className = "remove-banner";
    remove.style.display = "none";

    remove.addEventListener("click", async (event) => {
      event.stopPropagation();

      if (!confirm(`Banner ${index + 1} remove করবেন?`)) return;

      remove.disabled = true;
      statusEl.hidden = false;
      statusEl.textContent = "Removing banner…";

      try {
        await verifyAdmin();

        const { error } = await supabase.storage.from(BUCKET).remove([filename]);
        if (error) throw error;

        clearLocalPreview(preview);
        if (cropState?.targetPreview === preview) {
          URL.revokeObjectURL(cropState.sourceUrl);
          cropState.input.value = "";
          cropState = null;
          cropImage.removeAttribute("src");
          cropEditor.hidden = true;
        }

        banners = banners.filter(name => name !== filename);
        renderBanners();
        statusEl.hidden = false;
        statusEl.textContent = "Banner removed successfully.";
      } catch (error) {
        console.error("Banner removal failed:", error);
        statusEl.hidden = false;
        statusEl.textContent = `Remove failed: ${error.message || "Unknown error"}`;
        remove.disabled = false;
      }
    });

    let holdTimer = null;

    function cancelHold() {
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    card.addEventListener("pointerdown", event => {
      if (event.target.closest("button, input")) return;
      cancelHold();
      holdTimer = setTimeout(() => {
        remove.style.display = "block";
        statusEl.hidden = false;
        statusEl.textContent = `Banner ${index + 1}: Remove অপশন দেখানো হয়েছে।`;
        holdTimer = null;
      }, 650);
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(type => {
      card.addEventListener(type, cancelHold);
    });

    card.addEventListener("contextmenu", event => {
      event.preventDefault();
      remove.style.display = "block";
      statusEl.hidden = false;
      statusEl.textContent = `Banner ${index + 1}: Remove অপশন দেখানো হয়েছে।`;
    });

    actions.append(select, upload, remove);
    card.append(preview, input, actions);
    listEl.append(card);
  });
}

function openCropEditor(file, targetPreview, input) {
  const sourceUrl = URL.createObjectURL(file);
  const image = new Image();

  image.onload = () => {
    cropEditor.hidden = false;

    requestAnimationFrame(() => {
      const stageWidth = cropStage.getBoundingClientRect().width;
      const stageHeight = cropStage.getBoundingClientRect().height;

      if (!stageWidth || !stageHeight || !image.naturalWidth || !image.naturalHeight) {
        URL.revokeObjectURL(sourceUrl);
        cropEditor.hidden = true;
        statusEl.hidden = false;
        statusEl.textContent = "Could not size the crop area. Please try again.";
        input.value = "";
        return;
      }

      const scale = Math.max(
        stageWidth / image.naturalWidth,
        stageHeight / image.naturalHeight
      );

      cropState = {
        file,
        targetPreview,
        input,
        image,
        sourceUrl,
        scale,
        zoom: 1,
        x: (stageWidth - image.naturalWidth * scale) / 2,
        y: (stageHeight - image.naturalHeight * scale) / 2,
        startX: 0,
        startY: 0,
        originX: 0,
        originY: 0,
        dragging: false
      };

      cropZoom.value = "1";
      updateCropImage();
    });
  };

  image.onerror = () => {
    URL.revokeObjectURL(sourceUrl);
    statusEl.hidden = false;
    statusEl.textContent = "Could not open this image.";
    input.value = "";
  };

  image.src = sourceUrl;
}

function updateCropImage() {
  if (!cropState) return;

  const width = cropState.image.naturalWidth * cropState.scale * cropState.zoom;
  const height = cropState.image.naturalHeight * cropState.scale * cropState.zoom;

  cropImage.src = cropState.sourceUrl;
  cropImage.style.width = `${width}px`;
  cropImage.style.height = `${height}px`;
  cropImage.style.left = `${cropState.x}px`;
  cropImage.style.top = `${cropState.y}px`;
}

cropZoom.addEventListener("input", () => {
  if (!cropState) return;

  const oldZoom = cropState.zoom;
  const newZoom = Number(cropZoom.value);
  const stageWidth = cropStage.clientWidth;
  const stageHeight = stageWidth / RATIO;
  const centerX = stageWidth / 2;
  const centerY = stageHeight / 2;

  cropState.x = centerX - (centerX - cropState.x) * (newZoom / oldZoom);
  cropState.y = centerY - (centerY - cropState.y) * (newZoom / oldZoom);
  cropState.zoom = newZoom;
  updateCropImage();
});

cropStage.addEventListener("pointerdown", event => {
  if (!cropState) return;
  cropState.dragging = true;
  cropState.startX = event.clientX;
  cropState.startY = event.clientY;
  cropState.originX = cropState.x;
  cropState.originY = cropState.y;
  cropStage.setPointerCapture(event.pointerId);
});

cropStage.addEventListener("pointermove", event => {
  if (!cropState?.dragging) return;
  cropState.x = cropState.originX + event.clientX - cropState.startX;
  cropState.y = cropState.originY + event.clientY - cropState.startY;
  updateCropImage();
});

function stopDragging() {
  if (cropState) cropState.dragging = false;
}

cropStage.addEventListener("pointerup", stopDragging);
cropStage.addEventListener("pointercancel", stopDragging);

cropCancel.addEventListener("click", () => {
  if (!cropState) return;

  URL.revokeObjectURL(cropState.sourceUrl);
  cropState.input.value = "";
  cropState = null;
  cropImage.removeAttribute("src");
  cropEditor.hidden = true;
  statusEl.hidden = false;
  statusEl.textContent = "Crop cancelled.";
});

cropDone.addEventListener("click", async () => {
  if (!cropState) return;

  const state = cropState;
  const stageWidth = cropStage.clientWidth;
  const stageHeight = stageWidth / RATIO;
  const scale = state.scale * state.zoom;

  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 400;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    statusEl.hidden = false;
    statusEl.textContent = "Could not crop this image.";
    return;
  }

  const sourceX = Math.max(0, -state.x / scale);
  const sourceY = Math.max(0, -state.y / scale);
  const sourceW = Math.min(state.image.naturalWidth - sourceX, stageWidth / scale);
  const sourceH = Math.min(state.image.naturalHeight - sourceY, stageHeight / scale);

  ctx.fillStyle = "#101a14";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    state.image,
    sourceX, sourceY, sourceW, sourceH,
    0, 0, canvas.width, canvas.height
  );

  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    statusEl.hidden = false;
    statusEl.textContent = "Could not prepare cropped image.";
    return;
  }

  clearLocalPreview(state.targetPreview);
  const previewUrl = URL.createObjectURL(blob);
  state.targetPreview.dataset.localPreviewUrl = previewUrl;
  state.targetPreview._croppedBlob = blob;
  state.targetPreview.src = previewUrl;
  state.targetPreview.alt = "Cropped banner preview";

  URL.revokeObjectURL(state.sourceUrl);
  cropState = null;
  cropImage.removeAttribute("src");
  cropEditor.hidden = true;
  statusEl.hidden = false;
  statusEl.textContent = "Crop ready. Upload / Change to publish it.";
});

async function loadBanners() {
  statusEl.hidden = false;
  statusEl.textContent = "Loading banners…";

  const { data, error } = await supabase.storage.from(BUCKET).list("", {
    limit: 100,
    sortBy: { column: "name", order: "asc" }
  });
  if (error) throw error;

  banners = (data || [])
    .map(item => item.name)
    .filter(name => /^banner-\d+\.png$/i.test(name))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));

  if (!banners.length) banners = ["banner-1.png", "banner-2.png"];
  renderBanners();
}

const dashboard = document.getElementById("adminDashboard");
const dashboardHome = document.getElementById("dashboardHome");
const menuButton = document.getElementById("dashboardMenuButton");
const dashboardMenu = document.getElementById("dashboardMenu");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const sidebarCloseButton = document.getElementById("sidebarCloseButton");
const backButton = document.getElementById("dashboardBackButton");
const futureView = document.getElementById("futureAdminView");
const futureTitle = document.getElementById("futureAdminTitle");
const futureBackButton = document.getElementById("futureViewBackButton");

function closeDashboardMenu() {
  dashboardMenu.hidden = true;
  sidebarBackdrop.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
}

function showDashboardHome() {
  dashboardHome.hidden = false;
  manager.hidden = true;
  futureView.hidden = true;
  closeDashboardMenu();
}

function openDashboardView(view) {
  closeDashboardMenu();
  dashboardHome.hidden = true;
  manager.hidden = true;
  futureView.hidden = true;

  if (view === "banners") {
    manager.hidden = false;
    loadBanners().catch(error => {
      console.error("Unable to load banners:", error);
      statusEl.hidden = false;
      statusEl.textContent = "ব্যানার লোড করা যায়নি। আবার চেষ্টা করুন।";
    });
    return;
  }

  const titles = {
    packages: "প্যাকেজ",
    users: "ইউজার",
    settings: "সেটিংস"
  };
  futureTitle.textContent = titles[view] || "বিভাগ";
  futureView.hidden = false;
}

if (menuButton && dashboardMenu && dashboard && sidebarBackdrop) {
  menuButton.addEventListener("click", () => {
    const willOpen = dashboardMenu.hidden;
    dashboardMenu.hidden = !willOpen;
    sidebarBackdrop.hidden = !willOpen;
    menuButton.setAttribute("aria-expanded", String(willOpen));
  });

  dashboardMenu.addEventListener("click", event => {
    const item = event.target.closest("[data-admin-view]");
    if (item) openDashboardView(item.dataset.adminView);
  });

  sidebarBackdrop.addEventListener("click", closeDashboardMenu);
  if (sidebarCloseButton) {
    sidebarCloseButton.addEventListener("click", closeDashboardMenu);
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !dashboardMenu.hidden) {
      closeDashboardMenu();
      menuButton.focus();
    }
  });
}

if (backButton) backButton.addEventListener("click", showDashboardHome);
if (futureBackButton) futureBackButton.addEventListener("click", showDashboardHome);

async function showAdminDashboard() {
  loginPanel.hidden = true;
  dashboard.hidden = false;
  showDashboardHome();
  statusEl.hidden = true;
}

async function init() {
  manager.hidden = true;
  if (dashboard) dashboard.hidden = true;
  loginPanel.hidden = false;
  statusEl.hidden = true;

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;

    if (data?.user?.id === ADMIN_UID) {
      await showAdminDashboard();
    }
  } catch (error) {
    console.error("Admin initialization failed:", error);
    manager.hidden = true;
    if (dashboard) dashboard.hidden = true;
    loginPanel.hidden = false;
    statusEl.hidden = true;
  }
}

addButton.addEventListener("click", async () => {
  try {
    await verifyAdmin();
    const next = banners.length
      ? Math.max(...banners.map(name => Number(name.match(/\d+/)[0]))) + 1
      : 1;
    banners.push(`banner-${next}.png`);
    renderBanners();
    statusEl.hidden = false;
    statusEl.textContent = "Select a PNG, crop it, tap Done, then Upload / Change.";
  } catch (error) {
    statusEl.hidden = false;
    statusEl.textContent = "Admin verification failed.";
  }
});


loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  loginButton.disabled = true;
  loginMessage.textContent = "লগইন হচ্ছে…";

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail.value.trim(),
      password: loginPassword.value
    });

    if (error) throw error;

    if (!data?.user || data.user.id !== ADMIN_UID) {
      await supabase.auth.signOut();
      throw new Error("এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।");
    }

    loginPassword.value = "";
    loginMessage.textContent = "";
    await showAdminDashboard();
  } catch (error) {
    console.error("Admin login failed:", error);
    manager.hidden = true;
    if (dashboard) dashboard.hidden = true;
    loginPanel.hidden = false;
    loginMessage.textContent =
      error.message === "Invalid login credentials"
        ? "ইমেইল অথবা পাসওয়ার্ড ভুল। আবার চেষ্টা করুন।"
        : (error.message || "লগইন করা যায়নি। আবার চেষ্টা করুন।");
  } finally {
    loginButton.disabled = false;
  }
});



// Admin header music-disc controls
const adminMusicDiscButton = document.getElementById("adminMusicDiscButton");
const adminMusicAudio = document.getElementById("adminMusicAudio");

if (adminMusicDiscButton && adminMusicAudio) {
  const setMusicState = (playing) => {
    adminMusicDiscButton.classList.toggle("is-playing", playing);
    adminMusicDiscButton.setAttribute("aria-pressed", String(playing));
    adminMusicDiscButton.setAttribute(
      "aria-label",
      playing ? "মিউজিক বন্ধ করুন" : "মিউজিক চালু করুন"
    );
  };

  adminMusicDiscButton.addEventListener("click", async () => {
    if (!adminMusicAudio.paused) {
      adminMusicAudio.pause();
      setMusicState(false);
      if (statusEl) statusEl.textContent = "মিউজিক বন্ধ করা হয়েছে।";
      return;
    }

    try {
      await adminMusicAudio.play();
      setMusicState(true);
      if (statusEl) statusEl.textContent = "মিউজিক চলছে।";
    } catch (error) {
      setMusicState(false);
      if (statusEl) {
        statusEl.textContent =
          "গান চালু করা যায়নি। assets/admin-music.mp3 ফাইলটি যোগ করো।";
      }
    }
  });

  adminMusicAudio.addEventListener("pause", () => setMusicState(false));
  adminMusicAudio.addEventListener("playing", () => setMusicState(true));
  adminMusicAudio.addEventListener("error", () => {
    setMusicState(false);
    if (statusEl) {
      statusEl.textContent =
        "গানের ফাইল পাওয়া যায়নি। assets/admin-music.mp3 নামটি পরীক্ষা করো।";
    }
  });
}
// End admin header music-disc controls

// Background clarity: count clicks on non-interactive empty areas.
function setupBackgroundClarity() {
  if (document.querySelector(".admin-background-layer")) return;

  const layer = document.createElement("div");
  layer.className = "admin-background-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.prepend(layer);

  const blurLevels = ["2.5px", "1px", "0px"];
  let clickCount = 0;

  document.addEventListener("click", event => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    // Do not change blur when clicking controls or banner-management content.
    if (target.closest(
      'button, a, input, textarea, select, label, [role="button"], ' +
      '.dashboard-menu, .sidebar-backdrop, #bannerManager, .banner-card, ' +
      '#loginPanel, #loginButton, #dashboardMenuButton'
    )) return;

    if (clickCount >= blurLevels.length) return;

    layer.style.setProperty("--background-blur", blurLevels[clickCount]);
    clickCount += 1;
  });
}

setupBackgroundClarity();

init();
