const express = require("express");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");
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
// 1 IPにつき1時間に3回まで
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
    version: "5.0.0",
    storage: "connected",
    authentication: "disabled"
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

    const videos = await Promise.all(
      data.map(async video => {
        const { data: signed, error: urlError } =
          await supabase.storage
            .from("videos")
            .createSignedUrl(video.file_path, 3600);

        if (urlError) {
          console.error("URL error:", urlError);
          return null;
        }

        return {
          ...video,
          video_url: signed.signedUrl
        };
      })
    );

    res.json({
      success: true,
      videos: videos.filter(Boolean)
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
  console.log(`JIWA TUBE v5.0.0 running on port ${PORT}`);
});
