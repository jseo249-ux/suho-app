// routes/weather.js — 기상청 단기예보 API
require('dotenv').config();
const express = require('express');
const router  = express.Router();
const axios   = require('axios');

const KMA_API_KEY = process.env.KMA_API_KEY;
const CACHE_TTL_MS = 60 * 60 * 1000;
const weatherCache = new Map();

// 서울 + 경기 + 인천 격자 좌표
const DISTRICT_GRID = {
  // 서울
  '강남구':   { nx:61, ny:125 }, '강동구':   { nx:62, ny:126 },
  '강북구':   { nx:59, ny:127 }, '강서구':   { nx:57, ny:126 },
  '관악구':   { nx:59, ny:124 }, '광진구':   { nx:62, ny:126 },
  '구로구':   { nx:58, ny:125 }, '금천구':   { nx:59, ny:124 },
  '노원구':   { nx:61, ny:129 }, '도봉구':   { nx:61, ny:129 },
  '동대문구': { nx:61, ny:127 }, '동작구':   { nx:59, ny:125 },
  '마포구':   { nx:59, ny:127 }, '서대문구': { nx:59, ny:127 },
  '서초구':   { nx:61, ny:125 }, '성동구':   { nx:62, ny:127 },
  '성북구':   { nx:61, ny:127 }, '송파구':   { nx:62, ny:125 },
  '양천구':   { nx:57, ny:126 }, '영등포구': { nx:58, ny:126 },
  '용산구':   { nx:60, ny:126 }, '은평구':   { nx:59, ny:128 },
  '종로구':   { nx:60, ny:127 }, '중구':     { nx:60, ny:127 },
  '중랑구':   { nx:62, ny:127 },
  // 경기
  '수원시':   { nx:60, ny:121 }, '성남시':   { nx:62, ny:123 },
  '고양시':   { nx:57, ny:128 }, '용인시':   { nx:62, ny:121 },
  '부천시':   { nx:57, ny:126 }, '안양시':   { nx:59, ny:123 },
  '남양주시': { nx:64, ny:128 }, '화성시':   { nx:57, ny:119 },
  '평택시':   { nx:59, ny:114 }, '의정부시': { nx:61, ny:130 },
  // 인천
  '남동구':   { nx:55, ny:124 }, '부평구':   { nx:54, ny:125 },
  '계양구':   { nx:55, ny:126 }, '서구':     { nx:54, ny:126 },
  '미추홀구': { nx:54, ny:124 },
};

const SKY_CODE = { '1':'맑음☀️', '3':'구름많음⛅', '4':'흐림☁️' };
const PTY_CODE = { '0':'없음', '1':'비🌧️', '2':'비/눈🌨️', '3':'눈❄️', '4':'소나기🌦️' };

function getTodayBase() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = kst.getUTCFullYear();
  const mm   = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const dd   = String(kst.getUTCDate()).padStart(2, '0');
  const hh   = kst.getUTCHours();
  const baseTimes = [2, 5, 8, 11, 14, 17, 20, 23];
  let baseHour = baseTimes[0];
  for (const t of baseTimes) { if (hh >= t) baseHour = t; }
  return {
    baseDate: `${yyyy}${mm}${dd}`,
    baseTime: String(baseHour).padStart(2, '0') + '00',
  };
}

router.get('/', async (req, res) => {
  const district = decodeURIComponent(req.query.district || '강남구');
  const grid = DISTRICT_GRID[district] || DISTRICT_GRID['강남구'];

  const cached = weatherCache.get(district);
  if (cached && Date.now() < cached.expireTime) {
    return res.json(cached.data);
  }

  try {
    const { baseDate, baseTime } = getTodayBase();
    const url = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';
    const params = {
      serviceKey: KMA_API_KEY,
      pageNo:     1,
      numOfRows:  1000,
      dataType:   'JSON',
      base_date:  baseDate,
      base_time:  baseTime,
      nx:         grid.nx,
      ny:         grid.ny,
    };

    const response = await axios.get(url, { params, timeout: 10000 });
    const items = response.data?.response?.body?.items?.item || [];

    const byDate = {};
    for (const item of items) {
      const d = item.fcstDate;
      if (!byDate[d]) byDate[d] = {};
      if (!byDate[d][item.fcstTime]) byDate[d][item.fcstTime] = {};
      byDate[d][item.fcstTime][item.category] = item.fcstValue;
    }

    const forecast = Object.entries(byDate).slice(0, 7).map(([date, times]) => {
      const allTimes = Object.values(times);
      const maxTemp  = Math.max(...allTimes.map(t => parseFloat(t.TMX || t.TMP || -99)).filter(v => v > -99));
      const minTemp  = Math.min(...allTimes.map(t => parseFloat(t.TMN || t.TMP || 99)).filter(v => v < 99));
      const hasRain  = allTimes.some(t => t.PTY && t.PTY !== '0');
      const maxRain  = Math.max(...allTimes.map(t => parseFloat(t.PCP || '0') || 0));
      const skyVals  = allTimes.map(t => t.SKY).filter(Boolean);
      const sky      = SKY_CODE[skyVals[Math.floor(skyVals.length / 2)]] || '맑음☀️';
      const ptyVals  = allTimes.map(t => t.PTY).filter(t => t && t !== '0');
      const pty      = ptyVals.length ? PTY_CODE[ptyVals[0]] || '' : '';
      const pop      = Math.max(...allTimes.map(t => parseInt(t.POP || '0')));
      return { date, sky: pty || sky, maxTemp: isFinite(maxTemp) ? maxTemp : null, minTemp: isFinite(minTemp) ? minTemp : null, hasRain, maxRain, pop };
    });

    const todayStr  = baseDate;
    const todayTimes = byDate[todayStr] || {};
    const timeKeys  = Object.keys(todayTimes).sort();
    const current   = todayTimes[timeKeys[0]] || {};

    const result = {
      district,
      current: {
        sky:      SKY_CODE[current.SKY] || '맑음☀️',
        pty:      PTY_CODE[current.PTY] || '없음',
        temp:     parseFloat(current.TMP || '0'),
        rainfall: parseFloat(current.PCP || '0') || 0,
        pop:      parseInt(current.POP || '0'),
        isRaining: current.PTY && current.PTY !== '0',
      },
      forecast,
      updatedAt: new Date().toISOString(),
    };

    weatherCache.set(district, { data: result, expireTime: Date.now() + CACHE_TTL_MS });
    return res.json(result);

  } catch (err) {
    console.error('[WEATHER ERROR]', err.message);
    return res.json({
      district,
      current: { sky:'맑음☀️', pty:'없음', temp:0, rainfall:0, pop:0, isRaining:false },
      forecast: [],
      _fallback: true,
      updatedAt: new Date().toISOString(),
    });
  }
});

module.exports = router;
