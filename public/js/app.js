import * as S from './store.js';
import {
  esc, digits, fmtNo, unitName, fmtSpeed, fmtLoad, speedMpm, loadKg, capPeople, groundFloors, underFloors,
  statusClass, mfrShort, mfrClass, isReplaced, year, groupByBuilding, buildingKey, parseAddress, matchRoad,
  normSido, SIDO_LIST, fmtDateTime, parseSection,
} from './util.js';
import { createMap, geocode, peekGeo, regionOf, provider as mapProvider } from './map.js';
import { ensureArea, waitChange, dongOf, roadOf } from './areas.js';

/* =====================================================================
   아이콘
   ===================================================================== */
const I = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  chevR: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  chevD: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  filter: '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/></svg>',
  megaphone: '<svg viewBox="0 0 24 24"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
  locate: '<svg viewBox="0 0 24 24"><path d="m3 11 19-9-9 19-2-8-8-2z"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
  shrink: '<svg viewBox="0 0 24 24"><path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/></svg>',
  building: '<svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 22v-4h6v4M9 6h.01M15 6h.01M9 10h.01M15 10h.01M9 14h.01M15 14h.01"/></svg>',
  cog: '<svg viewBox="0 0 24 24"><path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"/><path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M12 2v2M12 22v-2M17 20.66l-1-1.73M11 10.27 7 3.34M20.66 17l-1.73-1M3.34 7l1.73 1M14 12h8M2 12h2M20.66 7l-1.73 1M3.34 17l1.73-1M17 3.34l-1 1.73M11 13.73l-4 6.93"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  wrench: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  bellOff: '<svg viewBox="0 0 24 24"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/></svg>',
  folderPlus: '<svg viewBox="0 0 24 24"><path d="M12 10v6M9 13h6"/><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
  elevator: '<svg viewBox="0 0 24 24"><rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M9 9.5l3-3 3 3M9 14.5l3 3 3-3"/></svg>',
  move: '<svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="m12 7.5 1.1 2.2 2.4.35-1.75 1.7.42 2.4L12 13l-2.17 1.15.42-2.4-1.75-1.7 2.4-.35z"/></svg>',
  mapPin: '<svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
};
const DOCK = [
  { page: 'search', label: '검색', icon: I.search },
  { page: 'map', label: '지도', icon: I.mapPin },
  { page: 'saved', label: '보관함', icon: I.star },
  { page: 'settings', label: '설정', icon: I.gear },
];

/* =====================================================================
   API
   ===================================================================== */
async function api(path, params = {}, signal) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, v);
  const res = await fetch(`/api/${path}?${qs}`, { signal });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    if (res.status === 429) throw new Error('조회 요청이 일시적으로 많아 제한되었습니다. 몇 분 후 다시 시도해 주세요.');
    throw new Error(data?.error || `요청 실패 (HTTP ${res.status})`);
  }
  return data;
}

// 여러 페이지를 동시에(4개씩) 수집하면서 진행률 콜백
async function collectList(params, { filter, onProgress, signal, maxPages = 40 } = {}) {
  const SIZE = 500;
  const first = await api('list', { ...params, page: 1, size: SIZE }, signal);
  const total = first.totalCount;
  const pages = Math.min(Math.ceil(total / SIZE) || 1, maxPages);
  const chunks = [first.items];
  let done = 1;
  onProgress?.(done, pages);
  let next = 2;
  const worker = async () => {
    while (next <= pages) {
      const p = next++;
      const r = await api('list', { ...params, page: p, size: SIZE }, signal);
      chunks[p - 1] = r.items;
      done++;
      onProgress?.(done, pages);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, pages - 1) }, worker));
  let items = chunks.flat();
  if (filter) items = items.filter(filter);
  return { items, total, truncated: pages * SIZE < total };
}

/* =====================================================================
   상태
   ===================================================================== */
const emptyFilters = () => ({ mfr: [], model: [], div: [], kind: [], form: [], stts: [], result: [], yearMin: '', yearMax: '', speedMin: '', floorsMin: '', hideEsc: false, q: '' });
const tabState = () => ({ status: 'idle', items: [], total: 0, error: '', progress: null, view: 'list', filters: emptyFilters(), shown: 20, note: '', abort: null, form: {} });
const state = {
  page: 'search', // search | map | saved | settings
  sub: 'num', // 검색 하위 탭: num | name | addr (홈 = 승강기 번호 검색)
  tab: 'num', // 현재 검색 모드 (지도 페이지에서는 'map')
  tabs: { num: tabState(), name: tabState(), addr: tabState(), map: tabState() },
};
const T = () => state.tabs[state.tab];
const main = document.getElementById('main');

/* =====================================================================
   공통 UI
   ===================================================================== */
const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

const sheetRoot = document.getElementById('sheet-root');
const sheets = [];
function openSheet({ title, sub = '', body = '', footer = '', small = false, onMount, onClose }) {
  const back = document.createElement('div');
  back.className = 'backdrop';
  back.innerHTML = `
    <section class="sheet glass ${small ? 'small' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-hd"><h2>${esc(title)}${sub ? `<small>${sub}</small>` : ''}</h2><button class="icon-btn" data-close aria-label="닫기">${I.x}</button></div>
      <div class="sheet-bd">${body}</div>
      ${footer ? `<div class="sheet-ft">${footer}</div>` : ''}
    </section>`;
  const close = () => {
    const i = sheets.indexOf(api_);
    if (i < 0) return;
    sheets.splice(i, 1);
    back.remove();
    onClose?.();
    syncSheetHistory();
  };
  const api_ = {
    el: back.querySelector('.sheet'),
    body: back.querySelector('.sheet-bd'),
    close,
    setBody(html) {
      this.body.innerHTML = html;
    },
  };
  back.addEventListener('click', (e) => {
    if (e.target === back || e.target.closest('[data-close]')) close();
  });
  sheetRoot.appendChild(back);
  sheets.push(api_);
  syncSheetHistory();
  onMount?.(api_);
  return api_;
}

// 휴대폰 '뒤로 가기'로 앱이 닫히지 않고 팝업 → 이전 화면 순서로 되돌아가도록 history 와 맞춤
// history.state = { page, sub, d: 열려 있는 팝업 수 }
let popping = false;
const histState = () => ({ page: state.page, sub: state.sub, d: sheets.length });
const hashOf = () => `#${state.page === 'search' ? state.sub : state.page}`;
function syncSheetHistory() {
  if (popping) return;
  const cur = history.state?.d ?? 0;
  const want = sheets.length;
  try {
    if (want > cur) history.pushState(histState(), '', location.hash);
    else if (want < cur) {
      // 같은 순간에 다른 팝업이 이어서 열릴 수 있어 한 박자 늦춰서 되돌림
      setTimeout(() => {
        const c = history.state?.d ?? 0;
        if (sheets.length < c) history.go(sheets.length - c);
      }, 0);
    }
  } catch {}
}
window.addEventListener('popstate', (e) => {
  const st = e.state || { page: state.page, sub: state.sub, d: 0 };
  popping = true;
  try {
    while (sheets.length > (st.d || 0)) sheets[sheets.length - 1].close();
  } finally {
    popping = false;
  }
  if (st.page && (st.page !== state.page || (st.page === 'search' && st.sub && st.sub !== state.sub))) applyPage(st.page, st.sub);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheets.length) sheets[sheets.length - 1].close();
});

function confirmDialog(msg) {
  return window.confirm(msg);
}

/* =====================================================================
   필터
   ===================================================================== */
const ESC_RE = /에스컬레이터|무빙워크/;
function applyFilters(items, f) {
  return items.filter((e) => {
    if (f.hideEsc && ESC_RE.test(e.elvtrDivNm)) return false;
    if (f.mfr.length && !f.mfr.includes(mfrShort(e.manufacturerName))) return false;
    if (f.model.length && !f.model.includes(e.elvtrModel || '모델명 미기재')) return false;
    if (f.div.length && !f.div.includes(e.elvtrDivNm || '정보없음')) return false;
    if (f.kind.length && !f.kind.includes(e.elvtrKindNm || '정보없음')) return false;
    if (f.form.length && !f.form.includes(e.elvtrFormNm || '정보없음')) return false;
    if (f.stts.length && !f.stts.includes(e.elvtrStts || '정보없음')) return false;
    if (f.result.length && !f.result.includes(e.lastResultNm || '정보없음')) return false;
    const y = Number(year(e.installationDe));
    if (f.yearMin && (!y || y < Number(f.yearMin))) return false;
    if (f.yearMax && (!y || y > Number(f.yearMax))) return false;
    if (f.speedMin && !((speedMpm(e) || 0) >= Number(f.speedMin))) return false;
    if (f.floorsMin) {
      const s = parseSection(e.shuttleSection);
      const span = Number(e.shuttleFloorCnt) || (s ? s.high - s.low : 0);
      if (span < Number(f.floorsMin)) return false;
    }
    if (f.q) {
      const q = f.q.toLowerCase();
      const hay = `${e.buldNm} ${e.address1} ${e.manufacturerName} ${e.elvtrModel} ${e.elevatorNo} ${e.installationPlace}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
function activeFilterChips(f) {
  const chips = [];
  const arr = (k, label) => f[k].forEach((v) => chips.push({ k, v, label: `${label}${v}` }));
  arr('mfr', '');
  arr('model', '');
  arr('div', '');
  arr('kind', '');
  arr('form', '');
  arr('stts', '');
  arr('result', '검사 ');
  if (f.yearMin || f.yearMax) chips.push({ k: 'year', label: `설치 ${f.yearMin || '~'}~${f.yearMax || ''}` });
  if (f.speedMin) chips.push({ k: 'speedMin', label: `${f.speedMin}m/min↑` });
  if (f.floorsMin) chips.push({ k: 'floorsMin', label: `운행 ${f.floorsMin}층↑` });
  if (f.hideEsc) chips.push({ k: 'hideEsc', label: '에스컬레이터·무빙워크 숨김' });
  if (f.q) chips.push({ k: 'q', label: `검색: ${f.q}` });
  return chips;
}
function removeChip(f, k, v) {
  if (Array.isArray(f[k])) f[k] = f[k].filter((x) => x !== v);
  else if (k === 'year') { f.yearMin = ''; f.yearMax = ''; }
  else if (k === 'hideEsc') f.hideEsc = false;
  else f[k] = '';
}

function openFilterSheet(t = T(), onApply = renderResults) {
  const f = structuredClone(t.filters);
  const facets = {};
  const add = (k, v) => {
    facets[k] ||= new Map();
    facets[k].set(v, (facets[k].get(v) || 0) + 1);
  };
  for (const e of t.items) {
    add('mfr', mfrShort(e.manufacturerName));
    add('model', e.elvtrModel || '모델명 미기재');
    add('div', e.elvtrDivNm || '정보없음');
    add('kind', e.elvtrKindNm || '정보없음');
    add('form', e.elvtrFormNm || '정보없음');
    add('stts', e.elvtrStts || '정보없음');
    add('result', e.lastResultNm || '정보없음');
  }
  const group = (k, label, limit = 40) => {
    const entries = [...(facets[k] || new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
    if (!entries.length) return '';
    return `<div class="opt-group"><b>${label}</b><div class="opts">${entries
      .map(([v, n]) => `<button class="opt ${f[k].includes(v) ? 'on' : ''}" data-k="${k}" data-v="${esc(v)}">${esc(v)} <small>${n}</small></button>`)
      .join('')}</div></div>`;
  };
  const sh = openSheet({
    title: '필터 검색 옵션',
    sub: `${t === mapTab ? '지금 지도 화면의 ' : '결과 '}${t.items.length.toLocaleString()}건 대상`,
    body: `
      <input class="input" id="f-q" placeholder="제조사 또는 모델명, 건물명 빠른 검색..." value="${esc(f.q)}" />
      <div class="switch"><span>에스컬레이터 · 무빙워크 숨김</span><button class="toggle ${f.hideEsc ? 'on' : ''}" id="f-esc" aria-label="에스컬레이터 숨김"></button></div>
      ${group('mfr', '제조업체')}
      ${group('model', '모델명', 30)}
      ${group('div', '승강기 구분')}
      ${group('kind', '승강기 종류')}
      ${group('form', '승강기 형식')}
      ${group('stts', '상태')}
      ${group('result', '검사 결과')}
      <div class="opt-group"><b>설치(교체) 연도</b><div class="row">
        <input class="input" id="f-ymin" inputmode="numeric" placeholder="예: 2000" value="${esc(f.yearMin)}"/>
        <input class="input" id="f-ymax" inputmode="numeric" placeholder="예: 2024" value="${esc(f.yearMax)}"/></div></div>
      <div class="row">
        <div class="field"><label>정격 속도 (m/min 이상)</label><input class="input" id="f-speed" inputmode="numeric" placeholder="예: 150" value="${esc(f.speedMin)}"/></div>
        <div class="field"><label>운행층수 (이상)</label><input class="input" id="f-floors" inputmode="numeric" placeholder="예: 15" value="${esc(f.floorsMin)}"/></div>
      </div>`,
    footer: `<button class="btn" id="f-reset" style="height:50px">초기화</button><button class="btn-primary" id="f-apply">결과 보기</button>`,
  });
  const preview = () => {
    readInputs();
    const n = applyFilters(t.items, f).length;
    sh.el.querySelector('#f-apply').textContent = `${n.toLocaleString()}건 보기`;
  };
  const readInputs = () => {
    const v = (id) => sh.el.querySelector(id).value.trim();
    f.q = v('#f-q');
    f.yearMin = digits(v('#f-ymin'));
    f.yearMax = digits(v('#f-ymax'));
    f.speedMin = digits(v('#f-speed'));
    f.floorsMin = digits(v('#f-floors'));
  };
  sh.el.addEventListener('click', (e) => {
    const o = e.target.closest('.opt');
    if (o) {
      const { k, v } = o.dataset;
      f[k] = f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v];
      o.classList.toggle('on');
      preview();
    }
    if (e.target.closest('#f-esc')) {
      f.hideEsc = !f.hideEsc;
      e.target.closest('#f-esc').classList.toggle('on', f.hideEsc);
      preview();
    }
    if (e.target.closest('#f-reset')) {
      t.filters = emptyFilters();
      t.shown = 20;
      sh.close();
      onApply();
    }
    if (e.target.closest('#f-apply')) {
      readInputs();
      t.filters = f;
      t.shown = 20;
      sh.close();
      onApply();
    }
  });
  sh.el.addEventListener('input', preview);
  preview();
}

/* =====================================================================
   카드 렌더링
   ===================================================================== */
function orbHtml(kind, value, unit, pct, lg = false) {
  const has = value !== null && value !== undefined && value !== '';
  const fill = has ? Math.max(10, Math.min(100, Math.round(pct))) : 0;
  return `<span class="orb ${kind} ${lg ? 'lg' : ''}" style="--fill:${fill}%"><i class="liq"></i><span class="v"><b>${has ? esc(value) : '–'}</b><small>${unit}</small></span></span>`;
}
function floorSpan(e) {
  const s = parseSection(e.shuttleSection);
  return Number(e.shuttleFloorCnt) || (s ? s.high - s.low + 1 : 0) || null;
}
// 속도 · 하중 · 층수를 유리 구슬로 표현 (수위 = 값의 크기)
function orbsFor(e, lg = false) {
  const sp = speedMpm(e);
  const kg = loadKg(e);
  const fl = floorSpan(e);
  return [
    orbHtml('speed', sp === null ? null : Math.round(sp), 'm/min', ((sp || 0) / 300) * 100, lg),
    orbHtml('load', kg === null ? null : kg, 'kg', ((kg || 0) / 2000) * 100, lg),
    orbHtml('floor', fl, '개 층', ((fl || 0) / 40) * 100, lg),
  ].join('');
}

function evCard(e) {
  const bm = S.isBookmarked(e.elevatorNo);
  const showBm = S.getSettings().showBookmarkMarks;
  const sub = [
    isReplaced(e) ? `교체 ${esc(e.installationDe)} · 최초설치 ${esc(e.frstInstallationDe)}` : `설치 ${esc(e.installationDe || '정보없음')}`,
    esc(e.elvtrKindNm || e.elvtrDivNm || ''),
  ]
    .filter(Boolean)
    .join(' · ');
  return `
  <div class="ev" role="button" tabindex="0" data-open="${esc(e.elevatorNo)}">
    <div class="tags">
      <span class="ev-title">${esc(unitName(e))}</span>
      <span class="badge">${esc(fmtNo(e.elevatorNo))}</span>
      ${e._top ? '<span class="tag top">최고층</span>' : ''}
      ${e._low ? '<span class="tag low">최저층</span>' : ''}
    </div>
    <div class="rec-sub">${sub}</div>
    <div class="rec-line"></div>
    <div class="rec-body">
      <div class="orbs">${orbsFor(e)}</div>
      <div class="rec-note">
        <span class="mf ${mfrClass(e.manufacturerName)}">${esc(e.manufacturerName || '제조사 미기재')}</span>
        <span class="md">${esc(e.elvtrModel || '모델명 미기재')}</span>
        <span class="status ${statusClass(e.elvtrStts)}">${esc(e.elvtrStts || '정보없음')}</span>
      </div>
    </div>
    <button class="bm-btn ${bm && showBm ? 'on' : ''}" data-bm="${esc(e.elevatorNo)}" aria-label="${bm ? '북마크 제거' : '북마크 추가'}">${I.bookmark}</button>
  </div>`;
}

function buildingCard(g, collapsed = false) {
  return `
  <article class="bld glass ${collapsed ? 'collapsed' : ''}" data-bkey="${esc(g.key)}">
    <button class="bld-head" data-toggle>
      <div class="t">
        <h3>${esc(g.buldNm || '건물명 없음')} <small>${g.ground ? `▵${g.ground}` : ''} ${g.under ? `▿${g.under}` : ''}</small></h3>
        <p>${esc(g.address1)} ${esc(g.address2 || '')}</p>
      </div>
      <span class="cnt">${g.items.length}대 ${I.chevD}</span>
    </button>
    <div class="bld-body">${g.items.map(evCard).join('')}</div>
  </article>`;
}

/* =====================================================================
   탭 화면
   ===================================================================== */
function noticeHtml() {
  if (S.getSettings().noticeClosed) return '';
  return `<div class="notice" id="notice">
    <span class="ai-chip">✦ 안내</span>
    <p>승강기 정보는 한국승강기안전공단 공공데이터를 실시간으로 불러와요. 북마크·기록·알림은 이 기기에만 저장돼요.</p>
    <button class="x" id="notice-x" aria-label="닫기">${I.x}</button></div>`;
}

const HERO = {
  num: ['승강기 번호로 찾아요', '승강장에 붙은 안전인증 스티커의 7자리 번호를 입력하세요.'],
  name: ['어떤 승강기를 찾을까요?', '건물명과 지역으로 설치된 승강기를 한눈에 모아 드려요.'],
  addr: ['주소로 둘러봐요', '도로명 주소를 입력하면 그 길의 모든 건물을 찾아 드려요.'],
};
function heroHtml(tab) {
  const h = HERO[tab];
  if (!h) return '';
  const p = S.getProfile();
  const hi = p.nickname ? `<p>${esc(p.nickname)}님, 안녕하세요</p>` : '';
  return `<section class="hero-art"><img src="/icon-512.png" alt="" />${hi}<h2>${h[0]}</h2><p>${h[1]}</p></section>`;
}

function unreadCount() {
  return S.getNotifications().filter((n) => !n.read).length;
}
function roundBtn(act, icon, label, extra = '') {
  return `<button class="round ${extra}" data-head="${act}" aria-label="${label}">${icon}</button>`;
}
const bellBtn = () => `<button class="round" data-head="bell" aria-label="알림 내역">${I.bell}<span class="dot" id="bell-dot" ${unreadCount() ? '' : 'hidden'}></span></button>`;
const helpBtn = () => `<button class="round" data-head="help" aria-label="도움말"><b style="font-size:17px">?</b></button>`;

function headHtml() {
  if (state.page === 'search') {
    const tabs = [['num', '번호 검색'], ['name', '건물명'], ['addr', '주소']];
    return `<header class="page-head"><div class="chip-tabs">${tabs.map(([k, l]) => `<button class="ct ${state.tab === k ? 'on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div><div class="head-actions">${bellBtn()}${helpBtn()}</div></header>`;
  }
  if (state.page === 'saved') {
    return `<header class="page-head"><h1>보관함</h1><div class="head-actions">${bellBtn()}${roundBtn('newfolder', I.folderPlus, '새 폴더')}${roundBtn('clearbm', I.trash, '북마크 전체 삭제', 'danger')}</div></header>`;
  }
  return `<header class="page-head"><h1>설정</h1><div class="head-actions">${bellBtn()}${helpBtn()}</div></header>`;
}

function formHtml(tab) {
  const f = state.tabs[tab].form;
  if (tab === 'num') {
    return `<form class="panel glass form" id="search-form">
      <div class="field"><label for="in-no">승강기 고유번호 (7자리)</label>
        <div class="inline-search"><input class="input" id="in-no" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="예: 2115-961" value="${esc(f.no || '')}"/>
        <button class="btn-primary" type="submit">${I.search}검색</button></div></div>
      <p class="hint">승강기 내부 또는 승강장에 부착된 안전인증 스티커·검사필증의 7자리 번호를 입력하세요.</p>
    </form>`;
  }
  if (tab === 'name') {
    return `<form class="panel glass form" id="search-form">
      <div class="row">
        <div class="field narrow"><label for="in-sido">시/도</label><input class="input" id="in-sido" list="sido-list" placeholder="경기" value="${esc(f.sido || '')}"/></div>
        <div class="field"><label for="in-road">도로명주소</label><input class="input" id="in-road" placeholder="예: 성남시 분당구 성남대로916번길 5" value="${esc(f.road || '')}"/></div>
      </div>
      <datalist id="sido-list">${SIDO_LIST.map((s) => `<option value="${s}">`).join('')}</datalist>
      <div class="field"><label for="in-name">건물명</label><input class="input" id="in-name" placeholder="예: 관보빌딩" value="${esc(f.name || '')}"/></div>
      <button class="btn-primary" type="submit">${I.search}검색</button>
    </form>`;
  }
  if (tab === 'addr') {
    return `<form class="panel glass form" id="search-form">
      <div class="field"><label for="in-addr">주소 검색</label>
        <div class="inline-search"><input class="input" id="in-addr" placeholder="예: 경기 성남시 분당구 성남대로916번길 5" value="${esc(f.addr || '')}"/>
        <button class="btn-primary" type="submit">${I.search}검색</button></div></div>
      <p class="hint">시/군/구까지 포함해 입력하세요. 도로명까지만 입력하면 해당 도로의 모든 건물을, 시군구만 입력하면 지역 전체(최대 2만 건)를 모읍니다.</p>
    </form>`;
  }
  return '';
}

function updateDock() {
  const idx = DOCK.findIndex((d) => d.page === state.page);
  const dock = document.getElementById('dock');
  dock.querySelectorAll('button.tab').forEach((b, i) => {
    const d = DOCK[i];
    b.innerHTML = `${d.icon}<span>${d.label}</span>`;
    b.classList.toggle('on', i === idx);
    b.setAttribute('aria-current', i === idx ? 'page' : 'false');
  });
  document.getElementById('bubble').style.setProperty('--i', idx);
  document.getElementById('bubble-i').innerHTML = DOCK[idx].icon;
}

function render() {
  const mapMode = state.page === 'map';
  document.getElementById('app').classList.toggle('map-mode', mapMode);
  updateDock();
  if (mapMode) return renderMapTab();
  if (state.page === 'saved') return renderSaved();
  if (state.page === 'settings') return renderSettings();
  main.innerHTML = `${headHtml()}${heroHtml(state.tab)}${noticeHtml()}${formHtml(state.tab)}<div id="results"></div>
    <div class="footer">© 2026 Elmotion Find<br/>데이터 출처: 한국승강기안전공단 공공데이터 · 정부 기관 비공식 서비스</div>`;
  bindForm();
  renderResults();
}

function applyPage(page, sub) {
  if (state.page === 'search') readForm();
  if (sub) state.sub = sub;
  state.page = page;
  state.tab = page === 'map' ? 'map' : state.sub;
  mapTab.token++;
  mapTab.map = null;
  resultMap = null;
  render();
  window.scrollTo({ top: 0 });
}

function go(page, sub) {
  sheets.slice().forEach((sh) => sh.close());
  applyPage(page, sub);
  try {
    history.pushState(histState(), '', hashOf());
  } catch {}
}

function bindForm() {
  const form = document.getElementById('search-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch();
  });
  const no = document.getElementById('in-no');
  no?.addEventListener('input', () => {
    const d = digits(no.value).slice(0, 7);
    no.value = d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
  });
  document.getElementById('notice-x')?.addEventListener('click', () => {
    S.setSettings({ noticeClosed: true });
    document.getElementById('notice')?.remove();
  });
}

function readForm() {
  const v = (id) => document.getElementById(id)?.value.trim() || '';
  if (state.page !== 'search') return;
  const t = T();
  if (state.tab === 'num') t.form = { no: v('in-no') };
  if (state.tab === 'name') t.form = { sido: v('in-sido'), road: v('in-road'), name: v('in-name') };
  if (state.tab === 'addr') t.form = { addr: v('in-addr') };
}

/* =====================================================================
   검색 실행
   ===================================================================== */
async function runSearch({ fromHistory = false } = {}) {
  if (!fromHistory) readForm();
  const tab = state.tab;
  const t = state.tabs[tab];
  t.abort?.abort();
  const ac = new AbortController();
  t.abort = ac;
  Object.assign(t, { status: 'loading', items: [], total: 0, error: '', progress: null, note: '', filters: emptyFilters(), shown: 20 });
  renderResults();
  const progress = (d, n) => {
    t.progress = { done: d, total: n };
    updateProgress();
  };
  try {
    let label = '';
    if (tab === 'num') {
      const no = digits(t.form.no);
      if (no.length !== 7) throw new Error('승강기 고유번호 7자리를 입력해 주세요.');
      label = `고유번호: ${fmtNo(no)}`;
      const { item } = await api('elevator', { no }, ac.signal);
      t.items = item ? [item] : [];
      t.total = t.items.length;
      if (item) t.note = 'building';
    } else if (tab === 'name') {
      const { sido, road, name } = t.form;
      const a = parseAddress(road);
      const sidoN = normSido(sido) || a.sido;
      if (!name && !a.sigungu) throw new Error('건물명 또는 시/군/구가 포함된 도로명주소를 입력해 주세요.');
      label = [sidoN, road, name].filter(Boolean).join(' · ');
      const r = await collectList(
        { sido: sidoN, sigungu: a.sigungu, name },
        { filter: a.road ? (e) => matchRoad(e.address1, a.road) : null, onProgress: progress, signal: ac.signal, maxPages: 10 },
      );
      Object.assign(t, { items: r.items, total: r.total, note: r.truncated ? 'truncated' : '' });
    } else if (tab === 'addr') {
      const a = parseAddress(t.form.addr);
      if (!a.sigungu) throw new Error('주소에 시/군/구를 포함해 주세요. (예: 성남시 분당구 성남대로916번길 5)');
      label = t.form.addr;
      const r = await collectList(
        { sido: a.sido, sigungu: a.sigungu },
        {
          filter: (e) => matchRoad(e.address1, a.road) && (!a.dong || (e.address2 || '').includes(a.dong.split(' ')[0])),
          onProgress: progress,
          signal: ac.signal,
        },
      );
      Object.assign(t, { items: r.items, total: r.total, note: r.truncated ? 'truncated' : '' });
    }
    t.status = 'done';
    S.pushSearch({ tab, form: t.form, label });
  } catch (err) {
    if (err.name === 'AbortError') return;
    t.status = 'error';
    t.error = err.message || '검색 중 오류가 발생했습니다.';
  } finally {
    if (state.tab === tab) renderResults();
  }
}

function updateProgress() {
  const t = T();
  const el = document.getElementById('progress-text');
  const bar = document.getElementById('progress-bar');
  if (!el || !t.progress) return;
  el.textContent = `정보 수집 중... (${t.progress.done}/${t.progress.total})`;
  bar.style.width = `${Math.round((t.progress.done / t.progress.total) * 100)}%`;
}

let resultMap = null;
function renderResults() {
  const box = document.getElementById('results');
  if (!box) return;
  const t = T();
  if (t.status === 'idle') {
    box.innerHTML = '';
    return;
  }
  if (t.status === 'loading') {
    box.innerHTML = `<div class="progress glass"><div class="spinner"></div><span id="progress-text">검색 중...</span><div class="bar"><i id="progress-bar"></i></div></div>`;
    updateProgress();
    return;
  }
  if (t.status === 'error') {
    box.innerHTML = `<div class="empty error glass">${I.info}<div>${esc(t.error)}</div></div>`;
    return;
  }
  const filtered = applyFilters(t.items, t.filters);
  const groups = groupByBuilding(filtered);
  const chips = activeFilterChips(t.filters);
  let html = `
    <div class="toolbar">
      <span class="count">결과 <b>${filtered.length.toLocaleString()}</b>/${t.items.length.toLocaleString()}건 · 건물 ${groups.length.toLocaleString()}곳</span>
      <div style="display:flex;gap:6px">
        <button class="btn ${chips.length ? 'on' : ''}" id="btn-filter">${I.filter}필터${chips.length ? ` ${chips.length}` : ''}</button>
        <div class="seg"><button class="${t.view === 'list' ? 'on' : ''}" data-view="list">${I.list}목록</button><button class="${t.view === 'map' ? 'on' : ''}" data-view="map">${I.map}지도</button></div>
      </div>
    </div>`;
  if (chips.length) {
    html += `<div class="chips-active">${chips.map((c) => `<span class="chip">${esc(c.label)}<button data-chip="${c.k}" data-v="${esc(c.v || '')}" aria-label="해제">${I.x}</button></span>`).join('')}</div>`;
  }
  if (t.note === 'truncated') html += `<p class="hint">결과가 많아 앞쪽 일부만 수집했습니다. 건물명이나 도로명을 더 구체적으로 입력해 보세요.</p>`;
  if (!filtered.length) {
    html += `<div class="empty glass">${I.search}<div>${t.items.length ? '필터 조건에 맞는 승강기가 없습니다.' : '지금 검색된 결과는 존재하지 않습니다.'}</div></div>`;
    box.innerHTML = html;
    bindResults(box, groups);
    return;
  }
  if (t.view === 'map') {
    html += `<div class="map-wrap glass" id="res-map-wrap"><div class="map-canvas" id="res-map"></div><div class="map-status glass" id="res-map-status" hidden></div>
      <div class="map-ctrl"><button id="res-map-full" aria-label="전체화면">${I.expand}</button></div></div>`;
    box.innerHTML = html;
    bindResults(box, groups);
    mountResultMap(groups);
    return;
  }
  const shown = groups.slice(0, t.shown);
  html += shown.map((g) => buildingCard(g, groups.length > 6 && g.items.length > 8)).join('');
  if (groups.length > t.shown) html += `<button class="btn more" id="btn-more">건물 더 보기 (${t.shown}/${groups.length})</button>`;
  if (t.note === 'building' && t.items.length === 1) {
    html += `<button class="btn more" id="btn-whole">${I.building}이 건물의 승강기 전체 보기</button>`;
  }
  box.innerHTML = html;
  bindResults(box, groups);
}

function bindResults(box, groups) {
  const t = T();
  box.onclick = async (e) => {
    const bmBtn = e.target.closest('[data-bm]');
    if (bmBtn) {
      e.stopPropagation();
      const item = t.items.find((x) => x.elevatorNo === bmBtn.dataset.bm);
      toggleBookmark(item, () => renderResults());
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) {
      const item = t.items.find((x) => x.elevatorNo === open.dataset.open);
      openElevator(item);
      return;
    }
    if (e.target.closest('[data-toggle]')) {
      e.target.closest('.bld').classList.toggle('collapsed');
      return;
    }
    const v = e.target.closest('[data-view]');
    if (v) {
      t.view = v.dataset.view;
      renderResults();
      return;
    }
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      removeChip(t.filters, chip.dataset.chip, chip.dataset.v);
      renderResults();
      return;
    }
    if (e.target.closest('#btn-filter')) return openFilterSheet();
    if (e.target.closest('#btn-more')) {
      t.shown += 20;
      renderResults();
      return;
    }
    if (e.target.closest('#btn-whole')) return loadWholeBuilding(t.items[0].elevatorNo);
    if (e.target.closest('#res-map-full')) {
      const w = document.getElementById('res-map-wrap');
      w.classList.toggle('full');
      e.target.closest('#res-map-full').innerHTML = w.classList.contains('full') ? I.shrink : I.expand;
      resultMap?.relayout();
    }
  };
  box.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-open]')) e.target.click();
  };
}

async function loadWholeBuilding(no, { switchTab = false } = {}) {
  if (switchTab) {
    state.tabs.num.form = { no: fmtNo(no) };
    state.sub = 'num';
    state.page = 'search';
    state.tab = 'num';
    render();
  }
  const t = T();
  t.abort?.abort();
  Object.assign(t, { status: 'loading', items: [], error: '', progress: null, note: '', filters: emptyFilters(), shown: 20 });
  renderResults();
  try {
    const r = await api('building', { no });
    t.items = r.items;
    t.total = r.items.length;
    t.status = 'done';
  } catch (err) {
    t.status = 'error';
    t.error = err.message;
  }
  renderResults();
}

/* =====================================================================
   지도 (결과 지도 · 지도 탭 공용)
   ===================================================================== */
const NO_MODEL = '모델 미기재';
const MAX_PILLS = 6;

// 건물 한 곳에 설치된 모든 승강기를 모델명별로 묶어 "모델명 대수" 알약으로 쌓아서 표시
function modelBuckets(g) {
  const map = new Map();
  for (const e of g.items) {
    const model = e.elvtrModel || NO_MODEL;
    if (!map.has(model)) map.set(model, { model, count: 0, mfr: {}, bm: false });
    const b = map.get(model);
    b.count++;
    const m = e.manufacturerName || '';
    b.mfr[m] = (b.mfr[m] || 0) + 1;
    if (S.isBookmarked(e.elevatorNo)) b.bm = true;
  }
  return [...map.values()]
    .map((b) => ({ ...b, mfrName: Object.entries(b.mfr).sort((a, c) => c[1] - a[1])[0]?.[0] || '' }))
    .sort((a, b) => b.count - a.count || a.model.localeCompare(b.model));
}

function pinHtml(g, maxPills = MAX_PILLS) {
  const buckets = modelBuckets(g);
  const shown = buckets.slice(0, maxPills);
  const showBm = S.getSettings().showBookmarkMarks;
  const pills = shown
    .map(
      (b) =>
        `<span class="mp ${mfrClass(b.mfrName).replace('m-', 'mp-')}" data-model="${esc(b.model)}" title="${esc(g.buldNm || '')} · ${esc(b.mfrName)}">${b.bm && showBm ? '★ ' : ''}${esc(b.model)} <b>${b.count}</b></span>`,
    )
    .join('');
  const more = buckets.length > shown.length ? `<span class="mp mp-more" data-model="">+${buckets.length - shown.length}종</span>` : '';
  return `<div class="pin-stack">${pills}${more}</div>`;
}

async function plotGroups(map, groups, { statusEl, signal, max = mapProvider === 'kakao' ? 300 : 40 } = {}) {
  map.clear();
  const list = groups.slice(0, max);
  const positions = [];
  let done = 0;
  let failed = 0;
  const setStatus = (msg) => {
    if (!statusEl) return;
    statusEl.hidden = !msg;
    statusEl.textContent = msg || '';
  };
  setStatus(`지도 갱신 중... (0/${list.length})`);
  let idx = 0;
  const worker = async () => {
    while (idx < list.length) {
      const g = list[idx++];
      if (signal?.aborted) return;
      try {
        const pos = await geocode(g.address1, signal);
        if (pos) {
          positions.push(pos);
          g.pos = pos;
          map.addPin(pos, pinHtml(g), (ev) => openBuildingSheet(g, modelFromEvent(ev)));
          if (positions.length === 1 || positions.length % 10 === 0) map.fit(positions);
        } else failed++;
      } catch (e) {
        if (e.name === 'AbortError') return;
        failed++;
      }
      done++;
      setStatus(`지도 갱신 중... (${done}/${list.length})`);
    }
  };
  await Promise.all(Array.from({ length: mapProvider === 'kakao' ? 5 : 1 }, worker));
  if (signal?.aborted) return positions;
  map.fit(positions);
  const parts = [];
  if (failed) parts.push(`주소가 대응되지 않는 건물 ${failed}곳은 표시하지 못했습니다.`);
  if (groups.length > list.length) parts.push(`건물 ${list.length}/${groups.length}곳만 표시`);
  setStatus(parts.join(' · '));
  if (parts.length) setTimeout(() => setStatus(''), 5000);
  return positions;
}

let resultMapAbort;
async function mountResultMap(groups) {
  resultMapAbort?.abort();
  resultMapAbort = new AbortController();
  const el = document.getElementById('res-map');
  try {
    resultMap = await createMap(el);
    await plotGroups(resultMap, groups, { statusEl: document.getElementById('res-map-status'), signal: resultMapAbort.signal });
  } catch (e) {
    if (e.name !== 'AbortError') el.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

// 지도 핀에서 클릭한 모델명(알약) 읽기. 카카오/Leaflet 이벤트 모두 지원
function modelFromEvent(ev) {
  const t = ev?.target || ev?.originalEvent?.target;
  const el = t?.closest?.('[data-model]');
  return el ? el.dataset.model : '';
}

function openBuildingSheet(g, model = '') {
  let only = model;
  const draw = () => {
    const items = only ? g.items.filter((e) => (e.elvtrModel || NO_MODEL) === only) : g.items;
    const bar = only
      ? `<div class="actions" style="margin-bottom:10px"><span class="chip">${esc(only)} ${items.length}대</span><button class="btn sm" data-showall>건물 전체 ${g.items.length}대 보기</button></div>`
      : '';
    return `${bar}<div class="bld-body" style="padding:0">${items.map(evCard).join('')}</div>`;
  };
  const sh = openSheet({
    title: g.buldNm || '건물명 없음',
    sub: esc(`${g.address1} ${g.address2 || ''}`),
    body: draw(),
  });
  sh.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-showall]')) {
      only = '';
      sh.setBody(draw());
      return;
    }
    const bmBtn = e.target.closest('[data-bm]');
    if (bmBtn) {
      const item = g.items.find((x) => x.elevatorNo === bmBtn.dataset.bm);
      toggleBookmark(item, () => bmBtn.classList.toggle('on', S.isBookmarked(item.elevatorNo)));
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) openElevator(g.items.find((x) => x.elevatorNo === open.dataset.open));
  });
}

// ----- 지도 탭 (검색 없이도 화면 범위의 승강기를 자동 표시) -----
// 축척 단계(카카오맵 레벨): 1 ≈ 20m, 2 ≈ 30m, 3 ≈ 50m, 4 ≈ 100m. 25m 축척에 해당하는 레벨 2 이하에서는
// 화면 안의 모든 건물을 표시하고, 멀어질수록 격자 칸마다 승강기가 가장 많은 건물 하나만 남겨 표시 수를 줄입니다.
const ALL_LEVEL = 2;
const LOD = (level) => {
  if (level <= ALL_LEVEL) return { cols: 0, pills: MAX_PILLS, cap: Infinity, dong: true };
  if (level === 3) return { cols: 10, pills: 3, cap: 900, dong: true };
  if (level === 4) return { cols: 8, pills: 3, cap: 700, dong: true };
  if (level === 5) return { cols: 7, pills: 3, cap: 500, dong: true };
  if (level === 6) return { cols: 5, pills: 2, cap: 160, dong: true };
  if (level === 7) return { cols: 4, pills: 1, cap: 70, dong: false };
  if (level === 8) return { cols: 3, pills: 1, cap: 60, dong: false };
  return { cols: 2, pills: 1, cap: 50, dong: false };
};
const FAR_HINT = '지도를 25m 축척까지 확대하면 모든 건물의 승강기가 표시돼요.';
const DEFAULT_VIEW = { center: [37.5665, 126.978], level: 5 };
const SEARCH_PLACEHOLDER = '건물명(예: 관보빌딩) · 주소(예: 성남시 분당구 성남대로916번길) · 승강기번호로 검색하면 지도에 표시됩니다.';

const mapTab = {
  map: null, q: '', groups: [], // groups: 검색 결과로 고정 표시되는 건물
  filters: emptyFilters(), items: [], shown: 20, // items: 지금 화면 안의 승강기(필터 대상)
  token: 0, areas: [], layer: new Map(), regionCache: new Map(), idleTimer: null, busy: false,
};
const roadPos = new Map(); // 도로 이름 → 대표 좌표 (같은 도로의 건물은 가깝다는 점으로 지오코딩 순서를 정함)

const distSq = (a, b) => (a[0] - b[0]) ** 2 + ((a[1] - b[1]) * 0.8) ** 2;
const mapStatus = (msg) => {
  const el = document.getElementById('map-status');
  if (!el) return;
  el.hidden = !msg;
  el.textContent = msg || '';
};

function renderMapTab() {
  mapTab.token++;
  mapTab.layer = new Map();
  mapTab.areas = [];
  const nChips = activeFilterChips(mapTab.filters).length;
  main.innerHTML = `
    <div class="map-wrap page" id="map-wrap">
      <div class="map-canvas" id="map-canvas"></div>
      <form class="map-search glass" id="map-form">
        <textarea class="input" id="map-q" rows="3" placeholder="${esc(SEARCH_PLACEHOLDER)}" autocomplete="off" enterkeyhint="search">${esc(mapTab.q)}</textarea>
        <button class="btn-primary" type="submit">검색</button>
      </form>
      <div class="map-status glass" id="map-status" hidden></div>
      <button class="map-filter-btn glass ${nChips ? 'on' : ''}" id="map-filter">${I.filter}<span>필터${nChips ? ` ${nChips}` : ''}</span></button>
      <div class="map-ctrl">
        <button id="map-me" aria-label="현재 위치">${I.locate}</button>
      </div>
    </div>`;
  (async () => {
    try {
      const saved = S.getMeta('mapView', null);
      const start = saved?.center ? saved : DEFAULT_VIEW;
      const map = await createMap(document.getElementById('map-canvas'), start);
      mapTab.map = map;
      map.onIdle(() => {
        clearTimeout(mapTab.idleTimer);
        mapTab.idleTimer = setTimeout(onViewChange, 350);
      });
      onViewChange();
      if (!saved?.center) startAtMyPlace(map);
    } catch (e) {
      const c = document.getElementById('map-canvas');
      if (c) c.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  })();
  const form = document.getElementById('map-form');
  const input = document.getElementById('map-q');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    mapSearch(input.value.trim());
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  document.getElementById('map-me').onclick = locateMe;
  document.getElementById('map-filter').onclick = () =>
    openFilterSheet(mapTab, () => {
      renderMapFilterBtn();
      refreshPins();
    });
}

function renderMapFilterBtn() {
  const b = document.getElementById('map-filter');
  if (!b) return;
  const n = activeFilterChips(mapTab.filters).length;
  b.classList.toggle('on', n > 0);
  b.querySelector('span').textContent = `필터${n ? ` ${n}` : ''}`;
}

// 처음 열었을 때 위치 권한이 이미 허용돼 있으면 내 주변으로 이동
async function startAtMyPlace(map) {
  try {
    const perm = await navigator.permissions?.query({ name: 'geolocation' });
    if (perm?.state !== 'granted') return;
    navigator.geolocation.getCurrentPosition((p) => {
      if (mapTab.map !== map) return;
      const pos = [p.coords.latitude, p.coords.longitude];
      map.setMe(pos);
      map.panTo(pos, mapProvider === 'kakao' ? 4 : 16);
    });
  } catch {}
}

async function regionsFor(view) {
  const [[s0, s1], [n0, n1]] = [view.sw, view.ne];
  const fine = view.level <= 6;
  const xs = fine ? [0.04, 0.5, 0.96] : [0.1, 0.9];
  const pts = [view.center];
  for (const fy of fine ? [0.04, 0.5, 0.96] : [0.1, 0.9]) for (const fx of xs) pts.push([s0 + (n0 - s0) * fy, s1 + (n1 - s1) * fx]);
  const sg = new Map();
  const dongs = new Set();
  await Promise.all(
    pts.map(async (pt) => {
      const ck = `${pt[0].toFixed(3)},${pt[1].toFixed(3)}`;
      let r = mapTab.regionCache.get(ck);
      if (r === undefined) {
        r = await regionOf(pt[0], pt[1]).catch(() => null);
        mapTab.regionCache.set(ck, r);
      }
      if (!r) return;
      const k = `${r.sido}|${r.sigungu}`;
      if (!sg.has(k)) sg.set(k, { sido: r.sido, sigungu: r.sigungu });
      if (r.dong) dongs.add(r.dong);
      if (r.dong2) dongs.add(r.dong2);
    }),
  );
  return { sigungus: [...sg.values()].slice(0, 3), dongs };
}

async function onViewChange() {
  const map = mapTab.map;
  if (!map) return;
  const my = ++mapTab.token;
  const view = map.getView();
  S.setMeta('mapView', { center: view.center, level: view.level });
  refreshPins();
  if (mapProvider !== 'kakao') return;
  const lod = LOD(view.level);
  mapStatus('주변 승강기 확인 중...');
  let regions;
  try {
    regions = await regionsFor(view);
  } catch {
    regions = { sigungus: [], dongs: new Set() };
  }
  if (mapTab.token !== my) return;
  if (!regions.sigungus.length) return mapStatus(view.level > ALL_LEVEL ? FAR_HINT : '');
  mapTab.areas = regions.sigungus.map((r) => ensureArea(r.sido, r.sigungu));
  const tried = new Set();
  let budget = lod.cap;
  const cx = view.center;
  // 같은 도로에서 이미 좌표를 아는 건물을 기준으로 가까운 순서로 처리
  const dongOk = (g) => !lod.dong || !regions.dongs.size || !dongOf(g) || regions.dongs.has(dongOf(g));
  while (mapTab.token === my) {
    const unknown = [];
    for (const a of mapTab.areas) {
      for (const g of a.groups) {
        const p = peekGeo(g.address1);
        if (p) roadPos.set(roadOf(g), p);
        else if (p === undefined && !tried.has(g.key) && dongOk(g)) unknown.push(g);
      }
    }
    let queue;
    if (lod.dong) {
      const seenRoad = new Set();
      const samples = [];
      const known = [];
      for (const g of unknown) {
        const rp = roadPos.get(roadOf(g));
        if (rp) known.push([distSq(rp, cx), g]);
        else if (!seenRoad.has(roadOf(g))) {
          seenRoad.add(roadOf(g));
          samples.push(g);
        }
      }
      known.sort((a, b) => a[0] - b[0]);
      queue = [...samples, ...known.map((x) => x[1])];
    } else {
      queue = unknown.sort((a, b) => b.items.length - a.items.length);
    }
    queue = queue.slice(0, Math.max(0, budget));
    if (queue.length) {
      const batch = queue.slice(0, 8);
      budget -= batch.length;
      await Promise.all(
        batch.map(async (g) => {
          tried.add(g.key);
          try {
            const pos = await geocode(g.address1);
            if (pos) roadPos.set(roadOf(g), pos);
          } catch {}
        }),
      );
      if (mapTab.token !== my) return;
      refreshPins();
      const loading = mapTab.areas.some((a) => a.status === 'loading');
      mapStatus(`주변 승강기 위치 확인 중... (${Math.max(queue.length - batch.length, 0)}곳 남음${loading ? ' · 목록 수집 중' : ''})`);
      continue;
    }
    const loadingArea = mapTab.areas.find((a) => a.status === 'loading');
    if (loadingArea) {
      const a = loadingArea;
      mapStatus(`승강기 목록 수집 중... (${a.done}/${a.pages || '?'})`);
      await Promise.race(mapTab.areas.filter((x) => x.status === 'loading').map((x) => waitChange(x)));
      continue;
    }
    break;
  }
  if (mapTab.token !== my) return;
  refreshPins();
  const failed = mapTab.areas.find((a) => a.status === 'error');
  if (failed && !mapTab.areas.some((a) => a.groups.length)) mapStatus(`승강기 정보를 불러오지 못했습니다. (${failed.error})`);
  else mapStatus(view.level > ALL_LEVEL ? FAR_HINT : '');
}

// 지금 화면(범위)에 보일 건물을 골라 지도에 그림. 이미 그려진 핀은 그대로 둠.
function refreshPins(force = false) {
  const map = mapTab.map;
  if (!map) return;
  const view = map.getView();
  const lod = LOD(view.level);
  const f = mapTab.filters;
  const filtering = activeFilterChips(f).length > 0;
  const padLat = (view.ne[0] - view.sw[0]) * 0.08;
  const padLng = (view.ne[1] - view.sw[1]) * 0.08;
  const inView = (p) => p[0] >= view.sw[0] - padLat && p[0] <= view.ne[0] + padLat && p[1] >= view.sw[1] - padLng && p[1] <= view.ne[1] + padLng;
  const cands = [];
  const seen = new Set();
  const visibleItems = [];
  const consider = (g, pos, always) => {
    if (seen.has(g.key)) return;
    seen.add(g.key);
    visibleItems.push(...g.items);
    const items = filtering ? applyFilters(g.items, f) : g.items;
    if (items.length) cands.push({ g, items, pos, always });
  };
  for (const g of mapTab.groups) if (g.pos) consider(g, g.pos, true);
  for (const a of mapTab.areas) {
    for (const g of a.groups) {
      const pos = peekGeo(g.address1);
      if (pos && inView(pos)) consider(g, pos, false);
    }
  }
  mapTab.items = visibleItems;

  // 축척에 따른 표시 수 조절: 격자 칸마다 승강기가 가장 많은 건물 하나
  let chosen = cands;
  if (lod.cols) {
    const cellW = (view.ne[1] - view.sw[1]) / lod.cols || 1;
    const rows = Math.max(1, Math.round((lod.cols * (view.ne[0] - view.sw[0])) / (view.ne[1] - view.sw[1] || 1)));
    const cellH = (view.ne[0] - view.sw[0]) / rows || 1;
    const best = new Map();
    chosen = [];
    for (const c of cands) {
      if (c.always) {
        chosen.push(c);
        continue;
      }
      const k = `${Math.floor((c.pos[1] - view.sw[1]) / cellW)}:${Math.floor((c.pos[0] - view.sw[0]) / cellH)}`;
      const cur = best.get(k);
      if (!cur || c.items.length > cur.items.length || (c.items.length === cur.items.length && c.g.key < cur.g.key)) best.set(k, c);
    }
    chosen.push(...best.values());
  }

  const want = new Map();
  for (const c of chosen) {
    const first = c.items[0]?.elevatorNo || '';
    want.set(c.g.key, { ...c, sig: `${lod.pills}|${c.items.length}|${first}` });
  }
  if (force) {
    mapTab.layer.forEach((v) => map.removePin(v.h));
    mapTab.layer.clear();
  }
  for (const [k, v] of mapTab.layer) {
    const w = want.get(k);
    if (!w || w.sig !== v.sig) {
      map.removePin(v.h);
      mapTab.layer.delete(k);
    }
  }
  for (const [k, w] of want) {
    if (mapTab.layer.has(k)) continue;
    const shell = { ...w.g, items: w.items };
    const h = map.addPin(w.pos, pinHtml(shell, lod.pills), (ev) => openBuildingSheet(w.g, modelFromEvent(ev)));
    mapTab.layer.set(k, { h, sig: w.sig });
  }
}
S.onChange((name) => {
  if (String(name).startsWith('meta.') || !mapTab.map) return;
  clearTimeout(mapTab.rebuild);
  mapTab.rebuild = setTimeout(() => refreshPins(true), 100);
});

async function mapSearch(q) {
  if (!q) {
    mapTab.q = '';
    mapTab.groups = [];
    refreshPins();
    return toast('검색 결과를 지웠어요.');
  }
  mapTab.q = q;
  mapTab.searchAbort?.abort();
  const ac = new AbortController();
  mapTab.searchAbort = ac;
  mapStatus('검색 중...');
  try {
    let items = [];
    const d = digits(q);
    if (d.length === 7 && /^[\d\s-]+$/.test(q)) {
      const r = await api('building', { no: d }, ac.signal);
      items = r.items;
    } else {
      const a = parseAddress(q);
      if (a.sigungu) {
        const r = await collectList({ sido: a.sido, sigungu: a.sigungu }, {
          filter: (e) => matchRoad(e.address1, a.road),
          onProgress: (x, n) => mapStatus(`정보 수집 중... (${x}/${n})`),
          signal: ac.signal,
          maxPages: 20,
        });
        items = r.items;
      } else {
        const r = await collectList({ name: q }, { onProgress: (x, n) => mapStatus(`정보 수집 중... (${x}/${n})`), signal: ac.signal, maxPages: 4 });
        items = r.items;
      }
    }
    S.pushSearch({ tab: 'map', form: { q }, label: q });
    if (!items.length) return mapStatus('검색 결과가 없습니다.');
    while (!mapTab.map) await new Promise((r) => setTimeout(r, 100));
    const groups = groupByBuilding(items).slice(0, 300);
    mapTab.groups = groups;
    let done = 0;
    let idx = 0;
    const worker = async () => {
      while (idx < groups.length) {
        const g = groups[idx++];
        if (ac.signal.aborted) return;
        try {
          g.pos = await geocode(g.address1, ac.signal);
        } catch {}
        done++;
        if (done % 8 === 0) mapStatus(`지도 갱신 중... (${done}/${groups.length})`);
      }
    };
    await Promise.all(Array.from({ length: mapProvider === 'kakao' ? 5 : 1 }, worker));
    if (ac.signal.aborted) return;
    const located = groups.filter((g) => g.pos);
    mapTab.groups = located;
    refreshPins(true);
    if (located.length) mapTab.map.fit(located.map((g) => g.pos));
    const miss = groups.length - located.length;
    mapStatus(miss ? `주소가 대응되지 않는 건물 ${miss}곳은 표시하지 못했습니다.` : '');
    if (miss) setTimeout(() => mapStatus(''), 5000);
  } catch (e) {
    if (e.name !== 'AbortError') mapStatus(e.message || '검색 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.');
  }
}

function locateMe() {
  if (!navigator.geolocation) return toast('이 기기에서는 위치 확인을 지원하지 않습니다.');
  toast('현재 위치 확인 중...');
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const pos = [p.coords.latitude, p.coords.longitude];
      mapTab.map?.setMe(pos);
      mapTab.map?.panTo(pos, mapProvider === 'kakao' ? 4 : 16);
    },
    () => toast('위치 권한이 허용되지 않았습니다.'),
    { enableHighAccuracy: true, timeout: 10000 },
  );
}

/* =====================================================================
   승강기 상세
   ===================================================================== */
async function openElevator(itemOrNo) {
  let item = typeof itemOrNo === 'string' ? null : itemOrNo;
  const no = item ? item.elevatorNo : digits(itemOrNo);
  const sh = openSheet({
    title: item ? `${item.buldNm || '건물명 미기재'}` : '승강기 정보',
    sub: item ? esc(unitName(item)) : '',
    body: `<div class="progress"><div class="spinner"></div>데이터 로딩 중...</div>`,
  });
  try {
    // 목록 항목도 전체 필드를 갖고 있지만, 최신 상태 확인을 위해 상세를 다시 조회
    const r = await api('elevator', { no });
    if (r.item) item = { ...item, ...r.item };
  } catch (e) {
    if (!item) {
      sh.setBody(`<div class="empty error">${I.info}<div>${esc(e.message)}</div></div>`);
      return;
    }
  }
  if (!item) {
    sh.setBody(`<div class="empty">${I.search}<div>해당 승강기 정보를 찾지 못했습니다.</div></div>`);
    return;
  }
  S.pushView(item);
  sh.el.querySelector('.sheet-hd h2').innerHTML = `${esc(item.buldNm || '건물명 미기재')}<small>${esc(unitName(item))} · ${esc(fmtNo(item.elevatorNo))}</small>`;
  const renderBody = () => sh.setBody(detailHtml(item));
  renderBody();
  sh.el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'bm') toggleBookmark(item, renderBody);
    if (act === 'notify') {
      const b = S.getBookmarks().find((x) => x.no === item.elevatorNo);
      try {
        S.setNotify(item.elevatorNo, !b?.notify);
        toast(!b?.notify ? '변동 알림을 켰습니다.' : '변동 알림을 껐습니다.');
      } catch (err) {
        alert(err.message);
      }
      renderBody();
    }
    if (act === 'whole') {
      sh.close();
      sheets.slice().forEach((s) => s.close());
      loadWholeBuilding(item.elevatorNo, { switchTab: true });
    }
    if (act === 'map') {
      sh.close();
      sheets.slice().forEach((s) => s.close());
      mapTab.q = item.buldNm;
      const groups = groupByBuilding([item]);
      mapTab.groups = groups;
      go('map');
      while (!mapTab.map) await new Promise((r) => setTimeout(r, 100));
      await plotGroups(mapTab.map, groups, { statusEl: document.getElementById('map-status') });
    }
    if (act === 'copy') {
      try {
        await navigator.clipboard.writeText(fmtNo(item.elevatorNo));
        toast('승강기 번호를 복사했습니다.');
      } catch {
        toast(fmtNo(item.elevatorNo));
      }
    }
    if (act === 'share') {
      const text = `${item.buldNm} ${unitName(item)} (${fmtNo(item.elevatorNo)})\n${item.address1}\n${item.manufacturerName} ${item.elvtrModel} · ${item.elvtrStts}`;
      if (navigator.share) navigator.share({ title: 'Elmotion Find 승강기 정보', text }).catch(() => {});
      else {
        navigator.clipboard?.writeText(text);
        toast('승강기 정보를 복사했습니다.');
      }
    }
  });
}

function kv(label, value, { wide = false, html = false } = {}) {
  const v = value === undefined || value === null || value === '' ? '정보없음' : value;
  return `<div class="${wide ? 'wide' : ''}"><dt>${esc(label)}</dt><dd>${html ? v : esc(v)}</dd></div>`;
}
const tel = (n) => (n && n !== '-' ? `<a href="tel:${esc(n.replace(/[^\d-]/g, ''))}">${esc(n)}</a>` : '정보없음');

function detailHtml(e) {
  const bm = S.getBookmarks().find((b) => b.no === e.elevatorNo);
  const s = parseSection(e.shuttleSection);
  const floors = e.shuttleFloorCnt ? `${e.shuttleFloorCnt}개 층` : s ? `${s.high - s.low}개 층` : '';
  return `
    <div class="hero">
      <div><div class="no">${esc(fmtNo(e.elevatorNo))}</div><div class="sub">${esc(e.address1)} ${esc(e.address2 || '')}</div></div>
      <span class="status ${statusClass(e.elvtrStts)}">${esc(e.elvtrStts || '정보없음')}</span>
    </div>
    <div class="orbs-big">
      <div class="orb-cap">${orbHtml('speed', speedMpm(e) === null ? null : Math.round(speedMpm(e)), 'm/min', ((speedMpm(e) || 0) / 300) * 100, true)}정격속도</div>
      <div class="orb-cap">${orbHtml('load', loadKg(e), 'kg', ((loadKg(e) || 0) / 2000) * 100, true)}적재하중</div>
      <div class="orb-cap">${orbHtml('floor', floorSpan(e), '개 층', ((floorSpan(e) || 0) / 40) * 100, true)}운행층수</div>
    </div>
    <div class="actions">
      <button class="btn ${bm ? 'on' : ''}" data-act="bm">${I.bookmark}${bm ? '북마크됨' : '북마크'}</button>
      ${bm ? `<button class="btn ${bm.notify ? 'on' : ''}" data-act="notify">${bm.notify ? I.bell : I.bellOff}변동 알림 ${bm.notify ? '켜짐' : '꺼짐'}</button>` : ''}
      <button class="btn" data-act="whole">${I.building}건물 전체</button>
      <button class="btn" data-act="map">${I.map}지도</button>
      <button class="btn" data-act="copy">${I.copy}번호 복사</button>
      <button class="btn" data-act="share">${I.share}공유</button>
    </div>
    <div class="section"><h4>${I.elevator}제원 및 규격</h4><dl class="kv">
      ${kv('제조업체', e.manufacturerName)}
      ${kv('모델명', e.elvtrModel)}
      ${kv('승강기 구분', e.elvtrDivNm)}
      ${kv('승강기 종류', e.elvtrKindNm)}
      ${kv('승강기 형식', e.elvtrFormNm)}
      ${kv('기계실 여부', e.mrYn === 'Y' ? '있음' : e.mrYn === 'N' ? '없음 (MRL)' : '')}
      ${kv('정격속도', fmtSpeed(e))}
      ${kv('적재하중', fmtLoad(e))}
      ${kv('최대정원', capPeople(e) ? `${capPeople(e)}인승` : '')}
      ${kv('운행층수', floors)}
      ${kv('운행구간', e.shuttleSection)}
      ${kv('건물 층수', `지상 ${groundFloors(e)}층 / 지하 ${underFloors(e)}층`)}
      ${kv('호기 · 설치장소', unitName(e), { wide: true })}
    </dl></div>
    <div class="section"><h4>${I.shield}설치 및 검사 정보</h4><dl class="kv">
      ${kv('최초설치일', e.frstInstallationDe)}
      ${kv(isReplaced(e) ? '교체(설치)일자' : '설치일자', e.installationDe)}
      ${kv('최종검사일', e.lastInspctDe)}
      ${kv('검사종류', e.lastInspctKind)}
      ${kv('최종검사결과', e.lastResultNm)}
      ${kv('검사기관', e.inspctInstt)}
      ${kv('검사 유효기간', e.applcBeDt || e.applcEnDt ? `${e.applcBeDt || ''} ~ ${e.applcEnDt || ''}` : '', { wide: true })}
      ${e.pauseAblDe ? kv('휴폐지일자', e.pauseAblDe) : ''}
      ${e.pauseAbleResn ? kv('휴폐지사유', e.pauseAbleResn) : ''}
      ${e.elvtrResmptDe ? kv('운행 재개일', e.elvtrResmptDe) : ''}
    </dl></div>
    <div class="section"><h4>${I.wrench}유지관리 정보</h4><dl class="kv">
      ${kv('보수업체', e.mntCpnyNm)}
      ${kv('업체연락처', tel(e.mntCpnyTelno), { html: true })}
      ${kv('제조사 연락처', tel(e.manufacturerTelno), { html: true })}
      ${kv('하도급업체', e.subcntrCpny)}
      ${kv('관리주체', e.partcpntNm)}
      ${kv('주체연락처', e.partcpntTelno)}
      ${kv('운행관리자', e.shuttleMngrNm)}
      ${kv('건물 용도', e.buldPrpos)}
    </dl></div>
    <p class="warn-note">설치정보가 2012년 이전에 갱신된 경우 그 전 설치정보는 부정확할 수 있습니다. 검사 이력 전체와 부적합 내역은 현재 연결된 API(승강기 정보 서비스)에서 제공되지 않아 최종 검사 결과만 표시합니다.</p>`;
}

/* =====================================================================
   북마크
   ===================================================================== */
function toggleBookmark(item, after) {
  if (!item) return;
  if (S.isBookmarked(item.elevatorNo)) {
    S.removeBookmark(item.elevatorNo);
    toast('북마크에서 제거했습니다.');
    after?.();
    return;
  }
  const folders = S.getFolders();
  const doAdd = (folderId) => {
    try {
      S.addBookmark(item, folderId);
      toast('북마크에 추가했습니다.');
    } catch (err) {
      alert(err.message);
    }
    after?.();
  };
  if (!folders.length) return doAdd(null);
  const sh = openSheet({
    title: '북마크 추가',
    sub: esc(`${item.buldNm} ${unitName(item)}`),
    small: true,
    body: `<div class="list">
      <button class="li" data-f=""><span class="ic">${I.bookmark}</span><span class="grow"><b>폴더 없음</b></span></button>
      ${folders.map((f) => `<button class="li" data-f="${f.id}"><span class="ic">${I.folder}</span><span class="grow"><b>${esc(f.name)}</b></span></button>`).join('')}
    </div>`,
  });
  sh.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    sh.close();
    doAdd(b.dataset.f || null);
  });
}

/* =====================================================================
   변동 확인 (북마크 · 알림 켠 승강기)
   ===================================================================== */
async function checkUpdates({ manual = false } = {}) {
  const targets = S.getBookmarks().filter((b) => b.notify);
  if (!targets.length) {
    if (manual) toast('변동 알림을 켠 북마크가 없습니다.');
    return 0;
  }
  let changes = 0;
  for (const b of targets) {
    try {
      const { item } = await api('elevator', { no: b.no });
      if (!item) continue;
      const snap = S.snapshot(item);
      const diffs = Object.keys(snap).filter((k) => (b.snap?.[k] || '') !== snap[k]);
      if (diffs.length) {
        changes++;
        const body = diffs.map((k) => `${S.SNAP_LABEL[k]}: ${b.snap?.[k] || '없음'} → ${snap[k] || '없음'}`).join('\n');
        const title = `${item.buldNm} (${fmtNo(item.elevatorNo)}) 승강기 변동`;
        S.pushNotification({ title, body, no: item.elevatorNo });
        if ('Notification' in window && Notification.permission === 'granted' && S.getSettings().deviceNotify) {
          try {
            new Notification(title, { body, icon: '/icon-192.png' });
          } catch {}
        }
        S.updateBookmark(b.no, { snap, item: { ...b.item, ...item } });
      }
    } catch {}
  }
  S.setMeta('lastCheck', Date.now());
  if (manual) toast(changes ? `${changes}건의 변동을 발견했습니다.` : '변동 사항이 없습니다.');
  updateBell();
  return changes;
}

/* =====================================================================
   알림 / 프로필 / 설정 시트
   ===================================================================== */
function updateBell() {
  const d = document.getElementById('bell-dot');
  if (d) d.hidden = !unreadCount();
}

function openNotifications() {
  const sh = openSheet({ title: '알림 내역', body: '' });
  const draw = () => {
    const list = S.getNotifications();
    sh.setBody(
      list.length
        ? `<div class="actions"><button class="btn sm" data-a="read">전체 읽음</button><button class="btn sm danger" data-a="clear">전체 삭제</button></div>
         <div class="list">${list
           .map(
             (n) => `<div class="li ${n.read ? '' : 'unread'}" data-id="${n.id}" data-no="${esc(n.no || '')}" role="button" tabindex="0">
              <span class="ic">${I.bell}</span><span class="grow"><b>${esc(n.title)}</b><small style="white-space:pre-line">${esc(n.body)}</small><small>${fmtDateTime(n.at)}</small></span>
              <button class="mini-btn" data-del="${n.id}" aria-label="알림 삭제">${I.trash}</button></div>`,
           )
           .join('')}</div>`
        : `<div class="empty">${I.bell}<div>새로운 알림 내역이 없습니다.<br/><small>북마크한 승강기의 변동 알림을 켜면 교체·검사결과·상태 변화를 알려드립니다.</small></div></div>`,
    );
  };
  draw();
  sh.el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]');
    if (a?.dataset.a === 'read') S.markAllRead();
    if (a?.dataset.a === 'clear' && confirmDialog('전체 알림 내역을 삭제하시겠습니까?')) S.clearNotifications();
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      S.deleteNotification(del.dataset.del);
    } else {
      const li = e.target.closest('[data-id]');
      if (li) {
        S.markRead(li.dataset.id);
        if (li.dataset.no) openElevator(li.dataset.no);
      }
    }
    draw();
    updateBell();
  });
}

function openProfile() {
  const sh = openSheet({ title: '프로필', body: '' });
  const draw = () => {
    const p = S.getProfile();
    const lim = S.limits();
    const bms = S.getBookmarks();
    const name = p.nickname || 'Elmotion 사용자';
    sh.setBody(`
      <div class="hero">
        <div class="avatar">${esc(name.slice(0, 1))}</div>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:8px"><b style="font-size:18px">${esc(name)}</b><button class="mini-btn" data-a="nick" aria-label="닉네임 수정">${I.edit}</button></div>
        </div>
      </div>
      <div class="stats">
        <div class="stat"><b>${bms.length}<small style="font-size:12px;color:var(--text-3)">/${lim.bookmarks}</small></b><span>북마크</span></div>
        <div class="stat"><b>${S.getFolders().length}<small style="font-size:12px;color:var(--text-3)">/${lim.folders}</small></b><span>폴더</span></div>
        <div class="stat"><b>${bms.filter((b) => b.notify).length}<small style="font-size:12px;color:var(--text-3)">/${lim.notify}</small></b><span>변동 알림</span></div>
      </div>
      <p class="hint">모든 데이터는 이 기기의 브라우저에만 저장됩니다.</p>
      <button class="btn danger" data-a="reset" style="align-self:flex-start">${I.trash}이 기기의 모든 데이터 삭제</button>`);
  };
  draw();
  sh.el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'nick') {
      const v = prompt('닉네임 입력 (최대 12자)', S.getProfile().nickname || '');
      if (v !== null) {
        S.setProfile({ ...S.getProfile(), nickname: v.trim().slice(0, 12) });
        draw();
      }
    }
    if (a === 'reset' && confirmDialog('북마크, 폴더, 히스토리, 알림 기록이 모두 삭제됩니다. 계속하시겠습니까?')) {
      S.resetAll();
      applyTheme();
      draw();
      updateBell();
      toast('모든 데이터를 삭제했습니다.');
    }
  });
}

/* =====================================================================
   보관함 페이지 (북마크 · 폴더 · 최근 검색/조회)
   ===================================================================== */
const bmEntity = (b) => ({ ...(b.item || {}), ...(b.snap || {}), elevatorNo: b.no });

function bmCard(b) {
  const e = bmEntity(b);
  const hasFolders = S.getFolders().length > 0;
  return `<article class="rec card" data-open-no="${esc(b.no)}" role="button" tabindex="0">
    <div class="rec-top">
      <div style="min-width:0">
        <div class="rec-name">${esc(e.buldNm || '건물명 미기재')}</div>
        <div class="rec-sub" style="display:flex;align-items:center;gap:7px;flex-wrap:wrap"><span class="badge">${esc(unitName(e))}</span><span>${esc(fmtNo(b.no))}</span></div>
      </div>
      <div class="rec-acts">
        <button class="mini-btn ${b.notify ? 'on' : ''}" data-notify="${esc(b.no)}" aria-label="변동 알림">${b.notify ? I.bell : I.bellOff}</button>
        ${hasFolders ? `<button class="mini-btn" data-move="${esc(b.no)}" aria-label="폴더 이동">${I.move}</button>` : ''}
        <button class="mini-btn" data-unbm="${esc(b.no)}" aria-label="북마크 삭제">${I.trash}</button>
      </div>
    </div>
    <div class="rec-line"></div>
    <div class="rec-body">
      <div class="orbs">${orbsFor(e)}</div>
      <div class="rec-note">
        <span class="mf ${mfrClass(e.manufacturerName)}">${esc(e.manufacturerName || '제조사 미기재')}</span>
        <span class="md">${esc(e.elvtrModel || '모델명 미기재')}</span>
        <span class="status ${statusClass(e.elvtrStts)}">${esc(e.elvtrStts || '정보없음')}</span>
      </div>
    </div>
  </article>`;
}

function folderBlock(f) {
  const id = f ? f.id : '__none';
  const items = S.getBookmarks().filter((b) => (b.folderId || null) === (f ? f.id : null));
  if (!f && !items.length) return '';
  const allOn = items.length && items.every((b) => b.notify);
  return `<section class="folder-sec">
    <div class="folder-title"><span style="display:grid;color:var(--accent)">${f ? I.folder : I.bookmark}</span>
      <span class="grow">${esc(f ? f.name : '폴더 없음')} <small>${items.length}</small></span>
      ${items.length ? `<button class="mini-btn ${allOn ? 'on' : ''}" data-fnotify="${id}" aria-label="폴더 전체 변동 알림">${allOn ? I.bell : I.bellOff}</button>` : ''}
      ${f ? `<button class="mini-btn" data-frename="${id}" aria-label="폴더 이름 변경">${I.edit}</button><button class="mini-btn" data-fdel="${id}" aria-label="폴더 삭제">${I.trash}</button>` : ''}
    </div>
    ${items.length ? items.map(bmCard).join('') : '<p class="hint">이 폴더는 비어 있어요. 북마크를 이동해 보세요.</p>'}
  </section>`;
}

function renderSaved() {
  const bms = S.getBookmarks();
  const folders = S.getFolders();
  const lim = S.limits();
  const sh = S.getSearchHistory();
  const vh = S.getViewHistory();
  const tabName = { num: '번호', name: '건물명', addr: '주소', map: '지도' };
  main.innerHTML = `${headHtml()}
    <p class="hint">북마크 ${bms.length}/${lim.bookmarks}개 · 폴더 ${folders.length}/${lim.folders}개 · 변동 알림 ${bms.filter((b) => b.notify).length}/${lim.notify}개</p>
    ${folders.map(folderBlock).join('')}${folderBlock(null)}
    ${!bms.length && !folders.length ? `<div class="empty card">${I.star}<div>아직 북마크가 없어요.<br/>승강기 카드의 북마크 버튼을 눌러 보관해 보세요.</div></div>` : ''}
    <div class="sub-hd"><h3>최근 검색</h3>${sh.length ? `<button class="btn sm danger" data-a="clearsh">삭제</button>` : ''}</div>
    ${sh.length ? `<div class="list hist-list">${sh.slice(0, 12).map((h, i) => `<button class="li card" data-sh="${i}"><span class="ic">${I.search}</span><span class="grow"><b>${esc(h.label)}</b><small>${tabName[h.tab] || ''} 검색 · ${fmtDateTime(h.at)}</small></span></button>`).join('')}</div>` : '<p class="hint">검색 기록이 없어요.</p>'}
    <div class="sub-hd"><h3>최근 조회</h3>${vh.length ? `<button class="btn sm danger" data-a="clearvh">삭제</button>` : ''}</div>
    ${vh.length ? `<div class="list hist-list">${vh.slice(0, 12).map((h) => `<button class="li card" data-vh="${esc(h.no)}"><span class="ic">${I.clock}</span><span class="grow"><b>${esc(h.buldNm || '건물명 미기재')} · ${esc(unitName({ elvtrAsignNo: h.asign, installationPlace: h.place }))}</b><small>${esc(fmtNo(h.no))} · ${fmtDateTime(h.at)}</small></span></button>`).join('')}</div>` : '<p class="hint">조회 기록이 없어요.</p>'}`;
}

/* =====================================================================
   설정 페이지
   ===================================================================== */
function renderSettings() {
  const st = S.getSettings();
  const p = S.getProfile();
  const name = p.nickname || 'Elmotion 사용자';
  const themes = [['light', '라이트', 'l'], ['dark', '다크', 'd'], ['system', '시스템', 's']];
  main.innerHTML = `${headHtml()}
    <section class="set-card card"><h3>테마 선택</h3>
      <div class="theme-pick">${themes
        .map(([k, l, c]) => `<button class="theme-opt ${st.theme === k ? 'on' : ''}" data-theme="${k}"><span class="theme-prev ${c}">${k === 'system' ? '<i class="sys"></i>' : '<i></i><i></i><i></i>'}</span>${l}</button>`)
        .join('')}</div>
    </section>
    <section class="set-card card">
      <div class="set-row"><div style="display:flex;gap:14px;align-items:center;min-width:0"><div class="avatar">${esc(name.slice(0, 1))}</div>
        <div class="tx"><b style="font-size:18px">${esc(name)}</b><span class="hint" style="padding:0">북마크 ${S.getBookmarks().length}개 · 폴더 ${S.getFolders().length}개</span></div></div>
        <button class="btn" data-a="profile">프로필</button></div>
    </section>
    <section class="set-card card"><h3>변동 알림</h3>
      <div class="set-row"><div class="tx"><b>기기 알림</b><span>알림을 켠 북마크가 바뀌면 기기 알림도 보내요.</span></div><button class="toggle ${st.deviceNotify ? 'on' : ''}" data-a="device" aria-label="기기 알림"></button></div>
      <div class="set-row"><div class="tx"><b>지금 변동 확인</b><span>${S.getMeta('lastCheck') ? `마지막 확인 ${fmtDateTime(S.getMeta('lastCheck'))}` : '앱을 열 때 6시간마다 자동으로 확인해요.'}</span></div><button class="btn" data-a="check">${I.refresh}확인</button></div>
    </section>
    <section class="set-card card"><h3>표시</h3>
      <div class="set-row"><div class="tx"><b>북마크 표시</b><span>지도·목록에서 북마크한 승강기에 표시를 달아요.</span></div><button class="toggle ${st.showBookmarkMarks ? 'on' : ''}" data-tg="showBookmarkMarks" aria-label="북마크 표시"></button></div>
      <div class="set-row"><div class="tx"><b>지도</b><span>${mapProvider === 'kakao' ? '카카오맵' : 'OpenStreetMap (카카오맵 키 미설정)'}</span></div></div>
    </section>
    <section class="set-card card">
      <button class="link-row" data-a="onboard">사용법 다시 보기 ${I.chevR}</button>
      <button class="link-row" data-a="terms">약관 및 데이터 안내 ${I.chevR}</button>
    </section>
    <button class="btn danger" data-a="reset" style="align-self:center">${I.trash}이 기기의 모든 데이터 삭제</button>
    <div class="footer">Elmotion Find 1.1.0<br/>© 2026 Elmotion. All rights reserved.</div>`;
}

function openTerms() {
  openSheet({
    title: '약관 및 데이터 안내',
    small: true,
    body: `<p class="hint" style="font-size:14px;color:var(--text-2)">승강기 정보는 한국승강기안전공단이 공공데이터포털로 제공하는 자료를 그대로 보여 드려요. 정부 기관의 공식 서비스가 아니며, 안전 점검이나 검사 결과를 대신하지 않아요.<br/><br/>북마크·폴더·기록·알림은 이 기기의 브라우저 저장소에만 보관되고 서버로 전송되지 않아요. 브라우저 데이터를 지우면 함께 사라져요.</p>`,
    footer: `<button class="btn-primary" data-close>확인</button>`,
  });
}

/* =====================================================================
   화면 공통 클릭 처리 (헤더 · 보관함 · 설정)
   ===================================================================== */
async function mainClick(e) {
  const t = (sel) => e.target.closest(sel);
  let el;
  if ((el = t('[data-sub]'))) {
    if (el.dataset.sub !== state.tab) go('search', el.dataset.sub);
    return;
  }
  if ((el = t('[data-head]'))) {
    const h = el.dataset.head;
    if (h === 'bell') return openNotifications();
    if (h === 'help') return openOnboarding();
    if (h === 'newfolder') {
      const name = prompt('새 폴더명');
      if (name?.trim()) {
        try {
          S.addFolder(name);
        } catch (err) {
          alert(err.message);
        }
        render();
      }
      return;
    }
    if (h === 'clearbm') {
      if (confirmDialog('모든 북마크와 폴더를 삭제하시겠습니까?')) {
        S.clearBookmarks();
        render();
      }
      return;
    }
  }
  if (state.page === 'settings') {
    if ((el = t('[data-theme]'))) {
      S.setSettings({ theme: el.dataset.theme });
      applyTheme();
      return render();
    }
    if ((el = t('[data-tg]'))) {
      const k = el.dataset.tg;
      S.setSettings({ [k]: !S.getSettings()[k] });
      return render();
    }
    if ((el = t('[data-a]'))) {
      const a = el.dataset.a;
      if (a === 'profile') return openProfile();
      if (a === 'terms') return openTerms();
      if (a === 'onboard') return openOnboarding();
      if (a === 'device') {
        const on = !S.getSettings().deviceNotify;
        if (on) {
          if (!('Notification' in window)) return alert('현재 브라우저/기기에서는 알림을 지원하지 않습니다. (iOS는 홈 화면에 추가 후 이용 가능)');
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') return alert('알림 권한이 허용되지 않았습니다. 브라우저 또는 기기 설정에서 알림 권한을 허용해 주세요.');
          new Notification('Elmotion Find', { body: '기기 알림이 활성화되었습니다!', icon: '/icon-192.png' });
        }
        S.setSettings({ deviceNotify: on });
        return render();
      }
      if (a === 'check') {
        el.disabled = true;
        await checkUpdates({ manual: true });
        return render();
      }
      if (a === 'reset' && confirmDialog('북마크, 폴더, 히스토리, 알림 기록이 모두 삭제됩니다. 계속하시겠습니까?')) {
        S.resetAll();
        applyTheme();
        updateBell();
        toast('모든 데이터를 삭제했습니다.');
        render();
      }
    }
    return;
  }
  if (state.page !== 'saved') return;
  if ((el = t('[data-notify]'))) {
    e.stopPropagation();
    const b = S.getBookmarks().find((x) => x.no === el.dataset.notify);
    try {
      S.setNotify(b.no, !b.notify);
    } catch (err) {
      alert(err.message);
    }
    return render();
  }
  if ((el = t('[data-fnotify]'))) {
    const id = el.dataset.fnotify === '__none' ? null : el.dataset.fnotify;
    const items = S.getBookmarks().filter((b) => (b.folderId || null) === id);
    const turnOn = !items.every((b) => b.notify);
    try {
      for (const b of items) if (b.notify !== turnOn) S.setNotify(b.no, turnOn);
    } catch (err) {
      alert(err.message);
    }
    return render();
  }
  if ((el = t('[data-move]'))) {
    e.stopPropagation();
    const no = el.dataset.move;
    const pick = openSheet({
      title: '폴더 이동',
      small: true,
      body: `<div class="list"><button class="li" data-f=""><span class="ic">${I.bookmark}</span><span class="grow"><b>폴더 없음</b></span></button>${S.getFolders()
        .map((f) => `<button class="li" data-f="${f.id}"><span class="ic">${I.folder}</span><span class="grow"><b>${esc(f.name)}</b></span></button>`)
        .join('')}</div>`,
    });
    pick.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-f]');
      if (!b) return;
      S.updateBookmark(no, { folderId: b.dataset.f || null });
      pick.close();
      render();
    });
    return;
  }
  if ((el = t('[data-unbm]'))) {
    e.stopPropagation();
    S.removeBookmark(el.dataset.unbm);
    return render();
  }
  if ((el = t('[data-frename]'))) {
    const f = S.getFolders().find((x) => x.id === el.dataset.frename);
    const name = prompt('폴더 이름', f.name);
    if (name?.trim()) S.renameFolder(f.id, name.trim());
    return render();
  }
  if ((el = t('[data-fdel]'))) {
    if (confirmDialog('폴더를 삭제할까요? (북마크는 "폴더 없음"으로 이동합니다)')) S.deleteFolder(el.dataset.fdel);
    return render();
  }
  if ((el = t('[data-sh]'))) return rerunHistory(S.getSearchHistory()[Number(el.dataset.sh)]);
  if ((el = t('[data-vh]'))) return openElevator(el.dataset.vh);
  if ((el = t('[data-open-no]'))) return openElevator(el.dataset.openNo);
  if ((el = t('[data-a]'))) {
    const a = el.dataset.a;
    if (a === 'clearsh' && confirmDialog('전체 검색 히스토리를 삭제하시겠습니까?')) S.clearSearchHistory();
    if (a === 'clearvh' && confirmDialog('전체 조회 히스토리를 삭제하시겠습니까?')) S.clearViewHistory();
    render();
  }
}

/* =====================================================================
   튜토리얼 (온보딩)
   ===================================================================== */
const ONB = [
  { chip: 'search', art: 'img', h: '찾으세요.', p: '건물명·주소·승강기 번호로 전국의 승강기를 검색해요.' },
  { chip: 'search', art: 'orbs', h: '카드로 보세요.', p: '속도·하중·층수는 유리 구슬로, 제조사와 모델, 운행 상태까지 한눈에 보여줘요.' },
  { chip: 'map', art: 'pills', h: '지도에서 확인해요.', p: '건물마다 설치된 모델을 알약으로 보여줘요. 누르면 그 모델만 모아 볼 수 있어요.' },
  { chip: 'saved', art: 'bm', h: '보관하고 알아요.', p: '관심 승강기를 폴더로 정리하고, 교체나 검사 결과가 바뀌면 알림 내역에 알려드려요.' },
  { chip: 'settings', art: 'theme', h: '내 취향대로.', p: '라이트·다크·시스템 테마를 고르세요. 모든 기록은 이 기기에만 저장돼요.' },
];
function onbArt(a) {
  if (a === 'img') return '<img src="/icon-512.png" alt="" />';
  if (a === 'orbs') return `<div class="orbs">${orbHtml('speed', 105, 'm/min', 35)}${orbHtml('load', 1150, 'kg', 58)}${orbHtml('floor', 12, '개 층', 30)}</div>`;
  if (a === 'pills') return '<div class="pills"><span class="mp mp-hd">GTLX-GH-1(M) <b>2</b></span><span class="mp mp-tk">CV60 <b>1</b></span><span class="mp mp-otis">DI1 <b>2</b></span></div>';
  if (a === 'bm') return `<span class="orb speed lg" style="--fill:72%;width:104px;height:104px"><i class="liq"></i><span class="v">${I.star.replace('<svg', '<svg style="width:44px;height:44px;color:#fff"')}</span></span>`;
  return '<div class="theme-pick" style="width:86%;gap:8px"><span class="theme-prev l"><i></i><i></i><i></i></span><span class="theme-prev d"><i></i><i></i><i></i></span></div>';
}
function openOnboarding() {
  if (document.querySelector('.onb')) return;
  let i = 0;
  const el = document.createElement('div');
  el.className = 'onb';
  const chips = [['search', '검색'], ['map', '지도'], ['saved', '보관함'], ['settings', '설정']];
  const done = () => {
    el.remove();
    S.setSettings({ onboarded: true });
  };
  const draw = () => {
    const sl = ONB[i];
    const label = chips.find((c) => c[0] === sl.chip)[1];
    el.innerHTML = `
      <div class="onb-top"><div class="chip-tabs">${chips.map(([k, l]) => `<span class="ct ${sl.chip === k ? 'on' : ''}">${l}</span>`).join('')}</div><button class="skip" data-onb="skip">건너뛰기</button></div>
      <div class="onb-main"><div class="onb-art">${onbArt(sl.art)}</div><div class="onb-step">${label} · ${i + 1}/${ONB.length}</div><h2>${sl.h}</h2><p>${sl.p}</p></div>
      <div class="onb-dots">${ONB.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="btn-primary" data-onb="next">${i === ONB.length - 1 ? '시작하기' : '다음'}</button>`;
  };
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-onb]')?.dataset.onb;
    if (a === 'skip') done();
    if (a === 'next') {
      if (i < ONB.length - 1) {
        i++;
        draw();
      } else done();
    }
  });
  draw();
  document.body.appendChild(el);
}

function rerunHistory(h) {
  if (!h) return;
  if (h.tab === 'map') {
    go('map');
    mapSearch(h.form.q);
    return;
  }
  state.tabs[h.tab].form = { ...h.form };
  go('search', h.tab);
  runSearch({ fromHistory: true });
}

/* =====================================================================
   테마 · 레벨업 · 초기화
   ===================================================================== */
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = S.getSettings().theme;
  const dark = t === 'dark' || (t === 'system' && mq.matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#090d18' : '#eef1f8');
}
mq.addEventListener?.('change', applyTheme);

main.addEventListener('click', mainClick);
document.getElementById('dock').addEventListener('click', (e) => {
  const b = e.target.closest('[data-page]');
  if (!b) return;
  if (b.dataset.page === state.page) return window.scrollTo({ top: 0, behavior: 'smooth' });
  go(b.dataset.page);
});

function init() {
  const h = location.hash.slice(1);
  if (['num', 'name', 'addr'].includes(h)) {
    state.sub = h;
    state.tab = h;
  } else if (['map', 'saved', 'settings'].includes(h)) {
    state.page = h;
    state.tab = h === 'map' ? 'map' : state.sub;
  }
  try {
    history.replaceState(histState(), '', hashOf());
  } catch {}
  applyTheme();
  render();
  updateBell();
  if (!S.getSettings().onboarded) openOnboarding();
  const last = S.getMeta('lastCheck', 0);
  if (Date.now() - last > 6 * 3600 * 1000) setTimeout(() => checkUpdates(), 1500);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
}
init();
