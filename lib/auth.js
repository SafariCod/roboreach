// Shared admin session check. Sessions are created by /api/admin/login and
// stored in KV as session:<token> with a 12-hour expiry.

export function getCookie(cookieHeader, name) {
  for (const part of (cookieHeader || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return "";
}

export async function isAuthenticated(request, env) {
  if (!env.ROBOREACH_KV) return false;
  const token = getCookie(request.headers.get("Cookie"), "admin_session");
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return false;
  return (await env.ROBOREACH_KV.get(`session:${token}`)) === "1";
}
