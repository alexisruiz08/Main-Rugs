-- Migración: categoría + talles con stock por talle
-- Ejecutar una sola vez en phpMyAdmin (o consola MySQL) de Spaceship

-- Si tu tabla shop_productos no es InnoDB, descomenta la siguiente línea:
-- ALTER TABLE shop_productos ENGINE=InnoDB;

ALTER TABLE shop_productos
  ADD COLUMN categoria VARCHAR(100) NULL AFTER modelo,
  ADD COLUMN usa_talles TINYINT(1) NOT NULL DEFAULT 0 AFTER categoria;

CREATE TABLE IF NOT EXISTS shop_producto_talles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  producto_id INT NOT NULL,
  talle VARCHAR(20) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  UNIQUE KEY uniq_producto_talle (producto_id, talle),
  CONSTRAINT fk_talle_producto FOREIGN KEY (producto_id) REFERENCES shop_productos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE shop_venta_detalles
  ADD COLUMN talle VARCHAR(20) NULL AFTER producto_id;
