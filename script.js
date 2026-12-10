(() => {
  "use strict";

  const BASE_URL = "https://cdnstrem.github.io/vidoy/";
  const homeView = document.getElementById("homeView");
  const playerView = document.getElementById("playerView");
  const form = document.getElementById("linkForm");
  const input = document.getElementById("videyUrl");
  const resultBox = document.getElementById("resultBox");
  const resultUrl = document.getElementById("resultUrl");
  const copyButton = document.getElementById("copyButton");
  const copyStatus = document.getElementById("copyStatus");
  const formError = document.getElementById("formError");

  const video = document.getElementById("video");
  const controls = document.getElementById("controls");
  const playButton = document.getElementById("playButton");
  const centerPlay = document.getElementById("centerPlay");
  const playIcon = document.getElementById("playIcon");
  const pauseIcon = document.getElementById("pauseIcon");
  const seekBar = document.getElementById("seekBar");
  const currentTime = document.getElementById("currentTime");
  const duration = document.getElementById("duration");
  const muteButton = document.getElementById("muteButton");
  const volumeIcon = document.getElementById("volumeIcon");
  const mutedIcon = document.getElementById("mutedIcon");
  const fullscreenButton = document.getElementById("fullscreenButton");
  const fullscreenIcon = document.getElementById("fullscreenIcon");
  const exitFullscreenIcon = document.getElementById("exitFullscreenIcon");
  const videoMessage = document.getElementById("videoMessage");
  const messageText = document.getElementById("messageText");
  const adModal = document.getElementById("adModal");
  const closeAdButton = document.getElementById("closeAdButton");
  const bannerAdLink = document.getElementById("bannerAdLink");
  const interstitialAdLink = document.getElementById("interstitialAdLink");
  const exitAdModal = document.getElementById("exitAdModal");
  const dismissExitAdButton = document.getElementById("dismissExitAdButton");
  const browserGate = document.getElementById("browserGate");
  const browserGateMessage = document.getElementById("browserGateMessage");
  const openChromeButton = document.getElementById("openChromeButton");
  const openDefaultBrowserLink = document.getElementById("openDefaultBrowserLink");
  const copyBrowserUrlButton = document.getElementById("copyBrowserUrlButton");
  const browserGateStatus = document.getElementById("browserGateStatus");

  // Ganti URL contoh ini dengan URL landing page iklan yang sah dan disetujui.
  // Tautan iklan hanya dibuka setelah pengunjung mengeklik CTA secara sadar.
  const AD_URL = "https://auctionr.org/4/d3ab6e762a2aa1527137e9278abef42f";
  const AD_TRIGGER_PERCENT = 5;
  let interstitialShown = false;
  let resumeAfterAd = false;
  let sponsorOpenedOnPlay = false;

  function configureAdLinks() {
    for (const link of [bannerAdLink, interstitialAdLink]) {
      link.href = AD_URL;
    }
  }

  function openSponsorTab() {
    // Dipanggil hanya dari klik tombol Putar atau tombol aksi iklan.
    const opened = window.open(AD_URL, "_blank", "noopener,noreferrer");
    return Boolean(opened);
  }

  function showAdInterstitial() {
    if (interstitialShown) return;
    interstitialShown = true;
    resumeAfterAd = !video.paused && !video.ended;
    video.pause();
    adModal.hidden = false;
    closeAdButton.focus();
  }

  function closeAdInterstitial() {
    // Klik tutup juga membuka sponsor di tab baru; halaman video tetap tersedia.
    openSponsorTab();
    adModal.hidden = true;
    if (resumeAfterAd) {
      video.play().catch(() => {
        // Browser dapat meminta interaksi pengguna sebelum pemutaran dilanjutkan.
      });
    }
    resumeAfterAd = false;
  }

  configureAdLinks();

  // Exit intent untuk desktop: pointer meninggalkan viewport melalui sisi atas.
  // Exit intent untuk ponsel: tombol/gesture Back browser atau tombol Back Android.
  let exitIntentShown = false;
  let allowBrowserExit = false;
  let exitGuardArmed = false;

  function showExitAd() {
    if (exitIntentShown || document.hidden) return;
    exitIntentShown = true;

    // Tanpa popup/pemberitahuan: langsung arahkan halaman ke tautan sponsor.
    // Redirect satu-tab lebih andal daripada membuka tab baru dari event exit.
    window.location.assign(AD_URL);
  }

  function armExitHistoryGuard() {
    if (exitGuardArmed || allowBrowserExit) return;
    try {
      history.pushState({ vidoyExitGuard: true }, "", location.href);
      exitGuardArmed = true;
    } catch {
      // Jika History API dibatasi browser, exit-intent pointer tetap tersedia.
    }
  }

  // Pasang guard agar aksi Back pertama dapat menampilkan penawaran exit-intent.
  armExitHistoryGuard();

  window.addEventListener("popstate", () => {
    if (allowBrowserExit) return;
    exitGuardArmed = false;
    showExitAd();
    // Pertahankan halaman di tempat sampai pengunjung memilih tindakan.
    armExitHistoryGuard();
  });

  document.addEventListener("mouseout", (event) => {
    if (exitIntentShown || event.relatedTarget !== null || event.clientY > 0) return;
    if (window.matchMedia("(pointer: fine)").matches && !document.hidden) {
      showExitAd();
    }
  });


  closeAdButton.addEventListener("click", closeAdInterstitial);
  adModal.addEventListener("click", (event) => {
    if (event.target === adModal) closeAdInterstitial();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !adModal.hidden) closeAdInterstitial();
  });

  function extractVideyId(rawUrl) {
    let parsed;
    try { parsed = new URL(rawUrl.trim()); } catch { return null; }
    const host = parsed.hostname.toLowerCase();
    if (host !== "videy.co" && host !== "www.videy.co") return null;
    const id = parsed.searchParams.get("id");
    if (!id || !/^[a-zA-Z0-9_-]{3,80}$/.test(id)) return null;
    if (!/^\/v\/?$/.test(parsed.pathname)) return null;
    return id;
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
    const hours = Math.floor(mins / 60);
    return hours ? `${hours}:${(mins % 60).toString().padStart(2, "0")}:${secs}` : `${mins}:${secs}`;
  }

  function isFacebookInAppBrowser() {
    const ua = navigator.userAgent || "";
    return /FBAN|FBAV|FB_IAB|FB4A|FBIOS|FBSS|FBID/i.test(ua);
  }

  function isAndroidDevice() {
    return /Android/i.test(navigator.userAgent || "");
  }

  function currentPlayerUrl() {
    return window.location.href;
  }

  function prepareExternalBrowserLinks() {
    const url = currentPlayerUrl();
    openDefaultBrowserLink.href = url;
    openChromeButton.hidden = !isAndroidDevice();
    if (!isAndroidDevice()) {
      browserGateMessage.textContent = "Pemutar video mungkin tidak berjalan dengan baik di browser dalam aplikasi Facebook. Salin tautan ini, lalu buka Safari atau browser utama perangkat Anda.";
      browserGateStatus.textContent = "Di iPhone/iPad: salin tautan, buka Safari, lalu tempelkan pada kolom alamat.";
    }
  }

  function openInChrome() {
    // Android intent hanya dicoba setelah pengguna menekan tombol; situs tidak dapat
    // memaksa aplikasi browser dibuka tanpa tindakan pengguna atau jaminan OS.
    const url = currentPlayerUrl();
    const withoutProtocol = url.replace(/^https?:\/\//i, "");
    const fallback = encodeURIComponent(url);
    const intentUrl = `intent://${withoutProtocol}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
    window.location.href = intentUrl;
    browserGateStatus.textContent = "Mencoba membuka Chrome. Jika tidak berhasil, gunakan Coba browser lain atau salin tautan.";
  }

  async function copyPlayerUrl() {
    try {
      await navigator.clipboard.writeText(currentPlayerUrl());
      browserGateStatus.textContent = "Tautan player berhasil disalin. Buka Chrome atau browser utama lalu tempelkan tautannya.";
    } catch {
      browserGateStatus.textContent = `Salin tautan ini secara manual: ${currentPlayerUrl()}`;
    }
  }

  function showPlayer(id) {
    homeView.hidden = true;
    playerView.hidden = false;
    videoMessage.hidden = true;
    video.src = `https://cdn.videy.co/${encodeURIComponent(id)}.mp4`;
    video.load();
    if (isFacebookInAppBrowser()) {
      video.pause();
      prepareExternalBrowserLinks();
      browserGate.hidden = false;
      openChromeButton.focus();
    } else {
      browserGate.hidden = true;
    }
  }

  openChromeButton.addEventListener("click", openInChrome);
  copyBrowserUrlButton.addEventListener("click", copyPlayerUrl);

  const params = new URLSearchParams(window.location.search);
  const playerId = params.get("v");
  if (playerId && /^[a-zA-Z0-9_-]{3,80}$/.test(playerId)) {
    showPlayer(playerId);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    formError.textContent = "";
    const id = extractVideyId(input.value);
    if (!id) {
      formError.textContent = "Link tidak valid. Gunakan format https://videy.co/v?id=ID";
      resultBox.hidden = true;
      return;
    }
    const customUrl = `${BASE_URL}?v=${encodeURIComponent(id)}`;
    resultUrl.value = customUrl;
    resultBox.hidden = false;
    copyStatus.textContent = "";
  });

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(resultUrl.value);
      copyStatus.textContent = "Link berhasil disalin.";
    } catch {
      resultUrl.select();
      document.execCommand("copy");
      copyStatus.textContent = "Link disalin. Jika belum, salin secara manual.";
    }
  });

  function updatePlayState() {
    const isPaused = video.paused;
    playIcon.hidden = !isPaused;
    pauseIcon.hidden = isPaused;
    centerPlay.hidden = !isPaused;
    playButton.setAttribute("aria-label", isPaused ? "Putar video" : "Jeda video");
    playButton.setAttribute("aria-pressed", String(!isPaused));
    playButton.classList.toggle("is-active", !isPaused);
  }

  function updateVolumeState() {
    const isMuted = video.muted || video.volume === 0;
    volumeIcon.hidden = isMuted;
    mutedIcon.hidden = !isMuted;
    muteButton.setAttribute("aria-label", isMuted ? "Aktifkan suara" : "Bisukan suara");
    muteButton.setAttribute("aria-pressed", String(isMuted));
    muteButton.classList.toggle("is-active", isMuted);
  }

  function updateFullscreenState() {
    const isFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement || video.webkitDisplayingFullscreen);
    fullscreenIcon.hidden = isFullscreen;
    exitFullscreenIcon.hidden = !isFullscreen;
    fullscreenButton.setAttribute("aria-label", isFullscreen ? "Keluar dari layar penuh" : "Masuk layar penuh");
    fullscreenButton.setAttribute("aria-pressed", String(isFullscreen));
    fullscreenButton.classList.toggle("is-active", isFullscreen);
  }

  function togglePlay() {
    if (!browserGate.hidden) return;
    if (video.paused) {
      // Klik Putar memulai video sekaligus membuka tautan sponsor yang sudah diberi label.
      if (!sponsorOpenedOnPlay) {
        sponsorOpenedOnPlay = true;
        openSponsorTab();
      }
      video.play().catch(() => {
        messageText.textContent = "Video tidak dapat diputar. Periksa apakah link masih aktif dan bisa diakses.";
        videoMessage.hidden = false;
      });
    } else {
      video.pause();
    }
  }

  // Jika pengunjung berpindah ke tab sponsor, jeda sementara dan lanjutkan saat kembali.
  let resumeWhenVisible = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (!video.paused && !video.ended) {
        resumeWhenVisible = true;
        video.pause();
      }
    } else if (resumeWhenVisible && adModal.hidden) {
      resumeWhenVisible = false;
      video.play().catch(() => {
        // Pemutaran dapat memerlukan klik pengguna pada browser tertentu.
      });
    }
  });

  playButton.addEventListener("click", togglePlay);
  centerPlay.addEventListener("click", togglePlay);
  video.addEventListener("play", updatePlayState);
  video.addEventListener("pause", updatePlayState);
  video.addEventListener("ended", updatePlayState);

  video.addEventListener("loadedmetadata", () => {
    duration.textContent = formatTime(video.duration);
    currentTime.textContent = "0:00";
  });
  video.addEventListener("timeupdate", () => {
    currentTime.textContent = formatTime(video.currentTime);
    if (Number.isFinite(video.duration) && video.duration > 0) {
      const progress = (video.currentTime / video.duration) * 100;
      seekBar.value = Math.round(progress * 10);
      seekBar.style.setProperty("--progress", `${progress}%`);
      if (progress >= AD_TRIGGER_PERCENT && !interstitialShown) {
        showAdInterstitial();
      }
    }
  });
  seekBar.addEventListener("input", () => {
    if (Number.isFinite(video.duration) && video.duration > 0) {
      video.currentTime = (Number(seekBar.value) / 1000) * video.duration;
    }
  });

  muteButton.addEventListener("click", () => {
    // Simpan level suara sebelum mute agar tombol dapat memulihkannya.
    if (!video.muted && video.volume > 0) {
      video.dataset.previousVolume = String(video.volume);
      video.muted = true;
    } else {
      video.muted = false;
      if (video.volume === 0) video.volume = Number(video.dataset.previousVolume || 1);
    }
    updateVolumeState();
  });
  video.addEventListener("volumechange", updateVolumeState);

  fullscreenButton.addEventListener("click", async () => {
    const shell = document.querySelector(".video-shell");
    try {
      const isFullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement || video.webkitDisplayingFullscreen);
      if (isFullscreen) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        else if (video.webkitExitFullscreen) video.webkitExitFullscreen();
      } else if (shell.requestFullscreen) {
        await shell.requestFullscreen();
      } else if (shell.webkitRequestFullscreen) {
        shell.webkitRequestFullscreen();
      } else if (video.webkitEnterFullscreen) {
        // Fallback Safari iPhone/iPad.
        video.webkitEnterFullscreen();
      }
    } catch {
      // Sebagian browser membatasi fullscreen; ikon tetap mengikuti event browser.
    }
    updateFullscreenState();
  });
  document.addEventListener("fullscreenchange", updateFullscreenState);
  document.addEventListener("webkitfullscreenchange", updateFullscreenState);
  video.addEventListener("webkitbeginfullscreen", updateFullscreenState);
  video.addEventListener("webkitendfullscreen", updateFullscreenState);

  video.addEventListener("error", () => {
    messageText.textContent = "Video gagal dimuat. Pastikan ID benar, video masih tersedia, dan Videy mengizinkan pemutaran langsung.";
    videoMessage.hidden = false;
    controls.hidden = true;
    centerPlay.hidden = true;
  });

  video.addEventListener("contextmenu", (event) => event.preventDefault());
  updatePlayState();
  updateVolumeState();
  updateFullscreenState();
})();
