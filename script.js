
// ======================================
// JIWA TUBE
// FRONTEND CONTROLS
// ======================================

const uploadModal = document.getElementById("upload-modal");
const openUpload = document.getElementById("open-upload");
const emptyUpload = document.getElementById("empty-upload");
const closeUpload = document.getElementById("close-upload");
const uploadForm = document.getElementById("upload-form");

const searchInput = document.getElementById("search-input");
const searchButton = document.getElementById("search-button");

const videoGrid = document.getElementById("video-grid");
const sectionTitle = document.getElementById("section-title");

let currentCategory = "all";

// ======================================
// UPLOAD MODAL
// ======================================

function showUploadModal() {
  uploadModal.classList.add("show");
}

function hideUploadModal() {
  uploadModal.classList.remove("show");
}

openUpload.addEventListener("click", showUploadModal);
emptyUpload.addEventListener("click", showUploadModal);
closeUpload.addEventListener("click", hideUploadModal);

uploadModal.addEventListener("click", (event) => {
  if (event.target === uploadModal) {
    hideUploadModal();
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

    if (matched) count++;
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

searchButton.addEventListener("click", searchVideos);

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    searchVideos();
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

    searchInput.value = "";

    const cards = document.querySelectorAll(".video-card");

    cards.forEach((card) => {
      card.style.display = "";
    });

    const empty = document.getElementById("search-empty");
    if (empty) empty.remove();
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
});

// ======================================
// INITIALIZATION
// ======================================

console.log("JIWA TUBE initialized!");
console.log("Frontend version 1.0");
