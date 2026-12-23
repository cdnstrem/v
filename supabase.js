/* =========================================
   VIDOY - SUPABASE DATABASE
   Galeri Publik
   Mendukung multi-CDN
========================================= */

"use strict";

// ==========================================
// 1. KONFIGURASI SUPABASE
// ==========================================

const SUPABASE_URL =
  "https://pmakivzzntmiepnqfjbs.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable__cjeJAYKXIzc1NscLAJ9yg_SXMfg1Ee";

// ==========================================
// 2. MEMBUAT KONEKSI
// ==========================================

if (
  !window.supabase ||
  typeof window.supabase.createClient !== "function"
) {
  console.error(
    "VIDOY: Supabase SDK belum dimuat. Periksa urutan script."
  );
  throw new Error("Supabase SDK tidak tersedia.");
}

const { createClient } = window.supabase;

const supabaseDB = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// ==========================================
// 3. FUNGSI DATABASE VIDOY
// ==========================================

window.VIDOY_DB = {

  // ----------------------------------------
  // SIMPAN VIDEO KE GALERI PUBLIK
  // ----------------------------------------

  async save(videoId, sourceUrl = "") {

    if (!/^[A-Za-z0-9_-]{6,30}$/.test(videoId)) {
      throw new Error(
        "ID video tidak valid: " + videoId
      );
    }

    if (!sourceUrl) {
      throw new Error(
        "URL sumber video kosong."
      );
    }

    let parsed;

    try {
      parsed = new URL(sourceUrl);
    } catch {
      throw new Error(
        "URL sumber video tidak valid."
      );
    }

    if (parsed.protocol !== "https:") {
      throw new Error(
        "URL video harus menggunakan HTTPS."
      );
    }

    const playerUrl =
      "https://cdnstrem.github.io/v/?url=" +
      encodeURIComponent(sourceUrl);

    const { error } = await supabaseDB
      .from("vidoy_videos")
      .upsert(
        {
          video_id: videoId,
          player_url: playerUrl,
          source_url: sourceUrl
        },
        {
          onConflict: "video_id",
          ignoreDuplicates: true
        }
      );

    if (error) {
      console.error(
        "VIDOY: Gagal menyimpan video ke Supabase.",
        {
          videoId,
          sourceUrl,
          error
        }
      );

      throw error;
    }

    console.log(
      "VIDOY: Video berhasil dikirim ke database.",
      {
        videoId,
        sourceUrl,
        playerUrl
      }
    );

    return true;
  },

  // ----------------------------------------
  // MENGAMBIL GALERI PUBLIK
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
      console.error(
        "VIDOY: Gagal mengambil galeri.",
        error
      );

      throw error;
    }

    return data || [];
  },

  // ----------------------------------------
  // TEST KONEKSI DATABASE
  // ----------------------------------------

  async testConnection() {

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id")
      .limit(1);

    if (error) {
      console.error(
        "VIDOY: Koneksi Supabase gagal.",
        {
          error,
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint
        }
      );

      return false;
    }

    console.log(
      "VIDOY: Supabase berhasil terhubung.",
      {
        recordsFound: data ? data.length : 0
      }
    );

    return true;
  }

};

// ==========================================
// 4. STATUS KONEKSI
// ==========================================

console.log(
  "VIDOY Supabase siap digunakan."
);
