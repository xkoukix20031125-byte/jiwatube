/ ======================================
// JIWA TUBE
// FRONTEND CONTROLS
// ======================================
const express = require("express");
const path = require("path");
const multer = require("multer");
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

// ======================================
// SEARCH
// ======================================

function searchVideos() {
  const keyword = searchInput.value.trim();

  if (!keyword) {
    sectionTitle.textContent = "おすすめの動画";
    return;
  }

  sectionTitle.textContent = `「${keyword}」の検索結果`;

  const cards = document.querySelectorAll(".video-card");
  let count = 0;

  cards.forEach((card) => {
    const title = card.dataset.title || "";

    const matched = title
      .toLowerCase()
      .includes(keyword.toLowerCase());

    card.style.display = matched ? "" : "none";
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

    if (matched) count++;
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    service: "JIWA TUBE",
    storage: "connected"
  });
});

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

searchButton.addEventListener("click", searchVideos);
  } catch (error) {
    console.error("Upload error:", error);

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    searchVideos();
    res.status(500).json({
      success: false,
      message: "動画の保存に失敗しました。"
    });
  }
});

// ======================================
// CATEGORY
// ======================================

const navItems = document.querySelectorAll(".nav-item");

const categoryNames = {
  all: "おすすめの動画",
  popular: "人気の動画",
  new: "新着動画",
  game: "ゲーム",
  music: "音楽",
  fun: "エンタメ",
  other: "その他"
};

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((nav) => nav.classList.remove("active"));

    item.classList.add("active");

    currentCategory = item.dataset.category;

    sectionTitle.textContent =
      categoryNames[currentCategory] || "動画";
// Multerなどのエラー処理
app.use((error, req, res, next) => {
  console.error(error);

    searchInput.value = "";

    const cards = document.querySelectorAll(".video-card");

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
