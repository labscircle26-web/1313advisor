const crypto = require("crypto");
const { ensureSchema } = require("../lib/reminders-db");

const CONSENT_TEXT =
  "I agree to receive one WhatsApp reminder before the LIC premium due date I entered from Dhillon LIC Insurance. I can cancel this reminder using the cancellation link. I understand this is an independent agent website.";

function indiaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function getBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const body = getBody(req);
  if (body.website) {
    return res.status(200).json({ ok: true, message: "Request received." });
  }

  const customerName = String(body.name || "").replace(/\s+/g, " ").trim();
  const rawPhone = String(body.phone || "").replace(/[^\d+]/g, "");
  const digits = rawPhone.replace(/\D/g, "");
  const phone = digits.length === 10 ? "91" + digits : digits;
  const dueDate = String(body.dueDate || "");
  const reminderDays = Number(body.reminderDays);
  const consent = body.consent === true;

  if (customerName.length < 2 || customerName.length > 80) {
    return res.status(400).json({ error: "Enter your name (2–80 characters)." });
  }
  if (!/^91[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number." });
  }
  const parsedDueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ? new Date(dueDate + "T00:00:00Z")
    : new Date(NaN);
  if (Number.isNaN(parsedDueDate.getTime()) ||
      parsedDueDate.toISOString().slice(0, 10) !== dueDate) {
    return res.status(400).json({ error: "Choose a valid premium due date." });
  }

  const today = indiaToday();
  const maxDate = new Date(Date.now() + 366 * 86400000);
  const maxDateInIndia = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(maxDate);
  if (dueDate < today || dueDate > maxDateInIndia) {
    return res.status(400).json({ error: "Choose a due date from today up to one year ahead." });
  }
  if (![3, 7].includes(reminderDays)) {
    return res.status(400).json({ error: "Choose a reminder 3 or 7 days before the due date." });
  }
  if (!consent) {
    return res.status(400).json({ error: "Please agree to receive the WhatsApp reminder." });
  }

  try {
    const db = await ensureSchema();
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    const clientIp = forwarded || String(req.socket && req.socket.remoteAddress || "unknown");
    const requestHash = crypto.createHmac(
      "sha256",
      process.env.RATE_LIMIT_SALT || process.env.CRON_SECRET || "1313-reminder-abuse-protection"
    ).update(clientIp).digest("hex");
    const recentRequests = await db.query(
      "SELECT COUNT(*)::int AS total FROM lic_premium_reminders " +
      "WHERE request_hash = $1 AND created_at > NOW() - INTERVAL '24 hours'",
      [requestHash]
    );
    if (recentRequests.rows[0].total >= 8) {
      return res.status(429).json({ error: "Too many reminder requests from this connection. Please try again tomorrow." });
    }

    const active = await db.query(
      "SELECT COUNT(*)::int AS total FROM lic_premium_reminders " +
      "WHERE phone_e164 = $1 AND status IN ('active','processing')",
      [phone]
    );
    if (active.rows[0].total >= 5) {
      return res.status(429).json({ error: "This number already has 5 active reminders. Cancel an old reminder before adding another." });
    }

    const duplicate = await db.query(
      "SELECT 1 FROM lic_premium_reminders " +
      "WHERE phone_e164 = $1 AND due_date = $2 AND status IN ('active','processing') LIMIT 1",
      [phone, dueDate]
    );
    if (duplicate.rowCount) {
      return res.status(409).json({ error: "A reminder for this number and due date already exists." });
    }

    const token = crypto.randomBytes(32).toString("hex");
    await db.query(
      "INSERT INTO lic_premium_reminders " +
      "(customer_name, phone_e164, due_date, reminder_days, consent_text, unsubscribe_token, request_hash) " +
      "VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [customerName, phone, dueDate, reminderDays, CONSENT_TEXT, token, requestHash]
    );

    const siteUrl = String(process.env.SITE_URL || "https://1313advisor.vercel.app").replace(/\/+$/, "");
    const cancelUrl = siteUrl + "/reminder-cancel.html?token=" + token;
    const messagingReady = Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env.WHATSAPP_TEMPLATE_NAME &&
      process.env.CRON_SECRET
    );

    return res.status(201).json({
      ok: true,
      automaticMessagingReady: messagingReady,
      cancelUrl,
      message: messagingReady
        ? "Your reminder request has been saved."
        : "Your request has been saved. Automatic WhatsApp delivery is not active yet; the service still needs WhatsApp Business credentials and an approved template."
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "A reminder for this number and due date already exists." });
    }
    console.error("Reminder request failed:", error.message);
    const code = error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 500;
    return res.status(code).json({
      error: code === 503
        ? "The reminder database is not connected yet."
        : "Could not save your reminder. Please try again later."
    });
  }
};
