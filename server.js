const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'clicks.json');

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Initialize data file if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ yaoi: 0, yuri: 0 }));
}

// Get current counts
app.get('/api/counts', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    res.json(data);
});

// Increment count
app.post('/api/click/:type', (req, res) => {
    const type = req.params.type;

    if (type !== 'yaoi' && type !== 'yuri') {
        return res.status(400).json({ error: 'Invalid type' });
    }

    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    data[type]++;
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

    res.json(data);
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
