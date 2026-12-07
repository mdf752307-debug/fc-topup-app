const express = require("express");

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(__dirname));

const API_KEY = process.env.GAMES_KINBO_API_KEY;

app.get("/api/player", async (req, res) => {
  const uid = String(req.query.uid || "").trim();
  const region = String(req.query.region || "BD").trim().toUpperCase();

  if (!uid) {
    return res.status(400).json({
      success: false,
      message: "UID দিন"
    });
  }

  if (!API_KEY) {
    return res.status(500).json({
      success: false,
      message: "API key server-এ সেট করা নেই"
    });
  }

  try {
    const response = await fetch(
      `https://api.gameskinbo.com/ff-info/get?uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(region)}`,
      {
        headers: {
          "x-api-key": API_KEY
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: "Player তথ্য পাওয়া যায়নি",
        data
      });
    }

    const playerName = data?.AccountInfo?.AccountName || null;

    res.json({
      success: true,
      uid,
      region,
      playerName,
      data
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: "API connection error"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`FC Top Up server running on http://127.0.0.1:${PORT}`);
});
