(() => {
  "use strict";

  // ==========================================
  // KONFIGURASI
  // ==========================================

  const BASE_URL = "https://cdnstrem.github.io/v/";
  const AD_URL =
    "https://auctionr.org/4/d3ab6e762a2aa1527137e9278abef42f";

  const AD_TRIGGER_PERCENT = 5;
  const GALLERY_KEY = "vidoy_gallery_v1";

  const $ = (id) => document.getElementById(id);

  // ==========================================
  // PEMETAAN CDN
  // ==========================================

  const DOMAIN_MAP = {
    "cdn2.silcedrive.online": "cdn.slicedrive.com",
    "cdn2.vld7me.com": "cdn2.videy.co",
    "cdn2.vid4rne.com": "cdn.aceimg.com"
  };

  const ALLOWED_VIDEO_HOSTS = new Set([
    "cdn.videy.co",
    "cdn2.videy.co",
    "cdn.slicedrive.com",
    "cdn.aceimg.com"
  ]);

  // ==========================================
  // ELEMENT HTML
  // ==========================================

  const homeView = $("homeView");
  const playerView = $("playerView");

  const form = $("linkForm");
  const input = $("videyUrl");
  const resultBox = $("resultBox");
  const resultUrl = $("resultUrl");
  const copyButton = $("copyButton");
  const copyStatus = $("copyStatus");
  const formError = $("formError");

  const bulkUrls = $("bulkUrls");
  const bulkButton = $("bulkButton");
  const bulkStatus = $("bulkStatus");
  const bulkResult = $("bulkResult");
  const bulkOutput = $("bulkOutput");
  const copyBulkButton = $("copyBulkButton");

  const video = $("video");
  const controls = $("controls");
  const playButton = $("playButton");
  const centerPlay = $("centerPlay");
  const playIcon = $("playIcon");
  const pauseIcon = $("pauseIcon");
  const seekBar = $("seekBar");
  const currentTime = $("currentTime");
  const duration = $("duration");
  const muteButton = $("muteButton");
  const volumeIcon = $("volumeIcon");
  const mutedIcon = $("mutedIcon");
  const videoMessage = $("videoMessage");
  const messageText = $("messageText");

  const adModal = $("adModal");
  const closeAdButton = $("closeAdButton");
  const bannerAdLink = $("bannerAdLink");
  const interstitialAdLink = $("interstitialAdLink");

  const exitAdModal = $("exitAdModal");
  const dismissExitAdButton = $("dismissExitAdButton");

  const browserGate = $("browserGate");
  const browserGateMessage = $("browserGateMessage");
  const openChromeButton = $("openChromeButton");
  const openDefaultBrowserLink = $("openDefaultBrowserLink");
  const copyBrowserUrlButton = $("copyBrowserUrlButton");
  const browserGateStatus = $("browserGateStatus");

  if (!homeView || !playerView || !form || !input || !video) {
    console.error("[VIDOY HTML ERROR]", {
      file: "script.js",
      page: location.href,
      homeView: !!homeView,
      playerView: !!playerView,
      form: !!form,
      input: !!input,
      video: !!video,
      headersSent: "Tidak berlaku di browser",
      timestamp: new Date().toISOString()
    });

    return;
  }

  // ==========================================
  // DIAGNOSTIK
  // ==========================================

  function diagnostic(label, detail = {}) {
    console.log("[VIDOY DIAGNOSTIC]", {
      label,
      detail,
      page: location.href,
      timestamp: new Date().toISOString()
    });
  }

  window.addEventListener("error", (event) => {
    console.error("[VIDOY JS ERROR]", {
      message: event.message,
      filename: event.filename,
      line: event.lineno,
      column: event.colno,
      error: event.error
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    console.error("[VIDOY PROMISE ERROR]", event.reason);
  });

  // ==========================================
  // NORMALISASI URL VIDEO
  // ==========================================

  function normalizeVideoUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") {
      return null;
    }

    let inputUrl = rawUrl.trim();

    if (!/^https?:\/\//i.test(inputUrl)) {
      inputUrl = "https://" + inputUrl;
    }

    let parsed;

    try {
      parsed = new URL(inputUrl);
    } catch (error) {
      diagnostic("URL gagal dibaca", {
        originalUrl: rawUrl,
        normalizedInput: inputUrl,
        error: error.message
      });

      return null;
    }

    if (
      parsed.protocol !== "http:" &&
      parsed.protocol !== "https:"
    ) {
      return null;
    }

    if (parsed.username || parsed.password) {
      return null;
    }

    let host = parsed.hostname.toLowerCase();

    if (DOMAIN_MAP[host]) {
      host = DOMAIN_MAP[host];
      parsed.hostname = host;
    }

    parsed.protocol = "https:";
    parsed.port = "";

    // Halaman Videy biasa.
    if (host === "videy.co" || host === "www.videy.co") {
      const parts = parsed.pathname
        .split("/")
        .filter(Boolean);

      let id = "";

      if (parts.length === 1 && parts[0] !== "v") {
        id = parts[0];
      } else if (
        parts.length === 0 ||
        (parts.length === 1 && parts[0] === "v")
      ) {
        id =
          parsed.searchParams.get("v") ||
          parsed.searchParams.get("id") ||
          "";
      }

      if (!/^[A-Za-z0-9_-]{6,30}$/.test(id)) {
        return null;
      }

      return (
        "https://cdn.videy.co/" +
        encodeURIComponent(id) +
        ".mp4"
      );
    }

    if (!ALLOWED_VIDEO_HOSTS.has(host)) {
      diagnostic("Domain tidak didukung", {
        originalUrl: rawUrl,
        detectedHost: host,
        allowedHosts: [...ALLOWED_VIDEO_HOSTS]
      });

      return null;
    }

    if (!/\.mp4$/i.test(parsed.pathname)) {
      diagnostic("Path bukan MP4", {
        originalUrl: rawUrl,
        pathname: parsed.pathname
      });

      return null;
    }

    const normalized = parsed.toString();

    diagnostic("URL berhasil dinormalisasi", {
      originalUrl: rawUrl,
      normalized
    });

    return normalized;
  }

  // ==========================================
  // EKSTRAK ID VIDEO
  // ==========================================

  function extractVideoId(videoUrl) {
    try {
      const parsed = new URL(videoUrl);

      const filename = parsed.pathname
        .split("/")
        .filter(Boolean)
        .pop() || "";

      const id = filename.replace(/\.mp4$/i, "");

      if (!/^[A-Za-z0-9_-]{6,30}$/.test(id)) {
        return null;
      }

      return id;
    } catch {
      return null;
    }
  }

  // ==========================================
  // MEMBUAT LINK PLAYER
  // HANYA ?v=ID
  // ==========================================

  function createPlayerUrl(videoUrl) {
    const id = extractVideoId(videoUrl);

    if (!id) return null;

    return BASE_URL + "?v=" + encodeURIComponent(id);
  }

  // ==========================================
  // SIMPAN GALERI LOKAL DAN SUPABASE
  // ==========================================

  function saveGalleryVideos(ids, sourceUrls = []) {
    try {
      const oldData = JSON.parse(
        localStorage.getItem(GALLERY_KEY) || "[]"
      );

      const saved = Array.isArray(oldData) ? oldData : [];

      const merged = [
        ...new Set([
          ...saved,
          ...ids.filter(Boolean)
        ])
      ];

      localStorage.setItem(
        GALLERY_KEY,
        JSON.stringify(merged)
      );
    } catch (error) {
      console.error("VIDOY: Gagal menyimpan galeri lokal.", error);
    }

    if (
      !window.VIDOY_DB ||
      typeof window.VIDOY_DB.save !== "function"
    ) {
      console.error("[VIDOY DATABASE ERROR]", {
        message: "VIDOY_DB.save tidak tersedia.",
        supabaseLoaded: !!window.VIDOY_DB
      });

      return false;
    }

    ids.forEach((id, index) => {
      const sourceUrl = sourceUrls[index] || "";

      if (!id || !sourceUrl) return;

      window.VIDOY_DB.save(id, sourceUrl)
        .then((result) => {
          diagnostic("Video tersimpan di Supabase", {
            id,
            sourceUrl,
            result
          });
        })
        .catch((error) => {
          console.error("[VIDOY SAVE ERROR]", {
            id,
            sourceUrl,
            error,
            message: error.message
          });
        });
    });

    return true;
  }

  // ==========================================
  // IKLAN
  // ==========================================

  let interstitialShown = false;
  let resumeAfterAd = false;
  let sponsorOpenedOnPlay = false;

  function configureAdLinks() {
    [bannerAdLink, interstitialAdLink].forEach((link) => {
      if (!link) return;

      link.href = AD_URL;
      link.target = "_blank";
      link.rel = "sponsored noopener noreferrer";
    });
  }

  function openSponsorTab() {
    window.open(AD_URL, "_blank", "noopener,noreferrer");
  }

  function showAdInterstitial() {
    if (!adModal || interstitialShown || video.ended) return;

    interstitialShown = true;
    resumeAfterAd = !video.paused;

    video.pause();
    adModal.hidden = false;

    document.body.classList.add("ad-open");

    if (closeAdButton) {
      closeAdButton.focus();
    }

    diagnostic("Interstitial ditampilkan", {
      progress: video.duration
        ? (video.currentTime / video.duration) * 100
        : 0
    });
  }

  function closeAdInterstitial() {
    if (!adModal || adModal.hidden) return;

    adModal.hidden = true;
    document.body.classList.remove("ad-open");

    const shouldResume = resumeAfterAd;
    resumeAfterAd = false;

    if (shouldResume && !video.ended) {
      video.play().catch((error) => {
        console.warn("Video gagal dilanjutkan:", error);
      });
    }
  }

  configureAdLinks();

  if (adModal) {
    adModal.addEventListener("click", (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      if (target.closest("#closeAdButton")) {
        event.preventDefault();
        openSponsorTab();
        closeAdInterstitial();
        return;
      }

      if (target.closest("#interstitialAdLink")) {
        return;
      }

      openSponsorTab();
    });
  }

  // ==========================================
  // EXIT OFFER
  // ==========================================

  let exitIntentShown = false;
  let allowBrowserExit = false;
  let exitGuardArmed = false;

  function showExitAd() {
    if (exitIntentShown || document.hidden) return;

    exitIntentShown = true;
    location.assign(AD_URL);
  }

  function armExitHistoryGuard() {
    if (exitGuardArmed || allowBrowserExit) return;

    try {
      history.pushState(
        { vidoyExitGuard: true },
        "",
        location.href
      );

      exitGuardArmed = true;
    } catch (error) {
      console.warn("History API tidak tersedia:", error);
    }
  }

  // ==========================================
  // DETEKSI FACEBOOK / ANDROID
  // ==========================================

  function isFacebookInAppBrowser() {
    return /FBAN|FBAV|FB_IAB|FB4A|FBIOS|FBSS|FBID/i.test(
      navigator.userAgent || ""
    );
  }

  function isAndroidDevice() {
    return /Android/i.test(navigator.userAgent || "");
  }

  function currentPlayerUrl() {
    return location.href;
  }

  function prepareExternalBrowserLinks() {
    if (!openDefaultBrowserLink) return;

    const url = currentPlayerUrl();

    openDefaultBrowserLink.href = url;

    if (openChromeButton) {
      openChromeButton.hidden = !isAndroidDevice();
    }

    if (!isAndroidDevice() && browserGateMessage) {
      browserGateMessage.textContent =
        "Pemutar video mungkin tidak berjalan dengan baik di browser dalam aplikasi Facebook. Salin tautan ini, lalu buka Safari atau browser utama perangkat Anda.";
    }

    if (!isAndroidDevice() && browserGateStatus) {
      browserGateStatus.textContent =
        "Di iPhone/iPad: salin tautan, buka Safari, lalu tempelkan pada kolom alamat.";
    }
  }

  function openInChrome() {
    const url = currentPlayerUrl();
    const withoutProtocol = url.replace(/^https?:\/\//i, "");
    const fallback = encodeURIComponent(url);

    const intentUrl =
      `intent://${withoutProtocol}` +
      `#Intent;scheme=https;package=com.android.chrome;` +
      `S.browser_fallback_url=${fallback};end`;

    location.href = intentUrl;
  }

  async function copyPlayerUrl() {
    try {
      await navigator.clipboard.writeText(currentPlayerUrl());

      if (browserGateStatus) {
        browserGateStatus.textContent =
          "Tautan player berhasil disalin.";
      }
    } catch {
      if (browserGateStatus) {
        browserGateStatus.textContent =
          "Salin tautan secara manual: " + currentPlayerUrl();
      }
    }
  }

  if (openChromeButton) {
    openChromeButton.addEventListener("click", openInChrome);
  }

  if (copyBrowserUrlButton) {
    copyBrowserUrlButton.addEventListener("click", copyPlayerUrl);
  }

  // ==========================================
  // PESAN VIDEO
  // ==========================================

  function showVideoError(message) {
    if (messageText) {
      messageText.textContent = message;
    }

    if (videoMessage) {
      videoMessage.hidden = false;
    }

    if (controls) {
      controls.hidden = true;
    }

    if (centerPlay) {
      centerPlay.hidden = true;
    }
  }

  // ==========================================
  // AMBIL URL SUMBER DARI SUPABASE
  // ==========================================

  async function getSourceFromDatabase(videoId) {
    if (
      !window.VIDOY_DB ||
      typeof window.VIDOY_DB.getById !== "function"
    ) {
      throw new Error(
        "VIDOY_DB.getById tidak tersedia. Periksa supabase.js."
      );
    }

    const record = await window.VIDOY_DB.getById(videoId);

    if (!record || !record.source_url) {
      throw new Error(
        "ID video tidak ditemukan di database Supabase: " +
        videoId
      );
    }

    const sourceUrl = normalizeVideoUrl(record.source_url);

    if (!sourceUrl) {
      throw new Error(
        "URL sumber video di database tidak valid atau domain tidak didukung."
      );
    }

    return sourceUrl;
  }

  // ==========================================
  // MEMBUKA PLAYER
  // ==========================================

  let playerRequestNumber = 0;

  async function showPlayer() {
    const requestNumber = ++playerRequestNumber;

    homeView.hidden = true;
    playerView.hidden = false;

    if (videoMessage) videoMessage.hidden = true;
    if (controls) controls.hidden = false;
    if (centerPlay) centerPlay.hidden = false;

    interstitialShown = false;
    resumeAfterAd = false;
    sponsorOpenedOnPlay = false;
    videoFailureRedirected = false;

    if (adModal) adModal.hidden = true;

    document.body.classList.remove("ad-open");

    const params = new URLSearchParams(location.search);

    const directUrl = params.get("url");
    const videoId = params.get("v");

    let videoUrl = null;

    // Format lama berbasis URL langsung tetap dibaca.
    if (directUrl) {
      videoUrl = normalizeVideoUrl(directUrl);
    }

    // Format utama baru: ?v=ID
    if (!videoUrl && videoId) {
      if (!/^[A-Za-z0-9_-]{6,30}$/.test(videoId)) {
        showVideoError("ID video tidak valid.");
        return;
      }

      // Format lama Videy dengan parameter cdn.
      const oldCdn = params.get("cdn");

      if (oldCdn === "cdn" || oldCdn === "cdn2") {
        videoUrl =
          `https://${oldCdn}.videy.co/` +
          `${encodeURIComponent(videoId)}.mp4`;
      } else {
        // Link baru: cari URL sumber berdasarkan ID.
        try {
          diagnostic("Mencari video di Supabase", {
            videoId
          });

          const sourceUrl =
            await getSourceFromDatabase(videoId);

          if (requestNumber !== playerRequestNumber) return;

          videoUrl = sourceUrl;

        } catch (error) {
          if (requestNumber !== playerRequestNumber) return;

          console.error("[VIDOY PLAYER LOOKUP ERROR]", {
            videoId,
            error,
            message: error.message,
            page: location.href
          });

          showVideoError(
            "Video tidak ditemukan atau database tidak dapat diakses. " +
            error.message
          );

          return;
        }
      }
    }

    if (!videoUrl) {
      showVideoError(
        "Link video tidak valid atau sumber video tidak ditemukan."
      );

      diagnostic("URL player tidak valid", {
        query: location.search,
        directUrl,
        videoId
      });

      return;
    }

    if (requestNumber !== playerRequestNumber) return;

    const resolvedId = extractVideoId(videoUrl);

    video.dataset.videoUrl = videoUrl;
    video.dataset.videoId = resolvedId || "";
    video.dataset.fallbackUsed = "false";

    video.src = videoUrl;
    video.load();

    diagnostic("Player dimulai", {
      videoId: resolvedId,
      videoUrl
    });

    if (isFacebookInAppBrowser()) {
      video.pause();
      prepareExternalBrowserLinks();

      if (browserGate) {
        browserGate.hidden = false;
      }

      if (openChromeButton) {
        openChromeButton.focus();
      }
    } else if (browserGate) {
      browserGate.hidden = true;
    }

    armExitHistoryGuard();
  }

  // ==========================================
  // DETEKSI HALAMAN PLAYER
  // ==========================================

  const initialParams = new URLSearchParams(location.search);

  const hasPlayerParameter =
    initialParams.has("url") ||
    initialParams.has("v");

  if (hasPlayerParameter) {
    showPlayer();
  }

  window.addEventListener("popstate", () => {
    if (!hasPlayerParameter || allowBrowserExit) return;

    exitGuardArmed = false;
    showExitAd();
    armExitHistoryGuard();
  });

  document.addEventListener("mouseout", (event) => {
    if (
      !hasPlayerParameter ||
      exitIntentShown ||
      event.relatedTarget !== null ||
      event.clientY > 0
    ) {
      return;
    }

    if (
      window.matchMedia("(pointer: fine)").matches &&
      !document.hidden
    ) {
      showExitAd();
    }
  });

  if (dismissExitAdButton) {
    dismissExitAdButton.addEventListener("click", () => {
      allowBrowserExit = true;

      if (exitAdModal) {
        exitAdModal.hidden = true;
      }

      history.back();
    });
  }

  // ==========================================
  // GENERATOR SATUAN
  // ==========================================

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (formError) formError.textContent = "";
    if (copyStatus) copyStatus.textContent = "";

    const originalUrl = input.value.trim();
    const videoUrl = normalizeVideoUrl(originalUrl);

    if (!videoUrl) {
      if (formError) {
        formError.textContent =
          "Link tidak valid. Gunakan URL MP4 dari CDN yang didukung.";
      }

      if (resultBox) resultBox.hidden = true;

      diagnostic("Generator menolak URL", {
        originalUrl
      });

      return;
    }

    const id = extractVideoId(videoUrl);
    const customUrl = createPlayerUrl(videoUrl);

    if (!id || !customUrl) {
      if (formError) {
        formError.textContent =
          "ID video tidak valid atau nama file tidak sesuai.";
      }

      if (resultBox) resultBox.hidden = true;
      return;
    }

    saveGalleryVideos([id], [videoUrl]);

    resultUrl.value = customUrl;

    if (resultBox) resultBox.hidden = false;

    if (copyStatus) {
      copyStatus.textContent =
        "Link player berhasil dibuat. Penyimpanan Supabase sedang diproses.";
    }

    diagnostic("Generator berhasil", {
      id,
      videoUrl,
      customUrl
    });
  });

  // ==========================================
  // GENERATOR BULK MAKSIMAL 20 LINK
  // ==========================================

  if (bulkButton) {
    bulkButton.addEventListener("click", () => {
      const lines = bulkUrls.value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (bulkStatus) bulkStatus.textContent = "";
      if (bulkResul
