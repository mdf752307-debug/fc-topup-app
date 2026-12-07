// FC Top Up — Serverless Free Fire UID Check
// API key এখানে লেখা হবে না। Hosting-এর Environment Variable থেকে নেওয়া হবে.

export default async function handler(req, res) {
  const uid = String(req.query?.uid || "").trim();
  const region = String(req.query?.region || "BD").trim().toUpperCase();

  // UID না থাকলে request reject
  if (!uid) {
    return res.status(400).json({
      success: false,
      message: "UID দিন"
    });
  }

  // Serverless hosting-এর environment variable থেকে API key নেওয়া
  const apiKey = process.env.GAMES_KINBO_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      success: false,
      message: "API key server-এ সেট করা নেই"
    });
  }

  try {
    // GamesKinbo Free Fire Info API-তে request
    const response = await fetch(
      "https://api.gameskinbo.com/ff-info/get?uid=" +
      encodeURIComponent(uid) +
      "&region=" +
      encodeURIComponent(region),
      {
        headers: {
          "x-api-key": apiKey
        }
      }
    );

    const data = await response.json();

    // API error হলে
    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        message: "Player তথ্য পাওয়া যায়নি",
        data
      });
    }

    const playerName = data?.AccountInfo?.AccountName || null;

    // Website-এ প্রয়োজনীয় তথ্য পাঠানো
    return res.status(200).json({
      success: true,
      uid,
      region,
      playerName
    });

  } catch (error) {
    // Network/API connection error
    return res.status(500).json({
      success: false,
      message: "API connection error"
    });
  }
}
