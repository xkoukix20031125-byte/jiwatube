
const express = require("express");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase environment variables are missing.");
  process.exit(1);
}

// サーバー専用Supabaseクライアント
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// 動画ファイル設定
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
// SUPABASE AUTH 認証
// ======================================

async function requireLogin(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";
    const match = authorization.match(/^Bearer (.+)$/i);

    if (!match) {
      return res.status(401).json({
        success: false,
        message: "ログインしてください。"
      });
    }

    const accessToken = match[1];

    const { data, error } = await supabase.auth.getUser(accessToken);

    if (error || !data.user) {
      return res.status(401).json({
        success: false,
        message: "ログイン情報が無効です。再ログインしてください。"
      });
    }

    req.user = data.user;
    next();

  } catch (error) {
    console.error("Authentication error:", error);

    res.status(401).json({
      success: false,
      message: "認証に失敗しました。"
    });
  }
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
    version: "3.0.0",
    storage: "connected",
    authentication: "supabase-auth"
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
      data.map(async (video) => {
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
// VIDEO UPLOAD
// ログインユーザー限定
// ======================================

app.post(
  "/api/upload",
  requireLogin,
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
      const uploader = String(req.body.uploader || "匿名").trim();
      const description = String(req.body.description || "").trim();
      const category = String(req.body.category || "other");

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

      const fileName =
        `${Date.now()}-${crypto.randomUUID()}.${extension}`;

      uploadedFilePath = fileName;

      // Storageに保存
      const { error: storageError } = await supabase.storage
        .from("videos")
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      if (storageError) throw storageError;

      // DBに投稿情報を保存
      const { data: video, error: databaseError } = await supabase
        .from("videos")
        .insert({
          title,
          uploader: uploader || "匿名",
          description,
          category,
          file_path: fileName,
          user_id: req.user.id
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

  res.status(400).json({
    success: false,
    message: error.message || "リクエストに失敗しました。"
  });
});

// ======================================
// START SERVER
// ======================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE running on port ${PORT}`);
});
