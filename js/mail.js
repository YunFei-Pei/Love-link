/* Love-Link · mailbox */
(function(){
  'use strict';
  const LL = window.LL;
  const esc = LL.esc;

  const DAY_MAX = 10;
  const HOUR = 60 * 60 * 1000;
  const TABS = [
    {key:'inbox', label:'他的来信'},
    {key:'sent', label:'我的寄出'},
    {key:'replies', label:'他的回信'}
  ];
  const EMPTY = {
    inbox: {icon:'mail', title:'还没有收到 TA 的来信', note:'TA 主动写信后会出现在这里'},
    sent: {icon:'send', title:'还没有寄出过信', note:'写一封信给 TA 吧'},
    replies: {icon:'quote', title:'还没有收到回信', note:'TA 回信后会出现在这里'}
  };
  let timer = null;
  let active = null;
  let mailTab = 'inbox';

  function st(){ return LL.state; }
  function settings(){ return LL.state.settings; }

  function ensure(){
    const s = st();
    if (!s) return null;
    if (!s.mailbox || typeof s.mailbox !== 'object'){
      s.mailbox = {letters:[], day:LL.todayKey(), sent:0, replied:0, nextProactiveAt:0};
    }
    const m = s.mailbox;
    if (!Array.isArray(m.letters)) m.letters = [];
    if (!m.day) m.day = LL.todayKey();
    if (m.sent == null) m.sent = 0;
    if (m.replied == null) m.replied = 0;
    if (m.nextProactiveAt == null) m.nextProactiveAt = 0;
    if (m.letterQuota == null || m.letterQuota < 0) m.letterQuota = pickQuota('mailTotal');
    return m;
  }

  function rollDay(){
    const m = ensure();
    if (!m) return;
    const today = LL.todayKey();
    if (m.day !== today){
      m.day = today;
      m.sent = 0;
      m.replied = 0;
      m.letterQuota = pickQuota('mailTotal');
      m.nextProactiveAt = Date.now() + LL.randInt(1, 5) * 60000;
      LL.save();
    }
  }

  function rangeOf(key){
    const set = settings();
    const min = LL.clamp(set[key + 'Min'] == null ? 0 : set[key + 'Min'], 0, DAY_MAX);
    const max = LL.clamp(set[key + 'Max'] == null ? min : set[key + 'Max'], min, DAY_MAX);
    return {min, max};
  }
  function pickQuota(key){
    const r = rangeOf(key);
    return LL.randInt(r.min, r.max);
  }
  function themToday(){
    const m = ensure();
    return m ? (m.sent || 0) + (m.replied || 0) : 0;
  }
  function canProactive(){
    const m = ensure();
    return !!m && (m.letterQuota || 0) > 0 && themToday() < m.letterQuota;
  }
  function canReply(){
    const m = ensure();
    return !!m && (m.letterQuota || 0) > 0 && themToday() < m.letterQuota;
  }

  function cardPool(){
    const s = st();
    if (!s) return [];
    return s.cards.filter(c => c && c.enabled && c.text && s.blockedGroups.indexOf(c.group) === -1);
  }
  function mailCardRange(){
    const set = settings();
    const min = LL.clamp(Math.round(Number(set.mailCardsMin) || 1), 1, 10);
    const max = LL.clamp(Math.round(Number(set.mailCardsMax) || min), min, 10);
    return {min, max};
  }
  function pickCards(){
    const pool = cardPool().slice();
    if (!pool.length) return [];
    const r = mailCardRange();
    const count = Math.min(pool.length, LL.randInt(r.min, r.max));
    const out = [];
    for (let i = 0; i < count; i++){
      const idx = LL.randInt(0, pool.length - 1);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  function unreadCount(){
    const m = ensure();
    if (!m) return 0;
    return m.letters.filter(l => l.from === 'them' && !l.read).length;
  }

  function updateBadge(){
    const badge = document.getElementById('mailBadge');
    const n = unreadCount();
    if (badge){
      badge.hidden = !n;
      badge.textContent = n > 9 ? '9+' : String(n);
    }
  }

  function inMailbox(){
    return LL.appStack.some(a => a && a.root && a.root.dataset.mail === '1');
  }

  function addThemLetter(cards, replyTo){
    const m = ensure();
    const list = (Array.isArray(cards) ? cards : [cards])
      .filter(c => c && String(c.text == null ? '' : c.text).trim());
    if (!m || !list.length) return null;
    const text = list.map(c => String(c.text).trim()).join('\n');
    const letter = {
      id: LL.uid(), from:'them', text, ts:Date.now(),
      read:false, cardId:list[0].id, cardIds:list.map(c => c.id), replyTo:replyTo || null,
      kind:replyTo ? 'reply' : 'proactive'
    };
    if (inMailbox()) letter.read = true;
    m.letters.push(letter);
    if (replyTo){
      m.replied = (m.replied || 0) + 1;
      const orig = m.letters.find(x => x.id === replyTo);
      if (orig){ orig.status = 'replied'; orig.repliedId = letter.id; }
    } else {
      m.sent = (m.sent || 0) + 1;
    }
    LL.save();
    updateBadge();
    if (!inMailbox()){
      if (settings().notify) LL.notify(st().them.name + ' 的来信', letter.text.slice(0, 60), st().them.avatar);
      LL.toast('收到一封新信', 'good');
    }
    rerender();
    return letter;
  }

  function sendLetter(text, replyTo){
    const m = ensure();
    const val = String(text || '').trim();
    if (!val){ LL.toast('先写点什么吧', 'warn'); return null; }
    const now = Date.now();
    const letter = {
      id: LL.uid(), from:'me', text:val, ts:now, read:true,
      status:'waiting', dueAt: now + LL.randInt(20, 120) * 1000,
      replyTo: replyTo || null
    };
    m.letters.push(letter);
    LL.save();
    if (!cardPool().length) LL.toast('字卡库为空，TA 可能无法回信', 'warn');
    else LL.toast('信已寄出', 'good');
    rerender();
    return letter;
  }

  /* partner replies to waiting letters, then maybe writes on its own */
  function tick(){
    if (!st()) return;
    rollDay();
    const m = ensure();
    if (!m) return;
    const now = Date.now();
    let changed = false;

    m.letters.forEach(letter => {
      if (letter.from !== 'me' || letter.status !== 'waiting') return;
      if (!letter.dueAt) letter.dueAt = (letter.ts || now) + LL.randInt(20, 120) * 1000;
      if (now > (letter.ts || now) + 24 * HOUR){
        letter.status = 'unanswered';
        changed = true;
        return;
      }
      if (now < letter.dueAt) return;
      if (!canReply()) return;
      const cards = pickCards();
      if (!cards.length) return;
      addThemLetter(cards, letter.id);
      changed = true;
    });

    if (!m.nextProactiveAt){
      m.nextProactiveAt = now + LL.randInt(1, 5) * 60000;
      changed = true;
    }
    if (now >= m.nextProactiveAt){
      if (canProactive()){
        const cards = pickCards();
        if (cards.length) addThemLetter(cards, null);
        m.nextProactiveAt = now + LL.randInt(30, 120) * 60000;
      } else {
        m.nextProactiveAt = now + 60 * 60000;
      }
      changed = true;
    }

    if (changed){ LL.save(); rerender(); }
    updateBadge();
  }

  function isReply(l){
    return l.from === 'them' && (l.kind === 'reply' || !!l.replyTo);
  }

  function tabOf(l){
    if (l.from === 'me') return 'sent';
    return isReply(l) ? 'replies' : 'inbox';
  }

  function statusLabel(l){
    if (l.from === 'them') return isReply(l) ? '回信' : '主动来信';
    if (l.status === 'replied') return '已回信';
    if (l.status === 'unanswered') return '未回信';
    return '等待回信';
  }

  function letterHTML(l){
    const m = ensure();
    const mine = l.from === 'me';
    const name = mine ? st().me.name : st().them.name;
    const cls = mine ? 'mine' : 'them';
    const tag = statusLabel(l);
    const orig = l.replyTo ? m.letters.find(x => x.id === l.replyTo) : null;
    return `<button class="mail-letter ${cls}${l.status === 'unanswered' ? ' unanswered' : ''}" data-mail-id="${esc(l.id)}">
      <div class="mail-letter-head">
        <span class="mail-from">${esc(name)}</span>
        <span class="mail-time">${esc(LL.fmtFull(l.ts))}</span>
      </div>
      <div class="mail-letter-text">${esc(l.text)}</div>
      ${orig ? `<div class="mail-letter-quote">回复：${esc(orig.text)}</div>` : ''}
      <div class="mail-letter-foot"><span class="mail-status">${esc(tag)}</span>${l.replyTo ? '<span class="mail-thread">回信</span>' : ''}</div>
    </button>`;
  }

  function paint(content){
    rollDay();
    const m = ensure();
    const letters = m.letters.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const groups = {inbox:[], sent:[], replies:[]};
    letters.forEach(l => groups[tabOf(l)].push(l));
    if (!groups[mailTab]) mailTab = 'inbox';
    const list = groups[mailTab];
    const empty = EMPTY[mailTab];
    const used = themToday();
    content.innerHTML = `<div class="mail-wrap">
      <div class="mail-hero">
        <div class="mail-hero-mark">${LL.icon('mail')}</div>
        <div class="mail-hero-copy">
          <div class="mail-hero-kicker">LOVE LETTERS</div>
          <h2>仅以此信代我拥抱你</h2>
        </div>
      </div>
      <div class="mail-quota">
        <span>今天 TA 已写 <b>${used}</b> / ${m.letterQuota || 0} 封</span>
        <span>主动 ${m.sent || 0} · 回信 ${m.replied || 0}</span>
      </div>
      <div class="mail-tabs">
        ${TABS.map(t => `<button data-mail-tab="${t.key}" class="${mailTab === t.key ? 'active' : ''}">${t.label}<i>${groups[t.key].length}</i></button>`).join('')}
      </div>
      ${mailTab === 'sent' ? `<button class="btn primary block mail-write" id="mailWriteBtn">${LL.icon('edit')}写一封信</button>` : ''}
      <div class="mail-list">${list.length ? list.map(letterHTML).join('') : `<div class="mail-empty">${LL.icon(empty.icon)}<p>${empty.title}<br>${empty.note}</p></div>`}</div>
    </div>`;
    const write = content.querySelector('#mailWriteBtn');
    if (write) write.onclick = () => compose();
    content.querySelectorAll('[data-mail-tab]').forEach(btn => {
      btn.onclick = () => { mailTab = btn.dataset.mailTab; paint(content); };
    });
    content.querySelectorAll('[data-mail-id]').forEach(btn => {
      btn.onclick = () => openLetter(btn.dataset.mailId);
    });
  }

  function rerender(){
    if (active && active.content && document.body.contains(active.content)) paint(active.content);
    updateBadge();
  }

  function markAllRead(){
    const m = ensure();
    if (!m) return;
    let changed = false;
    m.letters.forEach(l => {
      if (l.from === 'them' && !l.read){ l.read = true; changed = true; }
    });
    if (changed){ LL.save(); updateBadge(); }
  }

  function openLetter(id){
    const m = ensure();
    const l = m.letters.find(x => x.id === id);
    if (!l) return;
    if (l.from === 'them' && !l.read){ l.read = true; LL.save(); updateBadge(); }
    const orig = l.replyTo ? m.letters.find(x => x.id === l.replyTo) : null;
    const body = LL.el('div', 'mail-detail');
    body.innerHTML = `<div class="mail-detail-head"><span>${esc(l.from === 'me' ? st().me.name : st().them.name)}</span><time>${esc(LL.fmtFull(l.ts))}</time></div>
      ${orig ? `<div class="mail-detail-quote"><span>回复</span><p>${esc(orig.text)}</p></div>` : ''}
      <div class="mail-detail-text">${esc(l.text)}</div>
      <div class="mail-detail-status">${esc(statusLabel(l))}</div>`;
    const actions = [];
    if (l.from === 'them'){
      if (orig){
        actions.push({label:'查看原信', kind:'', keepOpen:true, onClick:() => {
          sheet.close();
          setTimeout(() => openLetter(orig.id), 80);
        }});
      }
      actions.push({label:'写回信', kind:'primary', keepOpen:true, onClick:() => {
        sheet.close();
        setTimeout(() => compose(l.id), 80);
      }});
    } else if (l.repliedId){
      actions.push({label:'查看回信', kind:'primary', keepOpen:true, onClick:() => {
        sheet.close();
        setTimeout(() => openLetter(l.repliedId), 80);
      }});
    }
    actions.push({label:'删除', kind:'', keepOpen:true, onClick: async () => {
      const ok = await LL.confirm({title:'删除信件', text:'这封信将被永久删除。', ok:'删除', danger:true});
      if (!ok) return;
      m.letters = m.letters.filter(x => x.id !== id);
      m.letters.forEach(x => {
        if (x.repliedId === id){ x.repliedId = null; x.status = 'waiting'; x.dueAt = Date.now() + 60000; }
      });
      LL.save();
      sheet.close();
      rerender();
    }});
    const sheet = LL.sheet({title:'信件', body, actions});
  }

  function compose(replyTo){
    const m = ensure();
    const orig = replyTo ? m.letters.find(x => x.id === replyTo) : null;
    const wrap = LL.el('div', 'mail-compose');
    wrap.innerHTML = `${orig ? `<div class="mail-reply-to"><span>回给 ${esc(st().them.name)}</span><p>${esc(orig.text)}</p></div>` : ''}
      <textarea class="input mail-textarea" rows="7" maxlength="2000" placeholder="写下想说的话…"></textarea>`;
    let sheet;
    const send = () => {
      const ta = wrap.querySelector('textarea');
      const letter = sendLetter(ta ? ta.value : '', replyTo);
      if (letter) sheet.close();
    };
    sheet = LL.sheet({
      title: orig ? '写回信' : '写一封信',
      body: wrap,
      actions: [
        {label:'取消', kind:'', keepOpen:true, onClick:() => sheet.close()},
        {label:'寄出', kind:'primary', keepOpen:true, onClick:send}
      ],
      onOpen: ({body}) => {
        const ta = body.querySelector('textarea');
        if (ta) setTimeout(() => ta.focus(), 120);
      }
    });
  }

  function open(){
    if (active) return;
    markAllRead();
    LL.openApp({
      title:'信箱', kicker:'MAILBOX',
      actions:[{icon:'edit', title:'写一封信', onClick:() => compose()}],
      render(content, api){
        api.root.dataset.mail = '1';
        active = {api, content};
        paint(content);
        return () => { if (active && active.api === api) active = null; };
      }
    });
  }

  function rollQuota(){
    const m = ensure();
    if (!m) return;
    m.letterQuota = pickQuota('mailTotal');
    LL.save();
    rerender();
  }

  function start(){
    if (timer) return;
    rollDay();
    ensure();
    LL.save();
    tick();
    timer = setInterval(tick, 15000);
  }

  LL.mail = { start, open, render: rerender, tick, rollQuota, unreadCount };
})();
