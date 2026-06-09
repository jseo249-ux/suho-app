// routes/api.js — 캐싱·위험도·스키마·서킷브레이커
require('dotenv').config();

const express = require('express');
const router  = express.Router();
const { STATION_MAP, getDistrictData, sanitize } = require('../data/mock');

// ── 인메모리 캐시 (60초 TTL) ─────────────────────────────────────────────────
const cache = new Map();
const CACHE_TTL_MS = 60_000;

// ── safeThreshold ────────────────────────────────────────────────────────────
function safeThreshold(val, lo) {
  const v = (val === null || val === undefined || Number.isNaN(Number(val))) ? lo : Number(val);
  return Math.max(v, lo);
}

// ── 서킷 브레이커 ────────────────────────────────────────────────────────────
const BACKOFF_STEPS_MS = [60_000, 120_000, 240_000, 600_000];
const circuitState = { open: false, failCount: 0, retryAfter: null };

function recordFailure(isCertError) {
  circuitState.failCount++;
  if (circuitState.failCount >= 3 || isCertError) {
    circuitState.open = true;
    const step = Math.min(circuitState.failCount - 1, BACKOFF_STEPS_MS.length - 1);
    circuitState.retryAfter = new Date(Date.now() + BACKOFF_STEPS_MS[step]).toISOString();
    console.warn(`[CIRCUIT OPEN] failCount=${circuitState.failCount} retryAfter=${circuitState.retryAfter}`);
  }
}

function resetCircuit() {
  circuitState.open      = false;
  circuitState.failCount = 0;
  circuitState.retryAfter = null;
}

// ── calculateRisk ────────────────────────────────────────────────────────────
function calculateRisk(rainfall, waterLevel, cautionLevel, dangerLevel) {
  const rainStatus = rainfall >= 30 ? 'danger'
                   : rainfall >= 15 ? 'caution'
                   : 'normal';

  let levelStatus = 'normal';
  if (dangerLevel > cautionLevel) {
    if (waterLevel >= dangerLevel)       levelStatus = 'danger';
    else if (waterLevel >= cautionLevel) levelStatus = 'caution';
  } else {
    if (waterLevel >= safeThreshold(dangerLevel, 0))       levelStatus = 'danger';
    else if (waterLevel >= safeThreshold(cautionLevel, 0)) levelStatus = 'caution';
  }

  const order = { normal: 0, caution: 1, danger: 2 };
  return order[rainStatus] >= order[levelStatus] ? rainStatus : levelStatus;
}

// ── 통일 응답 스키마 빌더 ────────────────────────────────────────────────────
function buildResponse(districtData) {
  const { district, obscd, river, rainfall, waterLevel, cautionLevel, dangerLevel } = districtData;

  // [FIX] STATION_MAP의 cautionLevel/dangerLevel을 항상 사용
  const station = STATION_MAP[district];
  const safeCaution    = station ? station.cautionLevel : safeThreshold(cautionLevel, 0);
  const safeDanger     = station ? station.dangerLevel  : safeThreshold(dangerLevel,  0);
  const safeRainfall   = sanitize(rainfall,   0);
  const safeWaterLevel = sanitize(waterLevel, safeCaution * 0.5);

  const status     = calculateRisk(safeRainfall, safeWaterLevel, safeCaution, safeDanger);
  const updatedAt  = new Date().toISOString();
  const expireTime = new Date(Date.now() + CACHE_TTL_MS).toISOString();

  return {
    districtId:      district,
    stationCode:     obscd,
    river,
    rainfall:        safeRainfall,
    currentLevel:    safeWaterLevel,
    cautionLevel:    safeCaution,
    dangerLevel:     safeDanger,
    status,
    updatedAt,
    cacheExpireTime: expireTime,
  };
}

// ── GET /api/districts ───────────────────────────────────────────────────────
router.get('/districts', (req, res) => {
  const grouped = {};
  Object.entries(STATION_MAP).forEach(([name, info]) => {
    const r = info.region || '기타';
    if (!grouped[r]) grouped[r] = [];
    grouped[r].push(name);
  });
  const districts = Object.keys(STATION_MAP).sort();
  res.json({ districts, grouped });
});

// ── GET /api/status?district=강남구 ─────────────────────────────────────────
router.get('/status', async (req, res) => {
  const district = decodeURIComponent(req.query.district || '');

  if (!district || !STATION_MAP[district]) {
    return res.status(400).json({ error: 'Invalid or missing district parameter' });
  }

  // 캐시 히트
  const cached = cache.get(district);
  if (cached && Date.now() < cached.expireTime) {
    return res.json(cached.data);
  }

  // 서킷 OPEN → Fallback 즉시 반환
  if (circuitState.open && Date.now() < new Date(circuitState.retryAfter).getTime()) {
    console.warn(`[CIRCUIT] Blocked — retryAfter: ${circuitState.retryAfter}`);
    const fallbackData = buildResponse(getDistrictDataMock(district));
    fallbackData._fallback   = true;
    fallbackData._retryAfter = circuitState.retryAfter;
    return res.json(fallbackData);
  }

  if (circuitState.open) resetCircuit();

  try {
    const raw  = await getDistrictData(district);
    const data = buildResponse(raw);
    cache.set(district, { data, expireTime: Date.now() + CACHE_TTL_MS });
    resetCircuit();
    return res.json(data);

  } catch (err) {
    const isCertError = err.code === 'CERT_HAS_EXPIRED' || err.message?.includes('certificate');
    recordFailure(isCertError);
    console.error('[API ERROR]', err.message);

    const fallbackData = buildResponse(getDistrictDataMock(district));
    fallbackData._fallback = true;
    return res.json(fallbackData);
  }
});

// Mock fallback (API 실패 시)
function getDistrictDataMock(district) {
  const station = STATION_MAP[district];
  return {
    district,
    obscd:        station.obscd,
    river:        station.river,
    rainfall:     0,
    waterLevel:   station.cautionLevel * 0.5,
    cautionLevel: station.cautionLevel,
    dangerLevel:  station.dangerLevel,
  };
}

module.exports = router;
