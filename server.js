const express = require('express');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
    origin: [
        'http://localhost:3000',
        'http://localhost',
        'https://digitalportfolio.live',
        'https://www.digitalportfolio.live'
    ],
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint (no database needed)
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        message: 'Backend is running',
        environment: {
            mysql_host: process.env.MYSQL_HOST,
            mysql_db: process.env.MYSQL_DATABASE,
            mysql_user: process.env.MYSQL_USER,
            mysql_password: process.env.MYSQL_PASSWORD ? '***' : 'NOT SET'
        }
    });
});

// Debug endpoint - show database tables
app.get('/api/debug/tables', async (req, res) => {
    try {
        const db = require('./config/database');
        const [tables] = await db.query(`SHOW TABLES`);
        const tableNames = tables.map(t => Object.values(t)[0]);
        res.json({
            status: 'ok',
            database: process.env.MYSQL_DATABASE,
            tables: tableNames,
            tableCount: tableNames.length
        });
    } catch (error) {
        res.status(500).json({
            error: error.message,
            code: error.code
        });
    }
});

// Routes
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/agent', require('./routes/agent'));
app.use('/api/keywords', require('./routes/keywords'));
app.use('/api/blogs', require('./routes/blogs'));
app.use('/api/published', require('./routes/published'));
app.use('/api/settings', require('./routes/settings'));



app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
