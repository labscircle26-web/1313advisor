const { ensureSchema } = require("../lib/reminders-db");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const body = req.body && typeof req.body === "object"
    ? req.body
    : (() => { try { return JSON.parse(String(req.body || "{}")); } catch { return {}; } })();
  const token = String(body.token || "");
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return res.status(400).json({ error: "This cancellation link is invalid." });
  }

  try {
    const db = await ensureSchema();
    await db.query(
      "DELETE FROM lic_premium_reminders WHERE unsubscribe_token = $1",
      [token]
    );
    return res.status(200).json({
      ok: true,
      message: "This reminder has been cancelled or was already removed."
    });
  } catch (error) {
    console.error("Reminder cancellation failed:", error.message);
    return res.status(500).json({ error: "Could not cancel this reminder. Please try again later." });
  }
};
