// // server.js (excerpt)
// const express = require('express');
// const mysql = require('mysql2/promise');
// const app = express();
// const PORT = process.env.PORT || 3000;

// const pool = require('./db');

// router.get('/:orderNumber', async (req, res) => {
//   const orderNumber = Number(req.params.orderNumber);
//   const taxRate = isNaN(parseFloat(req.query.taxRate)) ? 8.25 : parseFloat(req.query.taxRate);
//   if (!Number.isFinite(orderNumber)) return res.status(400).json({ error: 'Invalid orderNumber' });

//   const sql = `
//     SELECT
//       o.orderNumber, o.status, o.orderDate,
//       c.customerName, c.phone, c.city, c.country,
//       od.productCode, p.productName,
//       od.quantityOrdered, od.priceEach,
//       (od.quantityOrdered * od.priceEach) AS lineTotal
//     FROM orders o
//     JOIN customers c ON c.customerNumber = o.customerNumber
//     JOIN orderdetails od ON od.orderNumber = o.orderNumber
//     JOIN products p ON p.productCode = od.productCode
//     WHERE o.orderNumber = :orderNumber
//   `;

//   const [rows] = await pool.execute(sql, { orderNumber });
//   if (rows.length === 0) return res.status(404).json({ error: 'Order not found' });

//   const header = rows[0];
//   const items = rows.map(r => ({
//     product: r.productName,
//     qty: r.quantityOrdered,
//     price: Number(r.priceEach),
//     lineTotal: Number(r.lineTotal),
//   }));
//   const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
//   const tax = subtotal * (taxRate / 100);
//   const total = subtotal + tax;
//   const usd = v => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

//   res.json({
//     orderNumber: header.orderNumber,
//     status: header.status,
//     date: header.orderDate,
//     customer: {
//       name: header.customerName,
//       phone: header.phone,
//       location: `${header.city}, ${header.country}`,
//     },
//     items: items.map(it => ({
//       product: it.product,
//       qty: it.qty,
//       price: usd(it.price),
//       lineTotal: usd(it.lineTotal),
//     })),
//     summary: {
//       subtotal: usd(subtotal),
//       taxRatePercent: taxRate,
//       tax: usd(tax),
//       total: usd(total),
//     },
//   });
// });

// app.use(express.static('public'));
// app.listen(PORT, () => console.log(`http://localhost:${PORT}`));



// server.js or app.js
const express = require('express');
const path = require('path');
const pool = require('./db');     // your db.js
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// helper to format one order (reuse from your :orderNumber route)
async function fetchOrderByNumber(pool, orderNumber, taxRate) {
  const sql = `
    SELECT
      o.orderNumber, o.status, o.orderDate,
      c.customerName, c.phone, c.city, c.country,
      od.productCode, p.productName,
      od.quantityOrdered, od.priceEach,
      (od.quantityOrdered * od.priceEach) AS lineTotal
    FROM orders o
    JOIN customers c ON c.customerNumber = o.customerNumber
    JOIN orderdetails od ON od.orderNumber = o.orderNumber
    JOIN products p ON p.productCode = od.productCode
    WHERE o.orderNumber = :orderNumber
  `;
  const [rows] = await pool.execute(sql, { orderNumber });
  if (rows.length === 0) return null;

  const header = rows[0];
  const items = rows.map(r => ({
    product: r.productName,
    qty: r.quantityOrdered,
    price: Number(r.priceEach),
    lineTotal: Number(r.lineTotal),
  }));

  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
  const tax = subtotal * (taxRate / 100);
  const total = subtotal + tax;
  const usd = v => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  return {
    orderNumber: header.orderNumber,
    status: header.status,
    date: header.orderDate,
    customer: {
      name: header.customerName,
      phone: header.phone,
      location: `${header.city}, ${header.country}`,
    },
    items: items.map(it => ({
      product: it.product,
      qty: it.qty,
      price: usd(it.price),
      lineTotal: usd(it.lineTotal),
    })),
    summary: {
      subtotal: usd(subtotal),
      taxRatePercent: taxRate,
      tax: usd(tax),
      total: usd(total),
    },
  };
}

app.get('/api/orders', async (req, res) => {
  let { start_date, end_date } = req.query;

  const iso = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (!iso(start_date) || !iso(end_date)) {
    return res.status(400).json({ error: "Provide start_date and end_date as YYYY-MM-DD" });
  }

  // Ensure start <= end
  if (start_date > end_date) {
    const tmp = start_date; start_date = end_date; end_date = tmp;
  }

  try {
    // include the entire end_date by going to (end_date + 1 day)
    const sql = `
      SELECT orderNumber, orderDate
      FROM orders
      WHERE orderDate >= :start
        AND orderDate < DATE_ADD(:end, INTERVAL 1 DAY)
      ORDER BY orderDate ASC, orderNumber ASC
    `;
    const [rows] = await pool.execute(sql, { start: start_date, end: end_date });

    res.json({
      start_date,
      end_date,
      count: rows.length,
      orders: rows.map(r => ({ orderNumber: r.orderNumber, orderDate: r.orderDate }))
    });
  } catch (e) {
    console.error('[GET /api/orders range] ', e);
    res.status(500).json({ error: 'Server/database error' });
  }
});


// NEW: /api/orders/random
app.get('/api/orders/random', async (req, res) => {
  const taxRate = isNaN(parseFloat(req.query.taxRate)) ? 8.25 : parseFloat(req.query.taxRate);
  try {
    // Pick a random orderNumber (simple, fine for your use case)
    const [r] = await pool.execute(`SELECT orderNumber FROM orders ORDER BY RAND() LIMIT 1`);
    if (!r.length) return res.status(404).json({ error: 'No orders found' });

    const data = await fetchOrderByNumber(pool, r[0].orderNumber, taxRate);
    if (!data) return res.status(404).json({ error: 'Random order not found' });
    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server/database error' });
  }
});

app.get('/api/orders/:orderNumber', async (req, res) => {
  const orderNumber = Number(req.params.orderNumber);
  const taxRate = isNaN(parseFloat(req.query.taxRate)) ? 8.25 : parseFloat(req.query.taxRate);

  if (!Number.isFinite(orderNumber))
    return res.status(400).json({ error: 'Invalid orderNumber' });

  const sql = `
    SELECT
      o.orderNumber, o.status, o.orderDate,
      c.customerName, c.phone, c.city, c.country,
      od.productCode, p.productName,
      od.quantityOrdered, od.priceEach,
      (od.quantityOrdered * od.priceEach) AS lineTotal
    FROM orders o
    JOIN customers c ON c.customerNumber = o.customerNumber
    JOIN orderdetails od ON od.orderNumber = o.orderNumber
    JOIN products p ON p.productCode = od.productCode
    WHERE o.orderNumber = :orderNumber
  `;

  try {
    const [rows] = await pool.execute(sql, { orderNumber });
    if (rows.length === 0)
      return res.status(404).json({ error: 'Order not found' });

    const header = rows[0];
    const items = rows.map(r => ({
      product: r.productName,
      qty: r.quantityOrdered,
      price: Number(r.priceEach),
      lineTotal: Number(r.lineTotal),
    }));

    const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
    const tax = subtotal * (taxRate / 100);
    const total = subtotal + tax;
    const usd = v => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

    res.json({
      orderNumber: header.orderNumber,
      status: header.status,
      date: header.orderDate,
      customer: {
        name: header.customerName,
        phone: header.phone,
        location: `${header.city}, ${header.country}`,
      },
      items: items.map(it => ({
        product: it.product,
        qty: it.qty,
        price: usd(it.price),
        lineTotal: usd(it.lineTotal),
      })),
      summary: {
        subtotal: usd(subtotal),
        taxRatePercent: taxRate,
        tax: usd(tax),
        total: usd(total),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server/database error' });
  }
});




app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
