// 한국승강기안전공단 ElevatorInformationService 프록시 공통 로직
// Node 서버(server.js)와 Cloudflare Pages Functions(functions/api/[[route]].js)가 함께 사용합니다.
// 인증키는 서버 환경변수(SERVICE_KEY)에서만 읽으며 브라우저로 내려가지 않습니다.

const BASE = 'https://apis.data.go.kr/B553664/ElevatorInformationService';
const MAX_ROWS = 500; // 공공데이터 API가 허용하는 한 페이지 최대 건수
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map();

export class ApiError extends Error {
  constructor(message, status = 502, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.exp) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  cache.set(key, { value, exp: Date.now() + CACHE_TTL });
}

function toStr(v) {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

// 응답 필드를 화면에서 쓰기 쉬운 문자열 형태로 정리
export function normalizeItem(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw || {})) out[k] = toStr(v);
  const clean = (v) => (v === '-' || v === '--' ? '' : v);
  for (const k of ['pauseAblDe', 'pauseAbleResn', 'elvtrResmptDe', 'subcntrCpny']) out[k] = clean(out[k] || '');
  out.address2 = (out.address2 || '').trim();
  return out;
}

function extractItems(body) {
  if (!body || typeof body !== 'object') return [];
  if (body.item) return Array.isArray(body.item) ? body.item : [body.item];
  const items = body.items;
  if (!items || typeof items !== 'object') return [];
  const it = items.item;
  if (!it) return [];
  return Array.isArray(it) ? it : [it];
}

async function callApi(op, params, serviceKey) {
  if (!serviceKey) throw new ApiError('서버에 SERVICE_KEY가 설정되지 않았습니다.', 500, 'NO_KEY');
  const qs = new URLSearchParams({ _type: 'json' });
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
  }
  // 포털에서 받은 키는 이미 URL 인코딩된 형태이므로 그대로 붙입니다.
  const key = serviceKey.includes('%') ? serviceKey : encodeURIComponent(serviceKey);
  const url = `${BASE}/${op}?serviceKey=${key}&${qs.toString()}`;

  const cacheKey = `${op}?${qs.toString()}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(20000),
      });
      const text = await res.text();
      if (!text.trim()) throw new Error('빈 응답');
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new ApiError('공공데이터 API 응답을 해석할 수 없습니다.', 502, 'BAD_RESPONSE');
      }
      const svcErr = data.OpenAPI_ServiceResponse?.cmmMsgHeader;
      if (svcErr) {
        const code = svcErr.returnReasonCode;
        // 22: 요청 한도 초과, 그 외는 재시도해도 같은 결과
        throw new ApiError(svcErr.returnAuthMsg || svcErr.errMsg, code === '22' ? 429 : 502, code);
      }
      const header = data.response?.header;
      if (header && header.resultCode !== '00') {
        throw new ApiError(header.resultMsg || 'API 오류', 502, header.resultCode);
      }
      const body = data.response?.body;
      const result = {
        items: extractItems(body).map(normalizeItem),
        totalCount: Number(body?.totalCount) || 0,
      };
      if (!result.totalCount) result.totalCount = result.items.length;
      cacheSet(cacheKey, result);
      return result;
    } catch (err) {
      lastErr = err;
      if (err instanceof ApiError) throw err;
      await sleep(300 * 2 ** attempt);
    }
  }
  throw new ApiError(`공공데이터 서버 연결이 불안정합니다. (${lastErr?.message || '알 수 없음'})`, 504, 'UPSTREAM');
}

export async function getElevator(no, key) {
  const digits = toStr(no).replace(/\D/g, '');
  if (digits.length !== 7) throw new ApiError('승강기 고유번호 7자리를 입력해 주세요.', 400, 'BAD_PARAM');
  const r = await callApi('getElevatorViewM', { elevator_no: digits }, key);
  return { item: r.items[0] || null };
}

export async function listElevators({ sido, sigungu, name, page = 1, size = 100 }, key) {
  if (!toStr(sido) && !toStr(sigungu) && !toStr(name)) {
    throw new ApiError('시/도, 시군구, 건물명 중 하나 이상을 입력해 주세요.', 400, 'BAD_PARAM');
  }
  const numOfRows = Math.min(Math.max(Number(size) || 100, 1), MAX_ROWS);
  return callApi(
    'getElevatorListM',
    { sido, sigungu, buld_nm: name, pageNo: Math.max(Number(page) || 1, 1), numOfRows },
    key,
  );
}

// 한 건물(건물관리번호 기준)에 설치된 승강기 전체
export async function getBuilding(no, key) {
  const { item } = await getElevator(no, key);
  if (!item) return { building: null, items: [] };
  const all = [];
  for (let page = 1; page <= 5; page++) {
    const r = await listElevators(
      { sigungu: sigunguOf(item.address1), name: item.buldNm, page, size: MAX_ROWS },
      key,
    );
    all.push(...r.items);
    if (all.length >= r.totalCount || r.items.length === 0) break;
  }
  const same = all.filter((e) => e.buldMgtNo1 === item.buldMgtNo1 && e.buldMgtNo2 === item.buldMgtNo2);
  const items = same.length ? same : [item];
  return { building: item, items };
}

function sigunguOf(address) {
  const parts = toStr(address).split(/\s+/);
  const out = [];
  for (const p of parts.slice(1)) {
    if (/(시|군|구)$/.test(p)) out.push(p);
    else break;
  }
  return out.join(' ');
}

export async function handleApi(pathname, searchParams, key) {
  const route = pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const p = Object.fromEntries(searchParams.entries());
  switch (route) {
    case 'elevator':
      return getElevator(p.no, key);
    case 'list':
      return listElevators(p, key);
    case 'building':
      return getBuilding(p.no, key);
    case 'health':
      return { ok: true, keyConfigured: Boolean(key) };
    default:
      throw new ApiError('알 수 없는 API 경로입니다.', 404, 'NOT_FOUND');
  }
}
