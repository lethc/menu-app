-- Ejecutar como administrador de MariaDB después de setup.sql.
CREATE DATABASE IF NOT EXISTS menu_app_asistente_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON `menu\_app\_asistente\_demo`.* TO 'menu_app'@'localhost';
