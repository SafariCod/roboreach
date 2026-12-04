// Email alerts for form submissions, sent through Resend (https://resend.com).
// Submissions are always saved to KV first; email is a best-effort extra.
//
// Cloudflare Pages > Settings > Variables and Secrets:
//   RESEND_API_KEY  (secret, required to send; without it no email is sent)
//   NOTIFY_TO       (optional, default contact@roboreachfoundation.org)
//   NOTIFY_SPONSORS_TO (optional, default sponsors@roboreachfoundation.org; used for sponsorship messages)
//   NOTIFY_FROM     (optional, default "RoboReach Website <website@roboreachfoundation.org>";
//                    the domain must be verified in Resend)

const LABELS = {
  name: "Name", email: "Email", organization: "Organization", subject: "Topic", message: "Message",
  parent_name: "Parent/guardian", parent_email: "Email", parent_phone: "Phone", student_count: "Students",
  grade_band: "School level", camp_block: "Preferred block", camp_notes: "Notes"
};

const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

export function notifySubmission(context, { title, data, replyTo, to }) {
  const { env } = context;
  if (!env.RESEND_API_KEY) return;

  const lines = Object.entries(data)
    .filter(([, v]) => v)
    .map(([k, v]) => `${LABELS[k] || k}: ${String(v).slice(0, 5000)}`);
  const text = `${lines.join("\n")}\n\nView all submissions: https://roboreachfoundation.org/admin-login.html`;

  const body = {
    from: env.NOTIFY_FROM || "RoboReach Website <website@roboreachfoundation.org>",
    to: [to || env.NOTIFY_TO || "contact@roboreachfoundation.org"],
    subject: String(title).replace(/[\r\n]+/g, " ").slice(0, 200),
    text
  };
  if (replyTo && EMAIL_RE.test(replyTo) && replyTo.length < 255) body.reply_to = replyTo;

  const send = fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
    .then(async (r) => { if (!r.ok) console.error("Resend error", r.status, await r.text()); })
    .catch((e) => console.error("Resend request failed", e));

  // Let the response return immediately; finish sending in the background.
  if (typeof context.waitUntil === "function") context.waitUntil(send);
}
