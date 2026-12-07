/* Love-Link · home */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;
  const esc = LL.esc;

  const APPS = [
    {key:'mail', name:'信箱', icon:'mail', cls:'g-plum'},
    {key:'sleep', name:'一起睡觉', icon:'moon', cls:'g-violet'},
    {key:'study', name:'一起学习', icon:'book', cls:'g-mint'},
    {key:'music', name:'一起听歌', icon:'music', cls:'g-gold'},
    {key:'q', name:'问卷', icon:'clipboard', cls:'g-rose'},
    {key:'album', name:'相册', icon:'camera', cls:'g-amber'},
    {key:'pat', name:'拍一拍', icon:'hand', cls:'g-peach'},
    {key:'status', name:'状态', icon:'sparkle', cls:'g-mint'},
    {key:'anniv', name:'纪念日', icon:'cal', cls:'g-rose'},
    {key:'beautify', name:'美化', icon:'image', cls:'g-rose'},
    {key:'settings', name:'设置', icon:'settings', cls:'g-slate'},
    {key:'data', name:'数据', icon:'database', cls:'g-green'}
  ];

  const QUOTES = [
    '风很轻，想你很重。',
    '所有的心事，都想说给你听。',
    '想和你把日子过成一首慢歌。',
    '今天的云很好看，像你笑起来的样子。',
    '世界很大，我只想和你并肩。',
    '每一次心动，都与你有关。',
    '晚安之前，想再听你说一句话。',
    '如果思念有声音，大概整夜都不会停。'
  ];

  let clockTimer = null;
  let started = false;

  function updateClock(){
    const now = new Date();
    const h = now.getHours();
    const clock = $('#homeClock');
    const date = $('#homeDate');
    const greet = $('#homeGreeting');
    if (clock) clock.textContent = `${String(h).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    if (date) date.textContent = LL.fmtDate(now.getTime());
    if (greet){
      let g = '晚上好';
      if (h < 5) g = '夜深了';
      else if (h < 11) g = '早上好';
      else if (h < 14) g = '午后好';
      else if (h < 18) g = '下午好';
      else if (h < 23) g = '晚上好';
      else g = '夜深了';
      greet.textContent = g;
    }
    const q = $('#homeQuoteText');
    if (q) q.textContent = LL.dailyQuote() || QUOTES[0];
  }

  function updateStats(){
    const st = LL.state;
    if (!st) return;
    const days = document.getElementById('homeDays');
    if (days) days.textContent = LL.togetherText();
  }

  function openWidgetEditor(){
    if (!LL.state) return;
    const meta = LL.state.meta;
    const wrap = LL.el('div');
    wrap.innerHTML = `
      <div class="field">
        <label>开始的日期（没有纪念日时生效）</label>
        <input class="input" type="date" id="wgStart" value="${esc(meta.startDate || LL.dateFromTs(meta.createdAt))}">
      </div>
      <div class="field" style="margin-top:12px">
        <label>显示文案（没有纪念日时生效）</label>
        <input class="input" id="wgTitle" maxlength="60" placeholder="留空使用：TA与我在一起的第X天" value="${esc(meta.togetherTitle || '')}">
      </div>
      <div class="field" style="margin-top:12px">
        <label>背景图片</label>
        <div class="dual" style="align-items:center">
          <button class="btn sm" id="wgBgPick">${LL.icon('upload')}上传</button>
          <button class="btn sm ghost" id="wgBgClear">清除</button>
        </div>
      </div>`;
    const startEl = wrap.querySelector('#wgStart');
    const titleEl = wrap.querySelector('#wgTitle');
    let api;
    const save = () => {
      if (startEl.value) meta.startDate = startEl.value;
      meta.togetherTitle = titleEl.value.trim();
      LL.save();
      updateStats();
      if (LL.profile) LL.profile.render();
      LL.toast('已更新', 'good');
      api.close();
    };
    api = LL.sheet({
      title:'在一起的第几天', body:wrap,
      actions:[
        {label:'取消', kind:'ghost', keepOpen:true, onClick:() => api.close()},
        {label:'保存', kind:'primary', keepOpen:true, onClick:save}
      ]
    });
    const bgPick = wrap.querySelector('#wgBgPick');
    if (bgPick) bgPick.onclick = async () => {
      const img = await LL.pickImage({max: 1600, quality:.82});
      if (!img) return;
      LL.state.settings.widgetBg = img;
      LL.save();
      LL.applyWidgetBg();
      LL.toast('背景已更新', 'good');
    };
    const bgClear = wrap.querySelector('#wgBgClear');
    if (bgClear) bgClear.onclick = () => {
      LL.state.settings.widgetBg = '';
      LL.save();
      LL.applyWidgetBg();
      LL.toast('已清除', 'good');
    };
  }

  function openAnnivEditor(entry, opts){
    if (!LL.state) return;
    opts = opts || {};
    const meta = LL.state.meta;
    const isEdit = !!entry;
    let mode = entry && entry.mode === 'countdown' ? 'countdown' : 'anniv';
    const initialName = isEdit ? LL.annivDisplayName(entry) : '';
    const initialDate = isEdit && entry.date ? entry.date : LL.dateFromTs(Date.now());
    const body = LL.el('div');
    body.innerHTML = `
      <div class="field">
        <label>类型</label>
        <div class="chips-row" id="annivModeRow">
          <button type="button" class="chip${mode === 'anniv' ? ' active' : ''}" data-mode="anniv">纪念日</button>
          <button type="button" class="chip${mode === 'countdown' ? ' active' : ''}" data-mode="countdown">倒数日</button>
        </div>
      </div>
      <div class="field" style="margin-top:14px">
        <label>名称</label>
        <input class="input" id="annivName" maxlength="24" placeholder="例如：相遇、结婚、生日" value="${esc(initialName)}">
      </div>
      <div class="field" style="margin-top:14px">
        <label>时间</label>
        <input class="input" type="date" id="annivDate" value="${esc(initialDate)}">
      </div>
      <p class="anniv-hint" id="annivPreview"></p>${opts.widget ? `
      <div class="field" style="margin-top:16px">
        <label>显示背景</label>
        <div class="dual" style="align-items:center">
          <button type="button" class="btn sm" id="annivBgPick">${LL.icon('upload')}上传</button>
          <button type="button" class="btn sm ghost" id="annivBgClear">清除</button>
        </div>
      </div>` : ''}`;
    const modeRow = body.querySelector('#annivModeRow');
    const nameEl = body.querySelector('#annivName');
    const dateEl = body.querySelector('#annivDate');
    const preview = body.querySelector('#annivPreview');
    const updatePreview = () => {
      const name = nameEl.value.trim();
      preview.textContent = LL.annivText({name: name || '纪念日', date: dateEl.value, mode: mode});
    };
    modeRow.querySelectorAll('.chip').forEach(btn => {
      btn.onclick = () => {
        mode = btn.dataset.mode === 'countdown' ? 'countdown' : 'anniv';
        modeRow.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x === btn));
        updatePreview();
      };
    });
    nameEl.oninput = updatePreview;
    dateEl.onchange = updatePreview;
    updatePreview();

    if (opts.widget){
      const bgPick = body.querySelector('#annivBgPick');
      if (bgPick) bgPick.onclick = async () => {
        const img = await LL.pickImage({max: 1600, quality:.82});
        if (!img) return;
        LL.state.settings.widgetBg = img;
        LL.save();
        LL.applyWidgetBg();
        LL.toast('背景已更新', 'good');
      };
      const bgClear = body.querySelector('#annivBgClear');
      if (bgClear) bgClear.onclick = () => {
        LL.state.settings.widgetBg = '';
        LL.save();
        LL.applyWidgetBg();
        LL.toast('已清除', 'good');
      };
    }

    let sheet;
    sheet = LL.sheet({
      title: isEdit ? '修改纪念日' : '添加纪念日',
      body: body,
      actions: [
        {label: '取消', kind: 'ghost', keepOpen: true, onClick: () => sheet.close()},
        {label: '保存', kind: 'primary', keepOpen: true, onClick: () => {
          const name = nameEl.value.trim();
          const date = dateEl.value;
          if (!name){ LL.toast('请填写名称', 'warn'); nameEl.focus(); return; }
          if (!date){ LL.toast('请选择时间', 'warn'); dateEl.focus(); return; }
          const arr = LL.annivList().slice();
          if (isEdit){
            const idx = arr.findIndex(x => String(x.id) === String(entry.id));
            if (idx === -1){ LL.toast('这条纪念日已不存在', 'warn'); sheet.close(); return; }
            arr[idx] = Object.assign({}, arr[idx], {name: name, date: date, mode: mode});
            meta.annivs = arr;
            if (!meta.annivSel || !arr.some(x => String(x.id) === String(meta.annivSel))){
              meta.annivSel = String(entry.id);
            }
          } else {
            const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            arr.push({id: id, name: name, date: date, mode: mode});
            meta.annivs = arr;
            meta.annivSel = id;
          }
          LL.save();
          if (opts.onSaved) opts.onSaved();
          updateStats();
          if (LL.profile) LL.profile.render();
          sheet.close();
          LL.toast(isEdit ? '已更新' : '已添加', 'good');
        }}
      ]
    });
    setTimeout(() => { nameEl.focus(); if (isEdit) nameEl.select(); }, 320);
  }

  function openAnniv(){
    if (!LL.state) return;
    const meta = LL.state.meta;

    LL.openApp({
      title: '纪念日',
      kicker: 'ANNIVERSARY',
      className: 'anniv-app',
      render(content, app){
        const page = LL.el('div', 'anniv-page');
        const list = LL.el('div', 'anniv-list');
        page.appendChild(list);
        content.appendChild(page);

        const fab = LL.el('button', 'anniv-fab', LL.icon('plus'));
        fab.type = 'button';
        fab.setAttribute('aria-label', '添加纪念日');
        fab.onclick = () => openAnnivEditor(null, {onSaved: paint});
        app.root.appendChild(fab);

        function paint(){
          const arr = LL.annivList();
          const current = LL.annivSel();
          const selId = current ? String(current.id) : '';
          list.innerHTML = '';
          if (!arr.length){
            const empty = LL.el('div', 'anniv-empty');
            empty.innerHTML = `${LL.icon('cal')}<b>还没有纪念日</b><p>点右下角的加号，添加第一个属于你们的日子。</p>`;
            list.appendChild(empty);
            return;
          }
          arr.forEach(entry => {
            const on = String(entry.id) === selId;
            const card = LL.el('div', 'anniv-card' + (on ? ' on' : ''));
            card.setAttribute('role', 'button');
            card.tabIndex = 0;
            const modeTxt = entry.mode === 'countdown' ? '倒数日' : '纪念日';
            card.innerHTML = `
              <span class="anniv-card-top">
                <span class="anniv-badge ${entry.mode === 'countdown' ? 'is-count' : 'is-anniv'}">${modeTxt}</span>
                <span class="anniv-date">${esc(entry.date || '')}</span>
              </span>
              <b class="anniv-name">${esc(LL.annivDisplayName(entry))}</b>
              <span class="anniv-text">${esc(LL.annivText(entry))}</span>
              <span class="anniv-check">${LL.icon('check')}</span>`;
            const edit = LL.el('button', 'anniv-edit', LL.icon('edit'));
            edit.type = 'button';
            edit.setAttribute('aria-label', '修改');
            edit.onclick = (e) => {
              e.stopPropagation();
              openAnnivEditor(entry, {onSaved: paint});
            };
            const del = LL.el('button', 'anniv-del', LL.icon('trash'));
            del.type = 'button';
            del.setAttribute('aria-label', '删除');
            del.onclick = async (e) => {
              e.stopPropagation();
              const ok = await LL.confirm({
                title: '删除纪念日',
                text: `确定删除「${LL.annivDisplayName(entry)}」吗？`,
                ok: '删除',
                danger: true
              });
              if (!ok) return;
              const rest = LL.annivList().filter(x => String(x.id) !== String(entry.id));
              meta.annivs = rest;
              if (String(meta.annivSel) === String(entry.id)){
                meta.annivSel = rest.length ? String(rest[0].id) : '';
              }
              LL.save();
              paint();
              updateStats();
              LL.toast('已删除', 'good');
            };
            const choose = () => {
              meta.annivSel = String(entry.id);
              LL.save();
              paint();
              updateStats();
            };
            card.onclick = choose;
            card.onkeydown = (e) => {
              if (e.target !== card) return;
              if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); choose(); }
            };
            card.appendChild(edit);
            card.appendChild(del);
            list.appendChild(card);
          });
        }

        paint();
        return () => { try { fab.remove(); } catch(e){} };
      }
    });
  }

  function openApp(key){
    const apps = LL.apps;
    if (key === 'mail'){ if (LL.mail) LL.mail.open(); return; }
    if (key === 'sleep'){ if (LL.together) LL.together.openSleep(); return; }
    if (key === 'study'){ if (LL.together) LL.together.openStudy(); return; }
    if (key === 'music'){ if (LL.music) LL.music.open(); return; }
    if (key === 'anniv'){ openAnniv(); return; }
    if (key === 'q'){ apps.openQuestionnaire(); return; }
    if (key === 'settings'){ apps.openSettings(); return; }
    if (key === 'data'){ apps.openData(); return; }
    if (key === 'album'){
      if (LL.album) LL.album.open(); return;
    }
    if (key === 'pat'){
      LL.switchTab('cards'); LL.cards.setPane('pats'); return;
    }
    if (key === 'status'){
      LL.switchTab('cards'); LL.cards.setPane('statuses'); return;
    }
    if (key === 'avatar'){
      LL.switchTab('profile');
      setTimeout(() => {
        const sections = document.querySelectorAll('#profileScroll .profile-section');
        if (sections[1]) sections[1].scrollIntoView({behavior:'smooth', block:'start'});
      }, 220);
      return;
    }
    if (key === 'beautify'){
      if (LL.apps && LL.apps.openBeautify) LL.apps.openBeautify();
    }
  }

  function openQuoteEditor(){
    if (!LL.state) return;
    const s = LL.state;
    let api;
    const body = LL.el('div');
    const list = LL.el('div', 'sheet-list');
    const paint = () => {
      list.innerHTML = '';
      const arr = s.settings.quotes || [];
      arr.forEach((t, idx) => {
        const row = LL.el('div', 'sheet-item');
        row.innerHTML = `<span style="flex:1;min-width:0;line-height:1.5">${esc(t)}</span>`;
        const edit = LL.el('button', 'mini-btn', LL.icon('edit'));
        edit.onclick = async () => {
          const v = await LL.prompt({title:'编辑句子', value:t});
          if (v == null) return;
          const val = v.trim();
          if (!val) return;
          if (arr.some((x, i) => i !== idx && String(x).trim() === val)){
            LL.toast('已经有这句了', 'warn');
            return;
          }
          arr[idx] = val;
          LL.save(); paint(); render();
        };
        const del = LL.el('button', 'mini-btn', LL.icon('trash'));
        del.onclick = () => {
          if (arr.length <= 1){ LL.toast('至少保留一句', 'warn'); return; }
          arr.splice(idx, 1);
          LL.save(); paint(); render();
        };
        row.append(edit, del);
        list.appendChild(row);
      });
      if (!arr.length) list.appendChild(LL.el('div', 'ep-empty', '还没有句子'));
    };
    paint();
    const add = LL.el('button', 'add-chip', `${LL.icon('plus')}添加句子`);
    add.style.marginTop = '12px';
    add.onclick = () => {
      const wrap = LL.el('div');
      wrap.innerHTML = `
        <div class="field">
          <label>添加句子</label>
          <textarea class="input" rows="6" placeholder="每行一句，例如：&#10;风很轻，想你很重。&#10;今天的云很好看。"></textarea>
        </div>`;
      const ta = wrap.querySelector('textarea');
      let sheet;
      const save = () => {
        const lines = String(ta.value || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        if (!lines.length){ LL.toast('先写一句', 'warn'); return; }
        if (!Array.isArray(s.settings.quotes)) s.settings.quotes = [];
        const exist = new Set(s.settings.quotes.map(x => String(x).trim()));
        let added = 0;
        lines.forEach(x => { if (!exist.has(x)){ exist.add(x); s.settings.quotes.push(x); added++; } });
        LL.save(); paint(); render(); sheet.close();
        LL.toast(added ? `已添加 ${added} 句` : '全部已存在', added ? 'good' : 'warn');
      };
      sheet = LL.sheet({
        title:'添加句子', body: wrap,
        actions:[{label:'取消', kind:'', keepOpen:true, onClick:() => sheet.close()},
                 {label:'添加', kind:'primary', keepOpen:true, onClick:save}]
      });
      setTimeout(() => ta.focus(), 300);
    };
    body.append(list, add);
    api = LL.sheet({title:'每日一句', body});
  }

  function render(){
    const grid = $('#appGrid');
    if (!grid) return;
    const icons = (LL.state && LL.state.settings && LL.state.settings.appIcons) || {};
    grid.innerHTML = '';
    APPS.forEach(a => {
      const custom = icons[a.key];
      const inner = custom
        ? `<img src="${esc(custom)}" alt="">`
        : LL.icon(a.icon);
      const unread = a.key === 'mail' && LL.mail ? LL.mail.unreadCount() : 0;
      const badge = unread ? `<i class="app-badge" id="mailBadge">${unread > 9 ? '9+' : unread}</i>` : (a.key === 'mail' ? `<i class="app-badge" id="mailBadge" hidden></i>` : '');
      const b = LL.el('button', 'home-app',
        `<span class="app-icon ${a.cls}${custom ? ' has-image' : ''}">${inner}${badge}</span><span class="app-name">${esc(a.name)}</span>`);
      b.onclick = () => openApp(a.key);
      grid.appendChild(b);
    });
    updateClock();
    updateStats();
    const wav = document.getElementById('widgetAvatars');
    if (wav) wav.innerHTML = `${LL.avatarHTML(LL.state.me)}${LL.avatarHTML(LL.state.them)}`;
    const q = $('#homeQuoteText');
    if (q) q.textContent = LL.dailyQuote() || QUOTES[0];
    const qe = $('#homeQuoteEdit');
    if (qe) qe.onclick = openQuoteEditor;
    const openWidgetTextEditor = () => {
      const sel = LL.annivSel();
      if (sel) openAnnivEditor(sel, {widget: true});
      else openWidgetEditor();
    };
    const edit = $('#homeWidgetEdit');
    if (edit) edit.onclick = openWidgetTextEditor;
    const daysEl = $('#homeDays');
    if (daysEl){
      daysEl.style.cursor = 'pointer';
      daysEl.onclick = openWidgetTextEditor;
    }
  }

  function start(){
    if (started) return;
    started = true;
    render();
    clearInterval(clockTimer);
    clockTimer = setInterval(updateClock, 20000);
  }

  LL.hub = {start, render, updateStats, openWidgetEditor, openQuoteEditor};
})();
