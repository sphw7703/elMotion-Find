// 표시용 포맷 · 파싱 유틸

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const digits = (s) => String(s ?? '').replace(/\D/g, '');

export function fmtNo(no) {
  const d = digits(no);
  return d.length === 7 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
}

export function unitName(e) {
  const n = digits(e.elvtrAsignNo);
  const base = n ? `${Number(n)}호기` : '호기 미상';
  const place = (e.installationPlace || '').trim();
  return place && place !== '-' ? `${base} (${place})` : base;
}

// "1 M/MIN" 형태로 오지만 실제 단위는 m/s → m/min 환산 (원본 앱과 동일)
export function speedMpm(e) {
  const m = String(e.ratedSpeed || '').match(/([\d.]+)/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return Number.isFinite(v) ? Math.round(v * 60 * 100) / 100 : null;
}
export const fmtSpeed = (e) => (speedMpm(e) === null ? '' : `${speedMpm(e)} m/min`);

export function loadKg(e) {
  const m = String(e.liveLoad || '').match(/([\d.]+)/);
  return m ? Number(m[1]) : null;
}
export const fmtLoad = (e) => (loadKg(e) === null ? '' : `${loadKg(e)} kg`);

export function capPeople(e) {
  const m = String(e.ratedCap || '').match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

// 운행구간 "B4-8", "B1~10", "1-8", "B2~B1" → { low, high } (지하층은 음수)
export function parseSection(sec) {
  const m = String(sec || '').trim().match(/^(B)?\s*(\d+)\s*[-~]\s*(B)?\s*(\d+)/i);
  if (!m) return null;
  const low = m[1] ? -Number(m[2]) : Number(m[2]);
  const high = m[3] ? -Number(m[4]) : Number(m[4]);
  return { low: Math.min(low, high), high: Math.max(low, high) };
}

export function groundFloors(e) {
  return Number(e.divGroundFloorCnt || e.groundFloorCnt) || 0;
}
export function underFloors(e) {
  return Number(e.divUndgrndFloorCnt || e.undgrndFloorCnt) || 0;
}

export function statusClass(s) {
  const t = s || '';
  if (t === '운행중') return 'ok';
  if (/미수검|조건|임시/.test(t)) return 'warn';
  return 'bad';
}

export function mfrShort(name) {
  const t = name || '';
  if (t.includes('현대엘')) return '현대엘리베이터';
  if (t.includes('오티스')) return '오티스';
  if (t.includes('티케이') || t.includes('TK')) return 'TK엘리베이터';
  if (t.includes('미쓰비시')) return '미쓰비시';
  if (t.includes('후지테크')) return '후지테크';
  if (t.includes('쉰들러')) return '쉰들러';
  if (t.includes('코네')) return '코네';
  if (t.includes('동양')) return '동양엘리베이터';
  if (t.includes('한국미쓰')) return '미쓰비시';
  return t.replace(/\(.*?\)|㈜|주식회사|유한회사/g, '').trim() || '제조사 미기재';
}

export function mfrClass(name) {
  const t = name || '';
  if (t.includes('현대엘')) return 'm-hd';
  if (t.includes('오티스')) return 'm-otis';
  if (t.includes('티케이')) return 'm-tk';
  if (t.includes('미쓰비시') || t.includes('후지테크')) return 'm-jp';
  return 'm-etc';
}

export const isReplaced = (e) =>
  e.frstInstallationDe && e.installationDe && e.frstInstallationDe !== e.installationDe;

export const year = (d) => (d ? String(d).slice(0, 4) : '');

export function buildingKey(e) {
  if (e.buldMgtNo1 || e.buldMgtNo2) return `${e.buldMgtNo1}-${e.buldMgtNo2}`;
  return `${e.buldNm}|${e.address1}`;
}

// 결과를 건물 단위로 묶고, 각 건물 안에서 최고층/최저층 운행 호기를 표시
export function groupByBuilding(items) {
  const map = new Map();
  for (const e of items) {
    const k = buildingKey(e);
    if (!map.has(k)) map.set(k, { key: k, buldNm: e.buldNm, address1: e.address1, address2: e.address2, items: [] });
    map.get(k).items.push(e);
  }
  const groups = [...map.values()];
  for (const g of groups) {
    g.items.sort((a, b) => (Number(a.elvtrAsignNo) || 999) - (Number(b.elvtrAsignNo) || 999) || a.elevatorNo.localeCompare(b.elevatorNo));
    let hi = -Infinity, lo = Infinity, maxG = 0, maxU = 0;
    for (const e of g.items) {
      const s = parseSection(e.shuttleSection);
      if (s) { hi = Math.max(hi, s.high); lo = Math.min(lo, s.low); }
      maxG = Math.max(maxG, groundFloors(e));
      maxU = Math.max(maxU, underFloors(e));
    }
    g.ground = maxG;
    g.under = maxU;
    const multi = g.items.filter((e) => parseSection(e.shuttleSection)).length > 1;
    for (const e of g.items) {
      const s = parseSection(e.shuttleSection);
      e._top = multi && s && s.high === hi;
      e._low = multi && s && s.low === lo && lo < 1;
    }
  }
  return groups;
}

// 주소 문자열 → { sido, sigungu, road }
const SIDO = {
  서울: '서울', 서울시: '서울', 서울특별시: '서울', 부산: '부산', 부산광역시: '부산', 대구: '대구', 대구광역시: '대구',
  인천: '인천', 인천광역시: '인천', 광주: '광주', 광주광역시: '광주', 대전: '대전', 대전광역시: '대전',
  울산: '울산', 울산광역시: '울산', 세종: '세종', 세종시: '세종', 세종특별자치시: '세종', 경기: '경기', 경기도: '경기',
  강원: '강원', 강원도: '강원', 강원특별자치도: '강원', 충북: '충북', 충청북도: '충북', 충남: '충남', 충청남도: '충남',
  전북: '전북', 전라북도: '전북', 전북특별자치도: '전북', 전남: '전남', 전라남도: '전남', 경북: '경북', 경상북도: '경북',
  경남: '경남', 경상남도: '경남', 제주: '제주', 제주도: '제주', 제주특별자치도: '제주',
};
export const SIDO_LIST = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
export const normSido = (s) => SIDO[String(s || '').trim()] || String(s || '').trim();

export function parseAddress(text) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
  let sido = '';
  if (tokens.length && SIDO[tokens[0]]) sido = SIDO[tokens.shift()];
  const sg = [];
  while (tokens.length && /(시|군|구)$/.test(tokens[0]) && !/(로|길)$/.test(tokens[0]) && sg.length < 2) sg.push(tokens.shift());
  // 읍/면/동 건너뛰기(지번 주소 입력 시)
  const dong = [];
  while (tokens.length && /(읍|면|동|리|가)$/.test(tokens[0]) && !/\d/.test(tokens[0])) dong.push(tokens.shift());
  return { sido, sigungu: sg.join(' '), dong: dong.join(' '), road: tokens.join(' ') };
}

// 도로명(+건물번호)이 주소에 포함되는지: 공백 무시, 번호 뒤에 숫자가 이어지면 다른 번지로 판단
export function matchRoad(address, road) {
  if (!road) return true;
  const a = String(address || '').replace(/\s+/g, '');
  const r = String(road).replace(/\s+/g, '');
  let idx = a.indexOf(r);
  while (idx !== -1) {
    const next = a[idx + r.length];
    if (!(/\d$/.test(r) && next && /[\d-]/.test(next))) return true;
    idx = a.indexOf(r, idx + 1);
  }
  return false;
}

export function todayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fmtDateTime(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}
