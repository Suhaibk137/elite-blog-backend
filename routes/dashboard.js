const express = require('express');
const router = express.Router();
const db = require('../config/database');

router.get('/', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];

        // Today's run stats
        const [todayRuns] = await db.query(
            `SELECT * FROM agent_runs WHERE run_date = ? ORDER BY id DESC LIMIT 1`,
            [today]
        );
        const todayStats = todayRuns.length > 0 ? todayRuns[0] : null;

        // Total blogs generated (all time)
        const [totalGenerated] = await db.query(`SELECT COUNT(*) as count FROM blogs`);

        // Total blogs published
        const [totalPublished] = await db.query(`SELECT COUNT(*) as count FROM blogs WHERE status = 'published'`);

        // Quick stats: total keywords
        const [totalKeywords] = await db.query(`SELECT COUNT(*) as count FROM keywords`);
        const [totalShortlisted] = await db.query(`SELECT COUNT(*) as count FROM keywords WHERE is_shortlisted = TRUE`);

        // Recent runs history
        const [runHistory] = await db.query(`SELECT * FROM agent_runs ORDER BY id DESC LIMIT 30`);

        res.json({
            today: todayStats,
            totalBlogsGenerated: totalGenerated[0].count,
            totalBlogsPublished: totalPublished[0].count,
            totalKeywords: totalKeywords[0].count,
            totalShortlisted: totalShortlisted[0].count,
            history: runHistory
        });
    } catch (error) {
        console.error("Dashboard error:", error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
