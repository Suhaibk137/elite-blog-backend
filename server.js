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
