/* Love-Link · home */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;
  const esc = LL.esc;

  const APPS = [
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

  let quote = null;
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
        <input class="input" id="wgTitle" maxlength="60" placeholder="留空使用：TA 与 我 在一起的第 X 天" value="${esc(meta.togetherTitle || '')}">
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
      const b = LL.el('button', 'home-app',
        `<span class="app-icon ${a.cls}${custom ? ' has-image' : ''}">${inner}</span><span class="app-name">${esc(a.name)}</span>`);
      b.onclick = () => openApp(a.key);
      grid.appendChild(b);
    });
    updateClock();
    updateStats();
    const wav = document.getElementById('widgetAvatars');
    if (wav) wav.innerHTML = `${LL.avatarHTML(LL.state.me)}${LL.avatarHTML(LL.state.them)}`;
    const q = $('#homeQuoteText');
    if (q) q.textContent = quote || QUOTES[0];
    const edit = $('#homeWidgetEdit');
    if (edit) edit.onclick = openWidgetEditor;
  }

  function start(){
    if (started) return;
    started = true;
    quote = LL.pick(QUOTES);
    render();
    clearInterval(clockTimer);
    clockTimer = setInterval(updateClock, 20000);
  }

  LL.hub = {start, render, updateStats, openWidgetEditor};
})();
