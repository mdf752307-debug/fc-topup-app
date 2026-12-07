// FC Top Up — Cloudflare Worker
// Free Fire UID → Player Name API

addEventListener("fetch", event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);

  // শুধু /api/player endpoint
  if (url.pathname !== "/api/player") {
    return new Response("Not Found", { status: 404 });
  }

  // UID এবং region নেওয়া
  const uid = (url.searchParams.get("uid") || "").trim();
  const region = (url.searchParams.get("region") || "BD").trim().toUpperCase();

  if (!uid) {
    return jsonResponse(
      { success: false, message: "UID দিন" },
      400
    );
  }

  // Cloudflare Secret থেকে API key নেওয়া
  const apiKey = typeof GAMES_KINBO_API_KEY !== "undefined"
    ? GAMES_KINBO_API_KEY
    : null;

  if (!apiKey) {
    return jsonResponse(
      { success: false, message: "API key server-এ সেট করা নেই" },
      500
    );
  }

  try {
    const apiUrl =
      "https://api.gameskinbo.com/ff-info/get?uid=" +
      encodeURIComponent(uid) +
      "&region=" +
      encodeURIComponent(region);

    const response = await fetch(apiUrl, {
      headers: {
        "x-api-key": apiKey
      }
    });

    const data = await response.json();

    if (!response.ok) {
      return jsonResponse(
        {
          success: false,
          message: "Player তথ্য পাওয়া যায়নি"
        },
        response.status
      );
    }

    const playerName = data?.AccountInfo?.AccountName || null;

    return jsonResponse({
      success: true,
      uid: uid,
      region: region,
      playerName: playerName
    });

  } catch (error) {
    return jsonResponse(
      {
        success: false,
        message: "API connection error"
      },
      500
    );
  }
}

function jsonResponse(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
