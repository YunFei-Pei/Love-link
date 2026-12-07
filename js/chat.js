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
  let ringAudio = null;
  let pendingQuote = null;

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
      const tid = m.quote.id ? ` data-target="${esc(m.quote.id)}"` : '';
      inner += `<div class="quote"${tid}><span class="q-name">${esc(m.quote.name || '')}</span><span class="q-text">${esc(m.quote.text)}</span></div>`;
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
    const lastMe = msgs.slice().reverse().find(m => m.from === 'me' && !m.recalled);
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
      if (m.recalled){
        const who = m.from === 'me' ? '你' : s.them.name;
        html += `<div class="sys-msg recall"><span>${esc(who)}撤回了一条消息</span></div>`;
        prevFrom = null;
        prevTs = m.ts;
        return;
      }
      if (m.type === 'music' && m.song){
        const song = m.song;
        html += `<div class="music-msg" data-msg-id="${m.id}">
          <span class="mm-cover">${song.cover ? `<img src="${esc(song.cover)}" alt="">` : LL.icon('music')}</span>
          <span class="mm-meta"><b>${esc(song.title || '一首歌')}</b><i>${esc(song.artist || '未知歌手')}</i></span>
          <span class="mm-go">${LL.icon('play')}一起听</span>
        </div>`;
        prevFrom = null;
        prevTs = m.ts;
        return;
      }
      if (m.type === 'system' || m.type === 'pat' || m.type === 'call'){
        const isMusic = m.type === 'system' && /一起听/.test(m.text);
        const ico = m.type === 'call' ? LL.icon('phone') : '';
        const cls = isMusic ? ' sys-msg-music' : `${m.type === 'pat' ? ' pat' : ''}${m.type === 'call' ? ' call' : ''}`;
        html += `<div class="sys-msg${cls}"${isMusic ? ' onclick="LL.music.open()"' : ''}><span>${esc(m.text)}</span></div>`;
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
          ${set.showTime ? `<div class="msg-time">${esc(LL.fmtTime(m.ts, set.timeSeconds))}</div>` : ''}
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
    maybeRecall(m);
    return m;
  }

  function pushMusicMsg(rec){
    if (!st() || !rec) return;
    const song = Object.assign({}, rec);
    messages().push({
      id: LL.uid(), from:'them', type:'music', text:'', ts: Date.now(), read: false, song
    });
    LL.save();
    typing = false;
    render();
    notifyIncoming({type:'text', text:`一起听《${song.title || '一首歌'}》`});
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  /* partner may take a message back shortly after sending it */
  function maybeRecall(m){
    if (!m || !st()) return;
    const set = settings();
    if (!set.recall) return;
    const rate = LL.clamp(set.recallRate, 0, 100);
    if (!rate || Math.random() * 100 >= rate) return;
    setTimeout(() => {
      if (!st() || !settings().recall) return;
      const cur = getMsg(m.id);
      if (!cur || cur.recalled) return;
      cur.recalled = true;
      cur.quote = null;
      LL.save();
      render();
    }, LL.randInt(1400, 4800));
  }

  function notifyIncoming(m){
    const s = st();
    if (!isChatVisible() && s.settings.notify){
      const body = m.type === 'image' ? '[图片]' : m.type === 'sticker' ? '[表情]' : (m.answer || m.text || '');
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
    const rMin = LL.clamp(set.replyCountMin == null ? 1 : set.replyCountMin, 1, 10);
    const rMax = LL.clamp(set.replyCountMax == null ? rMin : set.replyCountMax, rMin, 10);
    const count = LL.randInt(rMin, rMax);
    const out = [];
    for (let i = 0; i < count; i++){
      if (set.multiSentence){
        const n = LL.clamp(LL.randInt(2, Math.max(2, set.mergeCount || 2)), 2, 10);
        const cards = takeCards(pool, n, used);
        if (cards.length) out.push(combineCards(cards));
      } else if (set.merge && (set.mergeCount || 1) > 1){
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

  /* partner sticker pack (the images saved under the partner's stickers) */
  function themStickerPool(){
    const s = st();
    const imgs = s && s.stickers && s.stickers.theirs && s.stickers.theirs.images;
    return Array.isArray(imgs) ? imgs.filter(x => x && x.url) : [];
  }

  function maybeThemSticker(){
    const set = settings();
    const rate = LL.clamp(set.stickerRate, 0, 100);
    if (!rate) return null;
    const pool = themStickerPool();
    if (!pool.length) return null;
    if (Math.random() * 100 >= rate) return null;
    return LL.pick(pool).url;
  }

  async function runReply(){
    const token = ++seqToken;
    const sticker = maybeThemSticker();
    if (sticker){
      replyPending = true;
      pushThemMessage('[表情]', {type:'sticker', src: sticker});
      replyPending = false;
      return;
    }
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
    const callRate = LL.clamp(settings().callRate, 0, 100);
    if (callRate && Math.random() * 100 < callRate){ startIncomingCall(); return; }
    const albumRate = LL.clamp(settings().albumSendRate == null ? 8 : settings().albumSendRate, 0, 100);
    if (albumRate && Math.random() * 100 < albumRate && pushAlbumPhoto()) return;
    const pushRate = LL.clamp(settings().pushRate == null ? 10 : settings().pushRate, 0, 100);
    const collectRate = LL.clamp(settings().collectRate == null ? 5 : settings().collectRate, 0, 100);
    const doPush = pushRate && Math.random() * 100 < pushRate;
    const doFav = collectRate && Math.random() * 100 < collectRate;
    if (doFav && proactiveCollectFav()) return;
    if (doPush){ const ok = await pushSongToThem(); if (ok) return; }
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

  /* ---------------- system messages / pat ---------------- */
  function pushSystem(text, type){
    messages().push({id: LL.uid(), from:'system', type: type || 'system', text, ts: Date.now(), read: true});
    LL.save();
    render();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function patChance(){ return LL.clamp(settings().patRate, 0, 100) / 100; }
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

  function patMeToThem(){
    if (!st()) return;
    const list = st().pats.mine && st().pats.mine.length ? st().pats.mine : ['拍了拍你'];
    sendPat(LL.pick(list));
  }

  function sendPat(tpl){
    if (!st()) return;
    const s = st();
    const pe = patEmojiMine();
    pushSystem([pe, renderPat(tpl, s.me, s.them), pe].filter(Boolean).join(' '), 'pat');
  }

  function openPatPicker(){
    if (!st()) return;
    const s = st();
    const list = (s.pats && s.pats.mine ? s.pats.mine : []).filter(Boolean);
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
    const s = st();
    const list = (s.pats && s.pats.theirs ? s.pats.theirs : []).filter(Boolean);
    const pe = patEmojiTheirs();
    const tpl = LL.pick(list.length ? list : ['拍了拍你']);
    pushSystem([pe, renderPat(tpl, s.them, s.me), pe].filter(Boolean).join(' '), 'pat');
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
      if (!st()) return;
      if (replyPending || typing){ LL.toast('TA 正在输入…'); return; }
      if (!eligibleCards().length){ LL.toast('字卡库还是空的', 'warn'); return; }
      triggerReply();
    });
    const sendBtn = $('#sendBtn');
    if (sendBtn) sendBtn.addEventListener('click', sendFromInput);
    $('#emojiBtn').addEventListener('click', () => toggleEmoji());
    $('#plusBtn').addEventListener('click', openPlusMenu);
    $('#scrollBottomBtn').addEventListener('click', () => scrollBottom(true));
    const qbClose = $('#quoteBarClose');
    if (qbClose) qbClose.onclick = clearQuote;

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
      const quote = e.target.closest('.quote[data-target]');
      if (quote){ jumpToMessage(quote.dataset.target); return; }
      const mm = e.target.closest('.music-msg');
      if (mm){
        const m = getMsg(mm.dataset.msgId);
        if (m && m.song && LL.music && LL.music.openSong) LL.music.openSong(m.song);
        return;
      }
      const avatar = e.target.closest('.avatar');
      if (avatar){
        if (!avatar.closest('.msg.me')) openPatPicker();
        return;
      }
      const bubble = e.target.closest('.bubble');
      if (!bubble) return;
      const msg = bubble.closest('.msg');
      if (!msg) return;
      openMessageMenu(msg.dataset.id);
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
    const msg = {id: LL.uid(), from:'me', type:'text', text, ts: Date.now(), read: false};
    if (pendingQuote) msg.quote = Object.assign({}, pendingQuote);
    messages().push(msg);
    clearQuote();
    LL.save();
    LL.sound.play();
    render(true);
    triggerReply();
    maybeProactiveIntake();
    if (!maybePartnerAlbum()) maybePartnerMusic();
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
    maybePartnerAlbum();
    if (LL.hub && LL.hub.updateStats) LL.hub.updateStats();
  }

  function sendSticker(src){
    messages().push({id: LL.uid(), from:'me', type:'sticker', src, text:'[表情]', ts: Date.now(), read: false});
    LL.save();
    LL.sound.play();
    render(true);
    triggerReply();
    maybePartnerAlbum();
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

  function currentStickerPool(){
    const s = ensureStickers();
    return epSrc === 'mine' ? s.stickers : s.stickers.theirs;
  }

  async function addEmojiItem(){
    const pool = currentStickerPool();
    const owner = epSrc === 'mine' ? '我的' : `${(st().them && st().them.name) || '对方'}的`;
    if (epTab === 'images'){
      const imgs = await LL.pickImages({max: 800, quality: .86});
      if (!imgs.length) return;
      imgs.forEach(url => pool.images.push({id: LL.uid(), url, ts: Date.now()}));
      LL.save();
      buildEmojiPanel();
      LL.toast(`已添加 ${imgs.length} 个到${owner}表情包`, 'good');
      return;
    }
    const t = await LL.prompt({
      title: epSrc === 'mine' ? '添加表情' : `添加${owner}表情`,
      multiline: true,
      placeholder: epTab === 'kao' ? '每行一条，如：\n(｡•́︿•̀｡)\n(๑•̀ㅂ•́)و✧' : '每行一个，如：\n🥰\n🌙'
    });
    if (t == null) return;
    const lines = String(t).split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (!lines.length) return;
    const list = pool[epTab];
    let added = 0;
    lines.forEach(x => { if (list.indexOf(x) === -1){ list.push(x); added++; } });
    if (!added){ LL.toast('全部已存在', 'warn'); return; }
    LL.save();
    buildEmojiPanel();
    LL.toast(`已添加 ${added} 个到${owner}表情`, 'good');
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
      {icon:'hand', label:'拍一拍', action: () => { api.close(); setTimeout(() => openPatPicker(), 80); }},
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

  function setQuote(m){
    if (!m) return;
    const text = m.answer || m.text || (m.type === 'image' ? '[图片]' : m.type === 'sticker' ? '[表情]' : '');
    if (!text){ LL.toast('这条消息不能引用', 'warn'); return; }
    pendingQuote = {
      name: m.from === 'me' ? st().me.name : st().them.name,
      text,
      id: m.id
    };
    const bar = $('#quoteBar');
    if (bar){
      const n = $('#quoteBarName');
      const t = $('#quoteBarText');
      if (n) n.textContent = pendingQuote.name;
      if (t) t.textContent = text;
      bar.hidden = false;
    }
    const input = $('#msgInput');
    if (input) input.focus();
    scrollBottom(true);
  }

  function clearQuote(){
    pendingQuote = null;
    const bar = $('#quoteBar');
    if (bar) bar.hidden = true;
  }

  function jumpToMessage(id){
    const el = document.querySelector(`.msg[data-id="${id}"]`);
    if (!el){ LL.toast('原消息已不在了', 'warn'); return; }
    el.scrollIntoView({behavior:'smooth', block:'center'});
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1500);
  }

  function recallMessage(id){
    const m = getMsg(id);
    if (!m || m.recalled) return;
    m.recalled = true;
    m.quote = null;
    if (pendingQuote && pendingQuote.id === id) clearQuote();
    LL.save();
    render();
    LL.toast('已撤回', 'good');
  }

  /* ---------------- 主动收入字卡库 ---------------- */
  function proactiveIntake(){
    const s = st();
    if (!s || !s.chat || !Array.isArray(s.chat.messages)) return false;
    const sent = s.chat.messages.filter(m => m && m.from === 'me' && (m.text || m.answer) && !m.intakeUsed);
    if (!sent.length) return false;
    const m = LL.pick(sent);
    const t = String(m.answer || m.text || '').replace(/\s+/g, '');
    if (!t) return false;
    const len = Math.min(t.length, LL.randInt(2, 6));
    const start = LL.randInt(0, Math.max(0, t.length - len));
    const phrase = t.slice(start, start + len);
    if (Math.random() * 100 >= 15) return false; // 对方主动收入概率 15%
    const s2 = st();
    const key = LL.norm(phrase).toLowerCase();
    if (s2.cards.some(c => LL.norm(c.text).toLowerCase() === key)) return false;
    const group = '对方主动收入';
    if (s2.groups.indexOf(group) === -1) s2.groups.push(group);
    s2.cards.unshift({id: LL.uid(), text: phrase, group, enabled:true, by: 'them', ts: Date.now(), proactive: true});
    m.intakeUsed = true;
    LL.save();
    if (LL.cards && LL.cards.render) LL.cards.render();
    LL.toast('对方主动收入了一条字卡', 'good');
    return true;
  }
  function maybeProactiveIntake(){
    if (!st()) return false;
    return proactiveIntake();
  }

  /* 对方主动搜索一首歌并推给用户（概率由 pushRate 控制） */
  async function pushSongToThem(){
    if (!st() || !LL.music || typeof LL.music.taSearchSong !== 'function') return false;
    try {
      const rec = await LL.music.taSearchSong();
      if (!rec) return false;
      pushMusicMsg(rec);
      LL.toast(`TA 给你推了《${rec.title || '一首歌'}》`, 'good');
      return true;
    } catch(e){
      return false;
    }
  }

  /* 对方从相册里随机挑一张照片发到聊天（概率由 albumSendRate 控制） */
  function pushAlbumPhoto(){
    const s = st();
    const list = s && s.album && Array.isArray(s.album.photos)
      ? s.album.photos.filter(p => p && p.src) : [];
    if (!list.length) return false;
    const photo = LL.pick(list);
    if (!photo) return false;
    pushThemMessage('[图片]', {type:'image', src:photo.src, text:'[图片]', albumPhotoId:photo.id});
    LL.toast('TA 从相册里发来一张照片', 'good');
    return true;
  }

  function maybePartnerAlbum(){
    if (!st()) return false;
    const rate = LL.clamp(settings().albumSendRate == null ? 8 : settings().albumSendRate, 0, 100);
    if (!rate || Math.random() * 100 >= rate) return false;
    return pushAlbumPhoto();
  }

  /* 对方主动收藏用户正在听的歌曲（概率 5%） */
  function proactiveCollectFav(){
    const s = st();
    if (!s || !LL.music || typeof LL.music.currentSong !== 'function') return false;
    const rec = LL.music.currentSong();
    if (!rec) return false;
    const ok = LL.music.taCollectFav ? LL.music.taCollectFav(rec) : false;
    if (!ok) return false;
    pushSystem(`TA 收藏了你正在听的《${rec.title || '一首歌'}》`, 'system');
    LL.toast('TA 收藏了你正在听的歌', 'good');
    return true;
  }

  /* 用户每次发消息后，对方有独立概率主动推歌 / 收藏 */
  function maybePartnerMusic(){
    const s = st();
    if (!s) return;
    const pushRate = LL.clamp(settings().pushRate == null ? 10 : settings().pushRate, 0, 100);
    const collectRate = LL.clamp(settings().collectRate == null ? 5 : settings().collectRate, 0, 100);
    const doPush = pushRate && Math.random() * 100 < pushRate;
    const doFav = collectRate && Math.random() * 100 < collectRate;
    if (doFav && proactiveCollectFav()) return;
    if (doPush) pushSongToThem();
  }

  function openMessageMenu(id){
    const m = getMsg(id);
    if (!m || m.recalled) return;
    const me = m.from === 'me';
    let api;
    const body = LL.el('div', 'sheet-list');
    const items = [];
    if (m.text || m.answer){
      items.push({icon:'quote', label:'引用', action: () => setTimeout(() => setQuote(m), 80)});
    }
    if (m.text || m.answer){
      items.push({icon:'copy', label:'复制', action: () => copyText(m.answer || m.text)});
    }
    if (m.from === 'me' && (m.type === 'text' || m.type === 'question' || m.type === 'answer') && (m.text || m.answer)){
      items.push({icon:'cards', label:'收进字卡库', action: () => setTimeout(() => openSaveCard(m), 80)});
    }
    if (me){
      items.push({icon:'refresh', label:'撤回这条消息', action: () => recallMessage(m.id)});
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

  function openSaveCard(m){
    const text0 = String(m.answer || m.text || '').trim();
    if (!text0){ LL.toast('这条消息没有文字', 'warn'); return; }
    const s = LL.state;
    const groups = (s.groups || []).slice();
    s.cards.forEach(c => { if (c && c.group && groups.indexOf(c.group) === -1) groups.push(c.group); });
    if (groups.indexOf('未分组') === -1) groups.push('未分组');
    const wrap = LL.el('div');
    wrap.innerHTML = `
      <div class="field" style="margin-bottom:12px">
        <label>内容</label>
        <textarea class="input" rows="3">${esc(text0)}</textarea>
      </div>
      <div class="field">
        <label>分组</label>
        <select class="input">${groups.map(g => `<option value="${esc(g)}"${g === '未分组' ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>
      </div>`;
    const ta = wrap.querySelector('textarea');
    const sel = wrap.querySelector('select');
    let api;
    const decide = (ok, text) => {
      if (!ok){ LL.toast('对方婉拒了这条字卡', 'bad'); return; }
      if (!text){ LL.toast('内容不能为空', 'warn'); return; }
      const key = LL.norm(text).toLowerCase();
      if (s.cards.some(c => LL.norm(c.text).toLowerCase() === key)){ LL.toast('已存在相同字卡', 'warn'); return; }
      const group = sel.value || '未分组';
      if (group !== '未分组' && s.groups.indexOf(group) === -1) s.groups.push(group);
      s.cards.unshift({id: LL.uid(), text, group, enabled:true, by: 'me', ts: Date.now()});
      LL.save();
      if (LL.cards && LL.cards.render) LL.cards.render();
      LL.toast('已收进字卡库', 'good');
    };
    const save = () => {
      const text = ta.value.trim();
      if (!text){ LL.toast('内容不能为空', 'warn'); return; }
      let dApi = null;
      let leftN = 30;
      const cnt = LL.el('div');
      cnt.style.cssText = 'text-align:center;padding:16px 0 8px;font-size:.78rem;color:var(--text-2);line-height:1.7';
      const paintCnt = () => {
        cnt.innerHTML = `TA 正在考虑这句…<br><b style="font-size:1.5rem;color:var(--green-deep);font-variant-numeric:tabular-nums">${leftN}s</b><br><span style="font-size:.62rem;color:var(--text-3)">30 秒内可决定，超时自动放弃</span>`;
      };
      paintCnt();
      const body = LL.el('div');
      const preview = LL.el('div');
      preview.style.cssText = 'padding:10px 12px;border-radius:12px;background:var(--surface-2);font-size:.78rem;color:var(--text-2);line-height:1.6;margin-bottom:4px;word-break:break-word';
      preview.textContent = text;
      body.appendChild(preview);
      body.appendChild(cnt);
      let done = false;
      const settle = (ok, auto) => {
        if (done) return;
        const layer = document.getElementById('sheetLayer');
        if (auto && (!layer || !layer.classList.contains('on'))){ done = true; clearInterval(iv); return; }
        done = true;
        clearInterval(iv);
        if (dApi) dApi.close();
        if (auto){ LL.toast('超过 30 秒未选择，未收入字卡库', 'warn'); return; }
        decide(ok, text);
      };
      const iv = setInterval(() => {
        leftN -= 1;
        if (leftN <= 0){ clearInterval(iv); settle(false, true); }
        else paintCnt();
      }, 1000);
      dApi = LL.sheet({
        title: '收进字卡库',
        body,
        actions:[
          {label:'拒绝', kind:'ghost', onClick: () => settle(false)},
          {label:'同意', kind:'primary', onClick: () => settle(true)}
        ]
      });
    };
    api = LL.sheet({
      title:'收进字卡库', body: wrap,
      actions:[
        {label:'取消', kind:'', keepOpen:true, onClick:() => api.close()},
        {label:'收藏', kind:'primary', keepOpen:true, onClick:save}
      ]
    });
    setTimeout(() => ta.focus(), 300);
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

  function startRingtone(){
    stopRingtone();
    const url = String((st() && st().settings && st().settings.callRingtone) || '');
    if (!url) return;
    try {
      ringAudio = new Audio(url);
      ringAudio.loop = true;
      ringAudio.volume = .9;
      const p = ringAudio.play();
      if (p && p.catch) p.catch(() => {});
    } catch(e){ ringAudio = null; }
  }
  function stopRingtone(){
    if (!ringAudio) return;
    try { ringAudio.pause(); ringAudio.currentTime = 0; } catch(e){}
    ringAudio = null;
  }

  function startCall(fromMe, restore){
    if (!st()) return;
    if (call){ expandCall(); return; }
    const host = document.getElementById('phone');
    if (!host) return;
    const s = st();
    const active = s.chat.activeCall;
    const isRestore = !!restore && !!(active && active.startedAt);
    const layer = LL.el('div', 'call-layer');
    const voiceBg = String((s.settings && s.settings.callVoiceBg) || '');
    if (voiceBg){
      layer.classList.add('has-bg');
      layer.style.backgroundImage = `url("${voiceBg}")`;
    }
    layer.innerHTML = `
      <div class="call-scrim"></div>
      <div class="call-top">
        <button class="call-minimize" id="callMinBtn" aria-label="缩小">${LL.icon('minimize')}</button>
        <div class="call-state" id="callState">${fromMe ? '正在呼叫…' : '来电…'}</div>
        <button class="call-expand" id="callExpandBtn" aria-label="放大">${LL.icon('expand')}</button>
      </div>
      <div class="call-person">
        <div class="call-avatar">${LL.avatarHTML(s.them)}</div>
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
      </div>
      <button class="call-eye" id="callEye" aria-label="显示或隐藏通话信息">${LL.icon('eye')}</button>`;
    const mini = LL.el('div', 'call-mini');
    mini.innerHTML = `<span class="cm-dot"></span><span class="cm-avatar">${LL.avatarHTML(s.them)}</span>
      <span class="cm-copy"><b>${esc(s.them.name)}</b><span id="callMiniText">${fromMe ? '正在呼叫…' : '来电…'}</span></span>`;
    host.append(layer, mini);
    requestAnimationFrame(() => layer.classList.add('open'));

    call = {layer, mini, seconds:0, connected:isRestore, muted:false, speaker:false, video:false, timer:null, answerTimer:null, fromMe:isRestore ? !!active.fromMe : !!fromMe, startedAt:isRestore ? active.startedAt : 0, mediumPos:null};
    const $q = sel => layer.querySelector(sel);

    $q('#callMinBtn').onclick = minimizeCall;
    $q('#callHangup').onclick = endCall;
    const expandBtn = $q('#callExpandBtn');
    if (expandBtn) expandBtn.onclick = expandCall;
    const eyeBtn = $q('#callEye');
    if (eyeBtn) eyeBtn.onclick = () => {
      const hidden = layer.classList.toggle('peek-off');
      eyeBtn.innerHTML = LL.icon(hidden ? 'eye-off' : 'eye');
      eyeBtn.setAttribute('aria-label', hidden ? '显示通话信息' : '隐藏通话信息');
    };
    /* tapping the medium card itself returns to full screen */
    layer.addEventListener('click', e => {
      if (!layer.classList.contains('medium')) return;
      if (layer.classList.contains('peek-off')) return;
      if (e.target.closest('button')) return;
      if (Date.now() - (layer._dragGuard || 0) < 300) return;
      expandCall();
    });
    const answerBtn = $q('#callAnswer');
    if (answerBtn) answerBtn.onclick = answerCall;
    initMiniDrag(mini);
    initMediumDrag(layer);

    if (isRestore){
      layer.classList.add('connected', 'minimized');
      layer.classList.remove('medium');
      mini.classList.add('show');
      if (answerBtn) answerBtn.remove();
      const state = $q('#callState');
      const status = $q('#callStatus');
      if (state) state.textContent = '语音通话';
      if (status) status.textContent = '通话中';
      updateCallDuration();
      call.timer = setInterval(updateCallDuration, 1000);
      return;
    }

    if (!fromMe){
      call.layer.classList.add('incoming');
      startRingtone();
    } else {
      call.answerTimer = setTimeout(connectCall, LL.randInt(1900, 3600));
      startRingtone();
    }
  }

  function restoreCall(){
    if (!st() || call) return;
    let active = st().chat.activeCall;
    if (!active || !active.startedAt){
      try {
        const raw = localStorage.getItem('ll.activeCall');
        if (raw) active = JSON.parse(raw);
      } catch(e){ active = null; }
      if (active && active.startedAt){
        /* ignore calls left over for more than a day */
        if (Date.now() - Number(active.startedAt) > 86400000){
          active = null;
          try { localStorage.removeItem('ll.activeCall'); } catch(e){}
        } else {
          st().chat.activeCall = active;
          LL.save();
        }
      }
    }
    if (!active || !active.startedAt) return;
    startCall(!!active.fromMe, true);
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
    if (!call || call.connected) return;
    stopRingtone();
    call.connected = true;
    call.startedAt = Date.now();
    st().chat.activeCall = {startedAt: call.startedAt, fromMe: call.fromMe, ts: Date.now()};
    LL.save();
    try { localStorage.setItem('ll.activeCall', JSON.stringify(st().chat.activeCall)); } catch(e){}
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
    const sec = call.connected && call.startedAt
      ? Math.max(0, Math.floor((Date.now() - call.startedAt) / 1000))
      : 0;
    call.seconds = sec;
    const timer = call.layer.querySelector('#callTimer');
    if (timer) timer.textContent = fmtCall(sec);
    const mt = call.mini.querySelector('#callMiniText');
    if (mt) mt.textContent = '通话中 ' + fmtCall(sec);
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

  function placeMedium(layer, pos){
    if (!layer) return;
    if (pos){
      layer.style.left = pos.left + 'px';
      layer.style.top = pos.top + 'px';
      layer.style.right = 'auto';
      layer.style.bottom = 'auto';
    } else {
      layer.style.left = '';
      layer.style.top = '';
      layer.style.right = '';
      layer.style.bottom = '';
    }
  }

  function initMediumDrag(layer){
    const host = document.getElementById('phone');
    if (!host) return;
    let dragging = false, moved = false;
    let startX = 0, startY = 0, baseX = 0, baseY = 0;
    const pad = 8;

    layer.addEventListener('pointerdown', e => {
      if (!call || !layer.classList.contains('medium')) return;
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest('button')) return;
      const lr = layer.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      baseX = lr.left - hr.left;
      baseY = lr.top - hr.top;
      placeMedium(layer, {left: baseX, top: baseY});
      if (call) call.mediumPos = {left: baseX, top: baseY};
      startX = e.clientX;
      startY = e.clientY;
      dragging = true;
      moved = false;
      layer.classList.add('dragging');
      try { layer.setPointerCapture(e.pointerId); } catch(err){}
      e.preventDefault();
    });

    layer.addEventListener('pointermove', e => {
      if (!dragging) return;
      const hr = host.getBoundingClientRect();
      const lr = layer.getBoundingClientRect();
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      const nx = Math.max(pad, Math.min(hr.width - lr.width - pad, baseX + dx));
      const ny = Math.max(pad, Math.min(hr.height - lr.height - pad, baseY + dy));
      placeMedium(layer, {left: nx, top: ny});
      if (call) call.mediumPos = {left: nx, top: ny};
    });

    const finish = e => {
      if (!dragging) return;
      dragging = false;
      layer.classList.remove('dragging');
      try { layer.releasePointerCapture(e.pointerId); } catch(err){}
      if (moved) layer._dragGuard = Date.now();
    };
    layer.addEventListener('pointerup', finish);
    layer.addEventListener('pointercancel', finish);
  }

  function minimizeCall(){
    if (!call) return;
    /* full screen → medium card → mini floating window */
    if (!call.layer.classList.contains('medium') && !call.layer.classList.contains('minimized')){
      call.layer.classList.add('medium');
      call.layer.classList.remove('minimized');
      call.mini.classList.remove('show');
      placeMedium(call.layer, call.mediumPos);
      return;
    }
    call.layer.classList.remove('medium');
    placeMedium(call.layer, null);
    call.layer.classList.add('minimized');
    call.mini.classList.add('show');
  }

  function expandCall(){
    if (!call) return;
    call.layer.classList.remove('minimized');
    call.layer.classList.remove('medium');
    placeMedium(call.layer, null);
    call.layer.classList.add('open');
    call.mini.classList.remove('show');
  }

  function endCall(){
    if (!call) return;
    const c = call;
    const wasConnected = c.connected;
    if (wasConnected && c.startedAt) c.seconds = Math.max(0, Math.floor((Date.now() - c.startedAt) / 1000));
    const seconds = c.seconds;
    stopRingtone();
    clearTimeout(c.answerTimer);
    clearInterval(c.timer);
    if (st() && st().chat.activeCall){ st().chat.activeCall = null; LL.save(); }
    try { localStorage.removeItem('ll.activeCall'); } catch(e){}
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
    restoreCall();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden){
        setTimeout(updateScrollBtn, 200);
        if (call && call.connected) updateCallDuration();
      }
    });
  }

  LL.chat = {
    start, render, triggerReply, patMeToThem, pushMusic: pushMusicMsg, sendText, sendImage, sendSticker,
    pushQuestion, scheduleAnswer, stopTimers, restartProactive: scheduleProactive,
    closePanels: closeEmoji, scrollBottom, startCall, startIncomingCall, applyCallBgs,
    restoreCall, poke: pokeBurst,
    system: (text) => pushSystem(text, 'system'),
    get typing(){ return typing; }
  };
})();
