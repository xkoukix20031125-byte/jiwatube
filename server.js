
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
const uploadToken = process.env.UPLOAD_TOKEN;

if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase environment variables are missing.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 動画ファイルの受け取り設定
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

// 投稿用の簡易認証
// テスト専用。一般公開前には本格的な認証が必要。
function checkUploadToken(req, res, next) {
  const receivedToken = req.headers["x-upload-token"];

  if (!uploadToken || !receivedToken ||
      receivedToken !== uploadToken) {
    return res.status(401).json({
      success: false,
      message: "投稿する権限がありません。"
    });
  }

  next();
}

// トップページ
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// 接続確認
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    service: "JIWA TUBE",
    version: "2.0.0",
    storage: "connected"
  });
});
// 動画一覧取得
app.get("/api/videos", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("videos")
      .select(
        "id, title, uploader, description, category, file_path, created_at"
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

// 動画アップロード
app.post(
  "/api/upload",
  checkUploadToken,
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

      // Storageに動画を保存
      const { error: storageError } = await supabase.storage
        .from("videos")
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      if (storageError) throw storageError;

      // データベースに動画情報を保存
      const { data: video, error: databaseError } = await supabase
        .from("videos")
        .insert({
          title,
          uploader: uploader || "匿名",
          description,
          category,
          file_path: fileName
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

      // DB保存に失敗した場合は動画ファイルも削除
      if (uploadedFilePath) {
        await supabase.storage
          .from("videos")
          .remove([uploadedFilePath]);
      }

      res.status(500).json({
        success: false,
        message: "動画の投稿に失敗しました。"
      });
    }
  }
);

// エラー処理
app.use((error, req, res, next) => {
  console.error(error);

  res.status(400).json({
    success: false,
    message: error.message || "リクエストに失敗しました。"
  });
});

// サーバー起動
app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE running on port ${PORT}`);
});
