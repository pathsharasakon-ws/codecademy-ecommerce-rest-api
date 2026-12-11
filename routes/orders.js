const express = require('express');
const router = express.Router();
const db = require('../db');

// Middleware ตรวจสอบว่าผู้ใช้ล็อกอินแล้วหรือยัง
const isAuthenticated = (req, res, next) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized. Please log in first.' });
};

router.use(isAuthenticated);

// 1. GET /api/orders - ดึงประวัติคำสั่งซื้อทั้งหมดของผู้ใช้ที่ล็อกอินอยู่
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const result = await db.query(
      `SELECT id, user_id, total, status, created_at
       FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

// 2. GET /api/orders/:orderId - ดึงรายละเอียดคำสั่งซื้อรายใบพร้อมรายการสินค้าข้างใน
router.get('/:orderId', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { orderId } = req.params;

    // ดึงข้อมูลหัวบิลคำสั่งซื้อ (ต้องเป็นของ userId นี้เท่านั้น)
    const orderResult = await db.query(
      `SELECT id, user_id, total, status, created_at
       FROM orders
       WHERE id = $1 AND user_id = $2`,
      [orderId, userId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // ดึงรายการสินค้าทั้งหมดในคำสั่งซื้อนี้ (ใช้ LEFT JOIN เผื่อสินค้าถูกลบออกจากร้านในอนาคต)
    const itemsResult = await db.query(
      `SELECT 
         oi.id AS order_item_id,
         oi.product_id,
         COALESCE(p.name, 'Deleted Product') AS product_name,
         oi.qty,
         oi.price AS unit_price,
         (oi.qty * oi.price) AS subtotal
       FROM order_items oi
       LEFT JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = $1
       ORDER BY oi.id ASC`,
      [orderId]
    );

    res.status(200).json({
      ...orderResult.rows[0],
      items: itemsResult.rows,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;