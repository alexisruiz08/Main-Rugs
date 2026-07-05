const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());

// Servir frontend de manera estática
app.use(express.static(__dirname));

// Ajusta las credenciales asignadas por Spaceship para tu DB compartida
const dbConfig = {
    host: 'localhost',       
    user: 'TU_USUARIO_DB',   
    password: 'TU_PASSWORD_DB', 
    database: 'TU_NOMBRE_BASE_DATOS_EXISTENTE' 
};

let pool;
async function initDB() {
    pool = mysql.createPool(dbConfig);
}

// --- API PRODUCTOS (Tablas Prefijadas) ---
app.get('/api/productos', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM shop_productos ORDER BY id DESC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/productos', async (req, res) => {
    const { nombre, marca, modelo, descripcion, precio, foto_url } = req.body;
    try {
        const [result] = await pool.query(
            'INSERT INTO shop_productos (nombre, marca, modelo, descripcion, precio, foto_url) VALUES (?, ?, ?, ?, ?, ?)',
            [nombre, marca, modelo, descripcion, precio, foto_url]
        );
        res.json({ id: result.insertId, message: 'Producto creado exitosamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/productos/:id', async (req, res) => {
    const { id } = req.params;
    const { nombre, marca, modelo, descripcion, precio, foto_url } = req.body;
    try {
        await pool.query(
            'UPDATE shop_productos SET nombre=?, marca=?, modelo=?, descripcion=?, precio=?, foto_url=? WHERE id=?',
            [nombre, marca, modelo, descripcion, precio, foto_url, id]
        );
        res.json({ message: 'Producto actualizado' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/productos/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM shop_productos WHERE id = ?', [req.params.id]);
        res.json({ message: 'Producto eliminado' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- API VENTAS (Tablas Prefijadas) ---
app.get('/api/ventas', async (req, res) => {
    try {
        const [ventas] = await pool.query('SELECT * FROM shop_ventas ORDER BY fecha_venta DESC');
        for (let venta of ventas) {
            const [items] = await pool.query(
                `SELECT vd.cantidad, vd.precio_unitario, p.nombre 
                 FROM shop_venta_detalles vd 
                 LEFT JOIN shop_productos p ON vd.producto_id = p.id 
                 WHERE vd.venta_id = ?`, [venta.id]);
            venta.items = items;
            venta.buyer = { name: venta.comprador_nombre, phone: venta.comprador_telefono, address: venta.comprador_direccion };
        }
        res.json(ventas);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/ventas', async (req, res) => {
    const { items, buyer, trackingCode } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        
        const [vResult] = await conn.query(
            `INSERT INTO shop_ventas (tracking_code, comprador_nombre, comprador_direccion, comprador_telefono) 
             VALUES (?, ?, ?, ?)`, [trackingCode, buyer.name, buyer.address, buyer.phone]
        );
        const ventaId = vResult.insertId;

        for (let item of items) {
            await conn.query(
                `INSERT INTO shop_venta_detalles (venta_id, producto_id, precio_unitario, cantidad) 
                 VALUES (?, ?, ?, ?)`, [ventaId, item.id, item.precio, item.qty || 1]
            );
        }

        await conn.commit();
        res.json({ success: true, trackingCode });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

app.put('/api/ventas/:trackingCode', async (req, res) => {
    const { status } = req.body;
    try {
        await pool.query('UPDATE shop_ventas SET estado = ? WHERE tracking_code = ?', [status, req.params.trackingCode]);
        res.json({ message: 'Estado actualizado' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- API CONFIGURACIÓN / BANNER (Tablas Prefijadas) ---
app.get('/api/config/banner', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT valor FROM shop_configuracion WHERE clave = "banner"');
        res.json(JSON.parse(rows[0].valor));
    } catch (err) {
        res.json({ text: '¡Ofertas especiales! -20%', color: '#ffd700' });
    }
});

app.post('/api/config/banner', async (req, res) => {
    const { text, color } = req.body;
    try {
        await pool.query(
            'INSERT INTO shop_configuracion (clave, valor) VALUES ("banner", ?) ON DUPLICATE KEY UPDATE valor = ?',
            [JSON.stringify({ text, color }), JSON.stringify({ text, color })]
        );
        res.json({ message: 'Banner actualizado' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
initDB().then(() => {
    app.listen(PORT, () => console.log(`Servidor de tienda en producción corriendo en puerto ${PORT}`));
});