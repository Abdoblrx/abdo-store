const express = require('express');
const cors = require('cors');
const { nanoid } = require('nanoid');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// In-memory store for demo (replace with DB in production)
const memory = {
  orders: [],
  payments: [],
};

// SQLite database setup
const db = new Database('abdo-store.db');
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Client',
  created_at TEXT NOT NULL
);
`);

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

function issueToken(user){
  return jwt.sign({ id: user.id, email: user.email, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function authMiddleware(req, res, next){
  const hdr = req.headers.authorization || '';
  const token = hdr.startsWith('Bearer ')? hdr.slice(7): null;
  if(!token) return res.status(401).json({ error: 'Unauthorized' });
  try{ req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch{ return res.status(401).json({ error: 'Invalid token' }); }
}

app.get('/api/health', (_, res) => res.json({ ok: true }));

// Auth endpoints
app.post('/api/auth/signup', (req, res) => {
  const { name, email, password } = req.body || {};
  if(!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });
  const hash = bcrypt.hashSync(String(password), 10);
  try{
    const stmt = db.prepare('INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)');
    const info = stmt.run(name, email.toLowerCase(), hash, 'Client', new Date().toISOString());
    const user = { id: info.lastInsertRowid, name, email: email.toLowerCase(), role: 'Client' };
    return res.json({ token: issueToken(user), user });
  }catch(err){
    if(String(err.message||'').includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
    return res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if(!email || !password) return res.status(400).json({ error: 'Missing fields' });
  const row = db.prepare('SELECT * FROM users WHERE email=?').get(email.toLowerCase());
  if(!row) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = bcrypt.compareSync(String(password), row.password_hash);
  if(!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  return res.json({ token: issueToken(user), user });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// Checkout: create order server-side
app.post('/api/checkout', (req, res) => {
  const { items, total } = req.body || {};
  if (!Array.isArray(items) || typeof total !== 'number') {
    return res.status(400).json({ error: 'Invalid payload' });
  }
  const order = {
    id: (memory.orders.length + 1).toString(),
    token: nanoid(16),
    date: new Date().toISOString(),
    status: 'Pending',
    items,
    total,
  };
  memory.orders.push(order);
  res.json({ orderId: order.id, token: order.token, total: order.total });
});

// Card payment (Visa/MasterCard mock)
app.post('/api/pay-card', (req, res) => {
  const { orderId, cardNumber, exp, cvc, brand } = req.body || {};
  const order = memory.orders.find(o => o.id === String(orderId));
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (!cardNumber || !exp || !cvc) return res.status(400).json({ error: 'Missing card fields' });

  // Mock authorization
  const approved = String(cardNumber).replace(/\s+/g,'').length >= 12;
  if (!approved) return res.status(402).json({ error: 'Card declined' });

  const tx = { id: nanoid(12), type: 'card', brand: brand || 'card', orderId, amount: order.total, status: 'captured' };
  memory.payments.push(tx);
  order.status = 'Processing';
  res.json({ ok: true, transactionId: tx.id, status: order.status });
});

// Crypto payment (mock) - returns a deposit address then confirms instantly for demo
app.post('/api/pay-crypto', (req, res) => {
  const { orderId, network, txHash } = req.body || {};
  const order = memory.orders.find(o => o.id === String(orderId));
  if (!order) return res.status(404).json({ error: 'Order not found' });

  // If no txHash, return a mock address to send to
  if (!txHash) {
    const address = '0x' + nanoid(32);
    return res.json({ address, network: network || 'ETH', amount: order.total });
  }

  const tx = { id: nanoid(12), type: 'crypto', network: network || 'ETH', orderId, amount: order.total, status: 'confirmed', txHash };
  memory.payments.push(tx);
  order.status = 'Processing';
  res.json({ ok: true, transactionId: tx.id, status: order.status });
});

// Get order by token (for tracking)
app.get('/api/orders/token/:token', (req, res) => {
  const order = memory.orders.find(o => o.token === req.params.token);
  if (!order) return res.status(404).json({ error: 'Not found' });
  res.json(order);
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));


