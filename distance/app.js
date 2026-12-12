/* ゴルフ クラブ距離表
   - HTML/CSS/Vanilla JS のみ。外部ライブラリ・サーバー不要。
   - データは localStorage に保存する。クラブセットごとに距離表を持てる。
   - データ処理は logic.js（ClubLogic）。 */
(function () {
  'use strict';

  var L = window.ClubLogic;
  var STORAGE_KEY = 'golfClubDistances.v2';
  var OLD_KEY = 'golfClubDistances.v1'; /* 旧版（セット無し）。読み込みにだけ使い、消さない */

  var state;

  /* ===== データ入出力 ===== */

  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function load() {
    state = L.loadState(read(STORAGE_KEY), read(OLD_KEY));
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* 保存できなくても操作は継続 */ }
  }

  function cur() { return L.currentSet(state); }

  function fmt(v) {
    return (v === null || v === undefined) ? '—' : String(v); /* — */
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ===== セットの切り替え（距離表・編集の両方に出す） ===== */

  function renderSetTabs(container, onSwitch) {
    container.innerHTML = '';
    state.sets.forEach(function (s) {
      var b = el('button', 'set-tab', s.name || 'セット');
      b.type = 'button';
      var active = s.id === state.currentId;
      if (active) b.classList.add('active');
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (state.currentId === s.id) return;
        state.currentId = s.id;
        save();
        onSwitch();
      });
      container.appendChild(b);
    });
  }

  /* ===== 距離表の描画 ===== */

  var tableBody = document.getElementById('table-body');
  var tableTabs = document.getElementById('table-sets');

  function renderTable() {
    renderSetTabs(tableTabs, renderTable);
    tableBody.innerHTML = '';
    var clubs = cur().clubs;
    if (!clubs.length) {
      tableBody.appendChild(el('p', 'empty-note', 'クラブがありません。「編集」から追加してください。'));
      return;
    }
    clubs.forEach(function (c) {
      var row = el('div', 'row');
      row.appendChild(el('div', 'cell club', c.name || '—'));

      var carry = el('div', 'cell carry num', fmt(c.carry));
      if (c.carry === null) carry.classList.add('empty');
      var total = el('div', 'cell total num', fmt(c.total));
      if (c.total === null) total.classList.add('empty');

      row.appendChild(carry);
      row.appendChild(total);
      tableBody.appendChild(row);
    });
  }

  /* ===== 編集の描画 ===== */

  var editList = document.getElementById('edit-list');
  var editTabs = document.getElementById('edit-sets');
  var setNameInput = document.getElementById('set-name');

  function renderEdit() {
    renderSetTabs(editTabs, renderEdit);
    setNameInput.value = cur().name;
    document.getElementById('btn-set-del').disabled = state.sets.length <= 1;
    var full = !L.canAddSet(state);
    document.getElementById('btn-set-new').disabled = full;
    document.getElementById('btn-set-copy').disabled = full;
    var idx = state.sets.indexOf(cur());
    document.getElementById('btn-set-left').disabled = idx <= 0;
    document.getElementById('btn-set-right').disabled = idx >= state.sets.length - 1;

    editList.innerHTML = '';
    cur().clubs.forEach(function (c, i) {
      editList.appendChild(buildEditRow(c, i));
    });
  }

  function buildEditRow(c, i) {
    var clubs = cur().clubs;
    var card = el('div', 'edit-card');

    /* 1行目：クラブ名 / 並び替え / 削除 */
    var line1 = el('div', 'edit-line');

    var nameInput = el('input', 'inp-name');
    nameInput.type = 'text';
    nameInput.value = c.name;
    nameInput.placeholder = 'クラブ名';
    nameInput.setAttribute('aria-label', 'クラブ名');
    nameInput.autocapitalize = 'characters';
    nameInput.autocomplete = 'off';
    nameInput.addEventListener('input', function () {
      clubs[i].name = nameInput.value;
      save();
    });

    var up = makeBtn('↑', 'btn-move', '上へ移動', function () { move(i, -1); });
    var down = makeBtn('↓', 'btn-move', '下へ移動', function () { move(i, 1); });
    var del = makeBtn('削除', 'btn-del', null, function () { removeClub(i); });

    line1.appendChild(nameInput);
    line1.appendChild(up);
    line1.appendChild(down);
    line1.appendChild(del);

    /* 2行目：CARRY / TOTAL の数値入力 */
    var line2 = el('div', 'edit-line');
    line2.appendChild(numField('carry', 'CARRY', c.carry, function (v) {
      clubs[i].carry = v; save();
    }));
    line2.appendChild(numField('total', 'TOTAL', c.total, function (v) {
      clubs[i].total = v; save();
    }));

    card.appendChild(line1);
    card.appendChild(line2);
    return card;
  }

  function makeBtn(label, cls, ariaLabel, onClick) {
    var b = el('button', cls, label);
    b.type = 'button';
    if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
    b.addEventListener('click', onClick);
    return b;
  }

  function numField(key, label, value, onChange) {
    var wrap = el('label', 'num-field ' + key);
    wrap.appendChild(el('span', 'num-label', label));

    var inp = el('input');
    inp.type = 'number';
    inp.inputMode = 'numeric';           /* iPhone で数字キーボードを出す */
    inp.setAttribute('pattern', '[0-9]*');
    inp.min = '0';
    inp.step = '1';
    inp.placeholder = '—';
    inp.value = (value === null ? '' : value);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onChange(L.toNum(inp.value));
    });

    wrap.appendChild(inp);
    return wrap;
  }

  /* ===== クラブの編集操作 ===== */

  function move(i, dir) {
    var clubs = cur().clubs;
    var j = i + dir;
    if (j < 0 || j >= clubs.length) return;
    var tmp = clubs[i];
    clubs[i] = clubs[j];
    clubs[j] = tmp;
    save();
    renderEdit();
  }

  function removeClub(i) {
    var clubs = cur().clubs;
    var label = clubs[i].name || 'このクラブ';
    if (!window.confirm(label + ' を削除しますか？')) return;
    clubs.splice(i, 1);
    save();
    renderEdit();
  }

  function addClub() {
    cur().clubs.push({ name: '', carry: null, total: null });
    save();
    renderEdit();
    var inputs = editList.querySelectorAll('.inp-name');
    if (inputs.length) {
      var last = inputs[inputs.length - 1];
      last.focus();
      last.scrollIntoView({ block: 'center' });
    }
  }

  /* ===== セットの操作 ===== */

  function askName(message, initial) {
    var name = window.prompt(message, initial);
    if (name === null) return null;
    name = name.trim();
    return name ? name : null;
  }

  function newSet() {
    var name = askName('新しいセットの名前（クラブ構成はいまのセットと同じ・距離は空になります）', '');
    if (!name) return;
    L.addSet(state, name, cur(), false);
    save();
    renderEdit();
  }

  function copySet() {
    var src = cur();
    var name = askName('複製したセットの名前（クラブと距離をそのまま写します）', src.name + ' のコピー');
    if (!name) return;
    L.addSet(state, name, src, true);
    save();
    renderEdit();
  }

  function deleteSet() {
    var s = cur();
    if (!window.confirm('セット「' + s.name + '」を距離表ごと削除しますか？')) return;
    L.removeSet(state, s.id);
    save();
    renderEdit();
  }

  function moveSet(dir) {
    if (L.moveSet(state, cur().id, dir)) { save(); renderEdit(); }
  }

  setNameInput.addEventListener('input', function () {
    var n = setNameInput.value.trim();
    if (!n) return; /* 空のときは保存しない（入力中） */
    L.renameSet(state, state.currentId, n);
    save();
    renderSetTabs(editTabs, renderEdit);
  });
  setNameInput.addEventListener('blur', function () {
    setNameInput.value = cur().name; /* 空や重複で直した名前を表示に戻す */
    renderSetTabs(editTabs, renderEdit);
  });

  /* ===== バックアップ ===== */

  function exportBackup() {
    var text = L.backupText(state);
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var fname = 'club-distance-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
    var blob = new Blob([text], { type: 'application/json' });
    /* iPhone のホーム画面アプリでは共有シートで「ファイルに保存」できる */
    try {
      var file = new File([blob], fname, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: fname }).catch(function () {});
        return;
      }
    } catch (e) { /* 共有できなければダウンロード */ }
    var url = URL.createObjectURL(blob);
    var a = el('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  var fileInput = document.getElementById('backup-file');
  fileInput.addEventListener('change', function () {
    var f = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      var st = L.parseBackup(String(reader.result || ''));
      if (!st) {
        window.alert('このファイルは読み込めませんでした。距離表のバックアップ（.json）を選んでください。');
        return;
      }
      if (!window.confirm('バックアップの ' + st.sets.length + ' セットで、いまのデータをすべて置き換えますか？')) return;
      state = st;
      save();
      renderEdit();
    };
    reader.readAsText(f);
  });

  /* ===== 画面切替 ===== */

  var viewTable = document.getElementById('view-table');
  var viewEdit = document.getElementById('view-edit');

  function showTable() {
    renderTable();
    viewEdit.classList.add('hidden');
    viewTable.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function showEdit() {
    renderEdit();
    viewTable.classList.add('hidden');
    viewEdit.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function on(id, fn) { document.getElementById(id).addEventListener('click', fn); }
  on('btn-edit', showEdit);
  on('btn-done', showTable);
  on('btn-add', addClub);
  on('btn-set-new', newSet);
  on('btn-set-copy', copySet);
  on('btn-set-del', deleteSet);
  on('btn-set-left', function () { moveSet(-1); });
  on('btn-set-right', function () { moveSet(1); });
  on('btn-export', exportBackup);
  on('btn-import', function () { fileInput.click(); });

  /* ===== 起動 ===== */
  load();
  save(); /* 旧版から移したときに v2 として保存しておく */
  showTable();
})();
