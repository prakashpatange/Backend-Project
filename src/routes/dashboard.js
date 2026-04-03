const router = require("express").Router();
const db = require("../db");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

// GET /dashboard/summary — totals, net balance
router.get("/summary", (req, res) => {
  const totals = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expenses,
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0) AS net_balance
    FROM records WHERE deleted = 0
  `).get();
  res.json(totals);
});

// GET /dashboard/by-category — category-wise totals
router.get("/by-category", (req, res) => {
  const rows = db.prepare(`
    SELECT category, type,
      SUM(amount) AS total,
      COUNT(*) AS count
    FROM records WHERE deleted = 0
    GROUP BY category, type
    ORDER BY total DESC
  `).all();
  res.json(rows);
});

// GET /dashboard/trends?period=monthly|weekly — aggregated trends
router.get("/trends", (req, res) => {
  const { period = "monthly" } = req.query;
  const format = period === "weekly" ? "%Y-W%W" : "%Y-%m";

  const rows = db.prepare(`
    SELECT
      strftime(?, date) AS period,
      type,
      SUM(amount) AS total,
      COUNT(*) AS count
    FROM records WHERE deleted = 0
    GROUP BY period, type
    ORDER BY period DESC
    LIMIT 24
  `).all(format);
  res.json(rows);
});

// GET /dashboard/recent — last 10 transactions
router.get("/recent", (req, res) => {
  const rows = db.prepare(`
    SELECT id, amount, type, category, date, notes
    FROM records WHERE deleted = 0
    ORDER BY created_at DESC LIMIT 10
  `).all();
  res.json(rows);
});

module.exports = router;
