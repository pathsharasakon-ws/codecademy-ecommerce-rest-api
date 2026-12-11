const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const db = require('../db');

// 1. GET /api/users - ดึงรายชื่อผู้ใช้ทั้งหมด (ไม่ส่ง password)
router.get('/', async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, email, first_name, last_name, created_at FROM users ORDER BY id ASC'
    );
    res.status(200).json(result.rows);
  } catch (err) {
    next(err);
  }
});

// 2. GET /api/users/:userId - ดึงข้อมูลผู้ใช้รายบุคคล
router.get('/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const result = await db.query(
      'SELECT id, email, first_name, last_name, created_at FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.status(200).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// 3. PUT /api/users/:userId - แก้ไขข้อมูลผู้ใช้
router.put('/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { email, password, first_name, last_name } = req.body;

    // เช็กก่อนว่ามีผู้ใช้นี้ในระบบไหม
    const existing = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const currentUser = existing.rows[0];

    // ถ้ามีการแก้ email ให้เช็กว่าซ้ำกับคนอื่นไหม
    if (email && email !== currentUser.email) {
      const emailCheck = await db.query('SELECT id FROM users WHERE email = $1', [email]);
      if (emailCheck.rows.length > 0) {
        return res.status(409).json({ error: 'Email already in use.' });
      }
    }

    const updatedEmail = email !== undefined ? email : currentUser.email;
    const updatedFirstName = first_name !== undefined ? first_name : currentUser.first_name;
    const updatedLastName = last_name !== undefined ? last_name : currentUser.last_name;

    // ถ้าส่ง password ใหม่มาให้ hash ก่อนบันทึก ถ้าไม่ส่งให้ใช้ hash เดิม
    let updatedPassword = currentUser.password;
    if (password) {
      updatedPassword = await bcrypt.hash(password, 10);
    }

    const result = await db.query(
      `UPDATE users
       SET email = $1, password = $2, first_name = $3, last_name = $4
       WHERE id = $5
       RETURNING id, email, first_name, last_name, created_at`,
      [updatedEmail, updatedPassword, updatedFirstName, updatedLastName, userId]
    );

    res.status(200).json({
      message: 'User updated successfully!',
      user: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 4. DELETE /api/users/:userId - ลบบัญชีผู้ใช้
router.delete('/:userId', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const result = await db.query(
      'DELETE FROM users WHERE id = $1 RETURNING id, email, first_name, last_name',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.status(200).json({
      message: 'User deleted successfully!',
      deletedUser: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;