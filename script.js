
const express = require("express");
const path = require("path");
const multer = require("multer");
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

const supabase = createClient(supabaseUrl, supabaseKey);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype.startsWith("video/")) {
      return callback(new Error("動画ファイルを選択してください。"));
    }
    callback(null, true);
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    service: "JIWA TUBE",
    storage: "connected"
  });
});

// 動画アップロード
app.post("/api/upload", upload.single("video"), async (req, res) => {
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
        message: "タイトルを入力してください（100文字以内）。"
      });
    }

    const allowedCategories = ["game", "music", "fun", "other"];

    if (!allowedCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "カテゴリーが不正です。"
      });
    }

    const safeName = `${Date.now()}-${Math.random()
      .toString(36).slice(2)}.mp4`;

    const { error } = await supabase.storage
      .from("videos")
      .upload(safeName, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false
      });

    if (error) throw error;

    res.json({
      success: true,
      message: "動画を保存しました。",
      video: {
        file: safeName,
        title,
        uploader,
        description,
        category
      }
    });

  } catch (error) {
    console.error("Upload error:", error);

    res.status(500).json({
      success: false,
      message: "動画の保存に失敗しました。"
    });
  }
});

// Multerなどのエラー処理
app.use((error, req, res, next) => {
  console.error(error);

  res.status(400).json({
    success: false,
    message: error.message || "リクエストに失敗しました。"
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE running on port ${PORT}`);
});
