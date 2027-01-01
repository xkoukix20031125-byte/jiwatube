/ ======================================
// JIWA TUBE
// FRONTEND CONTROLS
// ======================================
const express = require("express");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const uploadModal = document.getElementById("upload-modal");
const openUpload = document.getElementById("open-upload");
const emptyUpload = document.getElementById("empty-upload");
const closeUpload = document.getElementById("close-upload");
const uploadForm = document.getElementById("upload-form");
const app = express();
const PORT = process.env.PORT || 3000;

const searchInput = document.getElementById("search-input");
const searchButton = document.getElementById("search-button");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const videoGrid = document.getElementById("video-grid");
const sectionTitle = document.getElementById("section-title");
app.use(express.static(__dirname));

let currentCategory = "all";
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;
const uploadToken = process.env.UPLOAD_TOKEN;

// ======================================
// UPLOAD MODAL
// ======================================

function showUploadModal() {
  uploadModal.classList.add("show");
}

function hideUploadModal() {
  uploadModal.classList.remove("show");
if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase environment variables are missing.");
  process.exit(1);
}

openUpload.addEventListener("click", showUploadModal);
emptyUpload.addEventListener("click", showUploadModal);
closeUpload.addEventListener("click", hideUploadModal);

uploadModal.addEventListener("click", (event) => {
  if (event.target === uploadModal) {
    hideUploadModal();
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
    if (!file.mimetype.startsWith("video/")) {
      return callback(new Error("動画ファイルを選択してください。"));
    }

    callback(null, true);
  }
});

// 投稿用の簡易認証
// テスト専用。一般公開前には本格的な認証が必要。
function checkUploadToken(req, res, next) {
  const receivedToken = req.headers["x-upload-token"];
// ======================================
// SEARCH
// ======================================

  if (!uploadToken || !receivedToken ||
      receivedToken !== uploadToken) {
    return res.status(401).json({
      success: false,
      message: "投稿する権限がありません。"
    });
function searchVideos() {
  const keyword = searchInput.value.trim();

  if (!keyword) {
    sectionTitle.textContent = "おすすめの動画";
    return;
  }

  next();
}
  sectionTitle.textContent = `「${keyword}」の検索結果`;

  const cards = document.querySelectorAll(".video-card");
  let count = 0;

// トップページ
  cards.forEach((card) => {
    const title = card.dataset.title || "";

    const matched = title
      .toLowerCase()
      .includes(keyword.toLowerCase());

    card.style.display = matched ? "" : "none";
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// 接続確認
    if (matched) count++;
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
@@ -76,175 +103,155 @@ app.get("/api/status", (req, res) => {
  });
});

// 動画一覧取得
app.get("/api/videos", async (req, res) => {
  const empty = document.getElementById("search-empty");

  if (empty) empty.remove();

  if (count === 0) {
    const message = document.createElement("div");
    message.id = "search-empty";
    message.className = "empty-state";
    message.innerHTML = `
      <div class="empty-icon">⌕</div>
      <h3>動画が見つかりませんでした</h3>
      <p>別のキーワードで検索してみてね。</p>
    `;

    videoGrid.appendChild(message);
  }
}
// 動画アップロード
app.post("/api/upload", upload.single("video"), async (req, res) => {
  try {
    const { data, error } = await supabase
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
      .select(
        "id, title, uploader, description, category, file_path, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);
      .upload(safeName, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false
      });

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
      message: "動画を保存しました。",
      video: {
        file: safeName,
        title,
        uploader,
        description,
        category
      }
    });

searchButton.addEventListener("click", searchVideos);
  } catch (error) {
    console.error("List error:", error);
    console.error("Upload error:", error);

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    searchVideos();
    res.status(500).json({
      success: false,
      message: "動画一覧の取得に失敗しました。"
      message: "動画の保存に失敗しました。"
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
// ======================================
// CATEGORY
// ======================================

      const title = String(req.body.title || "").trim();
      const uploader = String(req.body.uploader || "匿名").trim();
      const description = String(req.body.description || "").trim();
      const category = String(req.body.category || "other");
const navItems = document.querySelectorAll(".nav-item");

      if (!title || title.length > 100) {
        return res.status(400).json({
          success: false,
          message: "タイトルは1〜100文字で入力してください。"
        });
      }
const categoryNames = {
  all: "おすすめの動画",
  popular: "人気の動画",
  new: "新着動画",
  game: "ゲーム",
  music: "音楽",
  fun: "エンタメ",
  other: "その他"
};

      if (uploader.length > 30 || description.length > 1000) {
        return res.status(400).json({
          success: false,
          message: "投稿者名または説明が長すぎます。"
        });
      }
navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((nav) => nav.classList.remove("active"));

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
    item.classList.add("active");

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
    currentCategory = item.dataset.category;

    } catch (error) {
      console.error("Upload error:", error);
    sectionTitle.textContent =
      categoryNames[currentCategory] || "動画";
// Multerなどのエラー処理
app.use((error, req, res, next) => {
  console.error(error);

      // DB保存に失敗した場合は動画ファイルも削除
      if (uploadedFilePath) {
        await supabase.storage
          .from("videos")
          .remove([uploadedFilePath]);
      }
    searchInput.value = "";

      res.status(500).json({
        success: false,
        message: "動画の投稿に失敗しました。"
      });
    }
  }
);
    const cards = document.querySelectorAll(".video-card");

// エラー処理
app.use((error, req, res, next) => {
  console.error(error);
    cards.forEach((card) => {
      card.style.display = "";
    });

    const empty = document.getElementById("search-empty");
    if (empty) empty.remove();
  res.status(400).json({
    success: false,
    message: error.message || "リクエストに失敗しました。"
  });
});

// サーバー起動
// ======================================
// UPLOAD FORM
// ======================================

uploadForm.addEventListener("submit", (event) => {
  event.preventDefault();

  alert(
    "現在は投稿画面のデザイン段階です。\n動画の保存機能はこれから実装します！"
  );
app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE running on port ${PORT}`);
});

// ======================================
// INITIALIZATION
// ======================================

console.log("JIWA TUBE initialized!");
console.log("Frontend version 1.0");
