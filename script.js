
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

  function saveGalleryVideos(ids, sourceUrls = []) {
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
      ids.filter(Boolean).forEach((id, index) => {
        const sourceUrl = sourceUrls[index] || "";

        Promise.resolve(
          window.VIDOY_DB.save(id, sourceUrl)
        ).then((result) => {
          if (result && result.error) {
            throw result.error;
          }
        }).catch((error) => {
          console.error(
            "Gagal menyimpan video ke Supabase:",
            id,
            error
          );
        });
      });
    } else {
      console.warn(
        "Supabase belum tersedia. Periksa urutan script pada index.html."
      );
    }

    return true;
  }

  // ==========================================
  // MEMBACA LINK VIDEY
  // ==========================================

  function extractVideyId(rawUrl) {
    if (!rawUrl) return null;

    let parsed;

    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return null;
    }

    if (parsed.protocol !== "https:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();

    const allowedHosts = [
      "videy.co",
      "www.videy.co",
      "cdn.videy.co",
      "cdn2.videy.co"
    ];

    if (!allowedHosts.includes(host)) {
      return null;
    }

    let id = "";

    if (host === "videy.co" || host === "www.videy.co") {
      const path = parsed.pathname
        .split("/")
        .filter(Boolean);

      if (path.length === 1 && path[0] !== "v") {
        id = path[0];
      } else if (path.length === 1 && path[0] === "v") {
        id =
          parsed.searchParams.get("v") ||
          parsed.searchParams.get("id") ||
          "";
      } else {
        return null;
      }
    } else {
      const filename = parsed.pathname
        .split("/")
        .filter(Boolean)
        .pop() || "";

      id = filename.replace(/\.mp4$/i, "");
    }

    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      return null;
    }

    return id;
  }

  // ==========================================
  // MENENTUKAN CDN ASLI
  // ==========================================

  function getOriginalCdn(rawUrl) {
    try {
      const parsed = new URL(rawUrl.trim());

      if (parsed.hostname.toLowerCase() === "cdn2.videy.co") {
        return "cdn2";
      }
    } catch {}

    return "cdn";
  }

  // ==========================================
  // MEMBUAT LINK PLAYER
  // ==========================================

  function createPlayerUrl(id, originalUrl) {
    const cdn = getOriginalCdn(originalUrl);

    return (
      BASE_URL +
      "?v=" + encodeURIComponent(id) +
      "&cdn=" + cdn
    );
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
    }

    if (interstitialAdLink) {
      interstitialAdLink.href = AD_URL;
      interstitialAdLink.target = "_blank";
      interstitialAdLink.rel =
        "sponsored noopener noreferrer";
    }
  }

  function openSponsorTab() {
    return Boolean(
      window.open(
        AD_URL,
        "_blank",
        "noopener,noreferrer"
      )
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

    // Catat apakah video sedang berjalan.
    resumeAfterAd = !video.paused;

    // Jeda video.
    video.pause();

    // Tampilkan popup.
    adModal.hidden = false;

    document.body.classList.add("ad-open");

    // Fokus ke tombol konfirmasi.
    if (closeAdButton) {
      closeAdButton.focus();
    }

    console.log("VIDOY: Interstitial popup ditampilkan.");
  }

  // Tutup popup dan lanjutkan video.
  function closeAdInterstitial() {
    if (!adModal || adModal.hidden) return;

    adModal.hidden = true;

    document.body.classList.remove("ad-open");

    const shouldResume = resumeAfterAd;

    resumeAfterAd = false;

    if (shouldResume && video && !video.ended) {
      video.play().catch((error) => {
        console.warn(
          "Video membutuhkan interaksi pengguna untuk dilanjutkan:",
          error
        );
      });
    }
  }

  configureAdLinks();

  // Tombol konfirmasi.
  if (closeAdButton) {
    closeAdButton.addEventListener(
      "click",
      closeAdInterstitial
    );
  }

  // Klik area luar popup.
  if (adModal) {
    adModal.addEventListener("click", (event) => {
      if (event.target === adModal) {
        closeAdInterstitial();
      }
    });
  }

  // Tombol Escape.
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      adModal &&
      !adModal.hidden
    ) {
      closeAdInterstitial();
    }
  });

  // ==========================================
  // EXIT INTENT PLAYER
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

  function showPlayer(id) {
    homeView.hidden = true;
    playerView.hidden = false;

    if (videoMessage) {
      videoMessage.hidden = true;
    }

    // Reset status popup untuk video baru.
    interstitialShown = false;
    resumeAfterAd = false;
    sponsorOpenedOnPlay = false;

    if (adModal) {
      adModal.hidden = true;
    }

    document.body.classList.remove("ad-open");

    const params = new URLSearchParams(location.search);

    const cdn =
      params.get("cdn") === "cdn2" ? "cdn2" : "cdn";

    video.dataset.cdn = cdn;
    video.dataset.fallbackUsed = "false";
    video.dataset.videoId = id;

    video.src =
      `https://${cdn}.videy.co/${encodeURIComponent(id)}.mp4`;

    video.load();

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

  form.addEventListener("submit", (event) => {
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

    const customUrl = createPlayerUrl(
      id,
      originalUrl
    );

    saveGalleryVideos([id], [originalUrl]);

    resultUrl.value = customUrl;
    resultBox.hidden = false;

    copyStatus.textContent =
      "Link berhasil dibuat.";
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

          results.push(
            createPlayerUrl(id, line)
          );
        }
      });

      if (errors.length) {
        bulkStatus.textContent =
          errors.join(" • ");
        return;
      }

      saveGalleryVideos(ids, lines);

      bulkOutput.value = results.join("\n");
      bulkResult.hidden = false;

      bulkStatus.textContent =
        `${results.length} link berhasil dibuat dan disimpan ke galeri.`;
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
    const currentCdn =
      video.dataset.cdn || "cdn";

    const fallbackUsed =
      video.dataset.fallbackUsed === "true";

    // Coba CDN alternatif satu kali.
    if (!fallbackUsed) {
      video.dataset.fallbackUsed = "true";

      const alternateCdn =
        currentCdn === "cdn2" ? "cdn" : "cdn2";

      video.dataset.cdn = alternateCdn;

      const id = video.dataset.videoId;

      if (id) {
        video.src =
          `https://${alternateCdn}.videy.co/${encodeURIComponent(id)}.mp4`;

        video.load();
        return;
      }
    }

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
