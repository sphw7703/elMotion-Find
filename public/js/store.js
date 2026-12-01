// 로컬 저장소 (북마크 · 폴더 · 히스토리 · 알림 · 프로필 · 설정 · 레벨)
import { todayStr } from './util.js';

const KEY = 'elmotionfind.';
const listeners = new Set();

function read(name, fallback) {
  try {
    const v = localStorage.getItem(KEY + name);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
function write(name, value) {
  try {
    localStorage.setItem(KEY + name, JSON.stringify(value));
  } catch {}
  listeners.forEach((fn) => fn(name));
}
export const onChange = (fn) => listeners.add(fn);

/* ---------- 레벨 ---------- */
export const LEVELS = [
  { lv: 1, name: '새내기', days: 0, bookmarks: 10, folders: 2, notify: 3 },
  { lv: 2, name: '탐험가', days: 3, bookmarks: 20, folders: 4, notify: 5 },
  { lv: 3, name: '단골', days: 14, bookmarks: 40, folders: 6, notify: 10 },
  { lv: 4, name: '전문가', days: 30, bookmarks: 80, folders: 10, notify: 20 },
  { lv: 5, name: '고공행진', days: 90, bookmarks: 150, folders: 20, notify: 40 },
];

export function getProfile() {
  return read('profile', { nickname: '', attendance: [], level: 1, createdAt: Date.now() });
}
export function setProfile(p) {
  write('profile', p);
}
export function levelOf(days) {
  let cur = LEVELS[0];
  for (const l of LEVELS) if (days >= l.days) cur = l;
  return cur;
}
export function currentLevel() {
  return levelOf(getProfile().attendance.length);
}
export const limits = () => currentLevel();

// 하루 한 번 출석 기록 → 레벨 변화 반환
export function syncAttendance() {
  const p = getProfile();
  const today = todayStr();
  if (p.attendance.includes(today)) return null;
  const before = levelOf(p.attendance.length).lv;
  p.attendance = [...p.attendance, today].slice(-400);
  const after = levelOf(p.attendance.length).lv;
  p.level = after;
  setProfile(p);
  return after > before ? { from: before, to: after } : null;
}

/* ---------- 설정 ---------- */
export function getSettings() {
  return { theme: 'system', showBookmarkMarks: true, noticeClosed: false, ...read('settings', {}) };
}
export function setSettings(patch) {
  write('settings', { ...getSettings(), ...patch });
}

/* ---------- 북마크 · 폴더 ---------- */
export class LimitError extends Error {}

const SNAP_FIELDS = ['installationDe', 'manufacturerName', 'elvtrModel', 'elvtrStts', 'lastResultNm', 'ratedSpeed', 'liveLoad', 'shuttleSection'];
export const snapshot = (e) => Object.fromEntries(SNAP_FIELDS.map((k) => [k, e[k] || '']));
export const SNAP_LABEL = {
  installationDe: '설치(교체)일자', manufacturerName: '제조업체', elvtrModel: '모델명', elvtrStts: '운행 상태',
  lastResultNm: '최종 검사결과', ratedSpeed: '정격속도', liveLoad: '적재하중', shuttleSection: '운행구간',
};

export const getFolders = () => read('folders', []);
export const getBookmarks = () => read('bookmarks', []);
export const isBookmarked = (no) => getBookmarks().some((b) => b.no === no);

export function addFolder(name) {
  const folders = getFolders();
  if (folders.length >= limits().folders) throw new LimitError(`현재 레벨에서는 폴더를 최대 ${limits().folders}개까지 만들 수 있습니다.`);
  const f = { id: 'f' + Date.now().toString(36), name: name.trim() };
  write('folders', [...folders, f]);
  return f;
}
export function renameFolder(id, name) {
  write('folders', getFolders().map((f) => (f.id === id ? { ...f, name } : f)));
}
export function deleteFolder(id) {
  write('folders', getFolders().filter((f) => f.id !== id));
  write('bookmarks', getBookmarks().map((b) => (b.folderId === id ? { ...b, folderId: null } : b)));
}

export function addBookmark(e, folderId = null) {
  const list = getBookmarks();
  if (list.some((b) => b.no === e.elevatorNo)) return;
  if (list.length >= limits().bookmarks) throw new LimitError(`현재 레벨에서는 북마크를 최대 ${limits().bookmarks}개까지 등록할 수 있습니다.`);
  const slim = {
    elevatorNo: e.elevatorNo, buldNm: e.buldNm, address1: e.address1, address2: e.address2,
    elvtrAsignNo: e.elvtrAsignNo, installationPlace: e.installationPlace, buldMgtNo1: e.buldMgtNo1, buldMgtNo2: e.buldMgtNo2,
    manufacturerName: e.manufacturerName, elvtrModel: e.elvtrModel, elvtrStts: e.elvtrStts,
  };
  write('bookmarks', [...list, { no: e.elevatorNo, folderId, notify: false, addedAt: Date.now(), item: slim, snap: snapshot(e) }]);
}
export function removeBookmark(no) {
  write('bookmarks', getBookmarks().filter((b) => b.no !== no));
}
export function updateBookmark(no, patch) {
  write('bookmarks', getBookmarks().map((b) => (b.no === no ? { ...b, ...patch } : b)));
}
export function setNotify(no, on) {
  if (on) {
    const n = getBookmarks().filter((b) => b.notify).length;
    if (n >= limits().notify) throw new LimitError(`현재 레벨에서는 변동 알림을 최대 ${limits().notify}개까지 설정할 수 있습니다. (현재 ${n}/${limits().notify}개 활성화)`);
  }
  updateBookmark(no, { notify: on });
}
export function clearBookmarks() {
  write('bookmarks', []);
  write('folders', []);
}

/* ---------- 히스토리 ---------- */
export const getSearchHistory = () => read('searchHistory', []);
export function pushSearch(entry) {
  const list = getSearchHistory().filter((h) => !(h.tab === entry.tab && h.label === entry.label));
  write('searchHistory', [{ ...entry, at: Date.now() }, ...list].slice(0, 50));
}
export const clearSearchHistory = () => write('searchHistory', []);

export const getViewHistory = () => read('viewHistory', []);
export function pushView(e) {
  const list = getViewHistory().filter((h) => h.no !== e.elevatorNo);
  write('viewHistory', [{ no: e.elevatorNo, buldNm: e.buldNm, asign: e.elvtrAsignNo, place: e.installationPlace, at: Date.now() }, ...list].slice(0, 100));
}
export const clearViewHistory = () => write('viewHistory', []);

/* ---------- 알림 ---------- */
export const getNotifications = () => read('notifications', []);
export function pushNotification(n) {
  write('notifications', [{ id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), read: false, at: Date.now(), ...n }, ...getNotifications()].slice(0, 200));
}
export const markAllRead = () => write('notifications', getNotifications().map((n) => ({ ...n, read: true })));
export const markRead = (id) => write('notifications', getNotifications().map((n) => (n.id === id ? { ...n, read: true } : n)));
export const deleteNotification = (id) => write('notifications', getNotifications().filter((n) => n.id !== id));
export const clearNotifications = () => write('notifications', []);

export const getMeta = (k, d) => read('meta.' + k, d);
export const setMeta = (k, v) => write('meta.' + k, v);

/* ---------- 전체 초기화 ---------- */
export function resetAll() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(KEY)).forEach((k) => localStorage.removeItem(k));
  } catch {}
  listeners.forEach((fn) => fn('*'));
}
