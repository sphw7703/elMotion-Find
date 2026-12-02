// 지도 어댑터: 카카오맵 키가 있으면 카카오맵, 없으면 Leaflet + OpenStreetMap
// 주소 → 좌표 변환도 같은 규칙(카카오 지오코더 / Nominatim)을 따르며 결과는 로컬에 캐시합니다.

const cfg = window.ELNAVI_CONFIG || {};
export const provider = cfg.kakaoKey ? 'kakao' : 'osm';

let loading;
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error('지도 스크립트를 불러오지 못했습니다.'));
    document.head.appendChild(s);
  });
}
function loadCss(href) {
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = href;
  document.head.appendChild(l);
}

export function loadMapLib() {
  if (loading) return loading;
  if (provider === 'kakao') {
    loading = loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(cfg.kakaoKey)}&libraries=services&autoload=false`).then(
      () => new Promise((r) => window.kakao.maps.load(r)),
    );
  } else {
    loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
    loading = loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
  }
  loading.catch(() => (loading = null));
  return loading;
}

/* ---------- Geocoding ---------- */
const GEO_KEY = 'elmotionfind.geocache';
let geoCache;
function cacheMap() {
  if (!geoCache) {
    try {
      geoCache = new Map(Object.entries(JSON.parse(localStorage.getItem(GEO_KEY) || '{}')));
    } catch {
      geoCache = new Map();
    }
  }
  return geoCache;
}
const saveCache = (() => {
  let t;
  return () => {
    clearTimeout(t);
    t = setTimeout(() => {
      try {
        const entries = [...cacheMap().entries()].slice(-12000);
        localStorage.setItem(GEO_KEY, JSON.stringify(Object.fromEntries(entries)));
      } catch {}
    }, 500);
  };
})();

let nominatimChain = Promise.resolve();
function nominatim(addr, signal) {
  // Nominatim 사용 정책: 초당 1회 이하
  const run = async () => {
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&accept-language=ko&q=${encodeURIComponent(addr)}`;
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    const data = await res.json();
    await new Promise((r) => setTimeout(r, 1100));
    return data[0] ? [Number(data[0].lat), Number(data[0].lon)] : null;
  };
  const p = nominatimChain.then(run, run);
  nominatimChain = p.catch(() => {});
  return p;
}

function kakaoGeocode(addr) {
  return new Promise((resolve) => {
    const g = new window.kakao.maps.services.Geocoder();
    g.addressSearch(addr, (result, status) => {
      if (status === window.kakao.maps.services.Status.OK && result[0]) resolve([Number(result[0].y), Number(result[0].x)]);
      else resolve(null);
    });
  });
}

// 캐시에 있으면 즉시 좌표를 돌려줌 (없으면 undefined, 실패로 기록된 주소는 null)
const failedAddr = new Set();
export function peekGeo(addr) {
  const key = String(addr || '').trim();
  const c = cacheMap();
  if (c.has(key)) return c.get(key);
  if (failedAddr.has(key)) return null;
  return undefined;
}

// 좌표 → 행정구역(시도·시군구·법정동). 카카오맵에서만 지원
export async function regionOf(lat, lng) {
  if (provider !== 'kakao') return null;
  await loadMapLib();
  return new Promise((resolve) => {
    const g = new window.kakao.maps.services.Geocoder();
    g.coord2RegionCode(lng, lat, (result, status) => {
      if (status !== window.kakao.maps.services.Status.OK || !result?.length) return resolve(null);
      const b = result.find((r) => r.region_type === 'B') || result[0];
      const h = result.find((r) => r.region_type === 'H');
      resolve({
        sido: b.region_1depth_name,
        sigungu: b.region_2depth_name,
        dong: b.region_3depth_name,
        dong2: h?.region_3depth_name || '',
      });
    });
  });
}

export async function geocode(addr, signal) {
  const key = String(addr || '').trim();
  if (!key) return null;
  const c = cacheMap();
  if (c.has(key)) return c.get(key);
  await loadMapLib();
  let pos = null;
  try {
    pos = provider === 'kakao' ? await kakaoGeocode(key) : await nominatim(key, signal);
    // OSM은 상세 번지가 없는 경우가 많아 도로명까지만 재시도
    if (!pos && provider === 'osm') {
      const shorter = key.replace(/\s+\d+(-\d+)?$/, '');
      if (shorter !== key) pos = await nominatim(shorter, signal);
    }
  } catch (e) {
    if (e.name === 'AbortError') throw e;
  }
  if (pos) {
    c.set(key, pos);
    saveCache();
  } else failedAddr.add(key);
  return pos;
}

/* ---------- Map wrapper ---------- */
export async function createMap(el, { center = [37.5665, 126.978], level = 7 } = {}) {
  await loadMapLib();
  if (provider === 'kakao') return new KakaoMap(el, center, level);
  return new OsmMap(el, center, level);
}

const toZoom = (level) => Math.max(5, Math.min(19, 19 - level + 1));

class OsmMap {
  constructor(el, center, level) {
    const L = window.L;
    this.map = L.map(el, { zoomControl: false, attributionControl: true }).setView(center, toZoom(level));
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(this.map);
    this.markers = [];
    this.me = null;
  }
  clear() {
    this.markers.forEach((m) => m.remove());
    this.markers = [];
  }
  removePin(m) {
    m.remove();
    this.markers = this.markers.filter((x) => x !== m);
  }
  getView() {
    const b = this.map.getBounds();
    const c = this.map.getCenter();
    return { level: 20 - this.map.getZoom(), center: [c.lat, c.lng], sw: [b.getSouth(), b.getWest()], ne: [b.getNorth(), b.getEast()] };
  }
  onIdle(fn) {
    this.map.on('moveend', fn);
  }
  addPin(pos, html, onClick) {
    const L = window.L;
    const icon = L.divIcon({ className: 'pin-wrap', html, iconSize: [0, 0] });
    const m = L.marker(pos, { icon }).addTo(this.map);
    if (onClick) m.on('click', (e) => onClick(e.originalEvent));
    this.markers.push(m);
    return m;
  }
  setMe(pos) {
    const L = window.L;
    if (this.me) this.me.remove();
    this.me = L.marker(pos, { icon: L.divIcon({ className: 'pin-wrap', html: '<div class="me-dot"></div>', iconSize: [0, 0] }) }).addTo(this.map);
  }
  fit(positions) {
    if (!positions.length) return;
    if (positions.length === 1) this.map.setView(positions[0], 17);
    else this.map.fitBounds(positions, { padding: [60, 60], maxZoom: 17 });
  }
  panTo(pos, zoom = 16) {
    this.map.setView(pos, zoom);
  }
  relayout() {
    this.map.invalidateSize();
  }
}

class KakaoMap {
  constructor(el, center, level) {
    const k = window.kakao.maps;
    this.k = k;
    this.map = new k.Map(el, { center: new k.LatLng(center[0], center[1]), level });
    this.markers = [];
    this.me = null;
  }
  clear() {
    this.markers.forEach((m) => m.setMap(null));
    this.markers = [];
  }
  removePin(m) {
    m.setMap(null);
    this.markers = this.markers.filter((x) => x !== m);
  }
  getView() {
    const b = this.map.getBounds();
    const sw = b.getSouthWest();
    const ne = b.getNorthEast();
    const c = this.map.getCenter();
    return { level: this.map.getLevel(), center: [c.getLat(), c.getLng()], sw: [sw.getLat(), sw.getLng()], ne: [ne.getLat(), ne.getLng()] };
  }
  onIdle(fn) {
    this.k.event.addListener(this.map, 'idle', fn);
  }
  addPin(pos, html, onClick) {
    const node = document.createElement('div');
    node.innerHTML = html;
    const content = node.firstElementChild;
    if (onClick) content.addEventListener('click', onClick);
    const o = new this.k.CustomOverlay({ position: new this.k.LatLng(pos[0], pos[1]), content, yAnchor: 0, xAnchor: 0, zIndex: 10 + Math.round((90 - pos[0]) * 10000) });
    o.setMap(this.map);
    this.markers.push(o);
    return o;
  }
  setMe(pos) {
    if (this.me) this.me.setMap(null);
    const d = document.createElement('div');
    d.className = 'me-dot';
    this.me = new this.k.CustomOverlay({ position: new this.k.LatLng(pos[0], pos[1]), content: d, xAnchor: 0, yAnchor: 0 });
    this.me.setMap(this.map);
  }
  fit(positions) {
    if (!positions.length) return;
    if (positions.length === 1) {
      this.map.setLevel(3);
      this.map.setCenter(new this.k.LatLng(...positions[0]));
      return;
    }
    const b = new this.k.LatLngBounds();
    positions.forEach((p) => b.extend(new this.k.LatLng(p[0], p[1])));
    this.map.setBounds(b, 60, 60, 60, 60);
  }
  panTo(pos, level = 3) {
    this.map.setLevel(level);
    this.map.panTo(new this.k.LatLng(pos[0], pos[1]));
  }
  relayout() {
    this.map.relayout();
  }
}
