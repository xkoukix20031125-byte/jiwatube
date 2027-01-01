
// ======================================
// JIWA TUBE
// FRONTEND VERSION 5.1
// RANGE STREAMING
// NO ACCOUNT REQUIRED
// ======================================

document.addEventListener("DOMContentLoaded", async () => {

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
  // MODALS
  // ======================================

  function showUploadModal() {
    uploadModal?.classList.add("show");
  }

  function hideUploadModal() {
    uploadModal?.classList.remove("show");
  }

  openUpload?.addEventListener("click", showUploadModal);
  emptyUpload?.addEventListener("click", showUploadModal);
  closeUpload?.addEventListener("click", hideUploadModal);

  uploadModal?.addEventListener("click", event => {
    if (event.target === uploadModal) {
      hideUploadModal();
    }
  });

  // ======================================
  // VIDEO PLAYER
  // ======================================

  function createVideoCard(video) {
    const card = document.createElement("article");
    card.className = "video-card";

    card.dataset.title = video.title || "";
    card.dataset.category = video.category || "other";

    const player = document.createElement("video");

    player.className = "video-player";
    player.controls = true;
    player.preload = "metadata";
    player.playsInline = true;
    player.setAttribute("playsinline", "");
    player.setAttribute("webkit-playsinline", "");

    // 新しいRange対応配信API
    player.src = video.video_url;

    player.addEventListener("error", () => {
      console.error(
        "Video playback error:",
        video.title,
        player.error
      );
    });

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

    if (
      currentCategory !== "all" &&
      currentCategory !== "popular" &&
      currentCategory !== "new"
    ) {
      filteredVideos = filteredVideos.filter(
        video => video.category === currentCategory
      );
    }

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

    if (sectionTitle) {
      sectionTitle.textContent = currentKeyword
        ? `「${currentKeyword}」の検索結果`
        : categoryNames[currentCategory] || "動画";
    }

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

    filteredVideos.forEach(video => {
      videoGrid.appendChild(createVideoCard(video));
    });
  }

  // ======================================
  // LOAD VIDEOS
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

      console.log(
        "JIWA TUBE 5.1: Videos loaded",
        videos.length
      );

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
    currentKeyword = searchInput.value.trim();
    renderVideos();
  }

  searchButton?.addEventListener("click", searchVideos);

  searchInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      searchVideos();
    }
  });

  // ======================================
  // CATEGORY
  // ======================================

  navItems.forEach(item => {
    item.addEventListener("click", () => {
      navItems.forEach(nav => nav.classList.remove("active"));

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
  // VIDEO UPLOAD
  // NO LOGIN REQUIRED
  // ======================================

  uploadForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const fileInput = document.getElementById("video-file");
    const titleInput = document.getElementById("video-title");
    const uploaderInput = document.getElementById("uploader-name");
    const descriptionInput = document.getElementById("video-description");
    const categoryInput = document.getElementById("video-category");

    const file = fileInput?.files?.[0];

    if (!file) {
      alert("動画ファイルを選択してください。");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      alert("動画ファイルは50MB以下にしてください。");
      return;
    }

    const submitButton = uploadForm.querySelector(
      'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "投稿中...";

    try {
      const formData = new FormData();

      formData.append("video", file);
      formData.append("title", titleInput.value.trim());
      formData.append(
        "uploader",
        uploaderInput.value.trim() || "匿名"
      );
      formData.append(
        "description",
        descriptionInput.value.trim()
      );
      formData.append("category", categoryInput.value);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "動画の投稿に失敗しました。"
        );
      }

      alert("動画を投稿しました！");

      uploadForm.reset();
      hideUploadModal();

      currentCategory = "all";
      currentKeyword = "";

      if (searchInput) {
        searchInput.value = "";
      }

      navItems.forEach(item => {
        item.classList.toggle(
          "active",
          item.dataset.category === "all"
        );
      });

      await loadVideos();

    } catch (error) {
      console.error("Upload error:", error);
      alert(error.message || "動画の投稿に失敗しました。");

    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "投稿する";
    }
  });

  // ======================================
  // INITIALIZATION
  // ======================================

  console.log("JIWA TUBE FRONTEND 5.1 — RANGE STREAMING");

  await loadVideos();

});
