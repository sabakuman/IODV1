import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import Database from "better-sqlite3";
import multer from "multer";
import { fileURLToPath } from "url";
import * as XLSX from "xlsx";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DATABASE_PATH || "tasks.db";
const dbDir = path.dirname(dbPath);
if (dbDir !== "." && !fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    name TEXT,
    role TEXT,
    password TEXT
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT,
    file_entity TEXT,
    source TEXT,
    topic TEXT,
    summary TEXT,
    instructions TEXT,
    responsibility_id INTEGER,
    deadline TEXT,
    priority TEXT,
    status TEXT,
    created_by_id INTEGER,
    is_archived INTEGER DEFAULT 0,
    rejection_reason TEXT,
    undersecretary_response_notes TEXT,
    undersecretary_response_date TEXT,
    post_approval_action TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(responsibility_id) REFERENCES users(id),
    FOREIGN KEY(created_by_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER,
    user_id INTEGER,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(task_id) REFERENCES tasks(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS expert_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER,
    user_id INTEGER,
    expert_name TEXT,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(task_id) REFERENCES tasks(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS task_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER,
    filename TEXT,
    original_name TEXT,
    type TEXT, -- 'incoming', 'Proof', or 'Submitted Work'
    description TEXT,
    uploaded_by_id INTEGER,
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(task_id) REFERENCES tasks(id),
    FOREIGN KEY(uploaded_by_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS task_activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER,
    action_type TEXT,
    action_note TEXT,
    created_by_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(task_id) REFERENCES tasks(id),
    FOREIGN KEY(created_by_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    task_id INTEGER,
    title TEXT,
    message TEXT,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(task_id) REFERENCES tasks(id)
  );
`);

// Migrations
try {
  db.prepare("ALTER TABLE task_files ADD COLUMN description TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE task_files ADD COLUMN uploaded_by_id INTEGER").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN instructions TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN approval_decision TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN rejection_reason TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN approved_by_id INTEGER").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN approved_at DATETIME").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN post_approval_action TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN sent_to_undersecretary_date TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN undersecretary_response_notes TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN undersecretary_response_date TEXT").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN returned_to_manager_at DATETIME").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE tasks ADD COLUMN is_archived INTEGER DEFAULT 0").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE tasks ADD COLUMN archived_at DATETIME").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE tasks ADD COLUMN created_by_id INTEGER").run();
} catch (e) {}
try {
  db.prepare("ALTER TABLE expert_comments ADD COLUMN expert_name TEXT").run();
} catch (e) {}

// Seed default users if empty
const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  db.prepare("INSERT INTO users (email, name, role, password) VALUES (?, ?, ?, ?)").run(
    "manager@example.com", "Admin Manager", "manager", "password123"
  );
  db.prepare("INSERT INTO users (email, name, role, password) VALUES (?, ?, ?, ?)").run(
    "staff@example.com", "Staff User", "staff", "password123"
  );
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(
    "welcome_message", "Welcome to the TaskFlow Pro Management System."
  );
}

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

app.use(express.json());

// File Upload Setup
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// API Routes
app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare("SELECT id, email, name, role FROM users WHERE email = ? AND password = ?").get(email, password) as any;
  if (user) {
    res.json(user);
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

app.get("/api/tasks", (req, res) => {
  const { role, userId, archived } = req.query;
  const isArchived = archived === 'true' ? 1 : 0;
  let tasks;
  if (role === "manager") {
    tasks = db.prepare(`
      SELECT t.*, u.name as responsibility_name 
      FROM tasks t 
      LEFT JOIN users u ON t.responsibility_id = u.id
      WHERE t.is_archived = ?
      ORDER BY t.updated_at DESC
    `).all(isArchived);
  } else {
    tasks = db.prepare(`
      SELECT t.*, u.name as responsibility_name 
      FROM tasks t 
      LEFT JOIN users u ON t.responsibility_id = u.id
      WHERE t.responsibility_id = ? AND t.is_archived = ?
      ORDER BY t.updated_at DESC
    `).all(userId, isArchived);
  }
  res.json(tasks);
});

app.post("/api/tasks/:id/archive", (req, res) => {
  const { user_id, archive } = req.body;
  const isArchived = archive ? 1 : 0;
  const archivedAt = archive ? new Date().toISOString() : null;
  
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;
  if (!user) return res.status(401).json({ error: "User not found" });

  db.prepare("UPDATE tasks SET is_archived = ?, archived_at = ? WHERE id = ?").run(isArchived, archivedAt, req.params.id);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.post("/api/change-password", (req, res) => {
  const { user_id, current_password, new_password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(user_id) as any;
  
  if (!user) return res.status(401).json({ error: "User not found" });
  if (user.password !== current_password) {
    return res.status(400).json({ error: "Incorrect current password" });
  }

  db.prepare("UPDATE users SET password = ? WHERE id = ?").run(new_password, user_id);
  res.json({ success: true });
});

app.get("/api/export-tasks", (req, res) => {
  const { role, userId, archived } = req.query;
  const isArchived = archived === 'true' ? 1 : 0;
  let tasks;
  
  if (role === "manager") {
    tasks = db.prepare(`
      SELECT t.reference, t.topic, t.status, t.priority, t.deadline, u.name as responsibility, t.summary, t.created_at, t.archived_at
      FROM tasks t 
      LEFT JOIN users u ON t.responsibility_id = u.id
      WHERE t.is_archived = ?
      ORDER BY t.updated_at DESC
    `).all(isArchived);
  } else {
    tasks = db.prepare(`
      SELECT t.reference, t.topic, t.status, t.priority, t.deadline, u.name as responsibility, t.summary, t.created_at, t.archived_at
      FROM tasks t 
      LEFT JOIN users u ON t.responsibility_id = u.id
      WHERE t.responsibility_id = ? AND t.is_archived = ?
      ORDER BY t.updated_at DESC
    `).all(userId, isArchived);
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(tasks);
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  
  res.setHeader("Content-Disposition", `attachment; filename="tasks_export_${new Date().getTime()}.xlsx"`);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.send(buf);
});

app.get("/api/tasks/:id", (req, res) => {
  const task = db.prepare(`
    SELECT t.*, u.name as responsibility_name 
    FROM tasks t 
    LEFT JOIN users u ON t.responsibility_id = u.id
    WHERE t.id = ?
  `).get(req.params.id) as any;
  
  if (!task) return res.status(404).json({ error: "Task not found" });

  const comments = db.prepare(`
    SELECT c.*, u.name as user_name 
    FROM comments c 
    JOIN users u ON c.user_id = u.id 
    WHERE c.task_id = ? 
    ORDER BY c.created_at ASC
  `).all(req.params.id);

  const expertComments = db.prepare(`
    SELECT ec.*, u.name as user_name 
    FROM expert_comments ec 
    JOIN users u ON ec.user_id = u.id 
    WHERE ec.task_id = ? 
    ORDER BY ec.created_at ASC
  `).all(req.params.id);

  const files = db.prepare(`
    SELECT tf.*, u.name as uploaded_by_name
    FROM task_files tf
    LEFT JOIN users u ON tf.uploaded_by_id = u.id
    WHERE tf.task_id = ?
    ORDER BY tf.uploaded_at DESC
  `).all(req.params.id);

  const activityLog = db.prepare(`
    SELECT al.*, u.name as user_name
    FROM task_activity_log al
    JOIN users u ON al.created_by_id = u.id
    WHERE al.task_id = ?
    ORDER BY al.created_at DESC
  `).all(req.params.id);

  res.json({ ...task, comments, expertComments, files, activityLog });
});

app.post("/api/tasks", upload.single("file"), (req, res) => {
  const { reference, file_entity, source, topic, summary, responsibility_id, deadline, priority, upload_type, upload_description, user_id } = req.body;
  const file = (req as any).file;

  if (!file) {
    return res.status(400).json({ error: "At least one upload is required to create a task." });
  }

  try {
    const result = db.prepare(`
      INSERT INTO tasks (reference, file_entity, source, topic, summary, responsibility_id, deadline, priority, status, instructions, created_by_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(reference, file_entity, source, topic, summary, responsibility_id, deadline, priority, "Draft", "", user_id);
    
    const taskId = result.lastInsertRowid;

    db.prepare("INSERT INTO task_files (task_id, filename, original_name, type, description, uploaded_by_id) VALUES (?, ?, ?, ?, ?, ?)").run(
      taskId, file.filename, file.originalname, upload_type, upload_description, user_id
    );

    // Notify manager if staff created it, or staff if manager assigned it
    const creator = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;
    if (creator.role === 'staff') {
      const managers = db.prepare("SELECT id FROM users WHERE role = 'manager'").all() as any[];
      managers.forEach(m => {
        db.prepare("INSERT INTO notifications (user_id, task_id, title, message) VALUES (?, ?, ?, ?)").run(
          m.id, taskId, "New Task Created", `Staff member created a new task: ${topic}`
        );
      });
    } else if (responsibility_id) {
      db.prepare("INSERT INTO notifications (user_id, task_id, title, message) VALUES (?, ?, ?, ?)").run(
        responsibility_id, taskId, "New Task Assigned", `Manager assigned you a new task: ${topic}`
      );
    }

    const newTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId);
    io.emit("task_updated", newTask);
    io.emit("notifications_updated");
    res.json(newTask);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create task." });
  }
});

app.delete("/api/tasks/:id", (req, res) => {
  const { user_id } = req.query;
  const task = db.prepare("SELECT created_by_id FROM tasks WHERE id = ?").get(req.params.id) as any;
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;

  if (!task) return res.status(404).json({ error: "Task not found" });
  if (user.role !== 'manager' && task.created_by_id !== Number(user_id)) {
    return res.status(403).json({ error: "Permission denied" });
  }

  db.prepare("DELETE FROM comments WHERE task_id = ?").run(req.params.id);
  db.prepare("DELETE FROM expert_comments WHERE task_id = ?").run(req.params.id);
  db.prepare("DELETE FROM task_files WHERE task_id = ?").run(req.params.id);
  db.prepare("DELETE FROM task_activity_log WHERE task_id = ?").run(req.params.id);
  db.prepare("DELETE FROM notifications WHERE task_id = ?").run(req.params.id);
  db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);

  io.emit("task_updated", { id: req.params.id, deleted: true });
  res.json({ success: true });
});

app.patch("/api/tasks/:id", (req, res) => {
  const { status, action_type, action_note, user_id, ...otherFields } = req.body;
  console.log(`Updating task ${req.params.id} for user ${user_id}`, { status, otherFields });
  
  const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id) as any;
  if (!task) return res.status(404).json({ error: "Task not found" });

  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;
  if (!user) return res.status(401).json({ error: "User not found" });

  // Permission check for instructions
  if (otherFields.instructions !== undefined && user.role !== 'manager') {
    return res.status(403).json({ error: "Only managers can edit instructions." });
  }

  // Enforce submission rule: must have at least one upload to move to Pending Review
  if (status === "Pending Review") {
    const fileCount = db.prepare("SELECT COUNT(*) as count FROM task_files WHERE task_id = ?").get(req.params.id) as { count: number };
    if (fileCount.count === 0) {
      return res.status(400).json({ error: "At least one upload is required before submission." });
    }
  }

  // Filter only valid task columns
  const allowedColumns = [
    'reference', 'file_entity', 'source', 'topic', 'summary', 
    'instructions', 'responsibility_id', 'deadline', 'priority', 
    'status', 'rejection_reason', 'undersecretary_response_notes', 
    'undersecretary_response_date', 'post_approval_action'
  ];

  const fieldsToUpdate: any = {};
  if (status !== undefined) fieldsToUpdate.status = status;
  
  allowedColumns.forEach(col => {
    if (otherFields[col] !== undefined) {
      fieldsToUpdate[col] = otherFields[col];
    }
  });

  const fields = Object.keys(fieldsToUpdate);
  const values = fields.map(f => fieldsToUpdate[f]);
  
  if (fields.length > 0) {
    const setClause = fields.map(f => `${f} = ?`).join(", ");
    console.log(`Executing update: UPDATE tasks SET ${setClause} WHERE id = ${req.params.id}`, values);
    const result = db.prepare(`UPDATE tasks SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...values, req.params.id);
    console.log(`Update result: changes=${result.changes}`);
  }
  
  // Log activity if provided
  if (action_type && user_id) {
    console.log(`Logging activity: ${action_type} for task ${req.params.id}`);
    db.prepare("INSERT INTO task_activity_log (task_id, action_type, action_note, created_by_id) VALUES (?, ?, ?, ?)").run(
      req.params.id, action_type, action_note || "", user_id
    );

    // Notify relevant users
    if (action_type === 'Approve' || action_type === 'Reject') {
      db.prepare("INSERT INTO notifications (user_id, task_id, title, message) VALUES (?, ?, ?, ?)").run(
        task.responsibility_id, req.params.id, `Task ${action_type}d`, `Your task "${task.topic}" has been ${action_type.toLowerCase()}d.`
      );
    }
  }

  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  console.log(`Task after update:`, updatedTask);
  io.emit("task_updated", updatedTask);
  io.emit("notifications_updated");
  res.json(updatedTask);
});

app.post("/api/tasks/:id/comments", (req, res) => {
  const { user_id, content } = req.body;
  db.prepare("INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)").run(req.params.id, user_id, content);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.patch("/api/tasks/:id/comments/:commentId", (req, res) => {
  const { content, user_id } = req.body;
  const comment = db.prepare("SELECT user_id FROM comments WHERE id = ?").get(req.params.commentId) as any;
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;

  if (!comment) return res.status(404).json({ error: "Comment not found" });
  if (user.role !== 'manager' && comment.user_id !== Number(user_id)) {
    return res.status(403).json({ error: "Permission denied" });
  }

  db.prepare("UPDATE comments SET content = ? WHERE id = ?").run(content, req.params.commentId);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.delete("/api/tasks/:id/comments/:commentId", (req, res) => {
  const { user_id } = req.query;
  console.log(`Deleting comment ${req.params.commentId} for user ${user_id}`);
  if (!user_id) return res.status(400).json({ error: "User ID required" });

  const comment = db.prepare("SELECT user_id FROM comments WHERE id = ?").get(req.params.commentId) as any;
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;

  if (!comment) {
    console.log(`Comment ${req.params.commentId} not found`);
    return res.status(404).json({ error: "Comment not found" });
  }
  if (!user) {
    console.log(`User ${user_id} not found`);
    return res.status(401).json({ error: "User not found" });
  }

  if (user.role !== 'manager' && comment.user_id !== Number(user_id)) {
    console.log(`Permission denied for user ${user_id} on comment ${req.params.commentId}`);
    return res.status(403).json({ error: "Permission denied" });
  }

  db.prepare("DELETE FROM comments WHERE id = ?").run(req.params.commentId);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.post("/api/tasks/:id/expert-comments", (req, res) => {
  const { user_id, content, expert_name } = req.body;
  db.prepare("INSERT INTO expert_comments (task_id, user_id, content, expert_name) VALUES (?, ?, ?, ?)").run(req.params.id, user_id, content, expert_name);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.patch("/api/tasks/:id/expert-comments/:commentId", (req, res) => {
  const { content, expert_name, user_id } = req.body;
  const comment = db.prepare("SELECT user_id FROM expert_comments WHERE id = ?").get(req.params.commentId) as any;
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;

  if (!comment) return res.status(404).json({ error: "Comment not found" });
  if (user.role !== 'manager' && comment.user_id !== Number(user_id)) {
    return res.status(403).json({ error: "Permission denied" });
  }

  db.prepare("UPDATE expert_comments SET content = ?, expert_name = ? WHERE id = ?").run(content, expert_name, req.params.commentId);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.delete("/api/tasks/:id/expert-comments/:commentId", (req, res) => {
  const { user_id } = req.query;
  console.log(`Deleting expert comment ${req.params.commentId} for user ${user_id}`);
  if (!user_id) return res.status(400).json({ error: "User ID required" });

  const comment = db.prepare("SELECT user_id FROM expert_comments WHERE id = ?").get(req.params.commentId) as any;
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;

  if (!comment) {
    console.log(`Expert comment ${req.params.commentId} not found`);
    return res.status(404).json({ error: "Comment not found" });
  }
  if (!user) {
    console.log(`User ${user_id} not found`);
    return res.status(401).json({ error: "User not found" });
  }

  if (user.role !== 'manager' && comment.user_id !== Number(user_id)) {
    console.log(`Permission denied for user ${user_id} on expert comment ${req.params.commentId}`);
    return res.status(403).json({ error: "Permission denied" });
  }

  db.prepare("DELETE FROM expert_comments WHERE id = ?").run(req.params.commentId);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.delete("/api/tasks/:id/files/:fileId", (req, res) => {
  const { user_id } = req.query;
  const file = db.prepare("SELECT uploaded_by_id, filename FROM task_files WHERE id = ?").get(req.params.fileId) as any;
  const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;

  if (!file) return res.status(404).json({ error: "File not found" });
  if (user.role !== 'manager' && file.uploaded_by_id !== Number(user_id)) {
    return res.status(403).json({ error: "Permission denied" });
  }

  // Delete physical file
  const filePath = path.join(uploadDir, file.filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  db.prepare("DELETE FROM task_files WHERE id = ?").run(req.params.fileId);
  
  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.post("/api/tasks/:id/files", upload.single("file"), (req, res) => {
  const { type, description, user_id } = req.body;
  const file = (req as any).file;
  if (!file) return res.status(400).json({ error: "No file uploaded" });

  db.prepare("INSERT INTO task_files (task_id, filename, original_name, type, description, uploaded_by_id) VALUES (?, ?, ?, ?, ?, ?)").run(
    req.params.id, file.filename, file.originalname, type, description, user_id
  );

  const updatedTask = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
  io.emit("task_updated", updatedTask);
  res.json({ success: true });
});

app.get("/api/files/:filename", (req, res) => {
  const filePath = path.join(uploadDir, req.params.filename);
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).json({ error: "File not found" });
  }
});

app.get("/api/settings", (req, res) => {
  const settings = db.prepare("SELECT * FROM settings").all() as any[];
  const result: any = {};
  settings.forEach(s => result[s.key] = s.value);
  res.json(result);
});

app.post("/api/settings", (req, res) => {
  const { key, value } = req.body;
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
  io.emit("settings_updated", { key, value });
  res.json({ success: true });
});

app.get("/api/users", (req, res) => {
  const users = db.prepare("SELECT id, name, email, role FROM users").all();
  res.json(users);
});

app.get("/api/reports/summary", (req, res) => {
  const total = db.prepare("SELECT COUNT(*) as count FROM tasks").get() as any;
  const completed = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = 'Closed'").get() as any;
  const pendingReview = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = 'Pending Review'").get() as any;
  const overdue = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE deadline < date('now') AND status != 'Closed'").get() as any;
  
  const lastMonth = db.prepare(`
    SELECT COUNT(*) as count FROM tasks 
    WHERE status = 'Closed' 
    AND updated_at >= date('now', '-1 month')
  `).get() as any;

  res.json({
    total: total.count,
    completed: completed.count,
    pendingReview: pendingReview.count,
    overdue: overdue.count,
    completedLastMonth: lastMonth.count
  });
});

app.get("/api/reports/staff", (req, res) => {
  const staffReports = db.prepare(`
    SELECT u.name, 
           COUNT(t.id) as total,
           SUM(CASE WHEN t.status = 'Closed' THEN 1 ELSE 0 END) as closed,
           SUM(CASE WHEN t.status = 'Pending Review' THEN 1 ELSE 0 END) as pending,
           SUM(CASE WHEN t.deadline < date('now') AND t.status != 'Closed' THEN 1 ELSE 0 END) as overdue
    FROM users u
    LEFT JOIN tasks t ON u.id = t.responsibility_id
    WHERE u.role = 'staff'
    GROUP BY u.id
  `).all();
  res.json(staffReports);
});

app.get("/api/notifications", (req, res) => {
  const { userId } = req.query;
  const notifications = db.prepare(`
    SELECT n.*, t.topic as task_topic 
    FROM notifications n
    LEFT JOIN tasks t ON n.task_id = t.id
    WHERE n.user_id = ? 
    ORDER BY n.created_at DESC 
    LIMIT 20
  `).all(userId);
  res.json(notifications);
});

app.post("/api/notifications/:id/read", (req, res) => {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

app.get("/api/users_list", (req, res) => {
  try {
    const users = db.prepare("SELECT id, email, name, role FROM users").all();
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

app.post("/api/users", (req, res) => {
  const { email, name, role, password } = req.body;
  try {
    db.prepare("INSERT INTO users (email, name, role, password) VALUES (?, ?, ?, ?)").run(email, name, role, password);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: "Email already exists" });
  }
});

app.patch("/api/users/:id", (req, res) => {
  const { email, name, role, password } = req.body;
  const fields = { email, name, role, password };
  const keys = Object.keys(fields).filter(k => fields[k] !== undefined);
  const values = keys.map(k => fields[k]);
  
  if (keys.length > 0) {
    const setClause = keys.map(k => `${k} = ?`).join(", ");
    db.prepare(`UPDATE users SET ${setClause} WHERE id = ?`).run(...values, req.params.id);
  }
  res.json({ success: true });
});

app.delete("/api/users/:id", (req, res) => {
  db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

// Vite Integration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
