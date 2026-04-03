const router = require("express").Router();
const { body, query, validationResult } = require("express-validator");
const db = require("../db");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate);

// GET /records — all roles, with optional filters + pagination
router.get(
  "/",
  [
    query("type").optional().isIn(["income", "expense"]),
    query("page").optional().isInt({ min: 1 }),
    query("limit").optional().isInt({ min: 1, max: 100 }),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { type, category, date_from, date_to, page = 1, limit = 20 } = req.query;
    const conditions = ["deleted = 0"];
    const params = [];

    if (type) { conditions.push("type = ?"); params.push(type); }
    if (category) { conditions.push("category = ?"); params.push(category); }
    if (date_from) { conditions.push("date >= ?"); params.push(date_from); }
    if (date_to) { conditions.push("date <= ?"); params.push(date_to); }

    const where = conditions.join(" AND ");
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const total = db.prepare(`SELECT COUNT(*) as count FROM records WHERE ${where}`).get(...params).count;
    const records = db.prepare(`SELECT * FROM records WHERE ${where} ORDER BY date DESC LIMIT ? OFFSET ?`).all(...params, parseInt(limit), offset);

    res.json({ total, page: parseInt(page), limit: parseInt(limit), records });
  }
);

router.get("/:id", (req, res) => {
  const record = db.prepare("SELECT * FROM records WHERE id = ? AND deleted = 0").get(req.params.id);
  if (!record) return res.status(404).json({ error: "Record not found" });
  res.json(record);
});

// POST — admin and analyst only
router.post(
  "/",
  authorize("admin", "analyst"),
  [
    body("amount").isFloat({ gt: 0 }).withMessage("Amount must be positive"),
    body("type").isIn(["income", "expense"]).withMessage("Type must be income or expense"),
    body("category").notEmpty().withMessage("Category is required"),
    body("date").isISO8601().withMessage("Date must be ISO8601 format"),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { amount, type, category, date, notes } = req.body;
    const result = db
      .prepare("INSERT INTO records (amount, type, category, date, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)")
      .run(amount, type, category, date, notes || null, req.user.id);
    res.status(201).json({ message: "Record created", id: result.lastInsertRowid });
  }
);

// PATCH — admin and analyst only
router.patch(
  "/:id",
  authorize("admin", "analyst"),
  [
    body("amount").optional().isFloat({ gt: 0 }),
    body("type").optional().isIn(["income", "expense"]),
    body("date").optional().isISO8601(),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const record = db.prepare("SELECT id FROM records WHERE id = ? AND deleted = 0").get(req.params.id);
    if (!record) return res.status(404).json({ error: "Record not found" });

    const { amount, type, category, date, notes } = req.body;
    const fields = [];
    const values = [];

    if (amount !== undefined) { fields.push("amount = ?"); values.push(amount); }
    if (type) { fields.push("type = ?"); values.push(type); }
    if (category) { fields.push("category = ?"); values.push(category); }
    if (date) { fields.push("date = ?"); values.push(date); }
    if (notes !== undefined) { fields.push("notes = ?"); values.push(notes); }

    if (!fields.length) return res.status(400).json({ error: "No fields to update" });

    fields.push("updated_at = datetime('now')");
    values.push(req.params.id);
    db.prepare(`UPDATE records SET ${fields.join(", ")} WHERE id = ?`).run(...values);
    res.json({ message: "Record updated" });
  }
);

// DELETE — soft delete, admin only
router.delete("/:id", authorize("admin"), (req, res) => {
  const record = db.prepare("SELECT id FROM records WHERE id = ? AND deleted = 0").get(req.params.id);
  if (!record) return res.status(404).json({ error: "Record not found" });
  db.prepare("UPDATE records SET deleted = 1 WHERE id = ?").run(req.params.id);
  res.json({ message: "Record deleted" });
});

module.exports = router;
