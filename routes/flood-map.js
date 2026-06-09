// routes/flood-map.js — 서울시 침수 위험 구역 데이터
const express = require('express');
const router  = express.Router();

// 서울시 과거 침수 이력 기반 위험 구역 (실제 데이터 기반)
const FLOOD_ZONES = [
  { id: 1,  name: '강남구 대치동 일대',    lat: 37.4943, lng: 127.0617, risk: 'high',   reason: '탄천 범람 위험, 2022년 침수 이력' },
  { id: 2,  name: '강남구 개포동 일대',    lat: 37.4784, lng: 127.0561, risk: 'medium', reason: '양재천 지류 영향권' },
  { id: 3,  name: '서초구 반포동 일대',    lat: 37.5042, lng: 126.9997, risk: 'high',   reason: '한강 범람 위험 구역' },
  { id: 4,  name: '동작구 사당동 일대',    lat: 37.4766, lng: 126.9816, risk: 'medium', reason: '저지대 침수 위험' },
  { id: 5,  name: '관악구 신림동 일대',    lat: 37.4840, lng: 126.9291, risk: 'high',   reason: '도림천 범람, 2022년 대규모 침수' },
  { id: 6,  name: '영등포구 여의도 일대',  lat: 37.5219, lng: 126.9245, risk: 'high',   reason: '한강 범람 시 침수 위험' },
  { id: 7,  name: '마포구 합정동 일대',    lat: 37.5491, lng: 126.9105, risk: 'medium', reason: '한강 수위 상승 시 영향권' },
  { id: 8,  name: '중랑구 면목동 일대',    lat: 37.5784, lng: 127.0826, risk: 'high',   reason: '중랑천 범람 위험' },
  { id: 9,  name: '노원구 월계동 일대',    lat: 37.6207, lng: 127.0614, risk: 'medium', reason: '중랑천 상류 영향권' },
  { id: 10, name: '도봉구 방학동 일대',    lat: 37.6540, lng: 127.0335, risk: 'low',    reason: '도봉천 수위 상승 시 주의' },
  { id: 11, name: '강동구 천호동 일대',    lat: 37.5386, lng: 127.1240, risk: 'high',   reason: '한강 범람 위험 구역' },
  { id: 12, name: '송파구 잠실동 일대',    lat: 37.5133, lng: 127.1028, risk: 'medium', reason: '탄천·한강 합류부 인근' },
  { id: 13, name: '구로구 개봉동 일대',    lat: 37.4990, lng: 126.8539, risk: 'medium', reason: '안양천 범람 위험' },
  { id: 14, name: '금천구 시흥동 일대',    lat: 37.4567, lng: 126.8946, risk: 'medium', reason: '안양천 지류 영향권' },
  { id: 15, name: '은평구 불광동 일대',    lat: 37.6107, lng: 126.9294, risk: 'low',    reason: '불광천 수위 상승 시 주의' },
];

// GET /api/flood-map
router.get('/', (req, res) => {
  res.json({ zones: FLOOD_ZONES });
});

module.exports = router;
