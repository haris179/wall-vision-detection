const path = require('path');
const express = require('express');
const app = require('./api/index');
const { loadModel } = require('./lib/model');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(express.static(PUBLIC_DIR));

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

loadModel().catch((err) => {
  console.error('Initial model preload failed:', err.message);
});

app.listen(PORT, () => {
  console.log(`Wall Vision Detection running at http://localhost:${PORT}`);
});
