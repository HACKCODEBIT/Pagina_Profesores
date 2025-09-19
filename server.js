const express = require('express');
const bodyParser = require('body-parser');
const Database = require('better-sqlite3');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');

const app = express();

// Middleware
app.use(bodyParser.json());
app.use(session({
    secret: "univalle",
    resave: false,
    saveUninitialized: false,
}));
app.use(express.static(path.join(__dirname, 'public')));

// Conexión a SQLite
const db = new Database(path.join(__dirname, 'db.sqlite3'));
db.pragma('journal_mode = WAL');


// Ranking por materia
app.get('/api/subjects/:subject/ranking', (req, res) => {
    const subject = req.params.subject;
    const sql = `
        SELECT 
            p.id, 
            p.name, 
            p.subject, 
            AVG((r.knowledge + r.clarity + r.punctuality + r.empathy)/4.0) AS avg_score, 
            COUNT(r.id) AS total_ratings
        FROM profesores p
        LEFT JOIN ratings r ON r.professor_id = p.id
        WHERE p.subject = ?
        GROUP BY p.id
        ORDER BY avg_score DESC
    `;
    const rows = db.prepare(sql).all(subject);
    res.json(rows);
});

//Registrar usuario
// Configura un token secreto para validar profesores
const PROFESSOR_TOKEN = process.env.PROFESSOR_TOKEN || "ABC123"; // cambia por tu token real
const insertUserAndProfessor = db.transaction((code, hash, role, name, subject) => {
  db.prepare('INSERT INTO users (code, password, role) VALUES (?, ?, ?)').run(code, hash, role);

  if (role === "professor") {
    db.prepare('INSERT INTO profesores (name, subject, code) VALUES (?, ?, ?)').run(name, subject, code);
  }
});

app.post('/api/register', async (req, res) => {
  console.log("REQ /api/register body:", req.body); // <<-- log para depurar

  const { code, password, role, name, subject, token } = req.body;

  if (!code || !password || !role) {
    return res.status(400).json({ ok: false, error: "Faltan campos" });
  }

  if (role === "professor") {
    // normalizamos el token recibido para evitar errores por espacios extra
    const received = (token || "").trim();
    console.log("Token recibido:", `"${received}"`, "Token esperado:", `"${PROFESSOR_TOKEN}"`);

    if (received !== PROFESSOR_TOKEN) {
      return res.status(403).json({ ok: false, error: "Token inválido para profesor" });
    }
    if (!name || !subject) {
      return res.status(400).json({ ok: false, error: "Faltan datos del profesor" });
    }
  }

  // Resto: hash de password, insertar en users y en profesores
    try {
      const hash = await bcrypt.hash(password, 10);
      // Ejecutamos la transacción
      insertUserAndProfessor(code, hash, role, name, subject);
      return res.json({ ok: true });

    } catch (err) {
      console.error("Error en registro:", err);

      if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(400).json({
          ok: false,
          error: "Ya existe un usuario con este código"
        });
      }

      return res.status(500).json({
        ok: false,
        error: "Error interno al registrar"
      });
    }
});



// Login index
app.post("/api/index", async (req, res) => {
  const { code, password } = req.body;

  const user = db.prepare("SELECT * FROM users WHERE code = ?").get(code);

  if (!user) {
    return res.status(400).json({ ok: false, error: "Usuario no encontrado" });
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    return res.status(400).json({ ok: false, error: "Contraseña incorrecta" });
  }

  // Guardamos la sesión
  req.session.user = {
    code: user.code,
    role: user.role,
  };

  // Si es profesor, traer datos extra
  if (user.role === "professor") {
    const prof = db.prepare("SELECT * FROM profesores WHERE code = ?").get(user.code);
    req.session.professor = prof;
  }

    req.session.user = { id: user.id, code: user.code, role: user.role };
    res.json({ ok: true, role: user.role });
});
// Ruta principal
app.get('/', (req, res) => {
    if (!req.session.user) return res.redirect('/index.html');

    if (req.session.user.role === 'student') return res.redirect('/login_seccion.html');
    return res.redirect('/profesor.html');
});

// Logout
app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ ok: true });
    });
});



// Middleware para proteger rutas por rol
function requireLogin(role) {
    return (req, res, next) => {
        if (!req.session.user) return res.status(401).json({ error: 'No autenticado' });
        if (role && req.session.user.role !== role) return res.status(403).json({ error: 'No autorizado' });
        next();
    };
}

// Middleware para proteger páginas HTML
app.use((req, res, next) => {
    const publicPaths = ['/index.html', '/api/login_seccion', '/api/register', '/styles.css', '/script.js','/profesor.html'];
    if (!req.session.user && !publicPaths.includes(req.path)) {
        return res.redirect('/index.html');
    }
    next();
});

// Estudiante califica profesor
// Estudiante obtiene datos del profesor (stats y comentarios)
app.get('/api/professors/:id', requireLogin('student'), (req, res) => {
    const id = Number(req.params.id);
    const prof = db.prepare('SELECT * FROM profesores WHERE id = ?').get(id);
    if (!prof) return res.status(404).json({ error: 'Profesor no encontrado' });

    const stats = db.prepare(`
        SELECT 
            AVG(knowledge) AS knowledge,
            AVG(clarity) AS clarity,
            AVG(punctuality) AS punctuality,
            AVG(empathy) AS empathy,
            COUNT(*) AS total
        FROM ratings
        WHERE professor_id = ?
    `).get(id);

    const comments = db.prepare(`
        SELECT author, comment, created_at
        FROM ratings
        WHERE professor_id = ? AND comment IS NOT NULL
        ORDER BY created_at DESC
        LIMIT 20
    `).all(id);

    res.json({ professor: prof, stats, comments });
});


app.post('/api/professors/:id/rate', (req, res) => {
  const id = Number(req.params.id);
  const prof = db.prepare('SELECT id FROM profesores WHERE id = ?').get(id);
  if (!prof) return res.status(404).json({ error: 'Profesor no encontrado' });

  const { author, knowledge, clarity, punctuality, empathy, comment } = req.body;
  const nums = [knowledge, clarity, punctuality, empathy].map(n => Number(n));
  if (nums.some(n => isNaN(n) || n < 1 || n > 5)) {
    return res.status(400).json({ error: 'Las calificaciones deben estar entre 1 y 5' });
  }

  db.prepare(`INSERT INTO ratings (professor_id, author, knowledge, clarity, punctuality, empathy, comment) 
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(id, author || null, nums[0], nums[1], nums[2], nums[3], comment || null);

  res.json({ ok: true, message: 'Calificación publicada' });
});
app.get('/api/profesor/me', requireLogin('professor'), (req, res) => {
  const userId = req.session.user.code;
  const prof = db.prepare('SELECT * FROM profesores WHERE code = ?').get(userId);
  if (!prof) return res.status(404).json({ error: 'No hay profesor en sesión' });
  res.json(prof);
});


// Estadísticas para profesores
app.get('/api/admin/stats', requireLogin('professor'), (req, res) => {
    const stats = db.prepare('SELECT COUNT(*) AS totalRatings FROM ratings').get();
    res.json(stats);
});

// Servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor en http://localhost:${PORT}`);
});




