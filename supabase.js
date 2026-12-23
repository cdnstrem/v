/* =========================================
   VIDOY - SUPABASE DATABASE
   Galeri Publik + Pencarian Player berdasarkan ID
   Multi-CDN tanpa parameter CDN di link player
========================================= */

"use strict";

// ==========================================
// 1. KONFIGURASI
// ==========================================

const SUPABASE_URL =
  "https://pmakivzzntmiepnqfjbs.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable__cjeJAYKXIzc1NscLAJ9yg_SXMfg1Ee";

const VIDOY_ALLOWED_HOSTS = new Set([
  "cdn.videy.co",
  "cdn2.videy.co",
  "cdn.slicedrive.com",
  "cdn.aceimg.com"
]);

// ==========================================
// 2. KONEKSI
// ==========================================

if (
  !window.supabase ||
  typeof window.supabase.createClient !== "function"
) {
  console.error("[VIDOY SUPABASE ERROR]", {
    file: "supabase.js",
    location: location.href,
    sdkLoaded: !!window.supabase,
    createClientAvailable:
      !!window.supabase &&
      typeof window.supabase.createClient === "function"
  });

  throw new Error("Supabase SDK tidak tersedia.");
}

const supabaseDB = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// ==========================================
// 3. VALIDASI URL SUMBER
// ==========================================

function validateVidoySourceUrl(sourceUrl) {
  if (!sourceUrl || typeof sourceUrl !== "string") {
    throw new Error("URL sumber video kosong.");
  }

  let parsed;

  try {
    parsed = new URL(sourceUrl);
  } catch {
    throw new Error("URL sumber video tidak valid.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("URL video harus menggunakan HTTPS.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URL dengan username/password tidak diizinkan.");
  }

  if (!VIDOY_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(
      "Domain video tidak didukung: " + parsed.hostname
    );
  }

  if (!/\.mp4$/i.test(parsed.pathname)) {
    throw new Error("URL harus mengarah ke file MP4.");
  }

  return parsed.toString();
}

// ==========================================
// 4. VALIDASI ID
// ==========================================

function validateVidoyId(videoId) {
  const id = String(videoId || "").trim();

  if (!/^[A-Za-z0-9_-]{6,30}$/.test(id)) {
    throw new Error("ID video tidak valid: " + id);
  }

  return id;
}

// ==========================================
// 5. DATABASE API
// ==========================================

window.VIDOY_DB = {

  // ----------------------------------------
  // SIMPAN / PERBARUI VIDEO
  // ----------------------------------------

  async save(videoId, sourceUrl = "") {
    const id = validateVidoyId(videoId);
    const validSource = validateVidoySourceUrl(sourceUrl);

    const playerUrl =
      "https://cdnstrem.github.io/v/?v=" +
      encodeURIComponent(id);

    const record = {
      video_id: id,
      player_url: playerUrl,
      source_url: validSource
    };

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .upsert(record, {
        onConflict: "video_id"
      })
      .select("video_id, player_url, source_url")
      .single();

    if (error) {
      console.error("[VIDOY SUPABASE SAVE ERROR]", {
        file: "supabase.js",
        function: "save",
        videoId: id,
        sourceUrl: validSource,
        error,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });

      throw error;
    }

    console.log("[VIDOY SUPABASE SAVE SUCCESS]", {
      videoId: id,
      sourceUrl: validSource,
      playerUrl,
      returnedData: data
    });

    return data;
  },

  // ----------------------------------------
  // AMBIL SATU VIDEO BERDASARKAN ID
  // ----------------------------------------

  async getById(videoId) {
    const id = validateVidoyId(videoId);

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select(
        "video_id, player_url, source_url, created_at"
      )
      .eq("video_id", id)
      .maybeSingle();

    if (error) {
      console.error("[VIDOY SUPABASE LOOKUP ERROR]", {
        file: "supabase.js",
        function: "getById",
        videoId: id,
        error,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });

      throw error;
    }

    return data || null;
  },

  // ----------------------------------------
  // AMBIL GALERI PUBLIK
  // ----------------------------------------

  async getAll(limit = 100) {
    const safeLimit = Math.max(
      1,
      Math.min(Number(limit) || 100, 1000)
    );

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select(
        "video_id, player_url, source_url, created_at"
      )
      .order("created_at", {
        ascending: false
      })
      .limit(safeLimit);

    if (error) {
      console.error("[VIDOY SUPABASE GALLERY ERROR]", {
        file: "supabase.js",
        function: "getAll",
        limit: safeLimit,
        error,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });

      throw error;
    }

    return data || [];
  },

  // ----------------------------------------
  // TEST KONEKSI
  // ----------------------------------------

  async testConnection() {
    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id")
      .limit(1);

    if (error) {
      console.error("[VIDOY SUPABASE CONNECTION ERROR]", {
        file: "supabase.js",
        function: "testConnection",
        error,
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });

      return false;
    }

    console.log("[VIDOY SUPABASE CONNECTION OK]", {
      recordsFound: data ? data.length : 0
    });

    return true;
  }
};

// ==========================================
// 6. STATUS
// ==========================================

console.log("[VIDOY] Supabase siap digunakan.", {
  file: "supabase.js",
  table: "vidoy_videos",
  lookupMethod: "video_id",
  supportedHosts: [...VIDOY_ALLOWED_HOSTS],
  timestamp: new Date().toISOString()
});
