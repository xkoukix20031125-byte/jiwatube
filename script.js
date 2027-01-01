
// ======================================
// JIWA TUBE
// FRONTEND VERSION 2.0
// ======================================

document.addEventListener("DOMContentLoaded", () => {

  // ======================================
  // ELEMENTS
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

  const navItems = document.querySelectorAll(".nav-item");

  // ======================================
  // DATA
  // ======================================

  let videos = [];
  let currentCategory = "all";
  let currentKeyword = "";

  const categoryNames = {
    all: "おすすめの動画",
    popular: "人気の動画",
    new: "新着動画",
    game: "ゲーム",
    music: "音楽",
    fun: "エンタメ",
    other: "その他"
  };

  // ======================================
  // UPLOAD MODAL
  // ======================================

  function showUploadModal() {
    if (uploadModal) {
      uploadModal.classList.add("show");
    }
  }

  function hideUploadModal() {
    if (uploadModal) {
      uploadModal.classList.remove("show");
    }
  }

  if (openUpload) {
    openUpload.addEventListener("click", showUploadModal);
  }

  if (emptyUpload) {
    emptyUpload.addEventListener("click", showUploadModal);
  }

  if (closeUpload) {
    closeUpload.addEventListener("click", hideUploadModal);
  }

  if (uploadModal) {
    uploadModal.addEventListener("click", (event) => {
      if (event.target === uploadModal) {
        hideUploadModal();
      }
    });
  }

  // ======================================
  // VIDEO CARD
  // ======================================

  function createVideoCard(video) {
    const card = document.createElement("article");
    card.className = "video-card";

    card.dataset.title = video.title || "";
    card.dataset.category = video.category || "other";

    // Video player
    const player = document.createElement("video");
    player.className = "video-player";
    player.src = video.video_url;
    player.controls = true;
    player.preload = "metadata";
    player.playsInline = true;

    // Information area
    const info = document.createElement("div");
    info.className = "video-info";

    const title = document.createElement("h3");
    title.className = "video-title";
    title.textContent = video.title || "無題";

    const uploader = document.createElement("p");
    uploader.className = "video-meta";
    uploader.textContent =
      "投稿者：" + (video.uploader || "匿名");

    const description = document.createElement("p");
    description.className = "video-description";
    description.textContent = video.description || "";

    const category = document.createElement("span");
    category.className = "video-category";
    category.textContent =
      categoryNames[video.category] || "その他";

    info.appendChild(title);
    info.appendChild(uploader);
    info.appendChild(description);
    info.appendChild(category);

    card.appendChild(player);
    card.appendChild(info);

    return card;
  }

  // ======================================
  // VIDEO DISPLAY
  // ======================================

  function renderVideos() {
    if (!videoGrid) return;

    videoGrid.innerHTML = "";

    let filteredVideos = [...videos];

    // Category filter
    if (
      currentCategory !== "all" &&
      currentCategory !== "popular" &&
      currentCategory !== "new"
    ) {
      filteredVideos = filteredVideos.filter(
        video => video.category === currentCategory
      );
    }

    // Keyword filter
    if (currentKeyword) {
      const keyword = currentKeyword.toLowerCase();

      filteredVideos = filteredVideos.filter(video => {
        const title = (video.title || "").toLowerCase();
        const uploader = (video.uploader || "").toLowerCase();
        const description = (video.description || "").toLowerCase();

        return (
          title.includes(keyword) ||
          uploader.includes(keyword) ||
          description.includes(keyword)
        );
      });
    }

    // Display title
    if (sectionTitle) {
      if (currentKeyword) {
        sectionTitle.textContent =
          `「${currentKeyword}」の検索結果`;
      } else {
        sectionTitle.textContent =
          categoryNames[currentCategory] || "動画";
      }
    }

    // Empty state
    if (filteredVideos.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";

      const heading = document.createElement("h3");
      heading.textContent = currentKeyword
        ? "動画が見つかりませんでした"
        : "まだ動画がありません";

      const message = document.createElement("p");
      message.textContent = currentKeyword
        ? "別のキーワードで検索してみてね。"
        : "新しい動画が投稿されると、ここに表示されます。";

      empty.appendChild(heading);
      empty.appendChild(message);

      videoGrid.appendChild(empty);
      return;
    }

    // Create cards
    filteredVideos.forEach(video => {
      videoGrid.appendChild(createVideoCard(video));
    });
  }

  // ======================================
  // LOAD VIDEOS FROM SERVER
  // ======================================

  async function loadVideos() {
    if (!videoGrid) return;

    videoGrid.innerHTML = "";

    const loading = document.createElement("div");
    loading.className = "empty-state";
    loading.textContent = "動画を読み込んでいます...";
    videoGrid.appendChild(loading);

    try {
      const response = await fetch("/api/videos");

      if (!response.ok) {
        throw new Error("動画一覧の取得に失敗しました。");
      }

      const result = await response.json();

      if (!result.success || !Array.isArray(result.videos)) {
        throw new Error("動画データが正しくありません。");
      }

      videos = result.videos;

      renderVideos();

      console.log("JIWA TUBE: Videos loaded", videos.length);

    } catch (error) {
      console.error("Video loading error:", error);

      videoGrid.innerHTML = "";

      const message = document.createElement("div");
      message.className = "empty-state";
      message.textContent =
        "動画の読み込みに失敗しました。ページを再読み込みしてください。";

      videoGrid.appendChild(message);
    }
  }

  // ======================================
  // SEARCH
  // ======================================

  function searchVideos() {
    currentKeyword = searchInput
      ? searchInput.value.trim()
      : "";

    renderVideos();
  }

  if (searchButton) {
    searchButton.addEventListener("click", searchVideos);
  }

  if (searchInput) {
    searchInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        searchVideos();
      }
    });
  }

  // ======================================
  // CATEGORY
  // ======================================

  navItems.forEach(item => {
    item.addEventListener("click", () => {

      navItems.forEach(nav => {
        nav.classList.remove("active");
      });

      item.classList.add("active");

      currentCategory = item.dataset.category || "all";
      currentKeyword = "";

      if (searchInput) {
        searchInput.value = "";
      }

      renderVideos();
    });
  });

  // ======================================
  // UPLOAD FORM
  // ======================================

  if (uploadForm) {
    uploadForm.addEventListener("submit", event => {
      event.preventDefault();

      alert(
        "動画投稿機能は現在準備中です。\n次のアップデートで実装予定です！"
      );
    });
  }

  // ======================================
  // INITIALIZATION
  // ======================================

  console.log("JIWA TUBE FRONTEND 2.0");

  loadVideos();

});
