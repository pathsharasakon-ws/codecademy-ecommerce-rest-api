const express = require('express');
require('dotenv').config();
const db = require('./db');
const authRouter = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
    res.status(200).json({ message: '🟢 E-Commerce REST API is running!' });
});

app.get('/db/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.status(200).json({ message: 'PostgreSQL connection is working' });
    } catch (error) {
        console.error('PostgreSQL connection failed:', error.message);
        res.status(503).json({ message: 'PostgreSQL is unavailable' });
    }
});

app.use('/api/auth', authRouter);

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
    });
});

app.listen(PORT, () => {
    console.log(`💚 Server is listening on port ${PORT}`);
});