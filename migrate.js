const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const path = require('path');

const db = new Database(path.join(__dirname, 'db.sqlite3'));

// Selecciona todos los usuarios
const users = db.prepare('SELECT id, password FROM users').all();

for (const user of users) {
  // Verifica si ya está encriptado (los hashes de bcrypt empiezan con $2b$ o $2a$)
  if (!user.password.startsWith('$2b$')) {
    const hash = bcrypt.hashSync(user.password, 10);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, user.id);
    console.log(`Usuario ${user.id} actualizado`);
  }
}

console.log("Migración completada ✅");
