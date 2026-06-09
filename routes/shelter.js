// routes/shelter.js — 서울시 대피소 데이터 (공공데이터 기반)
const express = require('express');
const router  = express.Router();

// 서울시 주요 대피소 (행정안전부 민방위 대피소 공공데이터 기반)
const SHELTERS = [
  { id:1,  name:'강남구청 지하주차장',    lat:37.5172, lng:127.0473, gu:'강남구',   type:'민방위', capacity:500 },
  { id:2,  name:'삼성역 지하철역',        lat:37.5088, lng:127.0630, gu:'강남구',   type:'지하철', capacity:2000 },
  { id:3,  name:'강동구청 지하주차장',    lat:37.5301, lng:127.1238, gu:'강동구',   type:'민방위', capacity:400 },
  { id:4,  name:'천호역 지하철역',        lat:37.5387, lng:127.1237, gu:'강동구',   type:'지하철', capacity:1500 },
  { id:5,  name:'강북구청 청사',          lat:37.6396, lng:127.0255, gu:'강북구',   type:'민방위', capacity:300 },
  { id:6,  name:'강서구청 지하주차장',    lat:37.5509, lng:126.8496, gu:'강서구',   type:'민방위', capacity:600 },
  { id:7,  name:'관악구청 지하주차장',    lat:37.4784, lng:126.9516, gu:'관악구',   type:'민방위', capacity:400 },
  { id:8,  name:'신림역 지하철역',        lat:37.4844, lng:126.9294, gu:'관악구',   type:'지하철', capacity:1500 },
  { id:9,  name:'광진구청 청사',          lat:37.5385, lng:127.0822, gu:'광진구',   type:'민방위', capacity:350 },
  { id:10, name:'구로구청 지하주차장',    lat:37.4954, lng:126.8874, gu:'구로구',   type:'민방위', capacity:500 },
  { id:11, name:'노원구청 지하주차장',    lat:37.6543, lng:127.0568, gu:'노원구',   type:'민방위', capacity:600 },
  { id:12, name:'도봉구청 청사',          lat:37.6688, lng:127.0470, gu:'도봉구',   type:'민방위', capacity:300 },
  { id:13, name:'동대문구청 지하주차장',  lat:37.5744, lng:127.0396, gu:'동대문구', type:'민방위', capacity:450 },
  { id:14, name:'동작구청 지하주차장',    lat:37.5124, lng:126.9393, gu:'동작구',   type:'민방위', capacity:400 },
  { id:15, name:'마포구청 지하주차장',    lat:37.5663, lng:126.9014, gu:'마포구',   type:'민방위', capacity:500 },
  { id:16, name:'서대문구청 청사',        lat:37.5792, lng:126.9368, gu:'서대문구', type:'민방위', capacity:350 },
  { id:17, name:'서초구청 지하주차장',    lat:37.4836, lng:127.0325, gu:'서초구',   type:'민방위', capacity:600 },
  { id:18, name:'강남역 지하철역',        lat:37.4979, lng:127.0276, gu:'서초구',   type:'지하철', capacity:2000 },
  { id:19, name:'성동구청 지하주차장',    lat:37.5633, lng:127.0369, gu:'성동구',   type:'민방위', capacity:400 },
  { id:20, name:'성북구청 청사',          lat:37.5894, lng:127.0167, gu:'성북구',   type:'민방위', capacity:350 },
  { id:21, name:'송파구청 지하주차장',    lat:37.5145, lng:127.1059, gu:'송파구',   type:'민방위', capacity:600 },
  { id:22, name:'잠실역 지하철역',        lat:37.5133, lng:127.1001, gu:'송파구',   type:'지하철', capacity:2000 },
  { id:23, name:'양천구청 지하주차장',    lat:37.5170, lng:126.8665, gu:'양천구',   type:'민방위', capacity:500 },
  { id:24, name:'영등포구청 지하주차장',  lat:37.5260, lng:126.8963, gu:'영등포구', type:'민방위', capacity:500 },
  { id:25, name:'용산구청 지하주차장',    lat:37.5324, lng:126.9905, gu:'용산구',   type:'민방위', capacity:400 },
  { id:26, name:'은평구청 지하주차장',    lat:37.6027, lng:126.9291, gu:'은평구',   type:'민방위', capacity:450 },
  { id:27, name:'종로구청 청사',          lat:37.5729, lng:126.9794, gu:'종로구',   type:'민방위', capacity:400 },
  { id:28, name:'중구청 지하주차장',      lat:37.5641, lng:126.9979, gu:'중구',     type:'민방위', capacity:350 },
  { id:29, name:'중랑구청 지하주차장',    lat:37.6063, lng:127.0927, gu:'중랑구',   type:'민방위', capacity:400 },
  { id:30, name:'금천구청 지하주차장',    lat:37.4567, lng:126.8954, gu:'금천구',   type:'민방위', capacity:350 },
];

// GET /api/shelter?district=강남구 (특정 구만) 또는 전체
router.get('/', (req, res) => {
  const district = req.query.district
    ? decodeURIComponent(req.query.district)
    : null;

  const result = district
    ? SHELTERS.filter(s => s.gu === district)
    : SHELTERS;

  res.json({ shelters: result, total: result.length });
});

module.exports = router;
