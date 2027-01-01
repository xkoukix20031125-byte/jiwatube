
const express = require("express");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");
const { Readable } = require("stream");
const { pipeline } = require("stream/promises");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// ======================================
// SUPABASE
// ======================================

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase environment variables are missing.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// ======================================
// UPLOAD RATE LIMIT
// ======================================

const uploadAttempts = new Map();

function uploadRateLimit(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  const limit = 3;
  const interval = 60 * 60 * 1000;

  const attempts = uploadAttempts.get(ip) || [];

  const recentAttempts = attempts.filter(
    time => now - time < interval
  );

  if (recentAttempts.length >= limit) {
    return res.status(429).json({
      success: false,
      message: "投稿回数の上限に達しました。1時間後に再度お試しください。"
    });
  }

  recentAttempts.push(now);
  uploadAttempts.set(ip, recentAttempts);

  if (uploadAttempts.size > 5000) {
    for (const [savedIp, times] of uploadAttempts) {
      const activeTimes = times.filter(
        time => now - time < interval
      );

      if (activeTimes.length === 0) {
        uploadAttempts.delete(savedIp);
      } else {
        uploadAttempts.set(savedIp, activeTimes);
      }
    }
  }

  next();
}

// ======================================
// TOP PAGE
// ======================================

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ======================================
// STATUS
// ======================================

app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    service: "JIWA TUBE",
    version: "5.1.0",
    storage: "connected",
    authentication: "disabled",
    streaming: "range-proxy"
  });
});

// ======================================
// VIDEO LIST
// ======================================

app.get("/api/videos", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("videos")
      .select(
        "id, title, uploader, description, category, file_path, user_id, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;

    const videos = data.map(video => ({
      ...video,
      video_url:
        `/api/videos/${encodeURIComponent(video.id)}/stream`
    }));

    res.json({
      success: true,
      videos
    });

  } catch (error) {
    console.error("List error:", error);

    res.status(500).json({
      success: false,
      message: "動画一覧の取得に失敗しました。"
    });
  }
});

// ======================================
// VIDEO STREAM
// RANGE REQUEST PROXY
// ======================================

app.get("/api/videos/:id/stream", async (req, res) => {
  try {
    const videoId = req.params.id;

    // 動画情報を取得
    const { data: video, error: databaseError } =
      await supabase
        .from("videos")
        .select("id, file_path")
        .eq("id", videoId)
        .single();

    if (databaseError || !video) {
      return res.status(404).json({
        success: false,
        message: "動画が見つかりません。"
      });
    }

    // 署名付きURLを作成
    const { data: signed, error: urlError } =
      await supabase.storage
        .from("videos")
        .createSignedUrl(video.file_path, 3600);

    if (urlError || !signed) {
      throw urlError || new Error("Signed URL error");
    }

    // ブラウザからのRangeを中継
    const headers = {};

    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const upstream = await fetch(signed.signedUrl, {
      method: "GET",
      headers
    });

    // Supabase側のレスポンス情報を中継
    res.status(upstream.status);

    const copyHeaders = [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "last-modified",
      "etag"
    ];

    for (const header of copyHeaders) {
      const value = upstream.headers.get(header);

      if (value) {
        res.setHeader(header, value);
      }
    }

    res.setHeader("Cache-Control", "private, no-store");

    if (!upstream.body) {
      return res.end();
    }

    // 動画データをメモリに全保存せずストリーミング
    await pipeline(
      Readable.fromWeb(upstream.body),
      res
    );

  } catch (error) {
    console.error("Stream error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "動画の読み込みに失敗しました。"
      });
    } else {
      res.destroy(error);
    }
  }
});

// ======================================
// VIDEO UPLOAD SETTINGS
// ======================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "video/mp4",
      "video/webm",
      "video/quicktime"
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error("MP4・WebM・MOV形式の動画を選択してください。")
      );
    }

    callback(null, true);
  }
});

// ======================================
// VIDEO UPLOAD
// NO LOGIN REQUIRED
// ======================================

app.post(
  "/api/upload",
  uploadRateLimit,
  upload.single("video"),
  async (req, res) => {
    let uploadedFilePath = null;

    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "動画ファイルがありません。"
        });
      }

      const title = String(req.body.title || "").trim();

      const uploader =
        String(req.body.uploader || "匿名").trim() || "匿名";

      const description =
        String(req.body.description || "").trim();

      const category =
        String(req.body.category || "other");

      if (!title || title.length > 100) {
        return res.status(400).json({
          success: false,
          message: "タイトルは1〜100文字で入力してください。"
        });
      }

      if (uploader.length > 30 || description.length > 1000) {
        return res.status(400).json({
          success: false,
          message: "投稿者名または説明が長すぎます。"
        });
      }

      const allowedCategories = [
        "game",
        "music",
        "fun",
        "other"
      ];

      if (!allowedCategories.includes(category)) {
        return res.status(400).json({
          success: false,
          message: "カテゴリーが不正です。"
        });
      }

      const extensions = {
        "video/mp4": "mp4",
        "video/webm": "webm",
        "video/quicktime": "mov"
      };

      const extension = extensions[req.file.mimetype];

      if (!extension) {
        return res.status(400).json({
          success: false,
          message: "対応していない動画形式です。"
        });
      }

      const fileName =
        `${Date.now()}-${crypto.randomUUID()}.${extension}`;

      uploadedFilePath = fileName;

      const { error: storageError } = await supabase.storage
        .from("videos")
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      if (storageError) throw storageError;

      const { data: video, error: databaseError } =
        await supabase
          .from("videos")
          .insert({
            title,
            uploader,
            description,
            category,
            file_path: fileName,
            user_id: null
          })
          .select()
          .single();

      if (databaseError) throw databaseError;

      res.status(201).json({
        success: true,
        message: "動画を投稿しました！",
        video
      });

    } catch (error) {
      console.error("Upload error:", error);

      if (uploadedFilePath) {
        const { error: removeError } = await supabase.storage
          .from("videos")
          .remove([uploadedFilePath]);

        if (removeError) {
          console.error("Storage cleanup error:", removeError);
        }
      }

      res.status(500).json({
        success: false,
        message: "動画の投稿に失敗しました。"
      });
    }
  }
);

// ======================================
// ERROR HANDLING
// ======================================

app.use((error, req, res, next) => {
  console.error(error);

  let message =
    error.message || "リクエストに失敗しました。";

  if (
    error instanceof multer.MulterError &&
    error.code === "LIMIT_FILE_SIZE"
  ) {
    message = "動画ファイルは50MB以下にしてください。";
  }

  res.status(400).json({
    success: false,
    message
  });
});

// ======================================
// START SERVER
// ======================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE v5.1.0 running on port ${PORT}`);
});
