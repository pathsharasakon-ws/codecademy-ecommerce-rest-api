const express = require('express');
const router = express.Router();
const db = require('../db');

// Middleware ตรวจสอบว่าผู้ใช้ล็อกอินผ่าน Passport Session แล้วหรือยัง
const isAuthenticated = (req, res, next) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized. Please log in first.' });
};

// บังคับใช้ isAuthenticated กับทุกเส้นทางใน /api/cart
router.use(isAuthenticated);

// ฟังก์ชันช่วยหาตะกร้าของ user_id ถ้ายังไม่มีให้สร้างให้อัตโนมัติ
const getOrCreateCart = async (userId) => {
  let cartResult = await db.query('SELECT * FROM carts WHERE user_id = $1', [userId]);
  if (cartResult.rows.length === 0) {
    cartResult = await db.query(
      'INSERT INTO carts (user_id) VALUES ($1) RETURNING *',
      [userId]
    );
  }
  return cartResult.rows[0];
};

// 1. GET /api/cart - ดูรายการสินค้าในตะกร้าของตัวเอง
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const cart = await getOrCreateCart(userId);

    const itemsResult = await db.query(
      `SELECT 
         ci.id AS cart_item_id,
         ci.product_id,
         p.name,
         p.price,
         ci.qty,
         (p.price * ci.qty) AS subtotal
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.cart_id = $1
       ORDER BY ci.id ASC`,
      [cart.id]
    );

    const total = itemsResult.rows.reduce((sum, item) => sum + Number(item.subtotal), 0);

    res.status(200).json({
      cart_id: cart.id,
      user_id: userId,
      items: itemsResult.rows,
      total: total.toFixed(2),
    });
  } catch (err) {
    next(err);
  }
});

// 2. POST /api/cart - สร้างตะกร้าใหม่ (หรือดึงตะกร้าที่มีอยู่)
router.post('/', async (req, res, next) => {
  try {
    const cart = await getOrCreateCart(req.user.id);
    res.status(201).json({
      message: 'Cart is ready.',
      cart,
    });
  } catch (err) {
    next(err);
  }
});

// 3. POST /api/cart/items - เพิ่มสินค้าลงตะกร้า
router.post('/items', async (req, res, next) => {
  try {
    const { product_id, qty = 1 } = req.body;

    if (!product_id || qty <= 0) {
      return res.status(400).json({ error: 'Valid product_id and qty > 0 are required.' });
    }

    // เช็กว่าสินค้ามีอยู่จริงและมีสต็อกพอไหม
    const productCheck = await db.query('SELECT * FROM products WHERE id = $1', [product_id]);
    if (productCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const cart = await getOrCreateCart(req.user.id);

    // เช็กว่าในตะกร้ามีสินค้านี้หรือยัง ถ้ามีแล้วให้บวก qty เพิ่ม
    const existingItem = await db.query(
      'SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2',
      [cart.id, product_id]
    );

    let result;
    if (existingItem.rows.length > 0) {
      const newQty = existingItem.rows[0].qty + Number(qty);
      result = await db.query(
        'UPDATE cart_items SET qty = $1 WHERE id = $2 RETURNING *',
        [newQty, existingItem.rows[0].id]
      );
    } else {
      result = await db.query(
        'INSERT INTO cart_items (cart_id, product_id, qty) VALUES ($1, $2, $3) RETURNING *',
        [cart.id, product_id, qty]
      );
    }

    res.status(201).json({
      message: 'Item added to cart!',
      item: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 4. PUT /api/cart/items/:cartItemId - แก้ไขจำนวนสินค้าในตะกร้า
router.put('/items/:cartItemId', async (req, res, next) => {
  try {
    const { cartItemId } = req.params;
    const { qty } = req.body;

    if (qty === undefined) {
      return res.status(400).json({ error: 'qty is required.' });
    }

    const cart = await getOrCreateCart(req.user.id);

    // ตรวจสอบว่าเป็น item ในตะกร้าของผู้ใช้คนนี้จริง
    const itemCheck = await db.query(
      'SELECT * FROM cart_items WHERE id = $1 AND cart_id = $2',
      [cartItemId, cart.id]
    );
    if (itemCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    // ถ้าปรับจำนวนเป็น 0 หรือน้อยกว่า ให้ลบออกจากตะกร้า
    if (Number(qty) <= 0) {
      await db.query('DELETE FROM cart_items WHERE id = $1', [cartItemId]);
      return res.status(200).json({ message: 'Item removed from cart.' });
    }

    const result = await db.query(
      'UPDATE cart_items SET qty = $1 WHERE id = $2 RETURNING *',
      [qty, cartItemId]
    );

    res.status(200).json({
      message: 'Cart item updated!',
      item: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 5. DELETE /api/cart/items/:cartItemId - ลบสินค้าออกจากตะกร้า
router.delete('/items/:cartItemId', async (req, res, next) => {
  try {
    const { cartItemId } = req.params;
    const cart = await getOrCreateCart(req.user.id);

    const result = await db.query(
      'DELETE FROM cart_items WHERE id = $1 AND cart_id = $2 RETURNING *',
      [cartItemId, cart.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    res.status(200).json({
      message: 'Item removed from cart!',
      deletedItem: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;