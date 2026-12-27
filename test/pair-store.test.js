const test = require('node:test');
const assert = require('node:assert/strict');
const PairStore = require('../js/pair-store.js');
const Pair = require('../js/pair.js');

function memory() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    dump: () => Object.fromEntries(m)
  };
}

function make(storage, plus) {
  return PairStore.create(storage, {
    namespace: 'limit',
    freeLimit: 3,
    hasSelf: () => true,
    hasPlus: () => !!plus(),
    now: new Date('2026-12-12T08:00:00'),
    validate: person => Pair.validateBirth(person, new Date('2026-12-12T08:00:00'))
  });
}

function person(date, nickname) {
  return { nickname, birthDate: date, birthTime: '08:30', gender: '女', unknownTime: false };
}

test('免費含本人最多 3 位，第 4 位被拒絕', () => {
  const storage = memory();
  let plus = false;
  const store = make(storage, () => plus);
  assert.equal(store.counterLabel(), '1 / 3');
  assert.equal(store.getLateZi(), 'same-day');
  assert.equal(store.add(person('1991-02-02', '一')).ok, true);
  assert.equal(store.add(person('1992-03-03', '二')).ok, true);
  assert.equal(store.counterLabel(), '3 / 3');
  const third = store.add(person('1993-04-04', '三'));
  assert.equal(third.ok, false);
  assert.equal(third.code, 'limit');
  assert.equal(store.list().length, 2);

  store.remove(store.list()[0].id);
  assert.equal(store.add(person('1993-04-04', '三')).ok, true);
  assert.equal(store.list().length, 2);

  plus = true;
  assert.equal(store.add(person('1994-05-05', '四')).ok, true);
  assert.equal(store.add(person('1995-06-06', '五')).ok, true);
  assert.match(store.counterLabel(), /5 \/ 100/);
});

test('晚子時設定存在本機，預設為當天', () => {
  const storage = memory();
  const store = make(storage, () => false);
  assert.equal(store.getLateZi(), 'same-day');
  assert.equal(store.setLateZi('next-day'), 'next-day');
  const again = PairStore.create(storage, {
    namespace: 'limit',
    freeLimit: 3,
    hasSelf: () => true,
    hasPlus: () => false,
    defaultMode: 'same-day'
  });
  assert.equal(again.getLateZi(), 'next-day');
  again.clearAllPairData();
  assert.equal(again.getLateZi(), 'same-day');
});

test('刪除後本機不再留生辰、暱稱、紀錄', () => {
  const storage = memory();
  const store = make(storage, () => false);
  const added = store.add(person('1992-03-03', '小美'));
  store.addHistory({ personId: added.person.id, gradeLevel: '平順', missingTime: false });
  assert.match(JSON.stringify(storage.dump()), /1992-03-03/);
  assert.match(JSON.stringify(storage.dump()), /小美/);
  store.clearAllPairData();
  const raw = JSON.stringify(storage.dump());
  assert.equal(raw.includes('1992-03-03'), false);
  assert.equal(raw.includes('小美'), false);
  assert.equal(raw.includes('平順'), false);
  assert.deepEqual(store.list(), []);
  assert.deepEqual(store.history(), []);
});

test('合盤紀錄不存原始生辰', () => {
  const storage = memory();
  const store = make(storage, () => false);
  const added = store.add(person('1988-08-08', '阿北'));
  store.addHistory({ personId: added.person.id, gradeLevel: '需磨合', missingTime: true, birthDate: '1988-08-08' });
  const hist = JSON.stringify(store.history());
  assert.equal(hist.includes('1988-08-08'), false);
  assert.match(hist, /需磨合/);
});

test('超出範圍與未來日期使用固定句子，不回顯輸入', () => {
  const now = new Date('2026-12-12T08:00:00');
  const old = Pair.validateBirth({ birthDate: '1899-12-31', birthTime: '08:00', gender: '男' }, now);
  assert.equal(old.ok, false);
  assert.equal(old.message, '日期超出可計算範圍');
  assert.equal(old.message.includes('1899'), false);
  const future = Pair.validateBirth({ birthDate: '2026-12-13', birthTime: '08:00', gender: '男' }, now);
  assert.equal(future.message, '不接受未來日期');
  assert.equal(future.message.includes('2026-12-13'), false);
  const bad = Pair.validateBirth({ birthDate: '2020-02-31', birthTime: '08:00', gender: '男' }, now);
  assert.equal(bad.message, '日期無法使用');
});

test('免費兩種計數算法、降低上限不刪資料與 UI 文字', () => {
  [true,false].forEach(countsSelf=>{
    const m=new Map();const mem={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
    const opt={hasSelf:()=>true,hasPlus:()=>false,freeLimit:{value:3,countsSelf},validate:()=>({ok:true})};
    const s=PairStore.create(mem,opt);const max=countsSelf?2:3;
    for(let i=0;i<max;i++) assert.equal(s.add({birthDate:'1980-01-01'}).ok,true);
    assert.equal(s.add({birthDate:'1980-01-01'}).code,'limit');
    const lower=PairStore.create(mem,{...opt,freeLimit:{value:1,countsSelf}});
    assert.equal(lower.list().length,max);assert.equal(lower.canAdd().code,'limit');
    assert.equal(PairStore.create(mem,{...opt,hasPlus:()=>true}).canAdd().ok,true);
    assert.equal(PairStore.create(mem,{...opt,hasSelf:()=>false}).canAdd().code,'need-self');
  });
  assert.equal(PairStore.limitLabel({value:3,countsSelf:true}),'免費最多 3 位（含本人）');
  assert.equal(PairStore.limitLabel({value:3,countsSelf:false}),'免費最多保存 3 位對方');
  const cfg=require('../js/iap-config.js');assert.equal(cfg.freeLimit.countsSelf,true);assert.equal(cfg.freePersonLimit,cfg.freeLimit.value);
});
