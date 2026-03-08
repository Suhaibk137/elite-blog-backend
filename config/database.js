const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
    host: process.env.MYSQL_HOST || 'localhost',
    user: process.env.MYSQL_USER || 'root',
    database: process.env.MYSQL_DATABASE || 'elite_seo_agent',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

if (process.env.MYSQL_PASSWORD) {
    dbConfig.password = process.env.MYSQL_PASSWORD;
}

const pool = mysql.createPool(dbConfig);

module.exports = pool;
