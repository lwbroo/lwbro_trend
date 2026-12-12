const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

function memory() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    dump: () => Object.fromEntries(m)
  };
}

test('對方生辰不進匯出 JSON，清除全部資料時會一起刪掉', () => {
  global.localStorage = memory();
  const Store = require('../js/store.js');
  const PairStore = require('../js/pair-store.js');
  Store.saveProfile({ name: '我', birthDate: '1990-01-01', birthTime: '08:00', gender: '男' });
  const store = PairStore.create(global.localStorage, {
    hasSelf: () => true,
    hasPlus: () => false,
    freeLimit: 3,
    now: new Date('2026-12-12T00:00:00'),
    validate: () => ({ ok: true })
  });
  store.add({ nickname: '對方', birthDate: '1992-02-02', birthTime: '09:00', gender: '女' });
  const exported = Store.exportJSON();
  assert.match(exported, /1990-01-01/);
  assert.equal(exported.includes('1992-02-02'), false);
  assert.equal(exported.includes('對方'), false);

  Store.clearAll();
  assert.equal(Store.getProfile(), null);
  assert.equal(store.list().length, 0);
  assert.equal(JSON.stringify(global.localStorage.dump()).includes('1992-02-02'), false);
});

test('雲端同步組裝的內容沒有合盤鍵，合盤模組不發 fetch', () => {
  const sync = fs.readFileSync(path.join(__dirname, '../js/sync.js'), 'utf8');
  const payload = sync.slice(sync.indexOf('function payload'), sync.indexOf('async function connect'));
  assert.equal(payload.includes('zwbz.pairs'), false);
  assert.equal(payload.includes('pairs'), false);
  const files = ['pair.js', 'pair-ui.js', 'pair-store.js', 'pair-render.js', 'pair-export.js', 'pair-events.js'];
  files.forEach(name => {
    const src = fs.readFileSync(path.join(__dirname, '../js', name), 'utf8');
    assert.equal(src.includes('fetch('), false, name);
    assert.equal(src.includes('workers.dev'), false, name);
  });
});

test('事件只留白名單屬性', () => {
  const PairEvents = require('../js/pair-events.js');
  const mem = memory();
  const events = PairEvents.create(mem, { namespace: 'evt' });
  events.track('pair_preview_shown', {
    grade: '平順',
    missingTime: false,
    birthDate: '1990-07-11',
    nickname: '不能出現'
  });
  const raw = mem.getItem(events.key);
  assert.match(raw, /平順/);
  assert.equal(raw.includes('1990-07-11'), false);
  assert.equal(raw.includes('不能出現'), false);
  assert.equal(events.track('not_a_real_event', { birthDate: '1990-01-01' }), null);
});
