const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const ENV_PATH = path.join(__dirname, '..', '.env');

router.get('/', (req, res) => {
    res.json({
        OPENAI_API_KEY: process.env.OPENAI_API_KEY ? '********' + process.env.OPENAI_API_KEY.slice(-4) : '',
        GOOGLE_CSE_API_KEY: process.env.GOOGLE_CSE_API_KEY ? '********' + process.env.GOOGLE_CSE_API_KEY.slice(-4) : '',
        GOOGLE_CSE_CX: process.env.GOOGLE_CSE_CX || ''
    });
});

router.post('/', (req, res) => {
    try {
        const { OPENAI_API_KEY, GOOGLE_CSE_API_KEY, GOOGLE_CSE_CX } = req.body;

        let envContent = '';
        if (fs.existsSync(ENV_PATH)) {
            envContent = fs.readFileSync(ENV_PATH, 'utf8');
        }

        const updateEnvVar = (key, value) => {
            if (!value || value.startsWith('********')) return; // Ignore unchanged masked values

            const regex = new RegExp(`^${key}=.*$`, 'm');
            if (regex.test(envContent)) {
                envContent = envContent.replace(regex, `${key}=${value}`);
            } else {
                envContent += `\n${key}=${value}`;
            }
            process.env[key] = value;
        };

        updateEnvVar('OPENAI_API_KEY', OPENAI_API_KEY);
        updateEnvVar('GOOGLE_CSE_API_KEY', GOOGLE_CSE_API_KEY);
        updateEnvVar('GOOGLE_CSE_CX', GOOGLE_CSE_CX);

        fs.writeFileSync(ENV_PATH, envContent.trim() + '\n');

        res.json({ success: true });
    } catch (error) {
        console.error("Settings error:", error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
});

module.exports = router;
