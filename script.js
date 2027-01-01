
// ======================================
// JIWA TUBE
// FRONTEND VERSION 4.0
// USERNAME + PASSWORD AUTH
// ======================================

document.addEventListener("DOMContentLoaded", async () => {

  // ======================================
  // SUPABASE SETTINGS
  // ======================================

  const SUPABASE_URL = "https://belbzspjyvcovjobpkqv.supabase.co/";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_PA8L0xv1iU4MfxeOpTIJnQ_yuHUkePK";

  if (!window.supabase) {
    alert("Supabase SDKを読み込めませんでした。");
    return;
  }

  const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  // ======================================
  // ELEMENTS
  // ======================================

  const uploadModal = document.getElementById("upload-modal");
  const openUpload = document.getElementById("open-upload");
  const emptyUpload = document.getElementById("empty-upload");
  const closeUpload = document.getElementById("close-upload");
  const uploadForm = document.getElementById("upload-form");

  const authModal = document.getElementById("auth-modal");
  const openLogin = document.getElementById("open-login");
  const closeAuth = document.getElementById("close-auth");
  const authForm = document.getElementById("auth-form");

  const authTitle = document.getElementById("auth-title");
  const authDescription = document.getElementById("auth-description");
  const authSubmit = document.getElementById("auth-submit");
  const authSwitch = document.getElementById("auth-switch");
  const authMessage = document.getElementById("auth-message");

  const authUsername = document.getElementById("auth-username");
  const authPassword = document.getElementById("auth-password");

  const authArea = document.getElementById("auth-area");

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
  let currentUser = null;
  let isRegisterMode = false;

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
  // HELPERS
  // ======================================

  function getDisplayName(user) {
    return (
      user?.user_metadata?.display_name ||
      user?.user?.user_metadata?.display_name ||
      user?.username ||
      "ユーザー"
    );
  }

  function showMessage(message, isError = false) {
    authMessage.textContent = message;
    authMessage.style.color = isError ? "#d93025" : "#188038";
  }

  function showAuthModal(register = false) {
    isRegisterMode = register;

    authForm.reset();
    showMessage("");

    authTitle.textContent = register ? "新規登録" : "ログイン";

    authDescription.textContent = register
      ? "JIWA TUBEのアカウントを作成しよう！"
      : "JIWA TUBEにログインしよう！";

    authSubmit.textContent = register
      ? "アカウントを作成"
      : "ログイン";

    authSwitch.textContent = register
      ? "すでにアカウントを持っている場合はこちら"
      : "アカウントを持っていない場合はこちら";

    authUsername.autocomplete = "username";

    authPassword.autocomplete = register
      ? "new-password"
      : "current-password";

    authModal.classList.add("show");
  }

  function hideAuthModal() {
    authModal.classList.remove("show");
  }

  function showUploadModal() {
    if (!currentUser) {
      showAuthModal(false);
      showMessage("動画を投稿するにはログインしてください。", true);
      return;
    }

    uploadModal.classList.add("show");
  }

  function hideUploadModal() {
    uploadModal.classList.remove("show");
  }

  // ======================================
  // AUTH UI
  // ======================================

  function updateAuthUI() {
    authArea.innerHTML = "";

    if (currentUser) {
      const name = document.createElement("span");
      name.className = "auth-user";
      name.textContent = getDisplayName(currentUser);

      const logoutButton = document.createElement("button");
      logoutButton.className = "auth-button";
      logoutButton.textContent = "ログアウト";

      logoutButton.addEventListener("click", logout);

      authArea.appendChild(name);
      authArea.appendChild(logoutButton);

      return;
    }

    const loginButton = document.createElement("button");
    loginButton.className = "auth-button primary";
    loginButton.textContent = "ログイン / 登録";

    loginButton.addEventListener("click", () => {
      showAuthModal(false);
    });

    authArea.appendChild(loginButton);
  }

  // ======================================
  // SAVE SESSION
  // ======================================

  async function saveSession(session) {
    if (!session?.access_token || !session?.refresh_token) {
      throw new Error("ログイン情報を取得できませんでした。");
    }

    const { error } = await supabaseClient.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token
    });

    if (error) throw error;
  }

  // ======================================
  // REGISTER / LOGIN
  // ======================================

  authSwitch.addEventListener("click", () => {
    showAuthModal(!isRegisterMode);
  });

  openLogin?.addEventListener("click", () => {
    showAuthModal(false);
  });

  closeAuth?.addEventListener("click", hideAuthModal);

  authModal.addEventListener("click", event => {
    if (event.target === authModal) {
      hideAuthModal();
    }
  });

  authForm.addEventListener("submit", async event => {
    event.preventDefault();

    const username = authUsername.value.trim();
    const password = authPassword.value;

    authSubmit.disabled = true;
    authSubmit.textContent = "処理中...";

    showMessage("");

    try {
      if (!username || username.length > 30) {
        throw new Error("ユーザー名は1〜30文字で入力してください。");
      }

      if (password.length < 8 || password.length > 128) {
        throw new Error("パスワードは8〜128文字で入力してください。");
      }

      const endpoint = isRegisterMode
        ? "/api/auth/register"
        : "/api/auth/login";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          username,
          password
        })
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
          (isRegisterMode
            ? "アカウントの作成に失敗しました。"
            : "ログインに失敗しました。")
        );
      }

      await saveSession(result.session);

      const { data, error } =
        await supabaseClient.auth.getUser();

      if (error) throw error;

      currentUser = data.user;

      // サーバーから返されたユーザー名も利用できるようにする
      if (result.user?.username) {
        currentUser = {
          ...currentUser,
          username: result.user.username
        };
      }

      updateAuthUI();
      hideAuthModal();

      alert(
        isRegisterMode
          ? "アカウントを作成しました！"
          : "ログインしました！"
      );

    } catch (error) {
      console.error("Auth error:", error);
      showMessage(
        error.message || "認証に失敗しました。",
        true
      );

    } finally {
      authSubmit.disabled = false;
      authSubmit.textContent = isRegisterMode
        ? "アカウントを作成"
        : "ログイン";
    }
  });

  // ======================================
  // LOGOUT
  // ======================================

  async function logout() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert("ログアウトに失敗しました。");
      console.error(error);
      return;
    }

    currentUser = null;
    updateAuthUI();
    hideUploadModal();

    alert("ログアウトしました。");
  }

  // ======================================
  // SESSION
  // ======================================

  async function initializeAuth() {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) {
      console.error("Session error:", error);
    }

    currentUser = data?.session?.user || null;

    updateAuthUI();

    supabaseClient.auth.onAuthStateChange(
      (_event, session) => {
        currentUser = session?.user || null;
        updateAuthUI();
      }
    );
  }

  // ======================================
  // MODALS
  // ======================================

  openUpload?.addEventListener("click", showUploadModal);
  emptyUpload?.addEventListener("click", showUploadModal);
  closeUpload?.addEventListener("click", hideUploadModal);

  uploadModal.addEventListener("click", event => {
    if (event.target === uploadModal) {
      hideUploadModal();
    }
  });

  // ======================================
  // VIDEO CARD
  // ======================================

  function createVideoCard(video) {
    const card = document.createElement("article");
    card.className = "video-card";

    card.dataset.title = video.title || "";
    card.dataset.category = video.category || "other";

    const player = document.createElement("video");
    player.className = "video-player";
    player.src = video.video_url;
    player.controls = true;
    player.preload = "metadata";
    player.playsInline = true;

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

      searchInput.value = "";

      renderVideos();
    });
  });

  // ======================================
  // VIDEO UPLOAD
  // ======================================

  uploadForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
      hideUploadModal();
      showAuthModal(false);
      showMessage("投稿するにはログインしてください。", true);
      return;
    }

    const file = document.getElementById("video-file").files[0];

    if (!file) {
      alert("動画ファイルを選択してください。");
      return;
    }

    const submitButton = uploadForm.querySelector(
      'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "投稿中...";

    try {
      const {
        data: sessionData,
        error: sessionError
      } = await supabaseClient.auth.getSession();

      if (sessionError) throw sessionError;

      const accessToken = sessionData.session?.access_token;

      if (!accessToken) {
        throw new Error("ログイン情報がありません。再ログインしてください。");
      }

      const formData = new FormData();

      formData.append("video", file);
      formData.append(
        "title",
        document.getElementById("video-title").value.trim()
      );

      formData.append(
        "uploader",
        document.getElementById("uploader-name").value.trim() ||
        getDisplayName(currentUser)
      );

      formData.append(
        "description",
        document.getElementById("video-description").value.trim()
      );

      formData.append(
        "category",
        document.getElementById("video-category").value
      );

      const response = await fetch("/api/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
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
      searchInput.value = "";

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

  console.log("JIWA TUBE FRONTEND 4.0");

  await initializeAuth();
  await loadVideos();

});
