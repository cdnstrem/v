/* =========================================
   VIDOY - SUPABASE DATABASE
   Multi CDN Support
========================================= */

const SUPABASE_URL =
  "https://pmakivzzntmiepnqfjbs.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable__cjeJAYKXIzc1NscLAJ9yg_SXMfg1Ee";

const { createClient } = window.supabase;

const supabaseDB = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const VIDOY_PLAYER_BASE =
  "https://cdnstrem.github.io/v/";

window.VIDOY_DB = {

  async save(videoId, sourceUrl = "") {

    if (!/^[A-Za-z0-9_-]{6,30}$/.test(videoId)) {
      throw new Error("ID video tidak valid: " + videoId);
    }

    let playerUrl =
      VIDOY_PLAYER_BASE + "?v=" +
      encodeURIComponent(videoId);

    if (sourceUrl) {
      playerUrl += "&src=" + encodeURIComponent(sourceUrl);
    }

    const { error } = await supabaseDB
      .from("vidoy_videos")
      .upsert(
        {
          video_id: videoId,
          player_url: playerUrl,
          source_url: sourceUrl || null
        },
        {
          onConflict: "video_id",
          ignoreDuplicates: false
        }
      );

    if (error) {
      console.error("VIDOY DATABASE SAVE ERROR", {
        file: "supabase.js",
        location: "VIDOY_DB.save",
        videoId,
        sourceUrl,
        error: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });

      throw error;
    }

    return true;
  },

  async getAll(limit = 100) {

    const { data, error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id, player_url, source_url, created_at")
      .order("created_at", {
        ascending: false
      })
      .limit(limit);

    if (error) {
      console.error("VIDOY DATABASE READ ERROR", {
        file: "supabase.js",
        location: "VIDOY_DB.getAll",
        error: error.message,
        code: error.code
      });

      throw error;
    }

    return data || [];
  },

  async testConnection() {

    const { error } = await supabaseDB
      .from("vidoy_videos")
      .select("video_id")
      .limit(1);

    if (error) {
      console.error("VIDOY CONNECTION ERROR", {
        file: "supabase.js",
        location: "VIDOY_DB.testConnection",
        error: error.message,
        code: error.code
      });

      return false;
    }

    console.log("VIDOY SUPABASE CONNECTED");
    return true;
  }

};

console.log("VIDOY SUPABASE READY");
