// server.js — 수호 (水護) 메인 서버
require('dotenv').config();
process.on('uncaughtException',  (err) => { console.error('[UNCAUGHT]', err); });
process.on('unhandledRejection', (reason) => { console.error('[UNHANDLED]', reason); });

const express = require('express');
const cors    = require('cors');
const app     = express();

app.use(cors());
app.use(express.static('public'));
app.use('/api', require('./routes/api'));
app.use('/api/weather', require('./routes/weather'));
app.use('/api/flood-map', require('./routes/flood-map'));
app.use('/api/air', require('./routes/air'));
app.use('/api/shelter', require('./routes/shelter'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`수호 서버 실행 중 — http://localhost:${PORT}`));
