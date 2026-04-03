const router = require("express").Router();
const bcrypt = require("bcryptjs");
const { body, validationResult } = require("express-validator");
const db = require("../db");
const { authenticate, authorize } = require("../middleware/auth");

// All user routes require admin
router.use(authenticate, authorize("admin"));

router.get("/", (req, res) => {
  const users = db.prepare("SELECT id, name, email, role, status, created_at FROM users").all();
  res.json(users);
});

router.get("/:id", (req, res) => {
  const user = db.prepare("SELECT id, name, email, role, status, created_at FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(user);
});

router.patch(
  "/:id",
  [
    body("role").optional().isIn(["admin", "analyst", "viewer"]),
    body("status").optional().isIn(["active", "inactive"]),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const user = db.prepare("SELECT id FROM users WHERE id = ?").get(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    const { role, status, name, password } = req.body;
    const fields = [];
    const values = [];

    if (role) { fields.push("role = ?"); values.push(role); }
    if (status) { fields.push("status = ?"); values.push(status); }
    if (name) { fields.push("name = ?"); values.push(name); }
    if (password) { fields.push("password = ?"); values.push(bcrypt.hashSync(password, 10)); }

    if (!fields.length) return res.status(400).json({ error: "No fields to update" });

    values.push(req.params.id);
    db.prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`).run(...values);
    res.json({ message: "User updated" });
  }
);

router.delete("/:id", (req, res) => {
  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  if (parseInt(req.params.id) === req.user.id)
    return res.status(400).json({ error: "Cannot delete yourself" });
  db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
  res.json({ message: "User deleted" });
});

module.exports = router;
