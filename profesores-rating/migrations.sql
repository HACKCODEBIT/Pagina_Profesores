-- 1. Hacer un respaldo de seguridad primero
.backup 'db_backup.sqlite3';

-- 2. Crear nueva tabla con user_id y nombres en español
PRAGMA foreign_keys = off;

CREATE TABLE profesores_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    materia TEXT NOT NULL,
    user_code TEXT NOT NULL,
    FOREIGN KEY (user_code) REFERENCES users(code)
);

-- Copiar los datos viejos
INSERT INTO profesores_new (id, nombre, materia)
SELECT id, nombre, materia FROM profesores;

-- Reemplazar la tabla
DROP TABLE profesores;
ALTER TABLE profesores_new RENAME TO profesores;

PRAGMA foreign_keys = on;
-- 3. Verificar que todo esté bien
