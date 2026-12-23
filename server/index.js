import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "blog.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE, password TEXT NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS posts (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
 title TEXT NOT NULL, content TEXT NOT NULL, category TEXT DEFAULT 'General',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS comments (
 id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL,
 user_id INTEGER NOT NULL, content TEXT NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
`);
db.pragma("foreign_keys = ON");

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));
const PORT = process.env.PORT || 5000;
const SECRET = process.env.JWT_SECRET || "development-secret-change-before-deploy";

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ message: "Authentication required." });
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { return res.status(401).json({ message: "Session expired. Please log in again." }); }
}
function safeUser(user) { return { id: user.id, name: user.name, email: user.email }; }
function makeToken(user) { return jwt.sign(safeUser(user), SECRET, { expiresIn: "7d" }); }

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "blog-platform-api" }));

app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ message: "Name, email and password are required." });
  if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters." });
  try {
    const result = db.prepare("INSERT INTO users (name,email,password) VALUES (?,?,?)")
      .run(name.trim(), email.trim().toLowerCase(), bcrypt.hashSync(password, 12));
    const user = db.prepare("SELECT * FROM users WHERE id=?").get(result.lastInsertRowid);
    res.status(201).json({ token: makeToken(user), user: safeUser(user) });
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return res.status(409).json({ message: "An account with this email already exists." });
    res.status(500).json({ message: "Could not create account." });
  }
});
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare("SELECT * FROM users WHERE email=?").get((email || "").trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password || "", user.password)) return res.status(401).json({ message: "Invalid email or password." });
  res.json({ token: makeToken(user), user: safeUser(user) });
});
app.get("/api/auth/me", auth, (req, res) => res.json({ user: req.user }));

app.get("/api/posts", (req, res) => {
  const q = (req.query.q || "").trim();
  const posts = db.prepare(`
    SELECT p.id,p.title,p.content,p.category,p.created_at,p.updated_at,
      u.id AS author_id,u.name AS author_name,
      (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) AS comment_count
    FROM posts p JOIN users u ON u.id=p.user_id
    WHERE (?='' OR p.title LIKE ? OR p.content LIKE ? OR p.category LIKE ? OR u.name LIKE ?)
    ORDER BY p.created_at DESC
  `).all(q, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  res.json({ posts });
});
app.get("/api/posts/:id", (req, res) => {
  const post = db.prepare(`SELECT p.*,u.name AS author_name,u.id AS author_id FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?`).get(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found." });
  const comments = db.prepare(`SELECT c.id,c.content,c.created_at,u.id AS user_id,u.name AS author_name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=? ORDER BY c.created_at ASC`).all(req.params.id);
  res.json({ post, comments });
});
app.post("/api/posts", auth, (req, res) => {
  const { title, content, category } = req.body || {};
  if (!title?.trim() || !content?.trim()) return res.status(400).json({ message: "Title and content are required." });
  if (title.length > 140 || content.length > 20000) return res.status(400).json({ message: "Your post is too long." });
  const result = db.prepare("INSERT INTO posts (user_id,title,content,category) VALUES (?,?,?,?)")
    .run(req.user.id, title.trim(), content.trim(), (category || "General").trim().slice(0,40));
  res.status(201).json({ id: result.lastInsertRowid, message: "Post published." });
});
app.put("/api/posts/:id", auth, (req, res) => {
  const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found." });
  if (post.user_id !== req.user.id) return res.status(403).json({ message: "You can only edit your own posts." });
  const { title, content, category } = req.body || {};
  if (!title?.trim() || !content?.trim()) return res.status(400).json({ message: "Title and content are required." });
  db.prepare("UPDATE posts SET title=?,content=?,category=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
    .run(title.trim(), content.trim(), (category || "General").trim().slice(0,40), post.id);
  res.json({ message: "Post updated." });
});
app.delete("/api/posts/:id", auth, (req, res) => {
  const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found." });
  if (post.user_id !== req.user.id) return res.status(403).json({ message: "You can only delete your own posts." });
  db.prepare("DELETE FROM posts WHERE id=?").run(post.id);
  res.json({ message: "Post deleted." });
});
app.post("/api/posts/:id/comments", auth, (req, res) => {
  const post = db.prepare("SELECT id FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ message: "Post not found." });
  const content = (req.body?.content || "").trim();
  if (!content || content.length > 2000) return res.status(400).json({ message: "Write a comment (up to 2,000 characters)." });
  const result = db.prepare("INSERT INTO comments (post_id,user_id,content) VALUES (?,?,?)").run(post.id, req.user.id, content);
  res.status(201).json({ id: result.lastInsertRowid, message: "Comment added." });
});
app.delete("/api/comments/:id", auth, (req, res) => {
  const comment = db.prepare("SELECT * FROM comments WHERE id=?").get(req.params.id);
  if (!comment) return res.status(404).json({ message: "Comment not found." });
  if (comment.user_id !== req.user.id) return res.status(403).json({ message: "You can only delete your own comments." });
  db.prepare("DELETE FROM comments WHERE id=?").run(comment.id);
  res.json({ message: "Comment deleted." });
});

app.listen(PORT, () => console.log(`Blog API running at http://localhost:${PORT}`));
