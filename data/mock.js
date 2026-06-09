// data/mock.js — 관측소 매핑 + Phase 전환 단일 지점
require('dotenv').config();
const axios = require('axios');

const STATION_MAP = {
  // ── 서울 25개 구 ────────────────────────────────────────────────────────────
  '강남구':   { obscd:'1018683', river:'탄천(대치교)',      cautionLevel:3.0, dangerLevel:4.5,  region:'서울' },
  '강동구':   { obscd:'1018690', river:'한강(천호대교)',     cautionLevel:5.5, dangerLevel:7.5,  region:'서울' },
  '강북구':   { obscd:'1018600', river:'우이천(번동교)',     cautionLevel:2.0, dangerLevel:2.5,  region:'서울' },
  '강서구':   { obscd:'1018650', river:'한강(행주대교)',     cautionLevel:5.0, dangerLevel:7.0,  region:'서울' },
  '관악구':   { obscd:'1018660', river:'도림천(신림교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },
  '광진구':   { obscd:'1018688', river:'한강(광진교)',       cautionLevel:5.5, dangerLevel:7.5,  region:'서울' },
  '구로구':   { obscd:'1018665', river:'안양천(구로교)',     cautionLevel:2.5, dangerLevel:3.5,  region:'서울' },
  '금천구':   { obscd:'1018670', river:'안양천(금천교)',     cautionLevel:2.0, dangerLevel:3.0,  region:'서울' },
  '노원구':   { obscd:'1018605', river:'중랑천(월릉교)',     cautionLevel:3.0, dangerLevel:4.5,  region:'서울' },
  '도봉구':   { obscd:'1018603', river:'도봉천(도봉교)',     cautionLevel:1.0, dangerLevel:2.0,  region:'서울' },
  '동대문구': { obscd:'1018610', river:'청계천(용두교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },
  '동작구':   { obscd:'1018680', river:'한강(박대교)',       cautionLevel:5.5, dangerLevel:7.5,  region:'서울' },
  '마포구':   { obscd:'1018645', river:'한강(마포대교)',     cautionLevel:5.0, dangerLevel:7.0,  region:'서울' },
  '서대문구': { obscd:'1018635', river:'홍제천(홍제교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },
  '서초구':   { obscd:'1018685', river:'양재천(양재교)',     cautionLevel:2.5, dangerLevel:3.5,  region:'서울' },
  '송파구':   { obscd:'1018686', river:'탄천(탄천합류부)',   cautionLevel:3.5, dangerLevel:5.0,  region:'서울' },
  '양천구':   { obscd:'1018655', river:'안양천(목동교)',     cautionLevel:2.5, dangerLevel:3.5,  region:'서울' },
  '영등포구': { obscd:'1018675', river:'안양천(오금교)',     cautionLevel:2.5, dangerLevel:3.5,  region:'서울' },
  '용산구':   { obscd:'1018642', river:'한강(한강대교)',     cautionLevel:5.5, dangerLevel:7.5,  region:'서울' },
  '은평구':   { obscd:'1018630', river:'불광천(불광교)',     cautionLevel:1.0, dangerLevel:2.0,  region:'서울' },
  '종로구':   { obscd:'1018615', river:'청계천(광교)',       cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },
  '중구':     { obscd:'1018617', river:'청계천(세운교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },
  '중랑구':   { obscd:'1018612', river:'중랑천(중랑교)',     cautionLevel:3.0, dangerLevel:4.5,  region:'서울' },
  '성북구':   { obscd:'1018607', river:'정릉천(정릉교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },
  '성동구':   { obscd:'1018620', river:'청계천(성동교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'서울' },

  // ── 경기도 주요 10개 시 ──────────────────────────────────────────────────────
  '수원시':   { obscd:'1019630', river:'수원천(매교)',       cautionLevel:2.0, dangerLevel:3.0,  region:'경기' },
  '성남시':   { obscd:'1019660', river:'탄천(판교교)',       cautionLevel:2.5, dangerLevel:3.5,  region:'경기' },
  '고양시':   { obscd:'1019580', river:'한강(신곡수중보)',   cautionLevel:5.0, dangerLevel:7.0,  region:'경기' },
  '용인시':   { obscd:'1019670', river:'경안천(경안교)',     cautionLevel:2.0, dangerLevel:3.0,  region:'경기' },
  '부천시':   { obscd:'1019540', river:'굴포천(부천교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'경기' },
  '안양시':   { obscd:'1019600', river:'안양천(안양교)',     cautionLevel:2.5, dangerLevel:3.5,  region:'경기' },
  '남양주시': { obscd:'1019510', river:'왕숙천(퇴계원교)',   cautionLevel:2.0, dangerLevel:3.0,  region:'경기' },
  '화성시':   { obscd:'1019710', river:'황구지천(황구지교)', cautionLevel:2.0, dangerLevel:3.0,  region:'경기' },
  '평택시':   { obscd:'1019720', river:'안성천(안성교)',     cautionLevel:3.0, dangerLevel:4.5,  region:'경기' },
  '의정부시': { obscd:'1019490', river:'중랑천(의정부교)',   cautionLevel:2.5, dangerLevel:3.5,  region:'경기' },

  // ── 인천 주요 5개 구 ─────────────────────────────────────────────────────────
  '남동구':   { obscd:'1019550', river:'장수천(남동교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'인천' },
  '부평구':   { obscd:'1019530', river:'굴포천(부평교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'인천' },
  '계양구':   { obscd:'1019520', river:'굴포천(계양교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'인천' },
  '서구':     { obscd:'1019560', river:'공촌천(공촌교)',     cautionLevel:1.5, dangerLevel:2.5,  region:'인천' },
  '미추홀구': { obscd:'1019570', river:'승기천(승기교)',     cautionLevel:1.0, dangerLevel:2.0,  region:'인천' },
};

// sanitize: null / '' / NaN → fallback
function sanitize(value, fallback) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return fallback;
  }
  return Number(value);
}

async function getDistrictData(district) {
  const station = STATION_MAP[district];
  if (!station) throw new Error(`Unknown district: ${district}`);

  const apiKey = process.env.HRFCO_API_KEY;
  const url = `https://api.hrfco.go.kr/${apiKey}/waterlevel/list/10M/${station.obscd}.json`;
  const res = await axios.get(url, { timeout: 5000 });
  const list = res.data?.content || [];
  const wlRow = list[0];

  const rainfall   = sanitize(wlRow?.rf,  0);
  const waterLevel = parseFloat(wlRow?.wl ?? 0); // 이미 m 단위

  return {
    district,
    obscd:        station.obscd,
    river:        station.river,
    region:       station.region,
    rainfall,
    waterLevel,
    cautionLevel: station.cautionLevel,
    dangerLevel:  station.dangerLevel,
  };
}

module.exports = { STATION_MAP, getDistrictData, sanitize };
