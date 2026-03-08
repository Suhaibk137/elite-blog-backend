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

router.get('/logs/:runId', async (req, res) => {
    try {
        const { runId } = req.params;
        const [logs] = await db.query(
            `SELECT id, message, created_at FROM agent_logs WHERE run_id = ? ORDER BY id DESC LIMIT 100`,
            [runId]
        );
        res.json(logs.reverse());
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/logs', async (req, res) => {
    try {
        const [logs] = await db.query(
            `SELECT l.id, l.message, l.created_at, l.run_id, r.status
             FROM agent_logs l
             JOIN agent_runs r ON l.run_id = r.id
             ORDER BY l.id DESC LIMIT 50`
        );
        res.json(logs);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
