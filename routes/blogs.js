const express = require('express');
const router = express.Router();
const db = require('../config/database');

router.get('/', async (req, res) => {
    try {
        const [blogs] = await db.query(
            `SELECT b.id, b.title, b.status, b.target_market, b.word_count, b.created_at, k.keyword 
             FROM blogs b 
             JOIN keywords k ON b.keyword_id = k.id 
             ORDER BY b.created_at DESC`
        );
        res.json(blogs);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const [blogs] = await db.query(
            `SELECT b.*, k.keyword 
             FROM blogs b JOIN keywords k ON b.keyword_id = k.id 
             WHERE b.id = ?`,
            [req.params.id]
        );
        if (blogs.length === 0) return res.status(404).json({ error: 'Blog not found' });
        res.json(blogs[0]);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/:id/download', async (req, res) => {
    try {
        const [blogs] = await db.query(`SELECT content, title, slug FROM blogs WHERE id = ?`, [req.params.id]);
        if (blogs.length === 0) return res.status(404).json({ error: 'Blog not found' });

        const blog = blogs[0];
        const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${blog.title}</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 20px; color: #333; }
        h1 { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
        h2 { color: #2980b9; margin-top: 30px; }
        h3 { color: #16a085; }
        a { color: #3498db; text-decoration: none; }
        a:hover { text-decoration: underline; }
        .content { margin-top: 30px; }
    </style>
</head>
<body>
    <div class="content">
        ${blog.content}
    </div>
</body>
</html>`;

        res.setHeader('Content-disposition', `attachment; filename=${blog.slug || 'blog'}.html`);
        res.setHeader('Content-type', 'text/html');
        res.send(htmlTemplate);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/:id/publish', async (req, res) => {
    try {
        const { url, published_date } = req.body;

        await db.query(
            `UPDATE blogs SET status = 'published', published_url = ?, published_date = ? WHERE id = ?`,
            [url, published_date || new Date(), req.params.id]
        );

        // Also add to existing_blogs so it's used for future internal linking
        const [blog] = await db.query(
            `SELECT b.title, k.keyword, b.target_market 
             FROM blogs b JOIN keywords k ON b.keyword_id = k.id 
             WHERE b.id = ?`,
            [req.params.id]
        );

        if (blog.length > 0) {
            await db.query(
                `INSERT INTO existing_blogs (title, url, target_keyword, target_market) VALUES (?, ?, ?, ?)`,
                [blog[0].title, url, blog[0].keyword, blog[0].target_market]
            );
        }

        res.json({ success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
