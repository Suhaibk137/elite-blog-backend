const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { runAgent } = require('../agent/index');

// Flag to prevent multiple concurrent runs
let isRunning = false;

router.post('/run', async (req, res) => {
    if (isRunning) {
        return res.status(400).json({ error: 'Agent is already running' });
    }

    isRunning = true;

    // We return immediately to the frontend so it doesn't wait indefinitely
    res.json({ message: 'Agent started successfully' });

    // Run in background
    runAgent().finally(() => {
        isRunning = false;
    });
});

router.get('/runs', async (req, res) => {
    try {
        const [runs] = await db.query(`SELECT * FROM agent_runs ORDER BY id DESC LIMIT 50`);
        res.json(runs);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/status', async (req, res) => {
    res.json({ isRunning });
});

module.exports = router;
