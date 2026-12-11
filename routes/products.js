const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res, next) => {
    try {
        const { search } = req.query;
        let queryText = 'SELECT * FROM products ORDER BY id ASC';
        let params = [];

        if (search) {
            queryText = 'SELECT * FROM products WHERE name ILIKE $1 ORDER BY id ASC';
            params = [`%${search}%`];
        }

        const result = await db.query(queryText, params);
        res.status(200).json(result.rows);
    } catch (err) {
        next(err);
    }
});

router.get('/:productId', async (req, res, next) => {
    try {
        const { productId } = req.params;
        const result = await db.query('SELECT * FROM products WHERE id = $1', [productId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found.' });
        }

        res.status(200).json(result.rows[0]);
    } catch (err) {
        next(err);
    } 
});

router.post('/', async (req, res, next) => {
    try {
        const { name, price, description, stock } = req.body;

        if (!name || price === undefined) {
            return res.status(400).jaon({ error: 'Product name and price are required.' });
        }

        const result = await db.query(
            `INSERT INTO products (name, price, description, stock)
            VALUES ($1, $2, $3, $4)
            RETURNING *`,
            [name, price, description || null, stock || 0]
        );

        res.status(201).json({
            message: 'Product created successfully!',
            product: result.rows[0],
        })
    } catch (err) {
        next(err);
    }
});

router.put('/:productId', async (req, res, next) => {
    try {
        const { productId } = req.params;
        const { name, price, description, stock } = req.body;

        const existing = await db.query('SELECT * FROM products WHERE id = $1', [productId]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found. '});
        }

        const currentProduct = existing.rows[0];

        const updatedName = name !== undefined ? name : currentProduct.name;
        const updatedPrice = price !== undefined ? price : currentProduct.price;
        const updatedDescription = description !== undefined ? description : currentProduct.description;
        const updatedStock = stock !== undefined ? stock : currentProduct.stock;

        const result = await db.query(
            `UPDATE products
            SET name = $1, price = $2, description = $3, stock = $4
            WHERE id = $5
            RETURNING *`,
            [updatedName, updatedPrice, updatedDescription, updatedStock, productId]
        );

        res.status(200).json({
            message: 'Product updated successfully!',
            product: result.rows[0],
        });
    } catch (err) {
        next(err);
    }
});

router.delete('/:productId', async (req, res, next) => {
    try {
        const { productId } = req.params;
        const result = await db.query('DELETE FROM products WHERE id = $1 RETURNING *', [productId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found.' });
        }

        res.status(200).json({
            message: 'Product deleted successfully!',
            deletedProduct: result.rows[0],
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;