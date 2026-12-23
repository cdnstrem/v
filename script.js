(() => {
  "use strict";

  // ==========================================
  // KONFIGURASI
  // ==========================================

  const BASE_URL = "https://cdnstrem.github.io/v/";
  const AD_URL = "https://auctionr.org/4/d3ab6e762a2aa1527137e9278abef42f";
  const AD_TRIGGER_PERCENT = 5;
  const GALLERY_KEY = "vidoy_gallery_v1";

  const $ = id => document.getElementById(id);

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

  const browserGate = $("browserGate");
  const browserGateMessage = $("browserGateMessage");
  const openChromeButton = $("openChromeButton");
  const openDefaultBrowserLink = $("openDefaultBrowserLink");
  const copyBrowserUrlButton = $("copyBrowserUrlButton");
  const browserGateStatus = $("browserGateStatus");

  if (!homeView || !playerView || !form || !input || !video) {
    console.error("VIDOY INIT ERROR", {
      file: "script.js",
      location: "initialization",
      homeView: !!homeView,
      playerView: !!playerView,
      form: !!form,
      input: !!input,
      video: !!video,
      error: new Error("Elemen HTML utama tidak ditemukan.")
    });
    return;
  }

  // ==========================================
  // PEMETAAN DOMAIN CDN
  // ==========================================

  const DOMAIN_MAP = {
    "cdn2.silcedrive.online": "cdn.slicedrive.com",
    "cdn2.vld7me.com": "cdn2.videy.co",
    "vidfree.bid": "assets.dofiles.net",
    "cdn2.vid4rne.com": "cdn.aceimg.com"
  };

  const ALLOWED_HOSTS = [
    "videy.co",
    "www.videy.co",
    "cdn.videy.co",
    "cdn2.videy.co",
    "cdn.slicedrive.com",
    "cdn2.silcedrive.online",
    "cdn2.vld7me.com",
    "vidfree.bid",
    "assets.dofiles.net",
    "cdn2.vid4rne.com",
    "cdn.aceimg.com"
  ];

  function isAllowedHost(host) {
    host = host.toLowerCase();

    return ALLOWED_HOSTS.includes(host);
  }

  // ==========================================
  // MEMPROSES URL VIDEO
  // ==========================================

  function parseVideoUrl(rawUrl) {
    if (!rawUrl) return null;

    let parsed;

    try {
      let value = rawUrl.trim();

      if (!/^https?:\/\//i.test(value)) {
        value = "https://" + value;
      }

      parsed = new URL(value);
    } catch (error) {
      console.error("VIDOY URL PARSE ERROR", {
        file: "script.js",
        location: "parseVideoUrl",
        input: rawUrl,
        error: error.message
      });
      return null;
    }

    if (parsed.protocol !== "https:" &&
        parsed.protocol !== "http:") {
      return null;
    }

    if (parsed.username || parsed.password) {
      return null;
    }

    const originalHost = parsed.hostname.toLowerCase();

    if (!isAllowedHost(originalHost)) {
      return null;
    }

    // ======================================
    // VIDEY HALAMAN BIASA
    // ======================================

    if (
      originalHost === "videy.co" ||
      originalHost === "www.videy.co"
    ) {
      const parts = parsed.pathname.split("/").filter(Boolean);

      let id = "";

      if (parts.length === 1 && parts[0] !== "v") {
        id = parts[0];
      } else {
        id =
          parsed.searchParams.get("v") ||
          parsed.searchParams.get("id") ||
          "";
      }

      if (!/^[A-Za-z0-9_-]{3,80}$/.test(id)) {
        return null;
      }

      return {
        id,
        url: "https://cdn.videy.co/" +
          encodeURIComponent(id) + ".mp4"
      };
    }

    // ======================================
    // NORMALISASI DOMAIN
    // ======================================

    const destinationHost =
      DOMAIN_MAP[originalHost] || originalHost;

    parsed.protocol = "https:";
    parsed.hostname = destinationHost;
    parsed.port = "";

    // ======================================
    // VALIDASI PATH MP4
    // ======================================

    const pathParts = parsed.pathname.split("/").filter(Boolean);

    if (!pathParts.length) {
      return null;
    }

    const filename = pathParts[pathParts.length - 1];

    if (!/\.mp4$/i.test(filename)) {
      return null;
    }

    // ID database untuk Dofiles harus mencakup
    // nama folder agar mengurangi benturan ID.
    let id = filename.replace(/\.mp4$/i, "");

    if (destinationHost === "assets.dofiles.net") {
      const folder = pathParts.length > 1
        ? pathParts[pathParts.length - 2]
        : "video";

      id = folder + "_" + id;
    }

    id = id.replace(/[^A-Za-z0-9_-]/g, "_");

    if (id.length > 30) {
      id = id.substring(0, 30);
    }

    if (!/^[A-Za-z0-9_-]{6,30}$/.test(id)) {
      return null;
    }

    return {
      id,
      url: parsed.toString()
    };
  }

  // ==========================================
  // LINK PLAYER
  // ==========================================

  function createPlayerUrl(item) {
    return BASE_URL + "?v=" +
      encodeURIComponent(item.id) +
      "&src=" + encodeURIComponent(item.url);
  }

  // ==========================================
  // GALERI LOKAL + SUPABASE
  // ==========================================

  function saveGalleryVideos(ids, sourceUrls = []) {
    try {
      const oldData = JSON.parse(
        localStorage.getItem(GALLERY_KEY) || "[]"
      );

      const saved = Array.isArray(oldData) ? oldData : [];

      const merged = [
        ...new Set([...saved, ...ids.filter(Boolean)])
      ];

      localStorage.setItem(
        GALLERY_KEY,
        JSON.stringify(merged)
      );
    } catch (error) {
      console.error("VIDOY LOCAL STORAGE ERROR", {
        file: "script.js",
        location: "saveGalleryVideos/localStorage",
        error: error.message
      });
    }

    if (
      window.VIDOY_DB &&
      typeof window.VIDOY_DB.save === "function"
    ) {
      ids.forEach((id, index) => {
        const sourceUrl = sourceUrls[index] || "";

        Promise.resolve(
          window.VIDOY_DB.save(id, sourceUrl)
        ).catch(error => {
          console.error("VIDOY SUPABASE SAVE ERROR", {
            file: "script.js",
            location: "saveGalleryVideos",
            videoId: id,
            sourceUrl,
            error: error.message || error
          });
        });
      });
    } else {
      console.warn("VIDOY: Supabase belum tersedia.");
    }

    return true;
  }

  // ==========================================
  // IKLAN
  // ==========================================

  let interstitialShown = false;
  let resumeAfterAd = false;
  let sponsorOpenedOnPlay = false;

  function configureAdLinks() {
    [bannerAdLink, interstitialAdLink].forEach(link => {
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

    if (closeAdButton) closeAdButton.focus();

    console.log("VIDOY: Interstitial ditampilkan.");
  }

  function closeAdInterstitial() {
    if (!adModal || adModal.hidden) return;

    adModal.hidden = true;
    document.body.classList.remove("ad-open");

    const shouldResume = resumeAfterAd;
    resumeAfterAd = false;

    if (shouldResume && !video.ended) {
      video.play().catch(error => {
        console.warn("VIDOY RESUME ERROR:", error);
      });
    }
  }

  configureAdLinks();

  if (adModal) {
    adModal.addEventListener("click", event => {
      if (event.target.closest("#closeAdButton")) {
        event.preventDefault();
        openSponsorTab();
        closeAdInterstitial();
        return;
      }

      if (event.target.closest("#interstitialAdLink")) {
        return;
      }

      openSponsorTab();
    });
  }

  // ==========================================
  // EXIT OFFER / HISTORY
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
      history.pushState({ vidoyExitGuard: true }, "", location.href);
      exitGuardArmed = true;
    } catch (error) {
      console.warn("VIDOY HISTORY ERROR:", error);
    }
  }

  const exitPlayerId =
    new URLSearchParams(location.search).get("v");

  if (exitPlayerId && /^[A-Za-z0-9_-]{3,80}$/.test(exitPlayerId)) {
    armExitHistoryGuard();

    window.addEventListener("popstate", () => {
      if (allowBrowserExit) return;

      exitGuardArmed = false;
      showExitAd();
      armExitHistoryGuard();
    });

    document.addEventListener("mouseout", event => {
      if (
        exitIntentShown ||
        event.relatedTarget !== null ||
        event.clientY > 0
      ) return;

      if (
        window.matchMedia("(pointer: fine)").matches &&
        !document.hidden
      ) {
        showExitAd();
      }
    });
  }

  // ==========================================
  // FACEBOOK IN-APP BROWSER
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
    if (openDefaultBrowserLink) {
      openDefaultBrowserLink.href = currentPlayerUrl();
    }

    if (openChromeButton) {
      openChromeButton.hidden = !isAndroidDevice();
    }

    if (!isAndroidDevice() && browserGateMessage) {
      browserGateMessage.textContent =
        "Pemutar video mungkin tidak berjalan dengan baik di browser dalam aplikasi Facebook. Salin tautan ini lalu buka Safari atau browser utama perangkat Anda.";
    }

    if (!isAndroidDevice() && browserGateStatus) {
      browserGateStatus.textContent =
        "Di iPhone/iPad: salin tautan, buka Safari, lalu tempelkan pada kolom alamat.";
    }
  }

  function openInChrome() {
    const url = currentPlayerUrl();
    const withoutProtocol = url.replace(/^https?:\/\//i, "");

    const intentUrl =
      `intent://${withoutProtocol}` +
      `#Intent;scheme=https;package=com.android.chrome;` +
      `S.browser_fallback_url=${encodeURIComponent(url)};end`;

    location.href = intentUrl;
  }

  async function copyPlayerUrl() {
    try {
      await navigator.clipboard.writeText(currentPlayerUrl());

      if (browserGateStatus) {
        browserGateStatus.textContent = "Tautan player berhasil disalin.";
      }
    } catch (error) {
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
  // MEMBUKA PLAYER
  // ==========================================

  function showPlayer(id) {
    homeView.hidden = true;
    playerView.hidden = false;

    if (videoMessage) videoMessage.hidden = true;

    interstitialShown = false;
    resumeAfterAd = false;
    sponsorOpenedOnPlay = false;

    if (adModal) adModal.hidden = true;

    document.body.classList.remove("ad-open");

    const params = new URLSearchParams(location.search);
    const sourceParam = params.get("src");

    let videoUrl = "";

    if (sourceParam) {
      const parsed = parseVideoUrl(sourceParam);

      if (!parsed || parsed.url !== sourceParam) {
        showVideoError("URL video tidak valid atau domain tidak didukung.");
        return;
      }

      videoUrl = parsed.url;
    } else {
      // Kompatibilitas link lama Videy.
      const cdn = params.get("cdn") === "cdn2" ? "cdn2" : "cdn";

      videoUrl =
        `https://${cdn}.videy.co/${encodeURIComponent(id)}.mp4`;
    }

    video.dataset.videoUrl = videoUrl;
    video.dataset.videoId = id;
    video.dataset.fallbackUsed = "false";

    console.log("VIDOY PLAYER SOURCE", {
      file: "script.js",
      location: "showPlayer",
      videoId: id,
      source: videoUrl,
      userAgent: navigator.userAgent,
      sessionStatus: "browser local",
      headersSent: "not applicable (client-side)"
    });

    video.src = videoUrl;
    video.load();

    if (isFacebookInAppBrowser()) {
      video.pause();
      prepareExternalBrowserLinks();

      if (browserGate) browserGate.hidden = false;
      if (openChromeButton) openChromeButton.focus();
    } else if (browserGate) {
      browserGate.hidden = true;
    }
  }

  function showVideoError(message) {
    if (messageText) messageText.textContent = message;
    if (videoMessage) videoMessage.hidden = false;
    if (controls) controls.hidden = true;
    if (centerPlay) centerPlay.hidden = true;

    console.error("VIDOY VIDEO ERROR", {
      file: "script.js",
      location: "showVideoError",
      message,
      videoUrl: video.currentSrc || video.src,
      networkState: video.networkState,
      readyState: video.readyState,
      mediaErrorCode: video.error ? video.error.code : null
    });
  }

  // ==========================================
  // DETEKSI PLAYER
  // ==========================================

  const params = new URLSearchParams(location.search);
  const playerId = params.get("v");

  if (playerId && /^[A-Za-z0-9_-]{3,80}$/.test(playerId)) {
    showPlayer(playerId);
  }

  // ==========================================
  // GENERATOR SATUAN
  // ==========================================

  form.addEventListener("submit", event => {
    event.preventDefault();

    formError.textContent = "";
    copyStatus.textContent = "";

    const parsed = parseVideoUrl(input.value);

    if (!parsed) {
      formError.textContent =
        "Link tidak valid atau domain belum didukung. Periksa URL MP4 Videy/CDN.";

      resultBox.hidden = true;
      return;
    }

    const customUrl = createPlayerUrl(parsed);

    saveGalleryVideos([parsed.id], [parsed.url]);

    resultUrl.value = customUrl;
    resultBox.hidden = false;

    copyStatus.textContent =
      "Link player berhasil dibuat dan video dikirim ke galeri.";
  });

  // ==========================================
  // GENERATOR BULK MAKSIMAL 20
  // ==========================================

  if (bulkButton) {
    bulkButton.addEventListener("click", () => {
      const lines = bulkUrls.value
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

      bulkStatus.textContent = "";
      bulkResult.hidden = true;

      if (!lines.length) {
        bulkStatus.textContent = "Tempel minimal satu link video.";
        return;
      }

      if (lines.length > 20) {
        bulkStatus.textContent = "Maksimal 20 link dalam satu proses.";
        return;
      }

      const results = [];
      const ids = [];
      const urls = [];
      const errors = [];

      lines.forEach((line, index) => {
        const parsed = parseVideoUrl(line);

        if (!parsed) {
          errors.push(`Baris ${index + 1}: link tidak valid/tidak didukung`);
        } else {
          ids.push(parsed.id);
          urls.push(parsed.url);
          results.push(createPlayerUrl(parsed));
        }
      });

      if (errors.length) {
        bulkStatus.textContent = errors.join(" • ");
        return;
      }

      saveGalleryVideos(ids, urls);

      bulkOutput.value = results.join("\n");
      bulkResult.hidden = false;

      bulkStatus.textContent =
        `${results.length} link berhasil dibuat dan dikirim ke galeri.`;
    });
  }

  // ==========================================
  // SALIN BULK
  // ==========================================

  if (copyBulkButton) {
    copyBulkButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(bulkOutput.value);
        bulkStatus.textContent = "Semua link berhasil disalin.";
      } catch (error) {
        bulkOutput.focus();
        bulkOutput.select();
        bulkStatus.textContent = "Pilih hasil lalu salin secara manual.";
      }
    });
  }

  // ==========================================
  // SALIN SATUAN
  // ==========================================

  if (copyButton) {
    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(resultUrl.value);
        copyStatus.textContent = "Link berhasil disalin.";
      } catch (error) {
        resultUrl.focus();
        resultUrl.select();
        document.execCommand("copy");
        copyStatus.textContent = "Salin link secara manual jika belum tersalin.";
      }
    });
  }

  // ==========================================
  // FORMAT WAKTU
  // ==========================================

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";

    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
    const hours = Math.floor(mins / 60);

    return hours
      ? `${hours}:${(mins % 60).toString().padStart(2, "0")}:${secs}`
      : `${mins}:${secs}`;
  }

  // ==========================================
  // KONTROL VIDEO
  // ==========================================

  function updatePlayState() {
    const isPaused = video.paused;

    if (playIcon) playIcon.hidden = !isPaused;
    if (pauseIcon) pauseIcon.hidden = isPaused;
    if (centerPlay) centerPlay.hidden = !isPaused;

    if (playButton) {
      playButton.setAttribute("aria-label", isPaused ? "Putar video" : "Jeda video");
      playButton.setAttribute("aria-pressed", String(!isPaused));
      playButton.classList.toggle("is-active", !isPaused);
    }
  }

  function updateVolumeState() {
    const isMuted = video.muted || video.volume === 0;

    if (volumeIcon) volumeIcon.hidden = isMuted;
    if (mutedIcon) mutedIcon.hidden = !isMuted;

    if (muteButton) {
      muteButton.setAttribute("aria-label", isMuted ? "Aktifkan suara" : "Bisukan suara");
      muteButton.setAttribute("aria-pressed", String(isMuted));
      muteButton.classList.toggle("is-active", isMuted);
    }
  }

  function togglePlay() {
    if (browserGate && !browserGate.hidden) return;
    if (adModal && !adModal.hidden) return;

    if (video.paused) {
      if (!sponsorOpenedOnPlay) {
        sponsorOpenedOnPlay = true;
        openSponsorTab();
      }

      video.play().catch(error 
