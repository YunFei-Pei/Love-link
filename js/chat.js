/* Love-Link · chat */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;
  const esc = LL.esc;

  let bound = false;
  let typing = false;
  let replyPending = false;
  let replyTimer = null;
  let typingTimer = null;
  let proactiveTimer = null;
  let seqToken = 0;
  let emojiOpen = false;
  let epTab = 'emoji';
  let epSrc = 'theirs';
  let longPressed = false;
  let pressTimer = null;
  let answerToken = 0;
  let call = null;

  const OPP_EMOJI = ['🥰','😘','🌙','✨','🫶','💗','🌸','☁️','🍰','🎧','🫧','🥺','😴','🌷','💌','🕯️','🌿','🍒','🧸','🦋','🌈','☕️','🎀','💫'];
  const OPP_KAO = ['(๑•̀ㅂ•́)و✧','(*≧ω≦)','(｡•́︿•̀｡)','(づ￣ ³￣)づ','( ˘ ³˘)♥','(ꈍᴗꈍ)','(๑>؂<๑)','(´;ω;｀)','(＾▽＾)','(≧∇≦)ﾉ','(｡･ω･｡)ﾉ♡','(っ˘ω˘ς )'];

  function st(){ return LL.state; }
  function settings(){ return LL.state.settings; }
  function messages(){ return LL.state.chat.messages; }

  function isChatVisible(){
    const s = document.querySelector('.screen.active');
    return !!s && s.dataset.screen === 'chat' && LL.appStack.length === 0 && !document.hidden;
  }
  function nearBottom(){
    const el = $('#chatScroll');
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 90;
  }
  function scrollBottom(smooth){
    const el = $('#chatScroll');
    if (!el) return;
    if (smooth) el.scrollTo({top: el.scrollHeight, behavior:'smooth'});
    else el.scrollTop = el.scrollHeight;
  }

  /* ---------------- header ---------------- */
  function renderHeader(){
    const s = st();
    const nameEl = $('#chatName');
    const statusEl = $('#chatStatus');
    const av = $('#chatAvatarBtn');
    if (nameEl) nameEl.textContent = s.them.name;
    if (statusEl) statusEl.textContent = s.them.status || '';
    if (av) av.innerHTML = LL.avatarHTML(s.them);
  }

  /* ---------------- render messages ---------------- */
  function isEmojiOnly(text){
    if (!text || text.length > 16) return false;
    try {
      if (!/\p{Extended_Pictographic}/u.test(text)) return false;
      return /^(?:\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}\u200D\uFE0F]|\s)+$/u.test(text);
    } catch(e){ return false; }
  }

  function receiptHTML(){
    const style = settings().readStyle;
    if (style === 'dot') return `<div class="read-receipt style-dot"><i class="dot"></i></div>`;
    if (style === 'check') return `<div class="read-receipt style-check">${LL.icon('checks')}</div>`;
    return `<div class="read-receipt">已读</div>`;
  }

  function bubbleHTML(m){
    let inner = '';
    if (m.quote && m.quote.text){
      inner += `<div class="quote"><span class="q-name">${esc(m.quote.name || '')}</span><span class="q-text">${esc(m.quote.text)}</span></div>`;
    }
    if (m.type === 'image'){
      inner += `<img src="${esc(m.src || '')}" alt="">`;
      return {cls:'image', inner};
    }
    if (m.type === 'sticker'){
      inner += `<img src="${esc(m.src || '')}" alt="">`;
      return {cls:'sticker', inner};
    }
    if (m.type === 'question' && m.question){
      const q = m.question;
      const opts = (q.options || []).map((o, i) =>
        `<div class="q-opt"><b>${String.fromCharCode(65 + i)}</b><span>${esc(o)}</span></div>`).join('');
      inner += `<div class="q-card">
        <span class="q-tag">Love-Link · Question</span>
        <div class="q-title">${esc(q.q)}</div>
        ${opts ? `<div class="q-opts">${opts}</div>` : ''}
      </div>`;
      return {cls:'question', inner};
    }
    if (m.type === 'answer'){
      inner += `<div class="answer-tag">${LL.icon('clipboard')}回答</div>${esc(m.answer || m.text || '')}`;
      return {cls:'', inner};
    }
    const bare = isEmojiOnly(m.text);
    inner += esc(m.text || '');
    return {cls: bare ? 'bare' : '', inner};
  }

  function renderMessages(force){
    const list = $('#chatList');
    if (!list) return;
    const s = st();
    const set = s.settings;
    const msgs = s.chat.messages;
    const stick = force === true || nearBottom();
    let html = '';
    let lastDay = '';
    const lastMe = msgs.slice().reverse().find(m => m.from === 'me');
    const lastMeId = lastMe ? lastMe.id : null;
    const shownReceipt = !!(lastMe && lastMe.read && set.showRead);

    let prevFrom = null;
    let prevTs = 0;
    msgs.forEach((m, i) => {
      const day = LL.dayKey(m.ts);
      if (set.showTime && day !== lastDay){
        html += `<div class="time-divider">${esc(LL.fmtDayFull(m.ts))}</div>`;
      }
      lastDay = day;
      if (m.type === 'system' || m.type === 'pat' || m.type === 'call'){
        const ico = m.type === 'call' ? LL.icon('phone') : '';
        html += `<div class="sys-msg ${m.type === 'pat' ? 'pat' : ''}${m.type === 'call' ? ' call' : ''}">${ico}<span>${esc(m.text)}</span></div>`;
        prevFrom = null;
        prevTs = m.ts;
        return;
      }
      const me = m.from === 'me';
      const b = bubbleHTML(m);
      const showAvatar = set.showAvatar;
      const customBubble = b.cls === '' ? (me ? 'message-sent' : 'message-received') : '';
      const grouped = prevFrom === m.from && (m.ts - prevTs) < 3 * 60 * 1000;
      const isLastRead = set.showRead && me && m.read && m.id === lastMeId;
      html += `<div class="msg ${me ? 'me' : 'them'}${showAvatar ? '' : ' hide-avatar'}${grouped ? ' grouped' : ''}" data-id="${m.id}">
        ${showAvatar ? LL.avatarHTML(me ? s.me : s.them) : ''}
        <div class="msg-main">
          <div class="bubble ${customBubble} ${b.cls}">${b.inner}${b.cls === '' ? '<span class="bubble-tail" aria-hidden="true"></span>' : ''}</div>
          ${set.showTime ? `<div class="msg-time">${esc(LL.fmtTime(m.ts))}</div>` : ''}
          ${isLastRead && shownReceipt ? receiptHTML() : ''}
        </div>
      </div>`;
      prevFrom = m.from;
      prevTs = m.ts;
    });

    if (typing){
      const txt = set.typingText || '';
      html += `<div class="typing">
        ${LL.avatarHTML(s.them)}
        <div class="typing-bubble">
          <span class="typing-dots"><i></i><i></i><i></i></span>
          ${txt ? `<span>${esc(txt)}</span>` : ''}
        </div>
      </div>`;
    }

    if (!msgs.length && !typing){
      html += `<div class="empty" style="margin:auto">
        ${LL.icon('chat')}
        <p>从一句「在吗」开始</p>
      </div>`;
    }

    list.innerHTML = html;
    if (stick) requestAnimationFrame(() => scrollBottom(false));
    updateScrollBtn();
  }

  function updateScrollBtn(){
    const btn = $('#scrollBottomBtn');
    const el = $('#chatScroll');
    if (!btn || !el) return;
    btn.hidden = el.scrollHeight - el.scrollTop - el.clientHeight < 180;
  }

  function render(){
    renderHeader();
    renderMessages();
  }

  /* ---------------- messages push ---------------- */
  function pushThemMessage(text, extra){
    const m = Object.assign({
      id: LL.uid(), from:'them', type:'text', text, ts: Date.now(), read: false
    }, extra || {});
    messages().push(m);
    LL.save();
    typing = false;
    render();
    notifyIncoming(m);
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function notifyIncoming(m){
    const s = st();
    if (!isChatVisible() && s.settings.notify){
      const body = m.type === 'image' || m.type === 'sticker' ? '[表情]' : (m.answer || m.text || '');
      LL.notify(s.them.name, body, s.them.avatar);
      if (!document.hidden) LL.toast(`${s.them.name}：${body.slice(0, 18)}`);
    }
    if (navigator.vibrate && !document.hidden){ try { navigator.vibrate(12); } catch(e){} }
  }

  function markMeRead(){
    let changed = false;
    messages().forEach(m => { if (m.from === 'me' && !m.read){ m.read = true; changed = true; } });
    if (changed){ LL.save(); render(); }
  }

  /* ---------------- reply engine ---------------- */
  function eligibleCards(){
    const s = st();
    return s.cards.filter(c => c.enabled && c.text && s.blockedGroups.indexOf(c.group) === -1);
  }

  function randomSep(){
    const raw = (settings().separators || '，。～…');
    const arr = Array.from(raw).filter(x => x.trim());
    return arr.length ? LL.pick(arr) : '，';
  }

  function combineCards(cards){
    const sep = randomSep();
    const parts = cards.map(c => c.text);
    return parts.map((t, i) => i < parts.length - 1
      ? t.replace(/[\s。！？!?～~，,、…]+$/g, '')
      : t).join(sep);
  }

  function takeCards(pool, n, used){
    const avail = pool.filter(c => !used.has(c.text));
    const src = avail.length ? avail : pool;
    const picked = LL.shuffle(src).slice(0, Math.min(n, src.length));
    picked.forEach(c => used.add(c.text));
    return picked;
  }

  function buildReplyTexts(){
    const pool = eligibleCards();
    if (!pool.length) return [];
    const set = settings();
    const used = new Set();
    if (set.multiSentence){
      const n = LL.clamp(LL.randInt(2, Math.max(2, set.mergeCount || 2)), 2, 10);
      const cards = takeCards(pool, n, used);
      return [combineCards(cards)];
    }
    const count = LL.randInt(1, 3);
    const out = [];
    for (let i = 0; i < count; i++){
      if (set.merge && (set.mergeCount || 1) > 1){
        const n = LL.clamp(LL.randInt(1, set.mergeCount), 1, 10);
        const cards = takeCards(pool, n, used);
        if (cards.length) out.push(combineCards(cards));
      } else {
        const cards = takeCards(pool, 1, used);
        if (cards.length) out.push(cards[0].text);
      }
    }
    return out;
  }

  function pickQuote(){
    const set = settings();
    if (!set.quote) return null;
    if (Math.random() * 100 >= LL.clamp(set.quoteRate, 0, 100)) return null;
    const mine = messages().filter(m => m.from === 'me' && m.type !== 'system' && m.text).slice(-10);
    const m = LL.pick(mine);
    if (!m) return null;
    return {name: st().me.name, text: m.text, id: m.id};
  }

  async function runReply(){
    const token = ++seqToken;
    const texts = buildReplyTexts();
    if (!texts.length){ replyPending = false; return; }
    const quote = pickQuote();
    replyPending = true;
    for (let i = 0; i < texts.length; i++){
      if (token !== seqToken) return;
      if (i > 0){
        typing = true;
        render();
        await LL.sleep(LL.randInt(650, 1500));
        if (token !== seqToken) return;
        typing = false;
      }
      pushThemMessage(texts[i], i === 0 && quote ? {quote} : null);
      if (i < texts.length - 1) await LL.sleep(LL.randInt(140, 380));
    }
    replyPending = false;
  }

  function replyDelayMs(){
    const set = settings();
    const min = LL.clamp(set.delayMin, 1, 240);
    const max = LL.clamp(set.delayMax, 1, 240);
    return LL.randInt(Math.min(min, max), Math.max(min, max)) * 1000;
  }

  function triggerReply(){
    if (!st()) return;
    if (replyPending){ return; }
    const set = settings();
    const delayMs = replyDelayMs();
    replyPending = true;

    if (set.readIgnore && Math.random() * 100 < LL.clamp(set.readIgnoreRate, 0, 100)){
      markMeRead();
      replyPending = false;
      return;
    }

    markMeRead();
    const showAt = Math.max(350, Math.min(delayMs - 650, delayMs * 0.55));
    clearTimeout(typingTimer);
    clearTimeout(replyTimer);
    typingTimer = setTimeout(() => {
      if (!replyPending) return;
      typing = true;
      render();
    }, showAt);
    replyTimer = setTimeout(() => {
      typing = false;
      runReply();
    }, delayMs);
  }

  /* ---------------- proactive ---------------- */
  function scheduleProactive(){
    clearTimeout(proactiveTimer);
    if (!st() || !settings().proactive) return;
    const min = LL.clamp(settings().proactiveMin, 1, 1440);
    const max = LL.clamp(settings().proactiveMax, 1, 1440);
    const wait = LL.randInt(Math.min(min, max), Math.max(min, max)) * 60000;
    proactiveTimer = setTimeout(() => {
      if (!st() || !settings().proactive) return;
      proactiveSend();
      scheduleProactive();
    }, wait);
  }

  async function proactiveSend(){
    if (replyPending || typing){ scheduleProactive(); return; }
    if (Math.random() < patChance()){ patThemToMe(); return; }
    if (Math.random() < 0.10){ startIncomingCall(); return; }
    replyPending = true;
    typing = true;
    render();
    await LL.sleep(replyDelayMs());
    typing = false;
    await runReply();
  }

  /* ---------------- poke: partner sends 1-3 messages ---------------- */
  let poking = false;
  async function pokeBurst(){
    if (!st() || poking) return;
    if (replyPending || typing){ LL.toast('TA 正在输入…'); return; }
    const pool = eligibleCards();
    if (!pool.length){ LL.toast('字卡库还是空的', 'warn'); return; }
    poking = true;
    replyPending = true;
    const n = LL.randInt(1, 3);
    const used = new Set();
    try {
      for (let i = 0; i < n; i++){
        typing = true;
        render();
        await LL.sleep(replyDelayMs());
        typing = false;
        const cards = takeCards(pool, 1, used);
        if (!cards.length) break;
        pushThemMessage(cards[0].text);
        if (i < n - 1) await LL.sleep(LL.randInt(420, 900));
      }
    } finally {
      typing = false;
      replyPending = false;
      poking = false;
      render();
    }
    if (LL.chat && LL.chat.scrollBottom) LL.chat.scrollBottom(true);
  }

  /* ---------------- pat ---------------- */
  function patChance(){ return LL.randInt(3, 5) / 100; }
  function patEmojiMine(){
    const v = String((settings().patEmojiMine || settings().patEmoji || settings().patEmojiFirst || '🥰') || '').trim();
    return v || '🥰';
  }
  function patEmojiTheirs(){
    const v = String((settings().patEmojiTheirs || settings().patEmoji || settings().patEmojiLast || '🥰') || '').trim();
    return v || '🥰';
  }
  function renderPat(tpl, actor, target){
    let s = String(tpl || '').trim();
    if (!s) s = '拍了拍你';
    if (settings().patConvert){
      s = s.replace(/我/g, actor.name).replace(/你/g, target.name);
      if (s.indexOf(actor.name) === -1) s = actor.name + ' ' + s;
    } else {
      if (!/^我/.test(s) && s.indexOf(actor.name) !== 0) s = actor.name + ' ' + s;
    }
    return s;
  }

  function pushSystem(text, type){
    messages().push({id: LL.uid(), from:'system', type: type || 'system', text, ts: Date.now(), read: true});
    LL.save();
    render();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function patMeToThem(){
    if (!st()) return;
    const list = st().pats.mine && st().pats.mine.length ? st().pats.mine : ['拍了拍你'];
    sendPat(LL.pick(list));
  }

  function sendPat(tpl){
    if (!st()) return;
    const pe = patEmojiMine();
    const text = [pe, renderPat(tpl, st().me, st().them), pe].filter(Boolean).join(' ');
    pushSystem(text, 'pat');
    const av = $('#chatAvatarBtn');
    if (av){ av.classList.remove('patting'); void av.offsetWidth; av.classList.add('patting'); }
    if (navigator.vibrate){ try { navigator.vibrate(18); } catch(e){} }
    if (Math.random() < patChance()){
      setTimeout(() => { if (st()) patThemToMe(); }, LL.randInt(1500, 3200));
    }
  }

  function openPatPicker(){
    if (!st()) return;
    const s = st();
    const list = (s.pats.mine || []).filter(Boolean);
    let api;
    const body = LL.el('div', 'sheet-list');
    if (list.length){
      list.forEach(tpl => {
        const label = renderPat(tpl, s.me, s.them);
        const b = LL.el('button', 'sheet-item', `${LL.icon('hand')}<span>${esc(label)}</span>`);
        b.onclick = () => { api.close(); setTimeout(() => sendPat(tpl), 80); };
        body.appendChild(b);
      });
    } else {
      const empty = LL.el('div', 'ep-empty', '还没有设置拍一拍');
      body.appendChild(empty);
    }
    const manage = LL.el('button', 'sheet-item', `${LL.icon('settings')}<span>管理拍一拍</span>`);
    manage.onclick = () => {
      api.close();
      if (LL.switchTab) LL.switchTab('cards');
      if (LL.cards && LL.cards.setPane) LL.cards.setPane('pats');
    };
    body.appendChild(manage);
    api = LL.sheet({title:'拍一拍', body});
  }

  function patThemToMe(){
    if (!st()) return;
    const list = st().pats.theirs && st().pats.theirs.length ? st().pats.theirs : ['拍了拍你'];
    const pe = patEmojiTheirs();
    const text = [pe, renderPat(LL.pick(list), st().them, st().me), pe].filter(Boolean).join(' ');
    pushSystem(text, 'pat');
    if (!isChatVisible() && settings().notify){
      LL.notify(st().them.name, text, st().them.avatar);
    }
  }

  /* ---------------- notifications helper ---------------- */
  function previewOf(m){
    if (!m) return '';
    if (m.type === 'image' || m.type === 'sticker') return '[表情]';
    return (m.answer || m.text || '').slice(0, 80);
  }

  /* ---------------- chat events ---------------- */
  function bindChat(){
    if (bound) return;
    bound = true;

    $('#chatAvatarBtn').addEventListener('click', openPatPicker);
    $('#chatMore').addEventListener('click', openChatMenu);

    const input = $('#msgInput');
    const composer = $('#composer');
    input.addEventListener('input', updateComposer);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing){
        e.preventDefault();
        sendFromInput();
      }
    });
    const callBtn = $('#callBtn');
    if (callBtn) callBtn.addEventListener('click', () => startCall(true));
    const pokeBtn = $('#pokeBtn');
    if (pokeBtn) pokeBtn.addEventListener('click', () => {
      pokeBtn.classList.remove('poking');
      void pokeBtn.offsetWidth;
      pokeBtn.classList.add('poking');
      pokeBurst();
    });
    const sendBtn = $('#sendBtn');
    if (sendBtn) sendBtn.addEventListener('click', sendFromInput);
    $('#emojiBtn').addEventListener('click', () => toggleEmoji());
    $('#plusBtn').addEventListener('click', openPlusMenu);
    $('#scrollBottomBtn').addEventListener('click', () => scrollBottom(true));

    const scroller = $('#chatScroll');
    scroller.addEventListener('scroll', updateScrollBtn, {passive:true});

    const list = $('#chatList');
    list.addEventListener('pointerdown', e => {
      const msg = e.target.closest('.msg');
      if (!msg) return;
      longPressed = false;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        longPressed = true;
        openMessageMenu(msg.dataset.id);
      }, 520);
    });
    ['pointerup','pointercancel','pointerleave'].forEach(ev => {
      list.addEventListener(ev, () => clearTimeout(pressTimer));
    });
    list.addEventListener('click', e => {
      if (longPressed){ longPressed = false; return; }
      const avatar = e.target.closest('.msg.them .avatar');
      if (avatar){ openPatPicker(); return; }
      const bubble = e.target.closest('.bubble');
      if (!bubble) return;
      const msg = bubble.closest('.msg');
      if (!msg) return;
      if (msg.classList.contains('me')) openMessageMenu(msg.dataset.id);
      else msg.classList.toggle('show-time');
    });

    document.addEventListener('pointerdown', e => {
      if (!emojiOpen) return;
      const panel = $('#emojiPanel');
      if (panel && panel.contains(e.target)) return;
      if (e.target.closest('#emojiBtn') || e.target.closest('#plusBtn')) return;
      if (e.target.closest('.sheet') || e.target.closest('.modal')) return;
      closeEmoji();
    }, true);
  }

  function updateComposer(){
    const input = $('#msgInput');
    const composer = $('#composer');
    if (!input || !composer) return;
    const hasText = !!input.value.trim();
    composer.classList.toggle('has-text', hasText);
    const sendBtn = $('#sendBtn');
    if (sendBtn){
      if (hasText) sendBtn.removeAttribute('hidden');
      else sendBtn.setAttribute('hidden', '');
    }
    input.style.height = 'auto';
    input.style.height = Math.min(108, input.scrollHeight) + 'px';
  }

  function sendFromInput(){
    const input = $('#msgInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    updateComposer();
    closeEmoji();
    sendText(text);
  }

  function sendText(text){
    if (!st()) return;
    messages().push({id: LL.uid(), from:'me', type:'text', text, ts: Date.now(), read: false});
    LL.save();
    LL.sound.play();
    render(true);
    triggerReply();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function sendImage(src){
    messages().push({id: LL.uid(), from:'me', type:'image', src, text:'[图片]', ts: Date.now(), read: false});
    if (LL.state && LL.state.stickers && Array.isArray(LL.state.stickers.images)){
      LL.state.stickers.images.push({id: LL.uid(), url: src, ts: Date.now()});
    }
    LL.save();
    LL.sound.play();
    render(true);
    triggerReply();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function sendSticker(src){
    messages().push({id: LL.uid(), from:'me', type:'sticker', src, text:'[表情]', ts: Date.now(), read: false});
    LL.save();
    LL.sound.play();
    render(true);
    triggerReply();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  /* ---------------- emoji panel ---------------- */
  function toggleEmoji(forceTab){
    if (forceTab) epTab = forceTab;
    if (emojiOpen && !forceTab){ closeEmoji(); return; }
    emojiOpen = true;
    buildEmojiPanel();
    $('#emojiPanel').hidden = false;
  }
  function closeEmoji(){
    emojiOpen = false;
    const p = $('#emojiPanel');
    if (p) p.hidden = true;
  }

  function ensureStickers(){
    const s = st();
    if (!s.stickers || typeof s.stickers !== 'object') s.stickers = {emoji:[], kao:[], images:[]};
    if (!s.stickers.theirs || typeof s.stickers.theirs !== 'object') s.stickers.theirs = {emoji:[], kao:[], images:[]};
    ['emoji','kao','images'].forEach(k => {
      if (!Array.isArray(s.stickers[k])) s.stickers[k] = [];
      if (!Array.isArray(s.stickers.theirs[k])) s.stickers.theirs[k] = [];
    });
    return s;
  }

  function buildEmojiPanel(){
    const panel = $('#emojiPanel');
    if (!panel) return;
    const s = ensureStickers();
    const mineName = (s.me && s.me.name) || '我';
    const theirName = (s.them && s.them.name) || '对方';
    panel.innerHTML = '';
    const sourceTabs = LL.el('div', 'ep-src-tabs');
    [['theirs', theirName], ['mine', mineName]].forEach(([k, label]) => {
      const b = LL.el('button', 'ep-src-tab' + (epSrc === k ? ' active' : ''), esc(label));
      b.onclick = () => { epSrc = k; buildEmojiPanel(); };
      sourceTabs.appendChild(b);
    });
    const tabs = LL.el('div', 'ep-tabs');
    [['emoji','Emoji'],['kao','颜文字'],['images','表情包']].forEach(([k, label]) => {
      const b = LL.el('button', 'ep-tab' + (epTab === k ? ' active' : ''), label);
      b.onclick = () => { epTab = k; buildEmojiPanel(); };
      tabs.appendChild(b);
    });
    const body = LL.el('div', 'ep-body');
    const foot = LL.el('div', 'ep-foot');
    const pool = epSrc === 'mine' ? s.stickers : s.stickers.theirs;
    const list = pool[epTab] || [];
    if (epTab === 'images'){
      const grid = LL.el('div', 'ep-grid img');
      list.forEach(item => {
        const cell = LL.el('button', 'ep-cell img');
        cell.innerHTML = `<img src="${esc(item.url)}" alt="">`;
        cell.onclick = () => sendSticker(item.url);
        grid.appendChild(cell);
      });
      if (!list.length){
        grid.appendChild(LL.el('div', 'ep-empty', epSrc === 'mine' ? '还没有表情包' : `还没有${esc(theirName)}的表情包`));
      }
      body.appendChild(grid);
      foot.innerHTML = `<span>${list.length} 个表情</span>`;
    } else if (epTab === 'kao'){
      const grid = LL.el('div', 'ep-grid kao');
      list.forEach(t => {
        const cell = LL.el('button', 'ep-cell kao', esc(t));
        cell.onclick = () => insertText(t);
        grid.appendChild(cell);
      });
      if (!list.length) grid.appendChild(LL.el('div', 'ep-empty', '还没有颜文字'));
      body.appendChild(grid);
      foot.innerHTML = `<span>${list.length} 个颜文字</span>`;
    } else {
      const grid = LL.el('div', 'ep-grid');
      list.forEach(t => {
        const cell = LL.el('button', 'ep-cell', esc(t));
        cell.onclick = () => insertText(t);
        grid.appendChild(cell);
      });
      if (!list.length) grid.appendChild(LL.el('div', 'ep-empty', '还没有 Emoji'));
      body.appendChild(grid);
      foot.innerHTML = `<span>${list.length} 个 Emoji</span>`;
    }
    const add = LL.el('button', 'ep-add', epTab === 'images' ? '+ 添加表情包' : '+ 添加表情');
    add.onclick = () => addEmojiItem();
    const manage = LL.el('button', null, '管理表情');
    manage.onclick = () => {
      closeEmoji();
      if (LL.switchTab) LL.switchTab('cards');
      if (LL.cards && LL.cards.setPane) LL.cards.setPane('stickers');
    };
    foot.appendChild(add);
    foot.appendChild(manage);
    panel.append(sourceTabs, tabs, body, foot);
  }

  async function addEmojiItem(){
    const s = ensureStickers();
    if (epTab === 'images'){
      const img = await LL.pickImage({max: 800, quality:.86});
      if (!img) return;
      s.stickers.images.push({id: LL.uid(), url: img, ts: Date.now()});
      LL.save();
      buildEmojiPanel();
      LL.toast('已添加到我的表情包', 'good');
      return;
    }
    const t = await LL.prompt({
      title: '添加表情',
      placeholder: epTab === 'kao' ? '输入颜文字，如 (｡•́︿•̀｡)' : '输入一个 emoji，如 🥰'
    });
    if (t == null) return;
    const v = String(t || '').trim();
    if (!v) return;
    const list = s.stickers[epTab];
    if (list.indexOf(v) !== -1){ LL.toast('已存在', 'warn'); return; }
    list.push(v);
    LL.save();
    buildEmojiPanel();
    LL.toast('已添加', 'good');
  }

  function insertText(t){
    const input = $('#msgInput');
    const start = input.selectionStart == null ? input.value.length : input.selectionStart;
    const end = input.selectionEnd == null ? input.value.length : input.selectionEnd;
    input.value = input.value.slice(0, start) + t + input.value.slice(end);
    const pos = start + t.length;
    input.selectionStart = input.selectionEnd = pos;
    updateComposer();
  }

  /* ---------------- plus menu ---------------- */
  function openPlusMenu(){
    closeEmoji();
    let api;
    const body = LL.el('div', 'sheet-list');
    const items = [
      {icon:'image', label:'相册', action: async () => {
        const img = await LL.pickImage({max: 1400, quality:.82});
        if (img) sendImage(img);
      }},
      {icon:'smile', label:'表情包', action: () => setTimeout(() => toggleEmoji('images'), 120)},
      {icon:'clipboard', label:'问卷', action: () => { if (LL.apps && LL.apps.openQuestionnaire) LL.apps.openQuestionnaire(); }},
      {icon:'trash', label:'清空聊天记录', danger:true, action: () => { api.close(); clearChat(); }}
    ];
    items.forEach(it => {
      const b = LL.el('button', 'sheet-item' + (it.danger ? ' danger' : ''), `${LL.icon(it.icon)}<span>${it.label}</span>`);
      b.onclick = () => { api.close(); it.action(); };
      body.appendChild(b);
    });
    api = LL.sheet({title:'更多', body});
  }

  function openQuickCards(){
    let api;
    const body = LL.el('div');
    const search = LL.el('div', 'search-box');
    search.style.marginBottom = '10px';
    search.innerHTML = `${LL.icon('search')}<input placeholder="搜索字卡">`;
    const listBox = LL.el('div', 'sheet-list');
    body.append(search, listBox);
    const inp = search.querySelector('input');
    function paint(){
      const q = inp.value.trim().toLowerCase();
      listBox.innerHTML = '';
      const cards = st().cards.filter(c => c.enabled && (!q || c.text.toLowerCase().includes(q)));
      cards.slice(0, 120).forEach(c => {
        const b = LL.el('button', 'sheet-item', `<span>${esc(c.text)}<span class="s-sub">${esc(c.group)}</span></span>`);
        b.onclick = () => { api.close(); sendText(c.text); };
        listBox.appendChild(b);
      });
      if (!cards.length) listBox.appendChild(LL.el('div', 'ep-empty', '没有找到字卡'));
    }
    inp.addEventListener('input', paint);
    paint();
    api = LL.sheet({title:'快速发送字卡', body, showClose:true});
  }

  /* ---------------- chat menu ---------------- */
  function openChatMenu(){
    let api;
    const body = LL.el('div', 'sheet-list');
    const items = [
      {icon:'trash', label:'清空聊天记录', danger:true, action: () => { api.close(); clearChat(); }},
      {icon:'wallpaper', label:st().settings.chatBg ? '更换聊天背景' : '设置聊天背景', action: async () => {
        const img = await LL.pickImage({max: 1600, quality:.85});
        if (img){ st().settings.chatBg = img; LL.save(); LL.applyChatBg(); LL.toast('背景已更换', 'good'); }
      }},
      {icon:'refresh', label:'恢复默认背景', action: () => {
        st().settings.chatBg = ''; LL.save(); LL.applyChatBg(); LL.toast('已恢复', 'good');
      }},
      {icon:'settings', label:'聊天设置', action: () => { if (LL.apps && LL.apps.openSettings) LL.apps.openSettings(); }}
    ];
    items.forEach(it => {
      const b = LL.el('button', 'sheet-item' + (it.danger ? ' danger' : ''), `${LL.icon(it.icon)}<span>${it.label}</span>`);
      b.onclick = () => { api.close(); it.action(); };
      body.appendChild(b);
    });
    api = LL.sheet({title:'聊天', body});
  }

  async function clearChat(){
    const ok = await LL.confirm({title:'清空聊天记录', text:'所有消息都会被删除，无法恢复。', ok:'清空', danger:true});
    if (!ok) return;
    stopTimers();
    st().chat.messages = [];
    LL.save();
    typing = false;
    render(true);
    LL.toast('已清空', 'good');
    scheduleProactive();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  /* ---------------- message menu ---------------- */
  function getMsg(id){ return messages().find(m => m.id === id); }

  function openMessageMenu(id){
    const m = getMsg(id);
    if (!m) return;
    const me = m.from === 'me';
    let api;
    const body = LL.el('div', 'sheet-list');
    const items = [];
    if (me){
      items.push({icon:'cards', label:`让 ${st().them.name} 收进字卡库`, action: () => setTimeout(() => addCardFromMessage(m), 80)});
    }
    if (m.text || m.answer){
      items.push({icon:'copy', label:'复制', action: () => copyText(m.answer || m.text)});
    }
    items.push({icon:'clock', label:'显示时间', action: () => {
      const el = document.querySelector(`.msg[data-id="${m.id}"]`);
      if (el) el.classList.add('show-time');
    }});
    items.push({icon:'trash', label:'删除这条消息', danger:true, action: () => { api.close(); deleteMessage(m.id); }});

    const head = LL.el('div', 'msg-preview', me
      ? `<span>${esc(st().me.name)}</span><p>${esc(m.type === 'image' || m.type === 'sticker' ? '[表情]' : (m.text || ''))}</p>`
      : `<span>${esc(st().them.name)}</span><p>${esc(m.type === 'image' || m.type === 'sticker' ? '[表情]' : (m.text || ''))}</p>`);
    head.style.cssText = 'padding:2px 2px 12px;border-bottom:1px solid var(--line);margin-bottom:4px';
    head.querySelector('span').style.cssText = 'font-size:.62rem;color:var(--text-3);letter-spacing:.08em';
    head.querySelector('p').style.cssText = 'font-size:.82rem;margin-top:5px;line-height:1.5;color:var(--text-2);max-height:70px;overflow:hidden';
    body.appendChild(head);

    items.forEach(it => {
      const b = LL.el('button', 'sheet-item' + (it.danger ? ' danger' : ''), `${LL.icon(it.icon)}<span>${it.label}</span>`);
      b.onclick = () => { api.close(); it.action(); };
      body.appendChild(b);
    });
    api = LL.sheet({title:'消息', body});
  }

  function copyText(text){
    const done = () => LL.toast('已复制', 'good');
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done){
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch(e){ LL.toast('复制失败', 'bad'); }
    ta.remove();
  }

  async function deleteMessage(id){
    const ok = await LL.confirm({title:'删除消息', text:'这条消息将被永久删除。', ok:'删除', danger:true});
    if (!ok) return;
    LL.state.chat.messages = messages().filter(m => m.id !== id);
    LL.save();
    render();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function addCardFromMessage(m){
    const s = st();
    const text = LL.norm(m.text || m.answer || '');
    if (!text){ LL.toast('这句话不能收进字卡库', 'warn'); return; }
    const groups = s.groups.slice();
    if (groups.indexOf('未分组') === -1) groups.push('未分组');
    const wrap = LL.el('div');
    wrap.innerHTML = `
      <div class="msg-preview" style="padding:0 2px 12px;border-bottom:1px solid var(--line);margin-bottom:12px">
        <span style="font-size:.62rem;color:var(--text-3);letter-spacing:.08em">${esc(s.them.name)} 选中了你说过的话</span>
        <p style="font-size:.86rem;margin-top:6px;line-height:1.6;color:var(--text)">${esc(text)}</p>
      </div>
      <div class="field">
        <label>收进分组</label>
        <select class="input">${groups.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}</select>
      </div>`;
    const sel = wrap.querySelector('select');
    let api;
    const add = () => {
      const group = sel.value;
      const dup = s.cards.some(c => LL.norm(c.text) === LL.norm(text));
      if (dup){ LL.toast('字卡已存在', 'warn'); return; }
      s.cards.unshift({id: LL.uid(), text, group, enabled:true, ts: Date.now()});
      if (group !== '未分组' && s.groups.indexOf(group) === -1) s.groups.push(group);
      LL.save();
      if (LL.cards && LL.cards.render) LL.cards.render();
      LL.toast('已收进字卡库', 'good');
      api.close();
      setTimeout(() => {
        if (!st()) return;
        const short = text.length > 22 ? text.slice(0, 22) + '…' : text;
        pushSystem(`${s.them.name} 把你说的「${short}」收进了字卡库。`);
      }, 160);
    };
    api = LL.sheet({
      title:'收进字卡库', body: wrap,
      actions:[{label:'取消', kind:'', keepOpen:true, onClick:() => api.close()},
               {label:'收进', kind:'primary', keepOpen:true, onClick:add}]
    });
  }

  /* ---------------- question / answer ---------------- */
  function pushQuestion(question){
    const m = {
      id: LL.uid(), from:'me', type:'question', text: question.q,
      question, ts: Date.now(), read:false
    };
    messages().push(m);
    LL.save();
    LL.sound.play();
    render(true);
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
    return m;
  }

  function answerText(question){
    if (question.type === 'text'){
      const pool = eligibleCards();
      return pool.length ? LL.pick(pool).text : '';
    }
    if (question.type === 'single'){
      return LL.pick(question.options || []) || '都可以。';
    }
    if (question.type === 'multiple'){
      const opts = LL.shuffle(question.options || []);
      const n = LL.clamp(question.correctCount || 1, 1, opts.length);
      return opts.slice(0, n).join('、');
    }
    return '嗯。';
  }

  function scheduleAnswer(question, minSec, maxSec){
    const min = LL.clamp(minSec, 1, 600);
    const max = LL.clamp(maxSec, 1, 600);
    const delay = LL.randInt(Math.min(min, max), Math.max(min, max)) * 1000;
    const token = ++answerToken;
    setTimeout(() => {
      if (token !== answerToken) return;
      typing = true;
      render();
    }, Math.max(400, delay - 1000));
    setTimeout(() => {
      if (token !== answerToken) return;
      typing = false;
      const ans = answerText(question);
      if (!ans){ render(); return; }
      pushThemMessage(ans, {
        type:'answer',
        answer: ans,
        quote: {name: st().me.name, text: question.q, id: ''}
      });
    }, delay);
  }

  /* ---------------- voice call ---------------- */
  function callInviteText(meName, themName, fromMe){
    const inviter = fromMe ? String(meName || '') : String(themName || '');
    const other = fromMe ? String(themName || '') : String(meName || '');
    return `${inviter}邀请${other}语音通话`;
  }
  function fmtCall(sec){
    sec = Math.max(0, Math.floor(sec || 0));
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }

  function startCall(fromMe){
    if (!st()) return;
    if (call){ expandCall(); return; }
    const host = document.getElementById('phone');
    if (!host) return;
    const s = st();
    const layer = LL.el('div', 'call-layer');
    const voiceBg = String((s.settings && s.settings.callVoiceBg) || '');
    if (voiceBg){
      layer.classList.add('has-bg');
      layer.style.backgroundImage = `url("${voiceBg}")`;
    }
    layer.innerHTML = `
      <div class="call-top">
        <button class="call-minimize" id="callMinBtn" aria-label="缩小">${LL.icon('minimize')}</button>
        <div class="call-state" id="callState">${fromMe ? '正在呼叫…' : '来电…'}</div>
        <div class="call-spacer"></div>
      </div>
      <div class="call-person">
        <div class="call-name">${esc(s.them.name)}</div>
        <div class="call-status" id="callStatus">${esc(callInviteText(s.me.name, s.them.name, fromMe))}</div>
        <div class="call-timer" id="callTimer"></div>
        <div class="call-wave"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="call-video" id="callVideo" hidden>
        <div class="cv-avatar">${LL.avatarHTML(s.them)}</div>
      </div>
      <div class="call-actions">
        <div class="call-act-row">
          <button class="call-hangup" id="callHangup" aria-label="挂断">${LL.icon('phone')}</button>
          ${fromMe ? '' : `<button class="call-answer" id="callAnswer" aria-label="接听">${LL.icon('phone')}</button>`}
        </div>
      </div>`;
    const mini = LL.el('div', 'call-mini');
    mini.innerHTML = `<span class="cm-dot"></span><span class="cm-avatar">${LL.avatarHTML(s.them)}</span>
      <span class="cm-copy"><b>${esc(s.them.name)}</b><span id="callMiniText">${fromMe ? '正在呼叫…' : '来电…'}</span></span>`;
    host.append(layer, mini);
    requestAnimationFrame(() => layer.classList.add('open'));

    call = {layer, mini, seconds:0, connected:false, muted:false, speaker:false, video:false, timer:null, answerTimer:null, fromMe:!!fromMe};
    const $q = sel => layer.querySelector(sel);

    $q('#callMinBtn').onclick = minimizeCall;
    $q('#callHangup').onclick = endCall;
    const answerBtn = $q('#callAnswer');
    if (answerBtn) answerBtn.onclick = answerCall;
    initMiniDrag(mini);
    if (!fromMe){
      call.layer.classList.add('incoming');
    } else {
      call.answerTimer = setTimeout(connectCall, LL.randInt(1900, 3600));
    }
  }

  function answerCall(){
    if (!call || call.connected) return;
    clearTimeout(call.answerTimer);
    call.layer.classList.remove('incoming');
    connectCall();
  }

  function startIncomingCall(){
    startCall(false);
  }

  function applyCallBgs(){
    if (!call) return;
    const voiceBg = String((st().settings && st().settings.callVoiceBg) || '');
    if (voiceBg){
      call.layer.classList.add('has-bg');
      call.layer.style.backgroundImage = `url("${voiceBg}")`;
    } else {
      call.layer.classList.remove('has-bg');
      call.layer.style.backgroundImage = '';
    }
  }

  function connectCall(){
    if (!call) return;
    call.connected = true;
    call.layer.classList.add('connected');
    call.layer.classList.remove('incoming');
    const answerBtn = call.layer.querySelector('#callAnswer');
    if (answerBtn) answerBtn.remove();
    const state = call.layer.querySelector('#callState');
    const status = call.layer.querySelector('#callStatus');
    if (state) state.textContent = '语音通话';
    if (status) status.textContent = '通话中';
    updateCallDuration();
    clearInterval(call.timer);
    call.timer = setInterval(updateCallDuration, 1000);
    pushSystem('通话已接通', 'call');
    if (navigator.vibrate){ try { navigator.vibrate(24); } catch(e){} }
  }

  function updateCallDuration(){
    if (!call) return;
    const timer = call.layer.querySelector('#callTimer');
    if (timer) timer.textContent = fmtCall(call.seconds);
    const mt = call.mini.querySelector('#callMiniText');
    if (mt) mt.textContent = '通话中 ' + fmtCall(call.seconds);
    if (call.connected) call.seconds++;
  }

  function initMiniDrag(mini){
    const host = document.getElementById('phone');
    if (!host) return;
    let dragging = false, moved = false;
    let startX = 0, startY = 0, baseX = 0, baseY = 0;
    const pad = 10;

    mini.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      const mr = mini.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      baseX = mr.left - hr.left;
      baseY = mr.top - hr.top;
      mini.style.left = baseX + 'px';
      mini.style.top = baseY + 'px';
      mini.style.right = 'auto';
      mini.style.bottom = 'auto';
      startX = e.clientX;
      startY = e.clientY;
      dragging = true;
      moved = false;
      mini.classList.add('dragging');
      try { mini.setPointerCapture(e.pointerId); } catch(err){}
      e.preventDefault();
    });

    mini.addEventListener('pointermove', e => {
      if (!dragging) return;
      const hr = host.getBoundingClientRect();
      const mr = mini.getBoundingClientRect();
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      let nx = baseX + dx;
      let ny = baseY + dy;
      nx = Math.max(pad, Math.min(hr.width - mr.width - pad, nx));
      ny = Math.max(pad, Math.min(hr.height - mr.height - pad, ny));
      mini.style.left = nx + 'px';
      mini.style.top = ny + 'px';
    });

    const finish = e => {
      if (!dragging) return;
      dragging = false;
      mini.classList.remove('dragging');
      try { mini.releasePointerCapture(e.pointerId); } catch(err){}
      if (!moved) expandCall();
    };
    mini.addEventListener('pointerup', finish);
    mini.addEventListener('pointercancel', finish);
  }

  function minimizeCall(){
    if (!call) return;
    call.layer.classList.add('minimized');
    call.mini.classList.add('show');
  }

  function expandCall(){
    if (!call) return;
    call.layer.classList.remove('minimized');
    call.layer.classList.add('open');
    call.mini.classList.remove('show');
  }

  function endCall(){
    if (!call) return;
    const c = call;
    const wasConnected = c.connected;
    const seconds = c.seconds;
    clearTimeout(c.answerTimer);
    clearInterval(c.timer);
    c.layer.classList.remove('open');
    c.layer.classList.add('minimized');
    c.mini.classList.remove('show');
    call = null;
    setTimeout(() => { c.layer.remove(); c.mini.remove(); }, 420);
    pushSystem(wasConnected ? `通话已结束 ${fmtCall(seconds)}` : '通话未接通', 'call');
    LL.toast(wasConnected ? `通话结束 · ${fmtCall(seconds)}` : '已取消通话', wasConnected ? 'good' : '');
  }

  /* ---------------- lifecycle ---------------- */
  function stopTimers(){
    seqToken++;
    answerToken++;
    clearTimeout(replyTimer);
    clearTimeout(typingTimer);
    clearTimeout(proactiveTimer);
    replyPending = false;
    typing = false;
  }

  function start(){
    bindChat();
    updateComposer();
    render(true);
    scheduleProactive();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) setTimeout(updateScrollBtn, 200);
    });
  }

  LL.chat = {
    start, render, triggerReply, patMeToThem, sendText, sendImage, sendSticker,
    pushQuestion, scheduleAnswer, stopTimers, restartProactive: scheduleProactive,
    closePanels: closeEmoji, scrollBottom, startCall, startIncomingCall, applyCallBgs,
    poke: pokeBurst,
    system: (text) => pushSystem(text, 'system'),
    get typing(){ return typing; }
  };
})();
