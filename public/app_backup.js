// public/app.js — 수호 (水護) 클라이언트 v2

const GUIDES = {
  normal:  ['🟢 하천 수위가 안전 범위입니다.', '평소와 같이 하천변 산책이 가능합니다.', '기상 변화에 주의하며 활동하세요.'],
  caution: ['🟡 하천 수위가 주의 단계에 진입했습니다.', '하천 산책로 및 저지대 접근을 자제하세요.', '지하 공간 이용 시 주의하세요.', '기상 상황을 지속적으로 확인하세요.'],
  danger:  ['🔴 하천 범람 위험! 즉시 대피하세요.', '⛔ 하천 진입 금지 — 접근 시 생명 위험.', '🚇 지하 공간 즉시 대피 — 침수 위험 높음.', '🚗 인근 도로 우회 — 침수 도로 진입 금지.', '📱 안전 안내 문자를 확인하고 지자체 지시를 따르세요.'],
};

// ── 스토리지 ──────────────────────────────────────────────────────────────────
const STORAGE_SCHEMA_VERSION = '2.0.0';
function loadStoredDistrict() {
  try {
    const raw = localStorage.getItem('suhoApp');
    const obj = JSON.parse(raw);
    if (obj?.version !== STORAGE_SCHEMA_VERSION || !obj?.data?.district) throw new Error();
    return obj.data.district;
  } catch { localStorage.clear(); return '강남구'; }
}
function saveDistrict(d) {
  localStorage.setItem('suhoApp', JSON.stringify({ version: STORAGE_SCHEMA_VERSION, data: { district: d } }));
}

// ── DOM refs ──────────────────────────────────────────────────────────────────
const districtSelect = document.getElementById('districtSelect');
const statusBanner   = document.getElementById('statusBanner');
const statusIcon     = document.getElementById('statusIcon');
const statusText     = document.getElementById('statusText');
const cardRainfall   = document.getElementById('cardRainfall');
const cardWaterLevel = document.getElementById('cardWaterLevel');
const cardCaution    = document.getElementById('cardCautionLevel');
const cardDanger     = document.getElementById('cardDangerLevel');
const riverName      = document.getElementById('riverName');
const guideSection   = document.getElementById('guideSection');
const guideList      = document.getElementById('guideList');
const updatedAtEl    = document.getElementById('updatedAt');
const fallbackBadge  = document.getElementById('fallbackBadge');
const errorBox       = document.getElementById('errorBox');
const visualAlertEl  = document.getElementById('visualAlert');
const installBtn     = document.getElementById('installBtn');
const notifyBtn      = document.getElementById('notifyBtn');
const notifyStatus   = document.getElementById('notifyStatus');
const weatherIcon    = document.getElementById('weatherIcon');
const weatherTemp    = document.getElementById('weatherTemp');
const weatherDesc    = document.getElementById('weatherDesc');
const weatherPop     = document.getElementById('weatherPop');
const forecastList   = document.getElementById('forecastList');

// ── 탭 전환 ───────────────────────────────────────────────────────────────────
let mapInitialized = false;
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('tab--active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('tab-content--active'));
    btn.classList.add('tab--active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('tab-content--active');
    if (btn.dataset.tab === 'map' && !mapInitialized) { initMap(); mapInitialized = true; }
    if (btn.dataset.tab === 'weather') loadWeather();
    if (btn.dataset.tab === 'air') loadAir();
  });
});

// ── 비동기 루프 ───────────────────────────────────────────────────────────────
let pollTimer  = null;
let abortCtrl  = null;
let isFetching = false;

async function loadDistricts() {
  try {
    const res  = await fetch('/api/districts');
    const json = await res.json();
    const grouped = json.grouped || { '서울': json.districts || [] };
    const regionOrder = ['서울', '경기', '인천'];
    regionOrder.forEach(region => {
      if (!grouped[region]) return;
      const optgroup = document.createElement('optgroup');
      optgroup.label = region;
      grouped[region].sort().forEach(d => {
        const opt = document.createElement('option');
        opt.textContent = d; opt.value = d;
        optgroup.appendChild(opt);
      });
      districtSelect.appendChild(optgroup);
    });
  } catch {
    const fallback = {
      '서울': ['강남구','강동구','강북구','강서구','관악구','광진구','구로구','금천구','노원구','도봉구','동대문구','동작구','마포구','서대문구','서초구','성동구','성북구','송파구','양천구','영등포구','용산구','은평구','종로구','중구','중랑구'],
      '경기': ['고양시','남양주시','부천시','성남시','수원시','안양시','용인시','의정부시','평택시','화성시'],
      '인천': ['계양구','남동구','미추홀구','부평구','서구'],
    };
    Object.entries(fallback).forEach(([region, list]) => {
      const optgroup = document.createElement('optgroup');
      optgroup.label = region;
      list.forEach(d => {
        const opt = document.createElement('option');
        opt.textContent = d; opt.value = d;
        optgroup.appendChild(opt);
      });
      districtSelect.appendChild(optgroup);
    });
  }
}

async function poll() {
  if (isFetching) return;
  isFetching = true;
  abortCtrl?.abort();
  abortCtrl = new AbortController();
  districtSelect.disabled = true;
  hideError();
  try {
    const parseAbort = new AbortController();
    const parseTimer = setTimeout(() => parseAbort.abort(), 5000);
    const res = await fetch(`/api/status?district=${encodeURIComponent(districtSelect.value)}`, { signal: abortCtrl.signal });
    const data = await Promise.race([
      res.json(),
      new Promise((_, rej) => parseAbort.signal.addEventListener('abort', () => rej(new Error('timeout')))),
    ]);
    clearTimeout(parseTimer);
    updateUI(data);
    scheduleNext(data.cacheExpireTime);
  } catch (err) {
    if (err.name !== 'AbortError') showError('데이터를 불러오지 못했습니다.');
    scheduleNext(null);
  } finally {
    isFetching = false;
    districtSelect.disabled = false;
  }
}

function scheduleNext(cacheExpireTime) {
  clearTimeout(pollTimer);
  if (document.visibilityState !== 'visible') return;
  const delay = cacheExpireTime ? Math.max(0, new Date(cacheExpireTime).getTime() - Date.now()) : 60_000;
  pollTimer = setTimeout(poll, delay);
}

let _changeHandler = null;
function bindDistrictChange() {
  if (_changeHandler) districtSelect.removeEventListener('change', _changeHandler);
  _changeHandler = () => { saveDistrict(districtSelect.value); abortCtrl?.abort(); poll(); loadWeather(); loadAir(); };
  districtSelect.addEventListener('change', _changeHandler);
}

// ── 날씨 ─────────────────────────────────────────────────────────────────────
async function loadWeather() {
  const district = districtSelect.value || '강남구';
  try {
    const res  = await fetch(`/api/weather?district=${encodeURIComponent(district)}`);
    const data = await res.json();
    updateWeatherUI(data);
    if (data.current?.isRaining || data.current?.pop >= 60) sendRainNotification(data.current, district);
  } catch (err) { console.error('[WEATHER]', err.message); }
}

function updateWeatherUI(data) {
  console.log('날씨 데이터:', data);
  if (!data) return;
  const cur = data.current || {};
  weatherIcon.textContent = cur.isRaining ? '🌧️' : cur.sky?.includes('흐림') ? '☁️' : '☀️';
  weatherTemp.textContent = cur.temp != null ? `${cur.temp}°` : '—°';
  weatherDesc.textContent = cur.isRaining ? `${cur.pty} 중` : cur.sky || '맑음';
  weatherPop.textContent  = `강수확률 ${cur.pop ?? '—'}%`;
  forecastList.replaceChildren();
  if (!data.forecast || data.forecast.length === 0) {
    const div = document.createElement('div');
    div.className = 'forecast__loading';
    div.textContent = '예보 정보를 불러올 수 없습니다.';
    forecastList.appendChild(div);
    return;
  }
  data.forecast.forEach(day => {
    const dateStr = `${day.date.slice(4,6)}/${day.date.slice(6,8)}`;
    const item = document.createElement('div');
    item.className = `forecast__item${day.hasRain ? ' has-rain' : ''}`;
    const skyEmoji = day.sky?.includes('비') ? '🌧️' : day.sky?.includes('구름') ? '⛅' : '☀️';
    const skyText  = day.sky?.replace(/[☀️⛅☁️🌧️🌨️❄️🌦️]/gu, '').trim() || '맑음';
    item.innerHTML = `
      <div class="forecast__sky">${skyEmoji}</div>
    `;
    forecastList.appendChild(item);
  });
}

// ── 대기질 ────────────────────────────────────────────────────────────────────
async function loadAir() {
  const district = districtSelect.value || '강남구';
  const airHero = document.getElementById('airHero');
  const airCards   = document.getElementById('airCards');
  const airAdvice  = document.getElementById('airAdvice');

  airHero.innerHTML = '<div class="air-summary__loading">대기질 정보를 불러오는 중...</div>';

  try {
    const res  = await fetch(`/api/air?district=${encodeURIComponent(district)}`);
    const data = await res.json();

    // 종합 요약
    const overall = data.pm25?.grade || '보통';
    const emoji   = data.pm25?.emoji || '😐';
    const color   = data.pm25?.color || '#f59e0b';
    airHero.innerHTML = `
      <div class="air-summary__grade" style="color:${color}">${emoji} ${overall}</div>
      <div class="air-summary__desc">초미세먼지 기준 · ${data.dataTime || '최근'} 측정</div>
    `;

    // 카드
    airCards.replaceChildren();
    [
      { label:'미세먼지 PM10', data: data.pm10, unit:'㎍/㎥' },
      { label:'초미세먼지 PM2.5', data: data.pm25, unit:'㎍/㎥' },
    ].forEach(({ label, data: d, unit }) => {
      const card = document.createElement('div');
      card.className = 'air-metric';
      card.innerHTML = `
        <div class="air-metric__label">${label}</div>
        <div class="air-metric__emoji">${d?.emoji || '😐'}</div>
        <div class="air-metric__value" style="color:${d?.color || '#f59e0b'}">${d?.value ?? '—'}</div>
        <div class="air-metric__grade" style="color:${d?.color || '#f59e0b'}">${d?.grade || '보통'}</div>
        <div class="air-metric__unit">${unit}</div>
      `;
      airCards.appendChild(card);
    });

    // 야외활동 추천
    const pm25Val = data.pm25?.value || 0;
    const advice  = pm25Val <= 15 ? '😊 대기질이 좋아요! 야외활동하기 좋은 날이에요.'
                  : pm25Val <= 35 ? '😐 대기질이 보통이에요. 장시간 야외활동은 자제하세요.'
                  : pm25Val <= 75 ? '😷 대기질이 나빠요. 마스크 착용을 권장해요.'
                  : '🆘 대기질이 매우 나빠요. 외출을 자제하고 창문을 닫으세요.';
    airAdvice.innerHTML = `<div class="air-advice__title">🏃 야외활동 추천</div>${advice}`;

  } catch (err) {
    console.err
    

// ── 푸시 알림 ─────────────────────────────────────────────────────────────────
let lastRainNotifyTime = 0;
async function requestNotification() {
  if (!('Notification' in window)) { notifyStatus.textContent = '이 브라우저는 알림을 지원하지 않아요.'; return; }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    notifyBtn.disabled = true;
    notifyBtn.textContent = '✅ 알림 설정 완료';
    notifyStatus.textContent = '비 예보 시 자동으로 알림을 보내드려요!';
    localStorage.setItem('suhoNotify', 'true');
  } else {
    notifyStatus.textContent = '알림 권한이 거부되었습니다.';
  }
}

function sendRainNotification(current, district) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (Date.now() - lastRainNotifyTime < 30 * 60 * 1000) return;
  lastRainNotifyTime = Date.now();
  const msg = current.isRaining
    ? `${district}에 현재 비가 내리고 있어요! 🌧️`
    : `${district} 강수확률 ${current.pop}% — 우산을 챙기세요! ☂️`;
  new Notification('💧 수호 날씨 알림', { body: msg, icon: '/icons/icon-192.png' });
}

// ── 지도 ─────────────────────────────────────────────────────────────────────
let leafletMap    = null;
let floodLayer    = null;
let shelterLayer  = null;
let showingFlood  = true;

async function initMap() {
  leafletMap = L.map('floodMap').setView([37.5665, 126.9780], 11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(leafletMap);

  await loadFloodLayer();
  await loadShelterLayer();

  document.getElementById('btnFlood').addEventListener('click', () => {
    showingFlood = true;
    document.getElementById('btnFlood').classList.add('map-btn--active');
    document.getElementById('btnShelter').classList.remove('map-btn--active');
    document.getElementById('mapLegend').innerHTML = '<span class="legend-item">🔴 높은 위험</span><span class="legend-item">🟡 중간 위험</span><span class="legend-item">🟢 낮은 위험</span>';
    if (floodLayer)   leafletMap.addLayer(floodLayer);
    if (shelterLayer) leafletMap.removeLayer(shelterLayer);
  });

  document.getElementById('btnShelter').addEventListener('click', () => {
    showingFlood = false;
    document.getElementById('btnShelter').classList.add('map-btn--active');
    document.getElementById('btnFlood').classList.remove('map-btn--active');
    document.getElementById('mapLegend').innerHTML = '<span class="legend-item">🏠 민방위 대피소</span><span class="legend-item">🚇 지하철역 대피소</span>';
    if (floodLayer)   leafletMap.removeLayer(floodLayer);
    if (shelterLayer) leafletMap.addLayer(shelterLayer);
  });
}

async function loadFloodLayer() {
  try {
    const res  = await fetch('/api/flood-map');
    const data = await res.json();
    const colors = { high:'#ef4444', medium:'#f59e0b', low:'#22c55e' };
    const zoneInfo   = document.getElementById('zoneInfo');
    const zoneName   = document.getElementById('zoneName');
    const zoneReason = document.getElementById('zoneReason');
    const markers = (data.zones || []).map(zone =>
      L.circleMarker([zone.lat, zone.lng], {
        radius: zone.risk === 'high' ? 14 : zone.risk === 'medium' ? 10 : 7,
        fillColor: colors[zone.risk], color: colors[zone.risk],
        weight: 2, opacity: 0.9, fillOpacity: 0.5,
      }).on('click', () => {
        zoneName.textContent   = zone.name;
        zoneReason.textContent = zone.reason;
        zoneInfo.hidden = false;
      })
    );
    floodLayer = L.layerGroup(markers).addTo(leafletMap);
  } catch (err) { console.error('[MAP]', err.message); }
}

async function loadShelterLayer() {
  try {
    const res  = await fetch('/api/shelter');
    const data = await res.json();
    const zoneInfo   = document.getElementById('zoneInfo');
    const zoneName   = document.getElementById('zoneName');
    const zoneReason = document.getElementById('zoneReason');
    const markers = (data.shelters || []).map(s => {
      const icon = L.divIcon({
        html: s.type === '지하철' ? '🚇' : '🏠',
        className: 'shelter-icon',
        iconSize: [24, 24],
      });
      return L.marker([s.lat, s.lng], { icon })
        .on('click', () => {
          zoneName.textContent   = s.name;
          zoneReason.textContent = `${s.type} 대피소 · 수용인원 ${s.capacity.toLocaleString()}명`;
          zoneInfo.hidden = false;
        });
    });
    shelterLayer = L.layerGroup(markers);
  } catch (err) { console.error('[SHELTER]', err.message); }
}

// ── Web Audio ─────────────────────────────────────────────────────────────────
let _audioCtx = null, prevStatus = null;
function triggerAudio(status) {
  if (prevStatus !== 'danger' && status === 'danger') {
    try {
      if (_audioCtx) { _audioCtx.close(); _audioCtx = null; }
      _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = _audioCtx.createOscillator();
      const gain = _audioCtx.createGain();
      osc.connect(gain); gain.connect(_audioCtx.destination);
      osc.type = 'square'; osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.3, _audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, _audioCtx.currentTime + 1.5);
      osc.start(); osc.stop(_audioCtx.currentTime + 1.5);
      osc.onended = () => { _audioCtx?.close(); _audioCtx = null; };
    } catch { showVisualAlert(); }
  }
  prevStatus = status;
}

// ── updateUI ──────────────────────────────────────────────────────────────────
const STATUS_META = {
  normal:  { icon:'🌊', text:'정상',    cls:'banner--normal',  color:'#86efac' },
  caution: { icon:'⚠️', text:'주의',    cls:'banner--caution', color:'#fcd34d' },
  danger:  { icon:'🚨', text:'위험',    cls:'banner--danger',  color:'#fca5a5' },
};
function updateUI(data) {
  const status = data.status || 'normal';
  const meta   = STATUS_META[status] || STATUS_META.normal;

  // 배경색 전환
  document.body.className = status === 'normal' ? '' : `state-${status}`;

  // 히어로 카드
  const hero = document.getElementById('statusHero');
  hero.className = `status-hero status-hero--${status}`;
  statusIcon.textContent = meta.icon;
  statusText.textContent = meta.text;
  statusText.style.color = meta.color;

  cardRainfall.textContent   = data.rainfall    ?? '—';
  cardWaterLevel.textContent = data.currentLevel ?? '—';
  cardCaution.textContent    = data.cautionLevel  ?? '—';
  cardDanger.textContent     = data.dangerLevel   ?? '—';
  riverName.textContent      = `관측소: ${data.river ?? '—'}`;
  const diff = formatDiff(data.updatedAt);
  updatedAtEl.textContent = `${toKST(data.updatedAt)}${diff ? ` · ${diff}` : ''}`;
  fallbackBadge.hidden = !data._fallback;
  guideSection.className = `guide guide--${status}`;
  guideList.replaceChildren(...(GUIDES[status] || GUIDES.normal).map(txt => {
    const li = document.createElement('li');
    li.className = 'guide__item';
    li.textContent = txt; return li;
  }));
  triggerAudio(status);
}

// ── PWA ───────────────────────────────────────────────────────────────────────
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferredPrompt = e; installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') installBtn.hidden = true;
  deferredPrompt = null;
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.error);

// ── 유틸 ──────────────────────────────────────────────────────────────────────
function showVisualAlert() {
  visualAlertEl.classList.remove('active'); void visualAlertEl.offsetWidth;
  visualAlertEl.classList.add('active');
  setTimeout(() => visualAlertEl.classList.remove('active'), 2000);
}
function showError(msg) { errorBox.textContent = msg; errorBox.hidden = false; }
function hideError()    { errorBox.hidden = true; errorBox.textContent = ''; }
function toKST(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('ko-KR', { timeZone:'Asia/Seoul', hour:'2-digit', minute:'2-digit', second:'2-digit' });
}
function formatDiff(iso) {
  if (!iso) return '';
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s <= 0) return '방금 전';
  if (s < 60) return `${s}초 전`;
  if (s < 3600) return `${Math.floor(s/60)}분 전`;
  return `${Math.floor(s/3600)}시간 전`;
}

// ── 탭 가시성 ─────────────────────────────────────────────────────────────────
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { clearTimeout(pollTimer); poll(); }
  else clearTimeout(pollTimer);
});

// ── 알림 버튼 ─────────────────────────────────────────────────────────────────
notifyBtn.addEventListener('click', requestNotification);
if (localStorage.getItem('suhoNotify') === 'true' && Notification.permission === 'granted') {
  notifyBtn.disabled = true;
  notifyBtn.textContent = '✅ 알림 설정 완료';
  notifyStatus.textContent = '비 예보 시 자동으로 알림을 보내드려요!';
}

// ── 초기화 ────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  await loadDistricts();
  bindDistrictChange();
  const saved = loadStoredDistrict();
  if (saved) districtSelect.value = saved;
  if (districtSelect.value) {
  await poll();
  loadWeather();
  loadAir();
}
});
});
});
