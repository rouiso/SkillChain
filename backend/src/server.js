require("dotenv").config();
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const initSqlJs = require("sql.js");

const app = express();
const port = Number(process.env.PORT || 3001);
const dataDir = path.join(__dirname, "..", "data");
const storageDir = path.join(__dirname, "..", "storage");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(storageDir, { recursive: true });
let db;
const dbPath = path.join(dataDir, "certichain.db");
const saveDb = () => fs.writeFileSync(dbPath, Buffer.from(db.export()));
const query = (sql, params = []) => {
  const statement = db.prepare(sql);
  statement.bind(params);
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
};
const one = (sql, params = []) => query(sql, params)[0];
const run = (sql, params = []) => { db.run(sql, params); saveDb(); };

app.use(cors());
app.use(express.json());
const upload = multer({
  dest: storageDir,
  limits: { fileSize: Number(process.env.MAX_PDF_BYTES || 10485760) },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype === "application/pdf")
});
const auth = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Authentication required" });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET || "development-only-secret"); next(); }
  catch { return res.status(401).json({ error: "Invalid or expired token" }); }
};
const admin = (req, res, next) => req.user.role === "admin" ? next() : res.status(403).json({ error: "Administrator access required" });

app.post("/api/auth/login", (req, res) => {
  const user = one("SELECT * FROM users WHERE email = ?", [req.body.email]);
  if (!user || !bcrypt.compareSync(req.body.password || "", user.password_hash)) return res.status(401).json({ error: "Invalid credentials" });
  res.json({ token: jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET || "development-only-secret", { expiresIn: "8h" }) });
});

app.post("/api/admin/certificates", auth, admin, upload.single("pdf"), (req, res) => {
  if (!req.file || !req.body.certificateId) return res.status(400).json({ error: "Certificate ID and PDF are required" });
  const id = String(req.body.certificateId).trim();
  if (!id || one("SELECT id FROM certificates WHERE id = ?", [id])) return res.status(409).json({ error: "Certificate ID already exists" });
  const hash = crypto.createHash("sha256").update(fs.readFileSync(req.file.path)).digest("hex");
  run("INSERT INTO certificates (id, file_name, storage_name, status, created_at) VALUES (?, ?, ?, ?, ?)", [id, req.file.originalname, path.basename(req.file.path), "pending", new Date().toISOString()]);
  res.status(201).json({ certificateId: id, documentHash: hash });
});

app.get("/api/admin/certificates", auth, admin, (_req, res) => res.json(query("SELECT id, file_name, tx_hash, status, created_at FROM certificates ORDER BY created_at DESC")));
app.patch("/api/admin/certificates/:id/transaction", auth, admin, (req, res) => {
  if (!one("SELECT id FROM certificates WHERE id = ?", [req.params.id])) return res.status(404).json({ error: "Certificate not found" });
  run("UPDATE certificates SET tx_hash = ?, status = ? WHERE id = ?", [req.body.txHash, "issued", req.params.id]);
  res.json({ ok: true });
});
app.get("/api/certificates/:id/file", auth, (req, res) => {
  const item = one("SELECT * FROM certificates WHERE id = ?", [req.params.id]);
  if (!item) return res.status(404).json({ error: "Certificate not found" });
  res.download(path.join(storageDir, item.storage_name), item.file_name);
});
app.use((error, _req, res, _next) => res.status(400).json({ error: error.message || "Invalid request" }));
initSqlJs().then(SQL => {
  db = fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database();
  db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS certificates (id TEXT PRIMARY KEY, student_id INTEGER, file_name TEXT NOT NULL, storage_name TEXT NOT NULL, tx_hash TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL);`);
  if (!one("SELECT id FROM users WHERE email = ?", ["admin@certichain.local"])) run("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)", ["admin@certichain.local", bcrypt.hashSync("change-me", 12), "admin"]);
  saveDb();
  app.listen(port, () => console.log(`CertiChain API listening on http://localhost:${port}`));
}).catch(error => { console.error("Could not initialize SQLite:", error); process.exitCode = 1; });
