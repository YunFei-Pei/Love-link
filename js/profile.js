/* Love-Link · profile */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;
  const esc = LL.esc;

  let started = false;

  function s(){ return LL.state; }

  function render(){
    const root = $('#profileScroll');
    if (!root) return;
    const st = s();
    const them = st.them;
    const me = st.me;

    const identityHTML = (who, person) => `
      <div class="identity-card">
        <button class="identity-avatar" data-act="avatar" data-who="${who}" aria-label="头像">
          ${LL.avatarHTML(person)}
        </button>
        <div class="identity-main">
          <div class="identity-name" data-act="name" data-who="${who}">
            ${esc(person.name)} ${LL.icon('edit')}
          </div>
          <div class="identity-status" data-act="status" data-who="${who}">
            ${LL.icon('sparkle')}<span>${esc(person.status || '还没有状态')}</span>
            ${LL.icon(who === 'them' ? 'refresh' : 'edit')}
          </div>
        </div>
      </div>`;

    root.innerHTML = `
      <div class="profile-hero">
        <div class="hero-kicker">LOVE · LINK</div>
        <div class="hero-title">${esc(LL.togetherText())}</div>
        <div class="hero-sub">与你的每一次连接</div>
        <div class="hero-avatars">
          ${LL.avatarHTML(me)}
          ${LL.avatarHTML(them)}
        </div>
        <span class="hero-heart">${LL.icon('heart')}</span>
      </div>

      <div class="profile-section">
        <div class="profile-section-head"><h2>头像&昵称</h2></div>
        ${identityHTML('them', them)}
        ${identityHTML('me', me)}
      </div>

      <div class="profile-section">
        <div class="profile-section-head"><h2>更多</h2></div>
        <div class="entry-list">
          <button class="entry-row" data-entry="cards">
            <span class="entry-ico" style="background:linear-gradient(145deg,#86e79a,#08a45a)">${LL.icon('cards')}</span>
            <span class="entry-label">字卡库</span>${LL.icon('chevron')}
          </button>
          <button class="entry-row" data-entry="beautify">
            <span class="entry-ico" style="background:linear-gradient(145deg,#d8c3bd,#a78d86)">${LL.icon('image')}</span>
            <span class="entry-label">美化</span>${LL.icon('chevron')}
          </button>
          <button class="entry-row" data-entry="settings">
            <span class="entry-ico" style="background:linear-gradient(145deg,#9aa6b8,#4c5768)">${LL.icon('settings')}</span>
            <span class="entry-label">设置</span>${LL.icon('chevron')}
          </button>
          <button class="entry-row" data-entry="data">
            <span class="entry-ico" style="background:linear-gradient(145deg,#ffc1a5,#f47554)">${LL.icon('database')}</span>
            <span class="entry-label">数据与备份</span>${LL.icon('chevron')}
          </button>
        </div>
      </div>

      <div class="profile-foot">LOVE · LINK</div>`;

    root.querySelectorAll('[data-act]').forEach(el => {
      const act = el.dataset.act;
      const who = el.dataset.who;
      el.onclick = () => {
        if (act === 'avatar') changeAvatar(who);
        else if (act === 'name') changeName(who);
        else if (act === 'status') changeStatus(who);
      };
    });

    root.querySelectorAll('.entry-row').forEach(row => {
      row.onclick = () => {
        const k = row.dataset.entry;
        if (k === 'cards') { if (LL.switchTab) LL.switchTab('cards'); }
        else if (k === 'beautify') { if (LL.apps) LL.apps.openBeautify(); }
        else if (k === 'settings') { if (LL.apps) LL.apps.openSettings(); }
        else if (k === 'data') { if (LL.apps) LL.apps.openData(); }
      };
    });
  }

  async function changeAvatar(who){
    const person = s()[who];
    const img = await LL.pickImage({max: 480, quality:.86});
    if (!img) return;
    person.avatar = img;
    LL.save(); render();
    if (LL.chat) LL.chat.render();
    if (LL.hub && LL.hub.render) LL.hub.render();
    LL.toast('头像已更换', 'good');
  }

  async function changeName(who){
    const person = s()[who];
    const v = await LL.prompt({title:'昵称', value: person.name, placeholder:'输入昵称'});
    if (v == null) return;
    const name = v.trim();
    if (!name || name === person.name) return;
    person.name = name;
    LL.save(); render();
    if (LL.chat) LL.chat.render();
    if (LL.hub && LL.hub.render) LL.hub.render();
    LL.toast('昵称已更新', 'good');
  }

  async function changeStatus(who){
    const st = s();
    if (who === 'them'){
      const list = st.statuses || [];
      if (!list.length){ LL.toast('先在字卡库添加状态', 'warn'); return; }
      let next = LL.pick(list);
      if (list.length > 1){ let guard = 0; while (next === st.them.status && guard++ < 8) next = LL.pick(list); }
      st.them.status = next;
      LL.save(); render();
      if (LL.chat) LL.chat.render();
    } else {
      const v = await LL.prompt({title:'我的状态', value: st.me.status, placeholder:'写一条状态'});
      if (v == null) return;
      st.me.status = v.trim();
      LL.save(); render();
      if (LL.chat) LL.chat.render();
    }
  }

  function start(){
    if (started) return;
    started = true;
    const btn = $('#profileSettingsBtn');
    if (btn) btn.onclick = () => { if (LL.apps) LL.apps.openSettings(); };
    render();
  }

  LL.profile = {start, render};
})();