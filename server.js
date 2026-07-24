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
    fs.writeFileSync(DATA_FILE, JSON.stringify({ yaoi: 0, yuri: 0, voters: {} }));
}

// Get current counts
app.get('/api/counts', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    res.json({ yaoi: data.yaoi || 0, yuri: data.yuri || 0 });
});

// Check whether a fingerprint has already voted
app.get('/api/check/:fp', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const voters = data.voters || {};
    const fp = req.params.fp;

    if (voters[fp]) {
        res.json({ voted: true, choice: voters[fp], yaoi: data.yaoi || 0, yuri: data.yuri || 0 });
    } else {
        res.json({ voted: false, yaoi: data.yaoi || 0, yuri: data.yuri || 0 });
    }
});

// Increment count (with fingerprint enforcement)
app.post('/api/click/:type', (req, res) => {
    const type = req.params.type;

    if (type !== 'yaoi' && type !== 'yuri') {
        return res.status(400).json({ error: 'Invalid type' });
    }

    const fingerprint = req.body?.fingerprint;
    if (!fingerprint) {
        return res.status(400).json({ error: 'Missing fingerprint' });
    }

    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const voters = data.voters || {};

    if (voters[fingerprint]) {
        return res.status(403).json({
            error: 'Already voted',
            choice: voters[fingerprint],
            yaoi: data.yaoi || 0,
            yuri: data.yuri || 0
        });
    }

    data[type] = (data[type] || 0) + 1;
    data.voters = data.voters || {};
    data.voters[fingerprint] = type;
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

    res.json({ yaoi: data.yaoi || 0, yuri: data.yuri || 0 });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
