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
  // PEMETAAN CDN
  // ==========================================

  const DOMAIN_MAP = {
    "cdn2.silcedrive.online": "cdn.slicedrive.com",
    "cdn2.vld7me.com": "cdn2.videy.co",
    "vidfree.bid": "assets.dofiles.net",
    "cdn2.vid4rne.com": "cdn.aceimg.com"
  };

  const ALLOWED_VIDEO_HOSTS = new Set([
    "cdn.videy.co",
    "cdn2.videy.co",
    "cdn.slicedrive.com",
    "assets.dofiles.net",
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
    console.error("VIDOY: Elemen HTML utama tidak ditemukan.", {
      file: "script.js",
      homeView: !!homeView,
      playerView: !!playerView,
      form: !!form,
      input: !!input,
      video: !!video,
      sessionStatus: "browser localStorage/sessionStorage tidak digunakan untuk sesi player"
    });
    return;
  }

  // ==========================================
  // DIAGNOSTIK
  // ==========================================

  function diagnostic(label, detail) {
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

    let parsed;

    try {
      parsed = new URL(rawUrl.trim());
    } catch {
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

    // Domain sumber lama diarahkan ke domain tujuan.
    if (DOMAIN_MAP[host]) {
      host = DOMAIN_MAP[host];
      parsed.hostname = host;
    }

    // Semua URL tujuan menggunakan HTTPS.
    parsed.protocol = "https:";
    parsed.port = "";

    // Halaman biasa Videy:
    // https://videy.co/VIDEO_ID
    // https://videy.co/v?v=VIDEO_ID
    if (host === "videy.co" || host === "www.videy.co") {
      const parts = parsed.pathname
        .split("/")
        .filter(Boolean);

      let id = "";

      if (parts.length === 1 && parts[0] !== "v") {
        id = parts[0];
      } else if (
        (parts.length === 0 || (parts.length === 1 && parts[0] === "v"))
      ) {
        id =
          parsed.searchParams.get("v") ||
          parsed.searchParams.get("id") ||
          "";
      }

      if (!/^[A-Za-z0-9_-]{6,30}$/.test(id)) {
        return null;
      }

      return "https://cdn.videy.co/" +
        encodeURIComponent(id) +
        ".mp4";
    }

    // Domain harus termasuk daftar CDN yang didukung.
    if (!ALLOWED_VIDEO_HOSTS.has(host)) {
      return null;
    }

    // Hanya menerima file MP4.
    if (!/\.mp4$/i.test(parsed.pathname)) {
      return null;
    }

    return parsed.toString();
  }

  // ==========================================
  // MENGAMBIL ID VIDEO DARI URL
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
  // MEMBUAT LINK PLAYER BERBASIS URL
  // ==========================================

  function createPlayerUrl(videoUrl) {
    return BASE_URL + "?url=" + encodeURIComponent(videoUrl);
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

    if (
      window.VIDOY_DB &&
      typeof window.VIDOY_DB.save === "function"
    ) {
      ids.forEach((id, index) => {
        if (!id) return;

        const sourceUrl = sourceUrls[index] || "";

        Promise.resolve(
          window.VIDOY_DB.save(id, sourceUrl)
        ).then((result) => {
          if (result && result.error) {
            throw result.error;
          }

          diagnostic("Video tersimpan di Supabase", {
            id,
            sourceUrl
          });

        }).catch((error) => {
          console.error(
            "Gagal menyimpan video ke Supabase:",
            {
              id,
              sourceUrl,
              error
            }
          );
        });
      });
    } else {
      console.warn(
        "Supabase belum tersedia. Periksa urutan script."
      );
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
    [bannerAdLink, interstitialAdLink].forEach((link) => {
      if (!link) return;

      link.href = AD_URL;
      link.target = "_blank";
      link.rel = "sponsored noopener noreferrer";
    });
  }

  function openSponsorTab() {
    window.open(
      AD_URL,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function showAdInterstitial() {
    if (
      !adModal ||
      interstitialShown ||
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

    diagnostic("Interstitial ditampilkan", {
      progress: video.duration
        ? video.currentTime / video.duration * 100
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
    adModal.addEventListener("click", function(event) {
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
    openChromeButton.addEventListener("click", openInChrome);
  }

  if (copyBrowserUrlButton) {
    copyBrowserUrlButton.addEventListener(
      "click",
      copyPlayerUrl
    );
  }

  // ==========================================
  // MENAMPILKAN PESAN VIDEO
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
  // MEMBUKA HALAMAN PLAYER
  // ==========================================

  function showPlayer() {
    homeView.hidden = true;
    playerView.hidden = false;

    if (videoMessage) {
      videoMessage.hidden = true;
    }

    if (controls) {
      controls.hidden = false;
    }

    if (centerPlay) {
      centerPlay.hidden = false;
    }

    interstitialShown = false;
    resumeAfterAd = false;
    sponsorOpenedOnPlay = false;

    if (adModal) {
      adModal.hidden = true;
    }

    document.body.classList.remove("ad-open");

    const params = new URLSearchParams(location.search);

    let videoUrl = null;

    // Format baru: ?url=URL_MP4_LENGKAP
    const directUrl = params.get("url");

    if (directUrl) {
      videoUrl = normalizeVideoUrl(directUrl);
    }

    // Format lama: ?v=ID&cdn=cdn atau cdn2
    if (!videoUrl) {
      const oldId = params.get("v");

      if (
        oldId &&
        /^[A-Za-z0-9_-]{6,30}$/.test(oldId)
      ) {
        const oldCdn =
          params.get("cdn") === "cdn2" ? "cdn2" : "cdn";

        videoUrl =
          `https://${oldCdn}.videy.co/${encodeURIComponent(oldId)}.mp4`;
      }
    }

    if (!videoUrl) {
      showVideoError(
        "Link video tidak valid atau domain belum didukung."
      );

      diagnostic("URL player tidak valid", {
        url: directUrl,
        query: location.search
      });

      return;
    }

    const videoId = extractVideoId(videoUrl);

    video.dataset.videoUrl = videoUrl;
    video.dataset.videoId = videoId || "";
    video.dataset.fallbackUsed = "false";

    video.src = videoUrl;
    video.load();

    diagnostic("Player dimulai", {
      videoUrl,
      videoId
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

  const params = new URLSearchParams(location.search);

  const hasPlayerParameter =
    params.has("url") || params.has("v");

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
  // GENERATOR LINK SATUAN
  // ==========================================

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    formError.textContent = "";
    copyStatus.textContent = "";

    const originalUrl = input.value.trim();
    const videoUrl = normalizeVideoUrl(originalUrl);

    if (!videoUrl) {
      formError.textContent =
        "Link tidak valid. Gunakan URL Videy atau MP4 dari CDN yang didukung.";

      resultBox.hidden = true;

      diagnostic("Generator menolak URL", {
        originalUrl
      });

      return;
    }

    const id = extractVideoId(videoUrl);

    if (!id) {
      formError.textContent =
        "ID video tidak valid atau nama file tidak sesuai.";

      resultBox.hidden = true;
      return;
    }

    const customUrl = createPlayerUrl(videoUrl);

    saveGalleryVideos([id], [videoUrl]);

    resultUrl.value = customUrl;
    resultBox.hidden = false;

    copyStatus.textContent =
      "Link player berhasil dibuat.";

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

      bulkStatus.textContent = "";
      bulkResult.hidden = true;

      if (!lines.length) {
        bulkStatus.textContent =
          "Tempel minimal satu link video.";

        return;
      }

      if (lines.length > 20) {
        bulkStatus.textContent =
          "Maksimal 20 link dalam satu proses.";

        return;
      }

      const results = [];
      const ids = [];
      const sourceUrls = [];
      const errors = [];

      lines.forEach((line, index) => {
        const videoUrl = normalizeVideoUrl(line);

        if (!videoUrl) {
          errors.push(
            `Baris ${index + 1}: URL tidak didukung atau tidak valid`
          );

          return;
        }

        const id = extractVideoId(videoUrl);

        if (!id) {
          errors.push(
            `Baris ${index + 1}: ID video tidak valid`
          );

          return;
        }

        ids.push(id);
        sourceUrls.push(videoUrl);
        results.push(createPlayerUrl(videoUrl));
      });

      if (errors.length) {
        bulkStatus.textContent = errors.join(" • ");

        diagnostic("Bulk gagal validasi", {
          errors
        });

        return;
      }

      saveGalleryVideos(ids, sourceUrls);

      bulkOutput.value = results.join("\n");
      bulkResult.hidden = false;

      bulkStatus.textContent =
        `${results.length} link berhasil dibuat dan dikirim ke galeri.`;

      diagnostic("Bulk berhasil", {
        total: results.length,
        ids,
        sourceUrls
      });
    });
  }

  // ==========================================
  // SALIN SEMUA LINK BULK
  // ==========================================

  if (copyBulkButton) {
    copyBulkButton.addEventListener("click", async () => {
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
    });
  }

  // ==========================================
  // SALIN LINK SATUAN
  // ==========================================

  if (copyButton) {
    copyButton.addEventListener("click", async () => {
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
    });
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
    if (browserGate && !browserGate.hidden) return;
    if (adModal && !adModal.hidden) return;

    if (video.paused) {
      if (!sponsorOpenedOnPlay) {
        sponsorOpenedOnPlay = true;
        openSponsorTab();
      }

      video.play().catch((error) => {
        console.error("Gagal memutar video:", error);

        showVideoError(
          "Video tidak dapat diputar. Periksa URL MP4 atau ketersediaan server CDN."
        );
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

    diagnostic("Metadata video berhasil dimuat", {
      source: video.currentSrc,
      duration: video.duration
    });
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

  video.addEventListener("volumechange", updateVolumeState);

  // ==========================================
  // JEDA VIDEO SAAT PINDAH TAB
  // ==========================================

  let resumeWhenVisible = false;

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (!video.paused && !video.ended) {
        resumeWhenVisible = true;
        video.pause();
      }

    } else if (
      resumeWhenVisible &&
      (!adModal || adModal.hidden) &&
      (!browserGate || browserGate.hidden)
    ) {
      resumeWhenVisible = false;

      video.play().catch((error) => {
        console.warn("Video gagal dilanjutkan:", error);
      });
    }
  });

  // ==========================================
  // FALLBACK CDN VIDEY
  // ==========================================

  let videoFailureRedirected = false;

  function redirectToSponsorOnVideoFailure() {
    if (videoFailureRedirected) return;

    videoFailureRedirected = true;

    diagnostic("Video gagal setelah fallback", {
      source: video.currentSrc,
      errorCode: video.error ? video.error.code : null,
      errorMessage: video.error ? video.error.message : null
    });

    location.replace(AD_URL);
  }

  function getAlternateVideyUrl(currentUrl) {
    try {
      const parsed = new URL(currentUrl);
      const host = parsed.hostname.toLowerCase();

      if (host === "cdn.videy.co") {
        parsed.hostname = "cdn2.videy.co";
        return parsed.toString();
      }

      if (host === "cdn2.videy.co") {
        parsed.hostname = "cdn.videy.co";
        return parsed.toString();
      }

    } catch {}

    return null;
  }

  video.addEventListener("error", () => {
    const currentUrl =
      video.dataset.videoUrl || video.currentSrc;

    const fallbackUsed =
      video.dataset.fallbackUsed === "true";

    const alternateUrl =
      getAlternateVideyUrl(currentUrl);

    // Hanya Videy yang menggunakan fallback CDN otomatis.
    if (!fallbackUsed && alternateUrl) {
      video.dataset.fallbackUsed = "true";
      video.dataset.videoUrl = alternateUrl;

      diagnostic("Mencoba fallback Videy", {
        original: currentUrl,
        fallback: alternateUrl
      });

      video.src = alternateUrl;
      video.load();

      return;
    }

    showVideoError(
      "Video gagal dimuat. Server CDN mungkin tidak tersedia atau file MP4 sudah tidak dapat diakses."
    );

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

  diagnostic("VIDOY siap", {
    supportedDomains: [
      ...ALLOWED_VIDEO_HOSTS
    ]
  });

})();
