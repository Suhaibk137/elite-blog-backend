const express = require('express');
const router = express.Router();
const db = require('../config/database');

router.get('/', async (req, res) => {
    try {
        const [blogs] = await db.query(`SELECT * FROM existing_blogs ORDER BY date_added DESC`);
        res.json(blogs);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/add', async (req, res) => {
    try {
        const { title, url, target_keyword, target_market } = req.body;
        await db.query(
            `INSERT INTO existing_blogs (title, url, target_keyword, target_market) VALUES (?, ?, ?, ?)`,
            [title, url, target_keyword, target_market || 'general']
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/import', async (req, res) => {
    try {
        const { blogs } = req.body; // Array of { title, url, target_keyword, target_market }

        if (!Array.isArray(blogs)) {
            return res.status(400).json({ error: 'Invalid data format' });
        }

        let added = 0;
        for (const b of blogs) {
            if (b.title && b.url) {
                await db.query(
                    `INSERT INTO existing_blogs (title, url, target_keyword, target_market) VALUES (?, ?, ?, ?)`,
                    [b.title, b.url, b.target_keyword, b.target_market || 'general']
                );
                added++;
            }
        }
        res.json({ success: true, count: added });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
