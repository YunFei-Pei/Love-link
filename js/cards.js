/* Love-Link · card library */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;
  const esc = LL.esc;

  let pane = 'cards';
  let search = '';
  let sort = 'new';
  let groupFilter = 'all';
  let manage = false;
  let selected = new Set();
  let stickerSeg = 'emoji';
  let stickerSrc = 'theirs';
  let stickerManage = false;
  let started = false;

  const PALETTE = ['#2ec4b6','#ff7f9c','#8f7cff','#ffb340','#5b9cff','#07c160','#ff8a65','#b07cff'];
  function groupColor(g){
    const s = LL.state;
    const idx = s.groups.indexOf(g);
    if (idx >= 0) return PALETTE[idx % PALETTE.length];
    let h = 0; for (let i=0;i<String(g).length;i++) h = (h*31 + String(g).charCodeAt(i))>>>0;
    return PALETTE[h % PALETTE.length];
  }
  function groupNames(){
    const s = LL.state;
    const arr = s.groups.slice();
    if (s.cards.some(c => c.group === '未分组') && arr.indexOf('未分组') === -1) arr.push('未分组');
    return arr;
  }
  function ensureGroup(name){
    name = String(name || '').trim();
    if (!name || name === '未分组') return;
    if (LL.state.groups.indexOf(name) === -1) LL.state.groups.push(name);
  }
  function dedupeKey(t){ return LL.norm(t).toLowerCase(); }

  function dedupeCards(silent){
    const s = LL.state;
    if (!s || !Array.isArray(s.cards)) return 0;
    const seen = new Map();
    const before = s.cards.length;
    s.cards = s.cards.filter(c => {
      const key = dedupeKey(c.text);
      if (!key) return true;
      if (seen.has(key)){
        const kept = seen.get(key);
        if (!kept.enabled && c.enabled) kept.enabled = true;
        if ((c.ts || 0) > (kept.ts || 0)) kept.ts = c.ts;
        return false;
      }
      seen.set(key, c);
      return true;
    });
    const removed = before - s.cards.length;
    if (removed){
      LL.save();
      if (!silent) LL.toast(`已自动去重 ${removed} 张`, 'good');
    }
    return removed;
  }

  /* ---------------- shell ---------------- */
  function render(){
    const body = $('#cardsBody');
    if (!body) return;
    const oldBar = document.querySelector('#screen-cards .manage-bar');
    if (oldBar) oldBar.remove();
    document.querySelectorAll('#cardTabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.pane === pane));
    body.innerHTML = '';
    if (pane === 'cards') renderCards(body);
    else if (pane === 'stickers') renderStickers(body);
    else if (pane === 'pats') renderPats(body);
    else if (pane === 'statuses') renderStatuses(body);
  }

  /* ---------------- cards pane ---------------- */
  function renderCards(root){
    root.innerHTML = `
      <div class="cards-toolbar">
        <div class="search-box">${LL.icon('search')}<input id="cardSearchInput" placeholder="搜索字卡" value="${esc(search)}"></div>
        <button class="tool-btn" id="cardSortBtn" title="排序">${LL.icon('sort')}</button>
        <button class="tool-btn" id="cardGroupBtn" title="分组">${LL.icon('folder')}</button>
        <button class="tool-btn${manage ? ' active' : ''}" id="cardManageBtn" title="批量管理">${LL.icon('list')}</button>
      </div>
      <div class="chips-line" id="groupChips"></div>
      <div class="card-list" id="cardList"></div>
      <div id="manageBarMount"></div>`;
    const input = root.querySelector('#cardSearchInput');
    input.addEventListener('input', () => { search = input.value; renderList(); });
    root.querySelector('#cardSortBtn').addEventListener('click', openSort);
    root.querySelector('#cardGroupBtn').addEventListener('click', openGroupManager);
    root.querySelector('#cardManageBtn').addEventListener('click', () => {
      manage = !manage; selected.clear();
      render();
    });
    renderChips();
    renderList();
    renderManageBar();
  }

  function renderChips(){
    const wrap = $('#groupChips');
    if (!wrap) return;
    wrap.innerHTML = '';
    const all = LL.el('button', 'chip' + (groupFilter === 'all' ? ' active' : ''), '全部');
    all.onclick = () => { groupFilter = 'all'; renderChips(); renderList(); };
    wrap.appendChild(all);
    groupNames().forEach(g => {
      const blocked = LL.state.blockedGroups.indexOf(g) !== -1;
      const b = LL.el('button', 'chip' + (groupFilter === g ? ' active' : '') + (blocked ? ' blocked' : ''),
        `<i class="gdot" style="background:${groupColor(g)}"></i>${esc(g)}`);
      b.onclick = () => { groupFilter = g; renderChips(); renderList(); };
      wrap.appendChild(b);
    });
    const add = LL.el('button', 'chip', `${LL.icon('plus')}分组`);
    add.onclick = addGroupPrompt;
    wrap.appendChild(add);
  }

  function filteredCards(){
    const q = search.trim().toLowerCase();
    let arr = LL.state.cards.slice();
    if (groupFilter !== 'all') arr = arr.filter(c => c.group === groupFilter);
    if (q) arr = arr.filter(c => c.text.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
    if (sort === 'new') arr.sort((a,b) => (b.ts || 0) - (a.ts || 0));
    else if (sort === 'old') arr.sort((a,b) => (a.ts || 0) - (b.ts || 0));
    else if (sort === 'group') arr.sort((a,b) => a.group.localeCompare(b.group, 'zh') || (b.ts || 0) - (a.ts || 0));
    else if (sort === 'random') arr = LL.shuffle(arr);
    return arr;
  }

  function renderList(){
    const list = $('#cardList');
    if (!list) return;
    list.innerHTML = '';
    const arr = filteredCards();
    if (!arr.length){
      list.appendChild(LL.el('div', 'empty', `${LL.icon('cards')}<p>${search ? '没有找到字卡' : '还没有字卡'}</p>`));
      return;
    }
    arr.forEach(c => {
      const item = LL.el('div', 'card-item' + (c.enabled ? '' : ' blocked') + (selected.has(c.id) ? ' selected' : ''));
      item.dataset.id = c.id;
      const cc = LL.el('span', 'check-circle', LL.icon('check'));
      if (manage) item.appendChild(cc);
      const text = LL.el('div', 'card-text');
      const by = c.by === 'them'
        ? `<span class="card-by">${esc((LL.state.them && LL.state.them.name) || '对方')} 添加</span>`
        : '';
      text.innerHTML = `${esc(c.text)}<div class="card-meta"><span class="card-group"><i style="background:${groupColor(c.group)}"></i>${esc(c.group)}</span>${by}</div>`;
      item.appendChild(text);
      const side = LL.el('div', 'card-side');
      const eye = LL.el('button', 'mini-btn' + (c.enabled ? ' on' : ''), LL.icon(c.enabled ? 'eye' : 'eye-off'));
      eye.onclick = (e) => {
        e.stopPropagation();
        c.enabled = !c.enabled;
        LL.save(); renderList();
        LL.toast(c.enabled ? '已启用' : '已屏蔽', c.enabled ? 'good' : '');
      };
      side.appendChild(eye);
      item.appendChild(side);
      item.onclick = () => {
        if (manage){
          if (selected.has(c.id)) selected.delete(c.id); else selected.add(c.id);
          item.classList.toggle('selected');
          renderManageBar();
        } else {
          openCardEditor(c.id);
        }
      };
      list.appendChild(item);
    });
  }

  function renderManageBar(){
    const screen = document.getElementById('screen-cards');
    if (!screen) return;
    screen.querySelectorAll('.manage-bar').forEach(x => x.remove());
    if (!manage) return;
    const bar = LL.el('div', 'manage-bar');
    bar.innerHTML = `<span class="m-count">已选 ${selected.size}</span>
      <button class="m-btn" data-a="move">${LL.icon('move')}移动</button>
      <button class="m-btn" data-a="block">${LL.icon('eye-off')}屏蔽</button>
      <button class="m-btn danger" data-a="del">${LL.icon('trash')}删除</button>
      <button class="m-done" data-a="done">完成</button>`;
    bar.querySelector('[data-a="done"]').onclick = () => { manage = false; selected.clear(); render(); };
    bar.querySelector('[data-a="move"]').onclick = moveSelected;
    bar.querySelector('[data-a="block"]').onclick = blockSelected;
    bar.querySelector('[data-a="del"]').onclick = deleteSelected;
    screen.appendChild(bar);
  }

  function openSort(){
    let api;
    const body = LL.el('div', 'sheet-list');
    [['new','最新添加'],['old','最早添加'],['group','按分组'],['random','随机排序']].forEach(([k,label]) => {
      const b = LL.el('button', 'sheet-item', `${LL.icon(k === sort ? 'check' : 'sort')}<span>${label}</span>`);
      b.onclick = () => { sort = k; api.close(); render(); };
      body.appendChild(b);
    });
    api = LL.sheet({title:'排序', body});
  }

  /* ---------------- add / import ---------------- */
  function openAddMenu(){
    let api;
    const body = LL.el('div', 'sheet-list');
    [
      {icon:'plus', label:'新增字卡', action: openAddOne},
      {icon:'list', label:'批量添加', action: openAddBatch},
      {icon:'upload', label:'导入 TXT', action: importTxt},
      {icon:'download', label:'导出字卡库', action: exportTxt}
    ].forEach(it => {
      const b = LL.el('button', 'sheet-item', `${LL.icon(it.icon)}<span>${it.label}</span>`);
      b.onclick = () => { api.close(); setTimeout(it.action, 80); };
      body.appendChild(b);
    });
    api = LL.sheet({title:'字卡', body});
  }

  function groupSelectHTML(selectedGroup){
    const groups = groupNames().slice();
    if (groups.indexOf('未分组') === -1) groups.push('未分组');
    return groups.map(g => `<option value="${esc(g)}"${g === selectedGroup ? ' selected' : ''}>${esc(g)}</option>`).join('') +
      `<option value="__new">＋ 新建分组</option>`;
  }

  function openAddOne(){
    const sel0 = groupFilter !== 'all' ? groupFilter : (LL.state.groups[0] || '未分组');
    const wrap = LL.el('div');
    wrap.innerHTML = `
      <div class="field" style="margin-bottom:12px">
        <label>内容</label>
        <textarea class="input" rows="3" placeholder="写一句想说的话…"></textarea>
      </div>
      <div class="field">
        <label>分组</label>
        <select class="input">${groupSelectHTML(sel0)}</select>
      </div>`;
    const ta = wrap.querySelector('textarea');
    const sel = wrap.querySelector('select');
    let api;
    const save = async () => {
      const text = ta.value.trim();
      if (!text){ LL.toast('内容不能为空', 'warn'); return; }
      let group = sel.value;
      if (group === '__new'){
        const name = await LL.prompt({title:'新分组', placeholder:'分组名称'});
        if (!name || !name.trim()) return;
        group = name.trim(); ensureGroup(group);
      }
      addCards([{text, group}]);
      api.close();
    };
    api = LL.sheet({
      title:'新增字卡', body: wrap,
      actions:[{label:'取消', kind:'', keepOpen:true, onClick:() => api.close()},
               {label:'保存', kind:'primary', keepOpen:true, onClick:save}]
    });
    setTimeout(() => ta.focus(), 300);
  }

  function openAddBatch(){
    const wrap = LL.el('div');
    wrap.innerHTML = `
      <div class="field" style="margin-bottom:12px">
        <label>字卡</label>
        <textarea class="input" rows="9" placeholder="【日常】&#10;在的。&#10;今天也想你。&#10;&#10;【撒娇】&#10;抱一下嘛。"></textarea>
      </div>
      <div class="field">
        <label>默认分组</label>
        <select class="input">${groupSelectHTML(LL.state.groups[0] || '未分组').replace('<option value="__new">＋ 新建分组</option>','')}</select>
      </div>`;
    const ta = wrap.querySelector('textarea');
    const sel = wrap.querySelector('select');
    let api;
    const save = () => {
      const parsed = LL.parseCardsText(ta.value, sel.value || '未分组');
      if (!parsed.length){ LL.toast('没有可添加的内容', 'warn'); return; }
      addCards(parsed);
      api.close();
    };
    api = LL.sheet({
      title:'批量添加', body: wrap,
      actions:[{label:'取消', kind:'', keepOpen:true, onClick:() => api.close()},
               {label:'导入', kind:'primary', keepOpen:true, onClick:save}]
    });
    setTimeout(() => ta.focus(), 300);
  }

  function addCards(items){
    const s = LL.state;
    dedupeCards(true);
    const seen = new Set(s.cards.map(c => dedupeKey(c.text)));
    let added = 0, dup = 0;
    items.forEach(it => {
      const text = LL.norm(it.text);
      if (!text) return;
      const key = dedupeKey(text);
      if (seen.has(key)){ dup++; return; }
      seen.add(key);
      const group = String(it.group || '未分组').trim() || '未分组';
      ensureGroup(group);
      s.cards.unshift({id: LL.uid(), text, group, enabled:true, ts: Date.now() + added});
      added++;
    });
    LL.save();
    render();
    if (added) LL.toast(`已添加 ${added} 张`, 'good');
    else if (dup) LL.toast('全部已存在', 'warn');
  }

  function exportTxt(){
    const txt = LL.exportCardsText();
    if (!txt.trim()){ LL.toast('字卡库为空', 'warn'); return; }
    LL.download(`love-link-cards-${LL.todayKey()}.txt`, txt, 'text/plain;charset=utf-8');
  }

  function importTxt(){
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.txt,text/plain';
    input.onchange = async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      try {
        const txt = await LL.readFile(f);
        const items = LL.parseCardsText(txt, '未分组');
        if (!items.length){ LL.toast('文件里没有字卡', 'warn'); return; }
        addCards(items);
      } catch(e){ LL.toast('导入失败', 'bad'); }
    };
    input.click();
  }

  function addGroupPrompt(){
    LL.prompt({title:'新建分组', placeholder:'分组名称'}).then(name => {
      name = (name || '').trim();
      if (!name) return;
      if (LL.state.groups.indexOf(name) !== -1){ LL.toast('分组已存在', 'warn'); return; }
      ensureGroup(name);
      LL.save(); render();
      LL.toast('已创建', 'good');
    });
  }

  async function renameGroup(oldName){
    if (!oldName || oldName === '未分组'){ LL.toast('默认分组不能改名', 'warn'); return; }
    const v = await LL.prompt({title:'分组名称', value: oldName, placeholder:'新的分组名称'});
    if (v == null) return;
    const name = v.trim();
    if (!name || name === oldName) return;
    if (groupNames().indexOf(name) !== -1){ LL.toast('分组已存在', 'warn'); return; }
    const s = LL.state;
    s.groups = s.groups.map(g => g === oldName ? name : g);
    s.cards.forEach(c => { if (c.group === oldName) c.group = name; });
    s.blockedGroups = s.blockedGroups.map(g => g === oldName ? name : g);
    if (groupFilter === oldName) groupFilter = name;
    LL.save();
    renderChips(); renderList();
    LL.toast('已改名', 'good');
  }

  function openGroupManager(){
    let api;
    const body = LL.el('div');
    const list = LL.el('div', 'sheet-list');
    const paint = () => {
      list.innerHTML = '';
      const names = groupNames();
      names.forEach(g => {
        const isBlocked = LL.state.blockedGroups.indexOf(g) !== -1;
        const count = LL.state.cards.filter(c => c.group === g).length;
        const row = LL.el('div', 'sheet-item');
        row.innerHTML = `<i style="width:8px;height:8px;border-radius:50%;background:${groupColor(g)};flex:none"></i>
          <span style="flex:1">${esc(g)}<span class="s-sub">${count} 张</span></span>`;
        const eye = LL.el('button', 'mini-btn' + (isBlocked ? '' : ' on'), LL.icon(isBlocked ? 'eye-off' : 'eye'));
        eye.onclick = () => {
          const idx = LL.state.blockedGroups.indexOf(g);
          if (idx === -1) LL.state.blockedGroups.push(g); else LL.state.blockedGroups.splice(idx, 1);
          LL.save(); paint(); renderChips(); renderList();
          LL.toast(idx === -1 ? '已屏蔽分组' : '已启用分组', idx === -1 ? '' : 'good');
        };
        row.appendChild(eye);
        if (g !== '未分组'){
          const ren = LL.el('button', 'mini-btn', LL.icon('edit'));
          ren.onclick = async () => {
            await renameGroup(g);
            paint();
          };
          row.appendChild(ren);
          const del = LL.el('button', 'mini-btn', LL.icon('trash'));
          del.onclick = async () => {
            const ok = await LL.confirm({title:`删除「${g}」`, text:'分组内的字卡会移动到「未分组」。', ok:'删除', danger:true});
            if (!ok) return;
            LL.state.cards.forEach(c => { if (c.group === g) c.group = '未分组'; });
            LL.state.groups = LL.state.groups.filter(x => x !== g);
            LL.state.blockedGroups = LL.state.blockedGroups.filter(x => x !== g);
            if (groupFilter === g) groupFilter = 'all';
            LL.save(); paint(); renderChips(); renderList();
            LL.toast('已删除', 'good');
          };
          row.appendChild(del);
        }
        list.appendChild(row);
      });
    };
    paint();
    const add = LL.el('button', 'add-chip', `${LL.icon('plus')}新建分组`);
    add.style.marginTop = '12px';
    add.onclick = () => { addGroupPrompt(); };
    body.append(list, add);
    api = LL.sheet({title:'分组管理', body});
  }

  /* ---------------- batch actions ---------------- */
  function moveSelected(){
    if (!selected.size){ LL.toast('先选择字卡', 'warn'); return; }
    let api;
    const body = LL.el('div', 'sheet-list');
    const names = groupNames();
    if (names.indexOf('未分组') === -1) names.push('未分组');
    names.forEach(g => {
      const b = LL.el('button', 'sheet-item', `<i style="width:8px;height:8px;border-radius:50%;background:${groupColor(g)}"></i><span>${esc(g)}</span>`);
      b.onclick = () => {
        LL.state.cards.forEach(c => { if (selected.has(c.id)) c.group = g; });
        LL.save(); api.close(); selected.clear(); manage = false; render();
        LL.toast('已移动', 'good');
      };
      body.appendChild(b);
    });
    api = LL.sheet({title:'移动到', body});
  }

  function blockSelected(){
    if (!selected.size){ LL.toast('先选择字卡', 'warn'); return; }
    const arr = LL.state.cards.filter(c => selected.has(c.id));
    const allBlocked = arr.every(c => !c.enabled);
    arr.forEach(c => { c.enabled = allBlocked; });
    LL.save(); renderList(); renderManageBar();
    LL.toast(allBlocked ? '已启用' : '已屏蔽', allBlocked ? 'good' : '');
  }

  async function deleteSelected(){
    if (!selected.size){ LL.toast('先选择字卡', 'warn'); return; }
    const ok = await LL.confirm({title:'删除字卡', text:`将删除 ${selected.size} 张字卡。`, ok:'删除', danger:true});
    if (!ok) return;
    LL.state.cards = LL.state.cards.filter(c => !selected.has(c.id));
    selected.clear(); manage = false;
    LL.save(); render();
    LL.toast('已删除', 'good');
  }

  function openCardEditor(id){
    const c = LL.state.cards.find(x => x.id === id);
    if (!c) return;
    const wrap = LL.el('div');
    const groups = groupNames();
    if (groups.indexOf(c.group) === -1) groups.push(c.group);
    if (groups.indexOf('未分组') === -1) groups.push('未分组');
    wrap.innerHTML = `
      <div class="field" style="margin-bottom:12px">
        <label>内容</label>
        <textarea class="input" rows="3">${esc(c.text)}</textarea>
      </div>
      <div class="field">
        <label>分组</label>
        <select class="input">${groups.map(g => `<option value="${esc(g)}"${g === c.group ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>
      </div>`;
    const ta = wrap.querySelector('textarea');
    const sel = wrap.querySelector('select');
    let api;
    const save = () => {
      const text = ta.value.trim();
      if (!text){ LL.toast('内容不能为空', 'warn'); return; }
      const dup = LL.state.cards.some(x => x.id !== c.id && dedupeKey(x.text) === dedupeKey(text));
      if (dup){ LL.toast('已存在相同字卡', 'warn'); return; }
      c.text = text; c.group = sel.value; ensureGroup(c.group);
      LL.save(); render(); api.close();
      LL.toast('已保存', 'good');
    };
    const del = async () => {
      const ok = await LL.confirm({title:'删除字卡', text:'这张字卡将被删除。', ok:'删除', danger:true});
      if (!ok) return;
      LL.state.cards = LL.state.cards.filter(x => x.id !== c.id);
      LL.save(); render(); api.close();
    };
    api = LL.sheet({
      title:'编辑字卡', body: wrap,
      actions:[
        {label:'删除', kind:'danger', keepOpen:true, onClick:del},
        {label:'保存', kind:'primary', keepOpen:true, onClick:save}
      ]
    });
    setTimeout(() => ta.focus(), 300);
  }

  /* ---------------- stickers ---------------- */
  function stickerPool(){
    const s = LL.state;
    if (!s.stickers) s.stickers = {emoji:[], kao:[], images:[]};
    if (!s.stickers.theirs) s.stickers.theirs = {emoji:[], kao:[], images:[]};
    return stickerSrc === 'mine' ? s.stickers : s.stickers.theirs;
  }

  function renderStickers(root){
    const labels = {emoji:'Emoji', kao:'颜文字', images:'表情包'};
    const themName = (LL.state.them && LL.state.them.name) || '对方';
    const meName = (LL.state.me && LL.state.me.name) || '我';
    root.innerHTML = `
      <div class="seg-line" id="stickerSeg">
        <button data-s="emoji" class="${stickerSeg==='emoji'?'active':''}">Emoji</button>
        <button data-s="kao" class="${stickerSeg==='kao'?'active':''}">颜文字</button>
        <button data-s="images" class="${stickerSeg==='images'?'active':''}">表情包</button>
      </div>
      <div class="chips-line" id="stickerSrc">
        <button class="chip${stickerSrc==='mine'?' active':''}" data-src="mine">${esc(meName)}</button>
        <button class="chip${stickerSrc==='theirs'?' active':''}" data-src="theirs">${esc(themName)}</button>
      </div>
      <div class="section-head">
        <h2>${labels[stickerSeg]}</h2>
        <div class="sh-actions">
          <button class="btn sm ghost" id="stickerManageBtn">${stickerManage ? '完成' : '管理'}</button>
          <button class="icon-btn soft" id="stickerAddBtn">${LL.icon('plus')}</button>
        </div>
      </div>
      <div class="sticker-app-grid" id="stickerGrid"></div>`;
    root.querySelectorAll('#stickerSeg button').forEach(b => {
      b.onclick = () => { stickerSeg = b.dataset.s; stickerManage = false; render(); };
    });
    root.querySelectorAll('#stickerSrc button').forEach(b => {
      b.onclick = () => { stickerSrc = b.dataset.src; stickerManage = false; render(); };
    });
    root.querySelector('#stickerManageBtn').onclick = () => { stickerManage = !stickerManage; render(); };
    root.querySelector('#stickerAddBtn').onclick = addSticker;
    paintStickers(root.querySelector('#stickerGrid'));
  }

  function paintStickers(grid){
    grid.innerHTML = '';
    const pool = stickerPool();
    const list = pool[stickerSeg] || [];
    if (stickerSeg === 'images'){
      list.forEach((it, idx) => {
        const tile = LL.el('div', 'sticker-tile');
        tile.innerHTML = `<img src="${esc(it.url)}" alt="">`;
        tile.onclick = () => {
          if (stickerManage){ removeSticker('images', idx, tile); return; }
          let api;
          const body = LL.el('div');
          body.innerHTML = `<img src="${esc(it.url)}" style="width:100%;border-radius:16px;max-height:300px;object-fit:contain">`;
          api = LL.sheet({title:'表情包', body, actions:[{label:'删除', danger:true, onClick:() => {
            list.splice(idx,1); LL.save(); render(); LL.toast('已删除','good');
          }}]});
        };
        if (stickerManage) addTileDelete(tile, () => removeSticker('images', idx, tile));
        grid.appendChild(tile);
      });
      const up = LL.el('div', 'sticker-tile upload-tile', `${LL.icon('plus')}添加`);
      up.onclick = addSticker;
      grid.appendChild(up);
      if (!list.length){
        const tip = LL.el('div', 'ep-empty', '还没有表情包，点右上角添加，可一次选多张');
        tip.style.gridColumn = '1/-1';
        grid.appendChild(tip);
      }
      return;
    }
    list.forEach((t, idx) => {
      const tile = LL.el('div', 'sticker-tile' + (stickerSeg === 'kao' ? ' kao' : ''), esc(t));
      tile.onclick = () => {
        if (stickerManage){ removeSticker(stickerSeg, idx, tile); return; }
        copy(t);
      };
      if (stickerManage) addTileDelete(tile, () => removeSticker(stickerSeg, idx, tile));
      grid.appendChild(tile);
    });
    const add = LL.el('div', 'sticker-tile upload-tile', `${LL.icon('plus')}添加`);
    add.onclick = addSticker;
    grid.appendChild(add);
  }

  function addTileDelete(tile, fn){
    const del = LL.el('span', 'st-del', LL.icon('close'));
    del.onclick = (e) => { e.stopPropagation(); fn(); };
    tile.appendChild(del);
  }

  function removeSticker(kind, idx, tile){
    if (!stickerManage) return;
    const pool = stickerPool();
    const arr = kind === 'images' ? pool.images : pool[kind];
    if (!arr) return;
    arr.splice(idx, 1);
    LL.save(); render();
    LL.toast('已删除', 'good');
  }

  function addSticker(){
    const pool = stickerPool();
    if (stickerSeg === 'images'){
      let api;
      const body = LL.el('div', 'sheet-list');
      const fromAlbum = LL.el('button', 'sheet-item', `${LL.icon('camera')}<span>从相册上传（可多选）</span>`);
      fromAlbum.onclick = async () => {
        api.close();
        const imgs = await LL.pickImages({max: 800, quality: .86});
        if (!imgs.length) return;
        imgs.forEach(url => (pool.images = pool.images || []).push({id: LL.uid(), url, ts: Date.now()}));
        LL.save(); render();
        LL.toast(`已添加 ${imgs.length} 个`, 'good');
      };
      const fromLink = LL.el('button', 'sheet-item', `${LL.icon('link')}<span>从链接添加</span>`);
      fromLink.onclick = async () => {
        api.close();
        const url = await LL.prompt({title:'图片链接', placeholder:'https://…'});
        if (!url) return;
        if (!/^(https?:\/\/|data:image\/)/.test(url.trim())){ LL.toast('链接格式不正确', 'warn'); return; }
        (pool.images = pool.images || []).push({id: LL.uid(), url: url.trim(), ts: Date.now()});
        LL.save(); render();
        LL.toast('已添加', 'good');
      };
      body.append(fromAlbum, fromLink);
      api = LL.sheet({title:'添加表情包', body});
      return;
    }
    LL.prompt({
      title: stickerSeg === 'kao' ? '添加颜文字' : '添加 Emoji',
      placeholder: stickerSeg === 'kao' ? '每行一条，如：\n(๑•̀ㅂ•́)و✧' : '每行一个，如：\n🥰',
      multiline: true
    }).then(v => {
      if (v == null) return;
      const lines = String(v).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      if (!lines.length) return;
      const arr = pool[stickerSeg] || (pool[stickerSeg] = []);
      let added = 0;
      lines.forEach(x => { if (arr.indexOf(x) === -1){ arr.push(x); added++; } });
      if (!added){ LL.toast('全部已存在', 'warn'); return; }
      LL.save(); render();
      LL.toast(`已添加 ${added} 个`, 'good');
    });
  }

  function copy(text){
    const done = () => LL.toast('已复制', 'good');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(() => LL.toast('复制失败','bad'));
    else {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch(e){}
      ta.remove();
    }
  }

  /* ---------------- pats ---------------- */
  function renderPats(root){
    const s = LL.state;
    root.innerHTML = `
      <div class="settings-card" style="margin-bottom:12px">
        <div class="set-row" style="border-bottom:0">
          <div class="set-label">自动转换人称</div>
          <label class="switch"><input type="checkbox" id="patConvert" ${s.settings.patConvert ? 'checked' : ''}><i></i></label>
        </div>
      </div>
      <div class="pats-card" data-list="theirs">
        <h2>${LL.icon('hand')}对方的拍一拍</h2>
        <div class="pat-chips" id="patChipsTheirs"></div>
      </div>
      <div class="pats-card" data-list="mine">
        <h2>${LL.icon('hand')}我的拍一拍</h2>
        <div class="pat-chips" id="patChipsMine"></div>
      </div>`;
    root.querySelector('#patConvert').addEventListener('change', e => {
      s.settings.patConvert = e.target.checked;
      LL.save(); LL.toast(e.target.checked ? '已开启' : '已关闭', 'good');
    });
    paintPats('theirs', root.querySelector('#patChipsTheirs'));
    paintPats('mine', root.querySelector('#patChipsMine'));
  }

  function paintPats(kind, wrap){
    wrap.innerHTML = '';
    const arr = LL.state.pats[kind] || [];
    arr.forEach((t, idx) => {
      const chip = LL.el('div', 'pat-chip');
      chip.innerHTML = `<span>${esc(t)}</span>`;
      chip.querySelector('span').onclick = async () => {
        const v = await LL.prompt({title:'编辑拍一拍', value:t});
        if (v == null || !v.trim()) return;
        arr[idx] = v.trim();
        LL.save(); render();
      };
      const x = LL.el('span', 'pc-x', LL.icon('close'));
      x.onclick = () => {
        arr.splice(idx,1);
        LL.save(); render();
        LL.toast('已删除', 'good');
      };
      chip.appendChild(x);
      wrap.appendChild(chip);
    });
    const add = LL.el('button', 'add-chip', `${LL.icon('plus')}添加`);
    add.onclick = () => addPatsBatch(kind);
    wrap.appendChild(add);
  }

  function addPatsBatch(kind){
    const label = kind === 'mine' ? '我的拍一拍' : '对方的拍一拍';
    const wrap = LL.el('div');
    wrap.innerHTML = `
      <div class="field">
        <label>${label}</label>
        <textarea class="input" rows="7" placeholder="每行一条，例如：&#10;拍了拍你&#10;揉了揉你的头发&#10;戳了戳你的脸"></textarea>
      </div>
      <p class="beautify-note">一次可以添加多条，每行一条，重复的会自动跳过。</p>`;
    const ta = wrap.querySelector('textarea');
    let api;
    const save = () => {
      const lines = String(ta.value || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      if (!lines.length){ LL.toast('先写一条', 'warn'); return; }
      const arr = LL.state.pats[kind] || (LL.state.pats[kind] = []);
      let added = 0;
      lines.forEach(x => { if (arr.indexOf(x) === -1){ arr.push(x); added++; } });
      LL.save(); render(); api.close();
      LL.toast(added ? `已添加 ${added} 条` : '全部已存在', added ? 'good' : 'warn');
    };
    api = LL.sheet({
      title:`添加${label}`, body: wrap,
      actions:[{label:'取消', kind:'', keepOpen:true, onClick:() => api.close()},
               {label:'添加', kind:'primary', keepOpen:true, onClick:save}]
    });
    setTimeout(() => ta.focus(), 300);
  }

  /* ---------------- statuses ---------------- */
  function renderStatuses(root){
    const s = LL.state;
    root.innerHTML = `
      <div class="status-now">
        ${LL.icon('sparkle')}
        <span>当前状态</span>
        <b id="statusNow">${esc(s.them.status || '—')}</b>
        <button class="mini-btn" id="statusRefresh" style="margin-left:auto">${LL.icon('refresh')}</button>
      </div>
      <div class="section-head">
        <h2>状态列表</h2>
        <button class="btn sm ghost" id="statusAdd">${LL.icon('plus')}添加</button>
      </div>
      <div class="status-list" id="statusList"></div>`;
    root.querySelector('#statusRefresh').onclick = () => {
      const list = s.statuses || [];
      if (!list.length){ LL.toast('还没有状态', 'warn'); return; }
      let next = LL.pick(list);
      if (list.length > 1){ let guard = 0; while (next === s.them.status && guard++ < 8) next = LL.pick(list); }
      s.them.status = next;
      LL.save(); renderStatuses(root); LL.chat.render();
    };
    root.querySelector('#statusAdd').onclick = async () => {
      const v = await LL.prompt({title:'添加状态', placeholder:'写一条状态'});
      if (v == null || !v.trim()) return;
      s.statuses.push(v.trim());
      LL.save(); renderStatuses(root);
      LL.toast('已添加', 'good');
    };
    const list = root.querySelector('#statusList');
    if (!(s.statuses || []).length){
      list.appendChild(LL.el('div', 'empty', `${LL.icon('sparkle')}<p>还没有状态</p>`));
      return;
    }
    s.statuses.forEach((t, idx) => {
      const row = LL.el('div', 'status-row');
      row.innerHTML = `<span class="s-orb">${LL.icon('sparkle')}</span><span>${esc(t)}</span>`;
      row.querySelector('span:last-child').onclick = async () => {
        const v = await LL.prompt({title:'编辑状态', value:t});
        if (v == null || !v.trim()) return;
        s.statuses[idx] = v.trim();
        LL.save(); renderStatuses(root);
        if (s.them.status === t) s.them.status = v.trim();
      };
      const del = LL.el('button', 'mini-btn', LL.icon('trash'));
      del.onclick = async () => {
        const ok = await LL.confirm({title:'删除状态', text:'这条状态将被删除。', ok:'删除', danger:true});
        if (!ok) return;
        s.statuses.splice(idx,1);
        LL.save(); renderStatuses(root);
      };
      row.appendChild(del);
      list.appendChild(row);
    });
  }

  /* ---------------- public ---------------- */
  function setPane(p){
    pane = p || 'cards';
    manage = false; selected.clear();
    render();
  }
  function start(){
    if (started) return;
    started = true;
    document.querySelectorAll('#cardTabs .seg-btn').forEach(b => {
      b.onclick = () => setPane(b.dataset.pane);
    });
    const addBtn = $('#cardsAddBtn');
    if (addBtn) addBtn.onclick = () => {
      if (pane === 'cards') openAddMenu();
      else if (pane === 'stickers') addSticker();
      else if (pane === 'pats') { setPane('pats'); setTimeout(() => {
        const chips = document.querySelector('[data-list="mine"] .add-chip');
        if (chips) chips.click();
      }, 60); }
      else if (pane === 'statuses') { setPane('statuses'); setTimeout(() => {
        const b = document.querySelector('#statusAdd');
        if (b) b.click();
      }, 60); }
    };
    dedupeCards();
    render();
  }

  LL.cards = {
    start, render, setPane, dedupe: dedupeCards,
    get pane(){ return pane; },
    openAdd: openAddMenu,
    importTxt, exportTxt
  };
})();
