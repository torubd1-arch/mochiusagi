/* クラブ距離表のデータ処理（画面には触れない。tests/ でテストする）
   データの形：
   { version: 2, currentId: 'セットのid',
     sets: [ { id, name, clubs: [ { name, carry, total } ] } ] }
   carry / total は数値または null（未入力）。 */
(function (root) {
  'use strict';

  var VERSION = 2;
  var MAX_SETS = 20;
  var MAX_NAME = 20;

  /* 初期クラブと初期データ（v1 から引き継いだ値） */
  var DEFAULT_CLUBS = [
    { name: 'DR', carry: null, total: null },
    { name: '5W', carry: null, total: 130 },
    { name: '5U', carry: null, total: 118 },
    { name: '6U', carry: null, total: null },
    { name: '6I', carry: null, total: null },
    { name: '7I', carry: null, total: null },
    { name: '8I', carry: null, total: null },
    { name: '9I', carry: null, total: 80 },
    { name: 'PW', carry: 80, total: 90 },
    { name: 'AW', carry: 63, total: 75 },
    { name: 'SW', carry: null, total: null }
  ];

  function toNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return isFinite(n) && n >= 0 ? n : null;
  }

  function normalizeClub(c) {
    c = c || {};
    return {
      name: typeof c.name === 'string' ? c.name : '',
      carry: toNum(c.carry),
      total: toNum(c.total)
    };
  }

  function newId(sets) {
    var used = {};
    (sets || []).forEach(function (s) { used[s.id] = true; });
    var id;
    do {
      id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    } while (used[id]);
    return id;
  }

  function cleanName(name) {
    return String(name == null ? '' : name).trim().slice(0, MAX_NAME);
  }

  /* 同じ名前があれば「名前 (2)」のように番号を付ける */
  function uniqueName(sets, base, exceptId) {
    base = cleanName(base) || 'セット';
    var names = {};
    sets.forEach(function (s) { if (s.id !== exceptId) names[s.name] = true; });
    if (!names[base]) return base;
    for (var i = 2; ; i++) {
      var cand = base + ' (' + i + ')';
      if (!names[cand]) return cand;
    }
  }

  function makeSet(sets, name, clubs) {
    return { id: newId(sets), name: uniqueName(sets, name), clubs: (clubs || []).map(normalizeClub) };
  }

  function defaultState() {
    var s = makeSet([], 'マイセット', DEFAULT_CLUBS);
    return { version: VERSION, currentId: s.id, sets: [s] };
  }

  /* 保存データ（v2 オブジェクト）を検証して整える。使えなければ null */
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sets)) return null;
    var sets = [];
    raw.sets.slice(0, MAX_SETS).forEach(function (s) {
      if (!s || typeof s !== 'object' || !Array.isArray(s.clubs)) return;
      var id = typeof s.id === 'string' && s.id && !sets.some(function (x) { return x.id === s.id; })
        ? s.id : newId(sets);
      sets.push({ id: id, name: uniqueName(sets, s.name), clubs: s.clubs.map(normalizeClub) });
    });
    if (!sets.length) return null;
    var cur = sets.some(function (s) { return s.id === raw.currentId; }) ? raw.currentId : sets[0].id;
    return { version: VERSION, currentId: cur, sets: sets };
  }

  /* 起動時の読み込み。v2 があれば v2、無ければ v1（クラブの配列）を1セット目に移す */
  function loadState(v2Text, v1Text) {
    try {
      if (v2Text) {
        var st = normalizeState(JSON.parse(v2Text));
        if (st) return st;
      }
    } catch (e) { /* 壊れていれば次へ */ }
    try {
      if (v1Text) {
        var arr = JSON.parse(v1Text);
        if (Array.isArray(arr)) {
          var s = makeSet([], 'マイセット', arr);
          return { version: VERSION, currentId: s.id, sets: [s] };
        }
      }
    } catch (e) { /* 壊れていれば初期値 */ }
    return defaultState();
  }

  function currentSet(state) {
    for (var i = 0; i < state.sets.length; i++) {
      if (state.sets[i].id === state.currentId) return state.sets[i];
    }
    return state.sets[0];
  }

  function canAddSet(state) { return state.sets.length < MAX_SETS; }

  /* 新しいセット。copyFrom のクラブ構成を写す（withDistances が true なら距離も写す）。
     copyFrom が無ければ初期のクラブ構成（距離は空） */
  function addSet(state, name, copyFrom, withDistances) {
    if (!canAddSet(state)) return null;
    var clubs = (copyFrom ? copyFrom.clubs : DEFAULT_CLUBS).map(function (c) {
      return withDistances ? c : { name: c.name, carry: null, total: null };
    });
    var s = makeSet(state.sets, name, clubs);
    state.sets.push(s);
    state.currentId = s.id;
    return s;
  }

  function renameSet(state, id, name) {
    var s = state.sets.filter(function (x) { return x.id === id; })[0];
    if (!s) return false;
    var n = cleanName(name);
    if (!n) return false;
    s.name = uniqueName(state.sets, n, id);
    return true;
  }

  /* 最後の1セットは消さない */
  function removeSet(state, id) {
    if (state.sets.length <= 1) return false;
    var i = state.sets.findIndex(function (x) { return x.id === id; });
    if (i < 0) return false;
    state.sets.splice(i, 1);
    if (state.currentId === id) state.currentId = state.sets[Math.min(i, state.sets.length - 1)].id;
    return true;
  }

  function moveSet(state, id, dir) {
    var i = state.sets.findIndex(function (x) { return x.id === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.sets.length) return false;
    var t = state.sets[i]; state.sets[i] = state.sets[j]; state.sets[j] = t;
    return true;
  }

  /* バックアップの読み込み。v2 の形と、v1（クラブの配列）の両方を受け付ける */
  function parseBackup(text) {
    var raw;
    try { raw = JSON.parse(text); } catch (e) { return null; }
    if (Array.isArray(raw)) return loadState(null, text);
    if (raw && raw.app === 'clubdistance') raw = raw.data;
    return normalizeState(raw);
  }

  function backupText(state) {
    return JSON.stringify({ app: 'clubdistance', exportedAt: new Date().toISOString(), data: state }, null, 2);
  }

  var api = {
    VERSION: VERSION, MAX_SETS: MAX_SETS, MAX_NAME: MAX_NAME, DEFAULT_CLUBS: DEFAULT_CLUBS,
    toNum: toNum, normalizeClub: normalizeClub, uniqueName: uniqueName, defaultState: defaultState,
    normalizeState: normalizeState, loadState: loadState, currentSet: currentSet, canAddSet: canAddSet,
    addSet: addSet, renameSet: renameSet, removeSet: removeSet, moveSet: moveSet,
    parseBackup: parseBackup, backupText: backupText
  };
  root.ClubLogic = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
