const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const db = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'timezone_super_secret_key_2026';

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());

// Friendly root message so localhost:5000 never looks broken
app.get('/', (req, res) => {
  res.send('TimeZone Watches Backend API is running! Open http://localhost:5173 in your browser.');
});

// Ensure uploads directory exists and serve static images
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Multer setup for local watch image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

// Reset & verify clean Admin account in MySQL on startup
async function ensureDefaultAdmin() {
  try {
    // --- PASTE THIS NEW CODE HERE ---
    await db.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        brand VARCHAR(100) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        description TEXT,
        image_url TEXT NOT NULL,
        in_stock TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        customer_name VARCHAR(150) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        city VARCHAR(100) NOT NULL,
        address TEXT NOT NULL,
        total_amount DECIMAL(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'Pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        product_id INT NOT NULL,
        quantity INT NOT NULL,
        price DECIMAL(10, 2) NOT NULL
      )
    `);
    // --- END OF NEW CODE ---

    await db.query('DROP TABLE IF EXISTS admins');
    await db.query(`
      CREATE TABLE admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const hashed = await bcrypt.hash('admin123', 10);
    await db.query(
      'INSERT INTO admins (username, email, password) VALUES (?, ?, ?)',
      ['Admin', 'admin@timezone.com', hashed]
    );
    console.log('Admin ready -> Email: admin@timezone.com | Password: admin123');
  } catch (err) {
    console.error('Database setup error:', err.message);
  }
}

// JWT Auth Middleware
function verifyAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Invalid or expired token' });
  }
}

// ================= PUBLIC ROUTES (STOREFRONT) =================

app.get('/api/products', async (req, res) => {
  try {
    const { search, brand } = req.query;
    let query = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (name LIKE ? OR brand LIKE ? OR description LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    if (brand && brand !== 'All') {
      query += ' AND brand = ?';
      params.push(brand);
    }

    query += ' ORDER BY created_at DESC';
    const [products] = await db.query(query, params);
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load watches', error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  const { customer_name, phone, city, address, items } = req.body;

  if (!customer_name || !phone || !city || !address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Please fill all delivery details and add at least one watch.' });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const total_amount = items.reduce(
      (sum, item) => sum + Number(item.price) * Number(item.quantity),
      0
    );

    const [orderResult] = await connection.query(
      'INSERT INTO orders (customer_name, phone, city, address, total_amount, status) VALUES (?, ?, ?, ?, ?, ?)',
      [customer_name, phone, city, address, total_amount, 'Pending']
    );
    const orderId = orderResult.insertId;

    for (const item of items) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.quantity, item.price]
      );
    }

    await connection.commit();
    res.status(201).json({
      message: 'Order placed successfully!',
      orderId,
      total_amount,
    });
  } catch (err) {
    await connection.rollback();
    res.status(500).json({ message: 'Failed to place order', error: err.message });
  } finally {
    connection.release();
  }
});

// ================= ADMIN ROUTES (PROTECTED) =================

app.post('/api/admin/login', async (req, res) => {
  const cleanEmail = (req.body.email || '').trim();
  const password = req.body.password || '';

  try {
    const [rows] = await db.query('SELECT * FROM admins WHERE email = ?', [cleanEmail]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const admin = rows[0];
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, username: admin.username },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      admin: { id: admin.id, username: admin.username, email: admin.email },
    });
  } catch (err) {
    console.error('Admin Login Error:', err);
    res.status(500).json({ message: `Login error: ${err.message}` });
  }
});

app.get('/api/admin/stats', verifyAdmin, async (req, res) => {
  try {
    const [[{ totalWatches }]] = await db.query('SELECT COUNT(*) AS totalWatches FROM products');
    const [[{ pendingOrders }]] = await db.query("SELECT COUNT(*) AS pendingOrders FROM orders WHERE status = 'Pending'");
    const [[{ confirmedOrders }]] = await db.query("SELECT COUNT(*) AS confirmedOrders FROM orders WHERE status = 'Confirmed'");
    const [[{ totalRevenue }]] = await db.query("SELECT COALESCE(SUM(total_amount), 0) AS totalRevenue FROM orders WHERE status != 'Cancelled'");

    res.json({ totalWatches, pendingOrders, confirmedOrders, totalRevenue });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load stats', error: err.message });
  }
});

app.post('/api/products', verifyAdmin, upload.single('image'), async (req, res) => {
  try {
    const { name, brand, price, description, image_url, in_stock } = req.body;
    const finalImageUrl = req.file
      ? `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`
      : image_url;

    if (!name || !brand || !price || !finalImageUrl) {
      return res.status(400).json({ message: 'Name, brand, price, and image are required.' });
    }

    const stockValue = in_stock === 'false' || in_stock === '0' || in_stock === false ? 0 : 1;

    const [result] = await db.query(
      'INSERT INTO products (name, brand, price, description, image_url, in_stock) VALUES (?, ?, ?, ?, ?, ?)',
      [name, brand, price, description || '', finalImageUrl, stockValue]
    );

    res.status(201).json({ id: result.insertId, message: 'Watch added successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to add watch', error: err.message });
  }
});

app.put('/api/products/:id', verifyAdmin, upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, brand, price, description, image_url, in_stock } = req.body;

    const [existing] = await db.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Watch not found' });
    }

    const finalImageUrl = req.file
      ? `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`
      : image_url || existing[0].image_url;

    const stockValue = in_stock === 'false' || in_stock === '0' || in_stock === false ? 0 : 1;

    await db.query(
      'UPDATE products SET name = ?, brand = ?, price = ?, description = ?, image_url = ?, in_stock = ? WHERE id = ?',
      [name, brand, price, description || '', finalImageUrl, stockValue, id]
    );

    res.json({ message: 'Watch updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update watch', error: err.message });
  }
});

app.delete('/api/products/:id', verifyAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Watch deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete watch', error: err.message });
  }
});

app.get('/api/orders', verifyAdmin, async (req, res) => {
  try {
    const [orders] = await db.query('SELECT * FROM orders ORDER BY created_at DESC');
    const [items] = await db.query(`
      SELECT oi.order_id, oi.quantity, oi.price, p.name AS product_name, p.brand, p.image_url
      FROM order_items oi
      LEFT JOIN products p ON oi.product_id = p.id
    `);

    const ordersWithItems = orders.map((order) => ({
      ...order,
      items: items.filter((item) => item.order_id === order.id),
    }));

    res.json(ordersWithItems);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load orders', error: err.message });
  }
});

app.put('/api/orders/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Delivered', 'Cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: `Order marked as ${status}` });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update status', error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
  await ensureDefaultAdmin();
});