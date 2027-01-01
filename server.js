
const express = require("express");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
// ======================================
// UPLOAD RATE LIMIT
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

  next();
}
const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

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
// AUTH HELPERS
// ======================================

function normalizeUsername(username) {
  return String(username || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase();
}

// 内部認証用メールアドレスを生成
// 利用者がメールアドレスを入力する必要はない
function createInternalEmail(usernameKey) {
  const hash = crypto
    .createHash("sha256")
    .update(usernameKey)
    .digest("hex");

  return `u-${hash}@accounts.jiwatube.invalid`;
}

function validateUsername(username) {
  if (!username || username.length < 1 || username.length > 30) {
    return "ユーザー名は1〜30文字で入力してください。";
  }

  if (/[\u0000-\u001F\u007F]/.test(username)) {
    return "ユーザー名に使用できない文字が含まれています。";
  }

  return null;
}

function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "パスワードは8文字以上にしてください。";
  }

  if (password.length > 128) {
    return "パスワードが長すぎます。";
  }

  return null;
}

// ======================================
// SIMPLE AUTH RATE LIMIT
// ======================================

const authAttempts = new Map();

function authRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const limit = 10;
  const windowMs = 15 * 60 * 1000;

  let record = authAttempts.get(key);

  if (!record || now - record.start > windowMs) {
    record = {
      start: now,
      count: 0
    };
  }

  record.count++;
  authAttempts.set(key, record);

  if (authAttempts.size > 5000) {
    for (const [ip, item] of authAttempts) {
      if (now - item.start > windowMs) {
        authAttempts.delete(ip);
      }
    }
  }

  if (record.count > limit) {
    return res.status(429).json({
      success: false,
      message: "試行回数が多すぎます。15分ほど待ってください。"
    });
  }

  next();
}

// ======================================
// SUPABASE AUTH JWT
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

    const { data, error } =
      await supabase.auth.getUser(accessToken);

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
// REGISTER
// ======================================

app.post("/api/auth/register", authRateLimit, async (req, res) => {
  let createdUserId = null;

  try {
    const username = String(req.body.username || "")
      .normalize("NFKC")
      .trim();

    const usernameKey = normalizeUsername(username);
    const password = req.body.password;

    const usernameError = validateUsername(username);
    const passwordError = validatePassword(password);

    if (usernameError) {
      return res.status(400).json({
        success: false,
        message: usernameError
      });
    }

    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError
      });
    }

    const authEmail = createInternalEmail(usernameKey);

    // Supabase Authでユーザーを作成
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: authEmail,
        password,
        email_confirm: true,
        user_metadata: {
          display_name: username
        }
      });

    if (authError) {
      console.error("Register Auth error:", authError);

      return res.status(400).json({
        success: false,
        message: "アカウントを作成できませんでした。ユーザー名を確認してください。"
      });
    }

    createdUserId = authData.user.id;

    // プロフィールを保存
    const { error: profileError } = await supabase
      .from("profiles")
      .insert({
        id: createdUserId,
        username,
        username_key: usernameKey,
        auth_email: authEmail
      });

    if (profileError) {
      console.error("Profile error:", profileError);

      // プロフィール保存失敗時はAuthユーザーも削除
      await supabase.auth.admin.deleteUser(createdUserId);
      createdUserId = null;

      return res.status(409).json({
        success: false,
        message: "そのユーザー名はすでに使用されています。"
      });
    }

    // 登録後にログイン
    const { data: loginData, error: loginError } =
      await supabase.auth.signInWithPassword({
        email: authEmail,
        password
      });

    if (loginError || !loginData.session) {
      console.error("Auto login error:", loginError);

      return res.status(500).json({
        success: false,
        message: "登録は完了しました。ログイン画面からログインしてください。"
      });
    }

    res.status(201).json({
      success: true,
      message: "アカウントを作成しました！",
      session: loginData.session,
      user: {
        id: createdUserId,
        username
      }
    });

  } catch (error) {
    console.error("Register error:", error);

    if (createdUserId) {
      await supabase.auth.admin.deleteUser(createdUserId);
    }

    res.status(500).json({
      success: false,
      message: "登録に失敗しました。"
    });
  }
});

// ======================================
// LOGIN
// ======================================

app.post("/api/auth/login", authRateLimit, async (req, res) => {
  try {
    const username = String(req.body.username || "")
      .normalize("NFKC")
      .trim();

    const usernameKey = normalizeUsername(username);
    const password = req.body.password;

    if (!usernameKey || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "ユーザー名とパスワードを入力してください。"
      });
    }

    // ユーザー名からプロフィールを検索
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, auth_email")
      .eq("username_key", usernameKey)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return res.status(401).json({
        success: false,
        message: "ユーザー名またはパスワードが違います。"
      });
    }

    // Supabase Authでパスワードを検証
    const { data, error } =
      await supabase.auth.signInWithPassword({
        email: profile.auth_email,
        password
      });

    if (error || !data.session) {
      return res.status(401).json({
        success: false,
        message: "ユーザー名またはパスワードが違います。"
      });
    }

    res.json({
      success: true,
      message: "ログインしました！",
      session: data.session,
      user: {
        id: profile.id,
        username: profile.username
      }
    });

  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "ログインに失敗しました。"
    });
  }
});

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
    version: "4.0.0",
    storage: "connected",
    authentication: "username-password"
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

      const { data: video, error: databaseError } = await supabase
        .from("videos")
        .insert({
          title,
          uploader: uploader || "匿名",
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

  res.status(400).json({
    success: false,
    message: error.message || "リクエストに失敗しました。"
  });
});

// ======================================
// START SERVER
// ======================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE v4.0.0 running on port ${PORT}`);
});
