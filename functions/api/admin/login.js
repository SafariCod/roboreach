// Admin login. The passcode is ONLY read from the ADMIN_PASSCODE secret in
// Cloudflare Pages settings; it is never stored in this repository.
// Wrong guesses are limited per IP address to stop brute-forcing.

const MAX_FAILS = 8;          // wrong attempts allowed...
const WINDOW_SECONDS = 900;   // ...per 15 minutes, per IP

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.ROBOREACH_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  const expected = String(env.ADMIN_PASSCODE || "");
  if (expected.length < 8) {
    // Refuse to work with a missing or weak passcode rather than fall back to a default.
    return json({ error: "Admin login is not configured. Set ADMIN_PASSCODE (8+ characters) in Cloudflare." }, 503);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const failKey = `loginfail:${ip}`;
  const fails = Number(await env.ROBOREACH_KV.get(failKey)) || 0;
  if (fails >= MAX_FAILS) {
    return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (!(await safeEqual(String(payload.passcode || ""), expected))) {
    await env.ROBOREACH_KV.put(failKey, String(fails + 1), { expirationTtl: WINDOW_SECONDS });
    return json({ error: "Unauthorized" }, 401);
  }

  await env.ROBOREACH_KV.delete(failKey);
  const token = crypto.randomUUID();
  await env.ROBOREACH_KV.put(`session:${token}`, "1", { expirationTtl: 60 * 60 * 12 });

  return json(
    { ok: true },
    200,
    {
      "Set-Cookie": `admin_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`
    }
  );
}

// Compare SHA-256 digests so timing doesn't leak how much of the passcode matched.
async function safeEqual(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b))
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}
