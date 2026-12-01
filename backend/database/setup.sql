-- Crea la base de datos y el usuario de la aplicación (solo para desarrollo).
-- Ejecutar una sola vez como administrador:
--   sudo mariadb < backend/database/setup.sql
-- La contraseña debe coincidir con DB_PASSWORD en backend/.env

CREATE DATABASE IF NOT EXISTS menu_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'menu_app'@'localhost' IDENTIFIED BY 'menu_app_dev';
GRANT ALL PRIVILEGES ON menu_app.* TO 'menu_app'@'localhost';
FLUSH PRIVILEGES;
