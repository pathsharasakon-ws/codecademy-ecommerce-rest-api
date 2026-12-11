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

// 6. POST /api/cart/checkout - ชำระเงินและเปลี่ยนตะกร้าเป็นคำสั่งซื้อ (Order)
router.post('/checkout', async (req, res, next) => {
  const client = await db.getClient();

  try {
    const userId = req.user.id;
    const cart = await getOrCreateCart(userId);

    // 1. ดึงรายการสินค้าในตะกร้าพร้อมราคาและสต็อกปัจจุบัน
    const cartItemsResult = await client.query(
      `SELECT 
         ci.id AS cart_item_id,
         ci.product_id,
         ci.qty,
         p.name,
         p.price,
         p.stock
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.cart_id = $1`,
      [cart.id]
    );

    const items = cartItemsResult.rows;
    if (items.length === 0) {
      return res.status(400).json({ error: 'Cannot checkout an empty cart.' });
    }

    // 2. ตรวจสอบสต็อกสินค้าทุกชิ้นก่อนเริ่มตัดยอด
    for (const item of items) {
      if (item.stock < item.qty) {
        return res.status(400).json({
          error: `Insufficient stock for "${item.name}". Available: ${item.stock}, Requested: ${item.qty}`,
        });
      }
    }

    // 3. คำนวณยอดรวมทั้งหมด
    const total = items.reduce((sum, item) => sum + Number(item.price) * item.qty, 0);

    // เริ่มต้น Transaction (ถ้าพังกลางทางจะย้อนกลับทั้งหมด)
    await client.query('BEGIN');

    // 4. สร้างคำสั่งซื้อใหม่ในตาราง orders
    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total, status)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, total.toFixed(2), 'COMPLETED']
    );
    const newOrder = orderResult.rows[0];

    // 5. บันทึกรายการสินค้าลง order_items และตัดสต็อกสินค้าใน products
    const createdOrderItems = [];
    for (const item of items) {
      const orderItemResult = await client.query(
        `INSERT INTO order_items (order_id, product_id, qty, price)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [newOrder.id, item.product_id, item.qty, item.price]
      );
      createdOrderItems.push(orderItemResult.rows[0]);

      await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2',
        [item.qty, item.product_id]
      );
    }

    // 6. ล้างสินค้าทั้งหมดออกจากตะกร้า
    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);

    // ยืนยันการบันทึกข้อมูลทั้งหมด
    await client.query('COMMIT');

    res.status(201).json({
      message: 'Checkout successful! Order has been created.',
      order: {
        ...newOrder,
        items: createdOrderItems,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release(); // คืน Connection กลับเข้า Pool เสมอ
  }
});

module.exports = router;