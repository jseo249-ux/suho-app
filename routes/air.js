// routes/air.js — 에어코리아 대기오염 API
require('dotenv').config();
const express = require('express');
const router  = express.Router();
const axios   = require('axios');

const AIR_API_KEY = process.env.AIR_API_KEY;
const CACHE_TTL_MS = 30 * 60 * 1000;
const airCache = new Map();

const STATION_MAP = {
  '강남구':'강남구', '강동구':'강동구', '강북구':'강북구', '강서구':'강서구',
  '관악구':'관악구', '광진구':'광진구', '구로구':'구로구', '금천구':'금천구',
  '노원구':'노원구', '도봉구':'도봉구', '동대문구':'동대문구', '동작구':'동작구',
  '마포구':'마포구', '서대문구':'서대문구', '서초구':'서초구', '성동구':'성동구',
  '성북구':'성북구', '송파구':'송파구', '양천구':'양천구', '영등포구':'영등포구',
  '용산구':'용산구', '은평구':'은평구', '종로구':'종로구', '중구':'중구',
  '중랑구':'중랑구',
  // 경기 (에어코리아 실제 측정소명)
  '수원시':'신풍동', '성남시':'별양동', '고양시':'행신동',
  '용인시':'기흥', '부천시':'소사본동', '안양시':'산본동',
  '남양주시':'진접읍', '화성시':'향남읍', '평택시':'비전동',
  '의정부시':'선단동',
// 인천
  '남동구':'남동', '부평구':'부평', '계양구':'계산',
  '서구':'검단', '미추홀구':'숭의',
};

function getGrade(value, type) {
  if (type === 'pm25') {
    if (value <= 15)  return { grade:'좋음',    color:'#22c55e', emoji:'😊' };
    if (value <= 35)  return { grade:'보통',    color:'#f59e0b', emoji:'😐' };
    if (value <= 75)  return { grade:'나쁨',    color:'#ef4444', emoji:'😷' };
    return                   { grade:'매우나쁨', color:'#7c3aed', emoji:'🆘' };
  }
  if (type === 'pm10') {
    if (value <= 30)  return { grade:'좋음',    color:'#22c55e', emoji:'😊' };
    if (value <= 80)  return { grade:'보통',    color:'#f59e0b', emoji:'😐' };
    if (value <= 150) return { grade:'나쁨',    color:'#ef4444', emoji:'😷' };
    return                   { grade:'매우나쁨', color:'#7c3aed', emoji:'🆘' };
  }
}

router.get('/', async (req, res) => {
  const district = decodeURIComponent(req.query.district || '강남구');
  const stationName = STATION_MAP[district] || '중구';

  const cached = airCache.get(district);
  if (cached && Date.now() < cached.expireTime) {
    return res.json(cached.data);
  }

  try {
    const url = 'https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getMsrstnAcctoRltmMesureDnsty';
    const params = {
      serviceKey: AIR_API_KEY,
      returnType: 'json',
      numOfRows:  1,
      pageNo:     1,
      stationName,
      dataTerm:   'DAILY',
      ver:        '1.0',
    };

    const response = await axios.get(url, { params, timeout: 10000 });
    const item = response.data?.response?.body?.items?.[0];
    if (!item) throw new Error('No data');

    const pm10 = parseFloat(item.pm10Value || 0);
    const pm25 = parseFloat(item.pm25Value || 0);
    const o3   = parseFloat(item.o3Value   || 0);

    const result = {
      district, stationName,
      pm10: { value: pm10, ...getGrade(pm10, 'pm10') },
      pm25: { value: pm25, ...getGrade(pm25, 'pm25') },
      o3:   { value: o3 },
      dataTime: item.dataTime,
      updatedAt: new Date().toISOString(),
    };

    airCache.set(district, { data: result, expireTime: Date.now() + CACHE_TTL_MS });
    return res.json(result);

  } catch (err) {
    console.error('[AIR ERROR]', err.message);
    return res.json({
      district,
      pm10: { value: 0, grade:'보통', color:'#f59e0b', emoji:'😐' },
      pm25: { value: 0, grade:'보통', color:'#f59e0b', emoji:'😐' },
      o3:   { value: 0 },
      _fallback: true,
      updatedAt: new Date().toISOString(),
    });
  }
});

module.exports = router;