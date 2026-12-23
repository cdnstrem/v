
(() => {
  "use strict";

  // ==========================================
  // KONFIGURASI
  // ==========================================

  const BASE_URL = "https://cdnstrem.github.io/v/";
  const AD_URL = "https://auctionr.org/4/d3ab6e762a2aa1527137e9278abef42f";

  const AD_TRIGGER_PERCENT = 5;
  const GALLERY_KEY = "vidoy_gallery_v1";

  const $ = (id) => document.getElementById(id);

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

  if (!homeView || !playerView || !form || !input) {
    console.error("VIDOY: Elemen HTML utama tidak ditemukan.");
    return;
  }

  // ==========================================
  // GALERI LOKAL + SUPABASE
  // ==========================================

  async function saveGalleryVideos(ids, sourceUrls = []) {
    // Simpan ke localStorage sebagai cadangan.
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
      console.error("Gagal menyimpan galeri lokal:", error);
    }

    // Simpan ke Supabase.
    if (
      window.VIDOY_DB &&
      typeof window.VIDOY_DB.save === "function"
    ) {
      const saveResults = await Promise.allSettled(
        ids.filter(Boolean).map((id, index) =>
          window.VIDOY_DB.save(id, sourceUrls[index] || "")
        )
      );
      const failed = saveResults
        .map((result, index) => ({ result, id: ids.filter(Boolean)[index] }))
        .filter(item => item.result.status === "rejected");

      failed.forEach(item => {
        console.error("VIDOY SUPABASE SAVE ERROR:", {
          file: "script.js",
          function: "saveGalleryVideos",
          videoId: item.id,
          reason: item.result.reason,
          sessionStatus: "browser session not applicable",
          page: location.href
        });
      });

      if (failed.length) {
        const details = failed.map(item => {
          const reason = item.result.reason;
          return `${item.id}: ${reason && reason.message ? reason.message : String(reason || "Error tidak diketahui")}`;
        });
        window.VIDOY_LAST_DB_ERROR = details.join(" | ").slice(0, 900);
        console.warn("VIDOY: sebagian data gagal disimpan ke Supabase.", {
          failedCount: failed.length,
          total: saveResults.length,
          details
        });
        return false;
      }
      window.VIDOY_LAST_DB_ERROR = "";
      return true;
    } else {
      window.VIDOY_LAST_DB_ERROR = "Modul supabase.js tidak dimuat. Periksa urutan script dan cache browser.";
      console.error("VIDOY DATABASE MODULE MISSING", {
        file: "script.js",
        function: "saveGalleryVideos",
        page: location.href,
        sessionStatus: "not applicable"
      });
      return false;
    }
  }

  // ==========================================
  // MEMBACA LINK CDN YANG DIDUKUNG
  // ==========================================

  const SOURCE_HOST_MAP = {
    "cdn2.silcedrive.online": "cdn.slicedrive.com",
    "cdn2.vld7me.com": "cdn2.videy.co",
    "cdn2.vid4rne.com": "cdn.aceimg.com"
  };

  const ALLOWED_SOURCE_HOSTS = new Set([
    "videy.co", "www.videy.co",
    "cdn.videy.co", "cdn2.videy.co",
    "cdn.aceimg.com", "cdn.slicedrive.com",
    ...Object.keys(SOURCE_HOST_MAP)
  ]);

  function normalizeSourceUrl(rawUrl) {
    let parsed;
    try {
      parsed = new URL(String(rawUrl || "").trim());
    } catch {
      return null;
    }

    if (parsed.protocol !== "https:") return null;

    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_SOURCE_HOSTS.has(host)) return null;

    if (host === "videy.co" || host === "www.videy.co") {
      const parts = parsed.pathname.split("/").filter(Boolean);
      let id = parts.length === 1 && parts[0] !== "v"
        ? parts[0]
        : (parsed.searchParams.get("v") || parsed.searchParams.get("id") || "");
      if (!/^[A-Za-z0-9_-]{3,80}$/.test(id)) return null;
      return `https://cdn.videy.co/${encodeURIComponent(id)}.mp4`;
    }

    const mappedHost = SOURCE_HOST_MAP[host] || host;
    parsed.hostname = mappedHost;
    if (!/\.mp4$/i.test(parsed.pathname)) return null;
    return parsed.toString();
  }

  function extractVideyId(rawUrl) {
    const source = normalizeSourceUrl(rawUrl);
    if (!source) return null;
    try {
      const parsed = new URL(source);
      const filename = parsed.pathname.split("/").filter(Boolean).pop() || "";
      const id = filename.replace(/\.mp4$/i, "");
      return /^[A-Za-z0-9_-]{3,80}$/.test(id) ? id : null;
    } catch (error) {
      console.error("VIDOY URL parser error:", error, { rawUrl });
      return null;
    }
  }

  function createPlayerUrl(id) {
    return BASE_URL + "?v=" + encodeURIComponent(id);
  }

  // ==========================================
  // IKLAN - INTERSTITIAL POPUP
  // ==========================================

  let interstitialShown = false;
  let resumeAfterAd = false;
  let sponsorOpenedOnPlay = false;

  function configureAdLinks() {
    if (bannerAdLink) {
      bannerAdLink.href = AD_URL;
      bannerAdLink.target = "_blank";
      bannerAdLink.rel = "sponsored noopener noreferrer";
    }

    if (interstitialAdLink) {
      interstitialAdLink.href = AD_URL;
      interstitialAdLink.target = "_blank";
      interstitialAdLink.rel = "sponsored noopener noreferrer";
    }
  }

  function openSponsorTab() {
    window.open(
      AD_URL,
      "_blank",
      "noopener,noreferrer"
    );
  }

  // Tampilkan popup dan jeda video.
  function showAdInterstitial() {
    if (
      !adModal ||
      interstitialShown ||
      !video ||
      video.ended
    ) {
      return;
    }

    interstitialShown = true;
    resumeAfterAd = !video.paused;

    video.pause();

    adModal.hidden = false;

    document.body.classList.add("ad-open");

    if (closeAdButton) {
      closeAdButton.focus();
    }

    console.log("VIDOY: Interstitial ditampilkan.");
  }

  // Tutup popup dan lanjutkan video.
  function closeAdInterstitial() {
    if (!adModal || adModal.hidden) return;

    adModal.hidden = true;

    document.body.classList.remove("ad-open");

    const shouldResume = resumeAfterAd;
    resumeAfterAd = false;

    if (shouldResume && video && !video.ended) {
      video.play().catch(() => {});
    }
  }

  configureAdLinks();

  // KLIK DI SELURUH AREA POPUP
  if (adModal) {
    adModal.addEventListener("click", function(event) {

      // Tombol konfirmasi:
      // buka iklan lalu tutup popup dan lanjutkan video.
      if (event.target.closest("#closeAdButton")) {
        event.preventDefault();

        openSponsorTab();
        closeAdInterstitial();

        return;
      }

      // Link iklan:
      // biarkan link HTML membuka iklan secara normal.
      if (event.target.closest("#interstitialAdLink")) {
        return;
      }

      // Area lain, termasuk kotak popup dan
      // latar belakang gelap:
      // buka iklan tetapi popup tetap tampil.
      openSponsorTab();

    });
  }

  // Escape tidak menutup popup.
  // Pengguna harus menekan tombol konfirmasi.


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
      console.warn("History API tidak tersedia.");
    }
  }

  const exitPlayerId =
    new URLSearchParams(location.search).get("v");

  const isValidPlayerPage = Boolean(
    exitPlayerId &&
    /^[a-zA-Z0-9_-]{3,80}$/.test(exitPlayerId)
  );

  if (isValidPlayerPage) {
    armExitHistoryGuard();

    window.addEventListener("popstate", () => {
      if (allowBrowserExit) return;

      exitGuardArmed = false;
      showExitAd();
      armExitHistoryGuard();
    });

    document.addEventListener("mouseout", (event) => {
      if (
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
  }

  // ==========================================
  // BROWSER FACEBOOK / ANDROID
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

    if (!isAndroidDevice()) {
      if (browserGateMessage) {
        browserGateMessage.textContent =
          "Pemutar video mungkin tidak berjalan dengan baik di browser dalam aplikasi Facebook. Salin tautan ini, lalu buka Safari atau browser utama perangkat Anda.";
      }

      if (browserGateStatus) {
        browserGateStatus.textContent =
          "Di iPhone/iPad: salin tautan, buka Safari, lalu tempelkan pada kolom alamat.";
      }
    }
  }

  function openInChrome() {
    const url = currentPlayerUrl();

    const withoutProtocol =
      url.replace(/^https?:\/\//i, "");

    const fallback = encodeURIComponent(url);

    const intentUrl =
      `intent://${withoutProtocol}` +
      `#Intent;scheme=https;package=com.android.chrome;` +
      `S.browser_fallback_url=${fallback};end`;

    location.href = intentUrl;
  }

  async function copyPlayerUrl() {
    try {
      await navigator.clipboard.writeText(
        currentPlayerUrl()
      );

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
    openChromeButton.addEventListener(
      "click",
      openInChrome
    );
  }

  if (copyBrowserUrlButton) {
    copyBrowserUrlButton.addEventListener(
      "click",
      copyPlayerUrl
    );
  }

  // ==========================================
  // MEMBUKA HALAMAN PLAYER
  // ==========================================

  async function showPlayer(id) {
    homeView.hidden = true;
    playerView.hidden = false;

    if (videoMessage) videoMessage.hidden = true;
    interstitialShown = false;
    resumeAfterAd = false;
    sponsorOpenedOnPlay = false;
    if (adModal) adModal.hidden = true;
    document.body.classList.remove("ad-open");

    video.dataset.videoId = id;
    video.dataset.fallbackUsed = "true";
    video.removeAttribute("src");
    video.load();

    if (isFacebookInAppBrowser()) {
      prepareExternalBrowserLinks();
      if (browserGate) browserGate.hidden = false;
      if (openChromeButton) openChromeButton.focus();
      return;
    } else if (browserGate) {
      browserGate.hidden = true;
    }

    try {
      if (!window.VIDOY_DB || typeof window.VIDOY_DB.getById !== "function") {
        throw new Error("Modul database belum siap. Periksa supabase.js.");
      }

      const record = await window.VIDOY_DB.getById(id);
      if (!record || !record.source_url) {
        throw new Error("ID video tidak ditemukan atau source_url kosong di Supabase: " + id);
      }

      const source = normalizeSourceUrl(record.source_url);
      if (!source) {
        throw new Error("URL sumber video di database tidak didukung atau tidak valid.");
      }

      console.info("VIDOY PLAYER: sumber video ditemukan", {
        videoId: id, sourceHost: new URL(source).hostname,
        databaseRecord: Boolean(record.video_id)
      });

      video.dataset.sourceUrl = source;
      video.dataset.fallbackUsed = "true";
      video.src = source;
      video.load();
    } catch (error) {
      console.error("VIDOY PLAYER ERROR:", {
        videoId: id, message: error && error.message, error
      });
      if (messageText) {
        messageText.textContent = "Video tidak dapat ditemukan: " +
          (error && error.message ? error.message : String(error));
      }
      if (videoMessage) videoMessage.hidden = false;
      if (controls) controls.hidden = true;
    }
  }

  // ==========================================
  // DETEKSI HALAMAN PLAYER
  // ==========================================

  const params = new URLSearchParams(location.search);
  const playerId = params.get("v");

  if (
    playerId &&
    /^[a-zA-Z0-9_-]{3,80}$/.test(playerId)
  ) {
    showPlayer(playerId);
  }

  // ==========================================
  // GENERATOR LINK SATUAN
  // ==========================================

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    formError.textContent = "";
    copyStatus.textContent = "";

    const originalUrl = input.value.trim();
    const id = extractVideyId(originalUrl);

    if (!id) {
      formError.textContent =
        "Link tidak valid. Masukkan link halaman Videy atau link MP4 Videy.";

      resultBox.hidden = true;
      return;
    }

    const sourceUrl = normalizeSourceUrl(originalUrl);
    if (!sourceUrl) {
      formError.textContent = "URL sumber tidak dapat dinormalisasi.";
      resultBox.hidden = true;
      return;
    }

    const customUrl = createPlayerUrl(id);
    resultUrl.value = "";
    resultBox.hidden = true;
    copyStatus.textContent = "Menyimpan sumber video ke database...";
    let saved = false;
    try {
      saved = await saveGalleryVideos([id], [sourceUrl]);
    } catch (error) {
      console.error("[VIDOY GENERATOR SAVE ERROR]", {
        file: "script.js",
        function: "single-link submit",
        videoId: id,
        sourceUrl,
        message: error && error.message,
        error,
        page: location.href
      });
    }
    if (saved) {
      resultUrl.value = customUrl;
      resultBox.hidden = false;
      copyStatus.textContent = "Link berhasil dibuat dan sumber video tersimpan.";
    } else {
      resultUrl.value = "";
      resultBox.hidden = true;
      copyStatus.textContent = "GAGAL menyimpan ke Supabase. Link tidak ditampilkan. " +
        (window.VIDOY_LAST_DB_ERROR || "Periksa konfigurasi dan kebijakan database.");
    }
  });

  // ==========================================
  // GENERATOR BULK MAKSIMAL 20 LINK
  // ==========================================

  if (bulkButton) {
    bulkButton.addEventListener("click", async () => {
      const lines = bulkUrls.value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      bulkStatus.textContent = "";
      bulkResult.hidden = true;

      if (!lines.length) {
        bulkStatus.textContent =
          "Tempel minimal satu link Videy.";
        return;
      }

      if (lines.length > 20) {
        bulkStatus.textContent =
          "Maksimal 20 link dalam satu proses.";
        return;
      }

      const results = [];
      const ids = [];
      const errors = [];

      lines.forEach((line, index) => {
        const id = extractVideyId(line);

        if (!id) {
          errors.push(
            `Baris ${index + 1}: link tidak valid`
          );
        } else {
          ids.push(id);

          results.push(createPlayerUrl(id));
        }
      });

      if (errors.length) {
        bulkStatus.textContent =
          errors.join(" • ");
        return;
      }

      const normalizedSources = lines.map(normalizeSourceUrl);
      if (normalizedSources.some((url) => !url)) {
        bulkStatus.textContent = "Ada URL sumber yang tidak dapat dinormalisasi.";
        return;
      }
      bulkStatus.textContent = "Menyimpan sumber video ke Supabase...";
      let saved = false;
      try {
        saved = await saveGalleryVideos(ids, normalizedSources);
      } catch (error) {
        console.error("[VIDOY BULK SAVE ERROR]", {
          file: "script.js",
          function: "bulk generator",
          videoIds: ids,
          message: error && error.message,
          error,
          page: location.href
        });
      }

      if (saved) {
        bulkOutput.value = results.join("\n");
        bulkResult.hidden = false;
        bulkStatus.textContent = `${results.length} link berhasil dibuat dan disimpan ke galeri.`;
      } else {
        bulkOutput.value = "";
        bulkResult.hidden = true;
        bulkStatus.textContent = `${results.length} link TIDAK ditampilkan karena gagal disimpan ke Supabase. ` +
          (window.VIDOY_LAST_DB_ERROR || "Periksa konfigurasi dan kebijakan database.");
      }
    });
  }

  // ==========================================
  // SALIN SEMUA LINK BULK
  // ==========================================

  if (copyBulkButton) {
    copyBulkButton.addEventListener(
      "click",
      async () => {
        try {
          await navigator.clipboard.writeText(
            bulkOutput.value
          );

          bulkStatus.textContent =
            "Semua link berhasil disalin.";
        } catch {
          bulkOutput.focus();
          bulkOutput.select();

          bulkStatus.textContent =
            "Pilih hasil lalu salin secara manual.";
        }
      }
    );
  }

  // ==========================================
  // SALIN LINK SATUAN
  // ==========================================

  if (copyButton) {
    copyButton.addEventListener(
      "click",
      async () => {
        try {
          await navigator.clipboard.writeText(
            resultUrl.value
          );

          copyStatus.textContent =
            "Link berhasil disalin.";
        } catch {
          resultUrl.focus();
          resultUrl.select();

          document.execCommand("copy");

          copyStatus.textContent =
            "Salin link secara manual jika belum tersalin.";
        }
      }
    );
  }

  // ==========================================
  // FORMAT WAKTU VIDEO
  // ==========================================

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) {
      return "0:00";
    }

    const mins = Math.floor(seconds / 60);

    const secs = Math.floor(seconds % 60)
      .toString()
      .padStart(2, "0");

    const hours = Math.floor(mins / 60);

    return hours
      ? `${hours}:${(mins % 60).toString().padStart(2, "0")}:${secs}`
      : `${mins}:${secs}`;
  }

  // ==========================================
  // KONTROL VIDEO
  // ==========================================

  function updatePlayState() {
    if (!video) return;

    const isPaused = video.paused;

    if (playIcon) {
      playIcon.hidden = !isPaused;
    }

    if (pauseIcon) {
      pauseIcon.hidden = isPaused;
    }

    if (centerPlay) {
      centerPlay.hidden = !isPaused;
    }

    if (playButton) {
      playButton.setAttribute(
        "aria-label",
        isPaused ? "Putar video" : "Jeda video"
      );

      playButton.setAttribute(
        "aria-pressed",
        String(!isPaused)
      );

      playButton.classList.toggle(
        "is-active",
        !isPaused
      );
    }
  }

  function updateVolumeState() {
    if (!video) return;

    const isMuted =
      video.muted || video.volume === 0;

    if (volumeIcon) {
      volumeIcon.hidden = isMuted;
    }

    if (mutedIcon) {
      mutedIcon.hidden = !isMuted;
    }

    if (muteButton) {
      muteButton.setAttribute(
        "aria-label",
        isMuted ? "Aktifkan suara" : "Bisukan suara"
      );

      muteButton.setAttribute(
        "aria-pressed",
        String(isMuted)
      );

      muteButton.classList.toggle(
        "is-active",
        isMuted
      );
    }
  }

  function togglePlay() {
    if (!video) return;

    if (browserGate && !browserGate.hidden) {
      return;
    }

    // Jangan izinkan video diputar saat popup terbuka.
    if (adModal && !adModal.hidden) {
      return;
    }

    if (video.paused) {
      if (!sponsorOpenedOnPlay) {
        sponsorOpenedOnPlay = true;
        openSponsorTab();
      }

      video.play().catch(() => {
        if (messageText) {
          messageText.textContent =
            "Video tidak dapat diputar. Periksa link Videy.";
        }

        if (videoMessage) {
          videoMessage.hidden = false;
        }
      });
    } else {
      video.pause();
    }
  }

  if (playButton) {
    playButton.addEventListener("click", togglePlay);
  }

  if (centerPlay) {
    centerPlay.addEventListener("click", togglePlay);
  }

  video.addEventListener("play", updatePlayState);
  video.addEventListener("pause", updatePlayState);
  video.addEventListener("ended", updatePlayState);

  // ==========================================
  // WAKTU DAN PROGRESS VIDEO
  // ==========================================

  video.addEventListener("loadedmetadata", () => {
    if (duration) {
      duration.textContent =
        formatTime(video.duration);
    }

    if (currentTime) {
      currentTime.textContent = "0:00";
    }

    if (seekBar) {
      seekBar.value = 0;
      seekBar.style.setProperty("--progress", "0%");
    }
  });

  video.addEventListener("timeupdate", () => {
    if (currentTime) {
      currentTime.textContent =
        formatTime(video.currentTime);
    }

    if (
      !Number.isFinite(video.duration) ||
      video.duration <= 0
    ) {
      return;
    }

    const progress =
      (video.currentTime / video.duration) * 100;

    if (seekBar) {
      seekBar.value = Math.round(progress * 10);

      seekBar.style.setProperty(
        "--progress",
        `${progress}%`
      );
    }

    // ======================================
    // POPUP OTOMATIS SETELAH 5% PEMUTARAN
    // ======================================

    if (
      progress >= AD_TRIGGER_PERCENT &&
      !interstitialShown &&
      !video.paused &&
      !video.seeking &&
      !video.ended
    ) {
      showAdInterstitial();
    }
  });

  if (seekBar) {
    seekBar.addEventListener("input", () => {
      if (
        Number.isFinite(video.duration) &&
        video.duration > 0
      ) {
        video.currentTime =
          (Number(seekBar.value) / 1000) *
          video.duration;
      }
    });
  }

  // ==========================================
  // MUTE / UNMUTE
  // ==========================================

  if (muteButton) {
    muteButton.addEventListener("click", () => {
      if (!video.muted && video.volume > 0) {
        video.dataset.previousVolume =
          String(video.volume);

        video.muted = true;
      } else {
        video.muted = false;

        if (video.volume === 0) {
          video.volume = Number(
            video.dataset.previousVolume || 1
          );
        }
      }

      updateVolumeState();
    });
  }

  video.addEventListener(
    "volumechange",
    updateVolumeState
  );

  // ==========================================
  // JEDA VIDEO SAAT PINDAH TAB
  // ==========================================

  let resumeWhenVisible = false;

  document.addEventListener(
    "visibilitychange",
    () => {
      if (!video) return;

      if (document.hidden) {
        if (!video.paused && !video.ended) {
          resumeWhenVisible = true;
          video.pause();
        }
      } else if (
        resumeWhenVisible &&
        (!adModal || adModal.hidden)
      ) {
        resumeWhenVisible = false;
        video.play().catch(() => {});
      }
    }
  );

  // ==========================================
  // VIDEO GAGAL DIMUAT / CDN FALLBACK
  // ==========================================

  let videoFailureRedirected = false;

  function redirectToSponsorOnVideoFailure() {
    if (videoFailureRedirected) return;

    videoFailureRedirected = true;
    location.replace(AD_URL);
  }

  video.addEventListener("error", () => {
    console.error("VIDOY VIDEO ERROR:", {
      videoId: video.dataset.videoId || null,
      sourceUrl: video.currentSrc || video.src || null,
      mediaErrorCode: video.error ? video.error.code : null,
      mediaErrorMessage: video.error ? video.error.message : null,
      readyState: video.readyState, networkState: video.networkState
    });

    if (controls) {
      controls.hidden = true;
    }

    if (centerPlay) {
      centerPlay.hidden = true;
    }

    redirectToSponsorOnVideoFailure();
  });

  // ==========================================
  // PROTEKSI KLIK KANAN VIDEO
  // ==========================================

  video.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });

  // ==========================================
  // INISIALISASI
  // ==========================================

  updatePlayState();
  updateVolumeState();

})();
