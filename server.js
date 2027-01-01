
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// 基本設定
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静的ファイル
app.use(express.static(__dirname));

// ホームページ
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// APIテスト
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    service: "JIWA TUBE",
    message: "JIWA TUBE is running!"
  });
});

// サーバー起動
app.listen(PORT, "0.0.0.0", () => {
  console.log(`JIWA TUBE running on port ${PORT}`);
});
