const { ensureSchema } = require("../lib/reminders-db");

const PAYMENT_URL = "https://ebiz.licindia.in/D2CPM/";

function dueDateLabel(isoDate) {
  const date = new Date(isoDate + "T00:00:00Z");
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
  }).format(date);
}

async function sendWhatsApp(row) {
  const version = process.env.WHATSAPP_GRAPH_API_VERSION || "v27.0";
  const endpoint = "https://graph.facebook.com/" + version + "/" +
    encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID) + "/messages";
  const siteUrl = String(process.env.SITE_URL || "https://1313advisor.vercel.app").replace(/\/+$/, "");
  const cancelUrl = siteUrl + "/reminder-cancel.html?token=" + row.unsubscribe_token;
  const parameters = [
    row.customer_name,
    process.env.AGENT_DISPLAY_NAME || "Mr. Dhillon",
    dueDateLabel(row.due_date),
    PAYMENT_URL,
    cancelUrl
  ].map((value) => ({ type: "text", text: String(value) }));

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + process.env.WHATSAPP_ACCESS_TOKEN,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: row.phone_e164,
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE_NAME,
        language: { code: process.env.WHATSAPP_LANGUAGE_CODE || "en_US" },
        components: [{ type: "body", parameters }]
      }
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload && payload.error && payload.error.message
      ? payload.error.message
      : "WhatsApp API rejected the reminder.";
    throw new Error(detail);
  }
  return payload && payload.messages && payload.messages[0]
    ? payload.messages[0].id
    : null;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== "Bearer " + secret) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const required = [
    "WHATSAPP_ACCESS_TOKEN",
    "WHATSAPP_PHONE_NUMBER_ID",
    "WHATSAPP_TEMPLATE_NAME"
  ];
  const missing = required.filter((key) => !process.env[key]);

  try {
    const db = await ensureSchema();
    await db.query(
      "DELETE FROM lic_premium_reminders " +
      "WHERE due_date < ((NOW() AT TIME ZONE 'Asia/Kolkata')::date - 30)"
    );

    if (missing.length) {
      return res.status(200).json({
        ok: true,
        disabled: true,
        message: "Reminder records are stored, but WhatsApp sending is not configured.",
        missing
      });
    }

    const claimed = await db.query(
      "WITH candidates AS (" +
      " SELECT id FROM lic_premium_reminders" +
      " WHERE sent_at IS NULL" +
      " AND due_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date" +
      " AND due_date - reminder_days <= (NOW() AT TIME ZONE 'Asia/Kolkata')::date" +
      " AND (" +
      "   (status = 'active' AND next_attempt_at <= NOW())" +
      "   OR (status = 'processing' AND processing_at < NOW() - INTERVAL '30 minutes')" +
      " )" +
      " ORDER BY due_date ASC" +
      " FOR UPDATE SKIP LOCKED LIMIT 30" +
      ")" +
      " UPDATE lic_premium_reminders AS r" +
      " SET status = 'processing', processing_at = NOW(), attempt_count = r.attempt_count + 1" +
      " FROM candidates WHERE r.id = candidates.id" +
      " RETURNING r.id, r.customer_name, r.phone_e164, TO_CHAR(r.due_date, 'YYYY-MM-DD') AS due_date," +
      " r.unsubscribe_token, r.attempt_count"
    );

    let sent = 0;
    let failed = 0;
    for (const row of claimed.rows) {
      try {
        await sendWhatsApp(row);
        await db.query(
          "UPDATE lic_premium_reminders SET status = 'sent', sent_at = NOW(), " +
          "processing_at = NULL, last_error = NULL WHERE id = $1",
          [row.id]
        );
        sent += 1;
      } catch (error) {
        await db.query(
          "UPDATE lic_premium_reminders SET status = $2, processing_at = NULL, " +
          "next_attempt_at = NOW() + INTERVAL '1 day', last_error = $3 WHERE id = $1",
          [row.id, row.attempt_count >= 3 ? "failed" : "active", String(error.message || error).slice(0, 500)]
        );
        failed += 1;
      }
    }

    return res.status(200).json({
      ok: true,
      examined: claimed.rowCount,
      sent,
      failed,
      note: "Unsent reminders are retried on the next daily run, up to three attempts."
    });
  } catch (error) {
    console.error("Reminder cron failed:", error.message);
    return res.status(500).json({ error: "Reminder run failed." });
  }
};
module.exports.config = { maxDuration: 60 };
