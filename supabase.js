
/* =========================================
   VIDOY - SUPABASE DATABASE
   Galeri Publik
========================================= */

// 1. KONFIGURASI SUPABASE
const SUPABASE_URL =
  "https://pmakivzzntmiepnqfjbs.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable__cjeJAYKXIzc1NscLAJ9yg_SXMfg1Ee";

// 2. MEMBUAT KONEKSI
const { createClient } = window.supabase;

const supabaseDB = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// 3. FUNGSI DATABASE VIDOY
window.VIDOY_DB = {

  // Menyimpan video ke galeri publik
  async save(videoId, sourceUrl = "") {

    if (!/^[A-Za-z0-9_-]{3,80}$/.test(videoId)) {
      throw new Error("ID video tidak valid");
    }

    if (sourceUrl) {
      let parsed;
      try { parsed = new URL(sourceUrl); }
      catch { throw new Error("URL sumber tidak valid"); }
      const allowed = new Set([
        "cdn.videy.co", "cdn2.videy.co",
        "cdn.aceimg.com", "cdn.slicedrive.com"
      ]);
      if (parsed.protocol !== "https:" || !allowed.has(parsed.hostname.toLowerCase()) || !/\.mp4$/i.test(parsed.pathname)) {
        throw new Error("Host sumber video tidak diizinkan: " + parsed.hostname);
      }
    }

    const playerUrl =
      "https://cdnstrem.github.io/v/?v=" +
      encodeURIComponent(videoId);

    if (!sourceUrl) {
      throw new Error("source_url kosong. Sumber video tidak boleh kosong saat disimpan.");
    }

    // Minta Supabase mengembalikan baris yang benar-benar tersimpan.
    // Ini mencegah generator menampilkan sukses palsu ketika INSERT/UPDATE
    // ditolak atau tidak menghasilkan baris yang dapat dibaca.
    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .upsert(
        {
          video_id: videoId,
          player_url: playerUrl,
          source_url: sourceUrl
        },
        { onConflict: "video_id" }
      )
      .select("video_id, player_url, source_url, created_at")
      .single();

    if (error) {
      console.error("[VIDOY DB SAVE ERROR]", {
        file: "supabase.js",
        function: "VIDOY_DB.save",
        videoId,
        sourceUrl,
        errorCode: error.code || null,
        errorMessage: error.message || String(error),
        errorDetails: error.details || null,
        errorHint: error.hint || null,
        page: location.href
      });
      throw new Error("Supabase gagal menyimpan/memperbarui video. " +
        (error.message || error.code || "Periksa RLS INSERT/UPDATE/SELECT."));
    }

    if (!data || data.video_id !== videoId || !data.source_url) {
      console.error("[VIDOY DB VERIFY ERROR]", {
        file: "supabase.js",
        function: "VIDOY_DB.save",
        videoId,
        returnedData: data,
        page: location.href
      });
      throw new Error("Supabase tidak mengembalikan source_url setelah penyimpanan. Periksa kebijakan RLS.");
    }

    console.info("[VIDOY DB SAVE OK]", {
      videoId: data.video_id,
      sourceHost: new URL(data.source_url).hostname,
      sourceUrlPresent: true
    });
    return data;
  },

  // Mengambil satu video berdasarkan ID untuk halaman player
  async getById(videoId) {
    if (!/^[A-Za-z0-9_-]{3,80}$/.test(videoId || "")) {
      throw new Error("ID video tidak valid");
    }

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id, player_url, source_url, created_at")
      .eq("video_id", videoId)
      .maybeSingle();

    if (error) {
      console.error("VIDOY DB getById gagal:", { videoId, error });
      throw error;
    }
    return data || null;
  },

  // Mengambil seluruh galeri publik
  async getAll(limit = 100) {

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id, player_url, source_url, created_at")
      .order("created_at", {
        ascending: false
      })
      .limit(limit);

    if (error) {
      console.error("Gagal mengambil galeri:", error);
      throw error;
    }

    return data || [];
  },

  // Memeriksa koneksi database
  async testConnection() {

    const { error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id")
      .limit(1);

    if (error) {
      console.error("Koneksi Supabase gagal:", error);
      return false;
    }

    console.log("VIDOY Supabase berhasil terhubung!");
    return true;
  }

};

// 4. STATUS KONEKSI
console.log("VIDOY Supabase siap digunakan.");
