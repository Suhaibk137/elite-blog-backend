const express = require('express');
const router = express.Router();
const db = require('../config/database');

router.get('/', async (req, res) => {
    try {
        let query = `SELECT * FROM keywords WHERE 1=1 `;
        const queryParams = [];

        if (req.query.status) {
            query += ` AND status = ? `;
            queryParams.push(req.query.status);
        }

        if (req.query.serp_type) {
            query += ` AND serp_type = ? `;
            queryParams.push(req.query.serp_type);
        }

        if (req.query.market) {
            query += ` AND target_market = ? `;
            queryParams.push(req.query.market);
        }

        if (req.query.search) {
            query += ` AND keyword LIKE ? `;
            queryParams.push(`%${req.query.search}%`);
        }

        query += ` ORDER BY created_at DESC LIMIT 500`;

        const [keywords] = await db.query(query, queryParams);
        res.json(keywords);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const [keywords] = await db.query(`SELECT * FROM keywords WHERE id = ?`, [req.params.id]);
        if (keywords.length === 0) return res.status(404).json({ error: 'Keyword not found' });
        res.json(keywords[0]);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
