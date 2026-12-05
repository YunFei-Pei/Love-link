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
    {key:'stickers', name:'表情包', icon:'smile', cls:'g-amber'},
    {key:'pat', name:'拍一拍', icon:'hand', cls:'g-peach'},
    {key:'status', name:'状态', icon:'sparkle', cls:'g-mint'},
    {key:'avatar', name:'头像昵称', icon:'user', cls:'g-sky'},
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
        <label>开始的日期</label>
        <input class="input" type="date" id="wgStart" value="${esc(meta.startDate || LL.dateFromTs(meta.createdAt))}">
      </div>
      <div class="field" style="margin-top:12px">
        <label>显示文案</label>
        <input class="input" id="wgTitle" maxlength="60" placeholder="留空使用：TA与我在一起的第X天" value="${esc(meta.togetherTitle || '')}">
      </div>
      <div class="field" style="margin-top:12px">
        <label>背景图片</label>
        <div class="dual" style="align-items:center">
          <button class="btn sm" id="wgBgPick">${LL.icon('upload')}上传</button>
          <button class="btn sm ghost" id="wgBgClear">清除</button>
        </div>
      </div>
      <p style="font-size:.62rem;color:var(--text-3);line-height:1.75;padding:10px 2px 0">
        可用 {days} 表示天数，{me} 表示我的昵称，{them} 表示对方的昵称。
      </p>`;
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
        {label:'取消', kind:'', keepOpen:true, onClick:() => api.close()},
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

  function openApp(key){
    const apps = LL.apps;
    if (key === 'mail'){ if (LL.mail) LL.mail.open(); return; }
    if (key === 'sleep'){ if (LL.together) LL.together.openSleep(); return; }
    if (key === 'study'){ if (LL.together) LL.together.openStudy(); return; }
    if (key === 'music'){ if (LL.music) LL.music.open(); return; }
    if (key === 'q'){ apps.openQuestionnaire(); return; }
    if (key === 'settings'){ apps.openSettings(); return; }
    if (key === 'data'){ apps.openData(); return; }
    if (key === 'stickers'){
      LL.switchTab('cards'); LL.cards.setPane('stickers'); return;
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
        </div>
        <p class="beautify-note">可以一次粘贴多句，每行一句，重复的会自动跳过。</p>`;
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
    const edit = $('#homeWidgetEdit');
    if (edit) edit.onclick = openWidgetEditor;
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
