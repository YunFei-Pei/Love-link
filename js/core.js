/* Love-Link · core */
(function(){
  'use strict';
  const LL = window.LL = window.LL || {};
  const $ = LL.$ = (s, r) => (r || document).querySelector(s);
  const $$ = LL.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = LL.esc = (s) => String(s == null ? '' : s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');

  LL.icon = (name, cls) => `<svg class="ico${cls ? ' '+cls : ''}"><use href="#i-${name}"/></svg>`;
  LL.el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  LL.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  LL.randInt = (min, max) => {
    min = Math.ceil(Number(min) || 0); max = Math.floor(Number(max) || 0);
    if (max < min) { const t = min; min = max; max = t; }
    return min + Math.floor(Math.random() * (max - min + 1));
  };
  LL.pick = (arr) => arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  LL.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  LL.clamp = (n, a, b) => Math.min(b, Math.max(a, Number(n) || 0));
  LL.sleep = (ms) => new Promise(r => setTimeout(r, ms));
  LL.norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  const pad2 = n => String(n).padStart(2, '0');
  LL.fmtTime = (ts, withSeconds) => { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + (withSeconds ? ':' + pad2(d.getSeconds()) : ''); };
  const WD = ['周日','周一','周二','周三','周四','周五','周六'];
  LL.fmtDate = (ts) => { const d = new Date(ts); return `${d.getMonth()+1}月${d.getDate()}日 ${WD[d.getDay()]}`; };
  LL.fmtDay = (ts) => { const d = new Date(ts); return `${d.getMonth()+1}月${d.getDate()}日`; };
  LL.dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; };
  LL.fmtDayFull = (ts) => { const d = new Date(ts); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`; };
  LL.fmtFull = (ts) => { const d = new Date(ts); return `${d.getFullYear()}.${pad2(d.getMonth()+1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  LL.todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; };
  LL.fmtBytes = (n) => {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n/1024).toFixed(1) + ' KB';
    return (n/1048576).toFixed(2) + ' MB';
  };

  /* ---------------- defaults ---------------- */
  function soundList(){
    return [
      {id:'pop', name:'气泡', kind:'builtin'},
      {id:'bubble', name:'水泡', kind:'builtin'},
      {id:'chime', name:'风铃', kind:'builtin'},
      {id:'soft', name:'轻语', kind:'builtin'},
      {id:'drop', name:'落水', kind:'builtin'},
      {id:'kiss', name:'亲吻', kind:'builtin'}
    ];
  }
  LL.BUILTIN_SOUNDS = soundList;

  const DEFAULT_QUOTES = [
    '风很轻，想你很重。',
    '所有的心事，都想说给你听。',
    '想和你把日子过成一首慢歌。',
    '今天的云很好看，像你笑起来的样子。',
    '世界很大，我只想和你并肩。',
    '每一次心动，都与你有关。',
    '晚安之前，想再听你说一句话。',
    '如果思念有声音，大概整夜都不会停。'
  ];

  const THEME_SCHEMES = [
    {key: 'wechat', name: '微信绿'},
    {key: 'deepblue', name: '深蓝'},
    {key: 'lightblue', name: '浅蓝'},
    {key: 'sky', name: '天青'},
    {key: 'beige', name: '米色'},
    {key: 'mono', name: '黑白'}
  ];
  LL.THEME_SCHEMES = THEME_SCHEMES;

  function dateFromTs(ts){
    const d = new Date(ts || Date.now());
    return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
  }
  LL.dateFromTs = dateFromTs;

  function defaults(){
    const now = Date.now();
    return {
      version: 3,
      meta: {createdAt: now, openedAt: now, startDate: dateFromTs(now), togetherTitle: '', annivs: [], annivSel: ''},
      settings: {
        theme: 'system',
        themeColor: 'wechat',
        fontFamily: 'serif',
        fontSize: 16,
        customUiCss: '',
        customBubbleCss: '',
        bubbleRadius: 16,
        showName: true,
        showAvatar: true,
        showTime: false,
        timeSeconds: false,
        showRead: true,
        readStyle: 'text',
        chatBg: '',
        delayMin: 2,
        delayMax: 6,
        proactive: false,
        proactiveMin: 30,
        proactiveMax: 90,
        readIgnore: false,
        readIgnoreRate: 0,
        quote: true,
        quoteRate: 45,
        recall: true,
        recallRate: 10,
        callRate: 10,
        patRate: 4,
        pushRate: 10,
        collectRate: 5,
        albumSendRate: 8,
        stickerRate: 20,
        merge: true,
        mergeCount: 2,
        replyCountMin: 1,
        replyCountMax: 3,
        multiSentence: false,
        separators: '，。～…',
        convertPerson: true,
        notify: false,
        sound: true,
        soundRandom: false,
        soundList: soundList(),
        activeSound: 'pop',
        typingText: '正在输入…',
        patConvert: true,
        patEmoji: '🥰',
        patEmojiMine: '🥰',
        patEmojiTheirs: '🥰',
        quotaDaily: 9,
        mailTotalMin: 1,
        mailTotalMax: 3,
        mailCardsMin: 1,
        mailCardsMax: 3,
        appIcons: {},
        statusImage: '',
        widgetBg: '',
        callVoiceBg: '',
        callRingtone: '',
        callRingtoneName: '',
        sleepWallpaper: '',
        studyWallpaper: '',
        musicBg: '',
        quotes: DEFAULT_QUOTES.slice()
      },
      chat: {
        messages: [],
        quota: {date: LL.todayKey(), used: 0},
        activeCall: null
      },
      mailbox: {
        letters: [],
        day: LL.todayKey(),
        sent: 0,
        replied: 0,
        nextProactiveAt: 0
      },
      together: {
        sleep: {active:false, open:false, startedAt:0, endsAt:0, minutes:30, done:false, endedAt:0},
        study: {phase:'idle', endless:false, studyMin:25, breakMin:5, startedAt:0, endsAt:0, cycles:0}
      },
      music: {
        playlist: [],
        currentId: null,
        volume: 0.8,
        repeat: 'list',
        favSongs: [],
        favPlaylists: [],
        pushes: []
      },
      album: {
        groups: ['默认'],
        photos: []
      },
      me: {name:'我', avatar:'', status:''},
      them: {name:'TA', avatar:'', status:''},
      profiles: [],
      nicknames: {them: [], me: []},
      cards: [],
      groups: [],
      blockedGroups: [],
      stickers: {
        emoji: [],
        kao: [],
        images: [],
        theirs: {emoji: [], kao: [], images: []}
      },
      pats: {
        mine: ['拍了拍你'],
        theirs: ['拍了拍你']
      },
      statuses: [
        '在想你','今晚的月色很好','刚刚路过一家花店','有点困，但还想和你说话',
        '把心事折成纸船','等一场春天的雨','耳机里循环着一首歌'
      ],
      questions: []
    };
  }
  LL.defaults = defaults;

  function mergeDefaults(base, extra){
    if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
    if (base && typeof base === 'object'){
      const out = Object.assign({}, base);
      if (extra && typeof extra === 'object' && !Array.isArray(extra)){
        Object.keys(extra).forEach(k => {
          out[k] = (k in base) ? mergeDefaults(base[k], extra[k]) : extra[k];
        });
      }
      return out;
    }
    return extra === undefined ? base : extra;
  }
  LL.mergeDefaults = mergeDefaults;

  function migrateState(st){
    if (!st || typeof st !== 'object') return;
    if (!st.meta) st.meta = {};
    if (!st.settings) st.settings = {};
    if (!st.chat) st.chat = {messages:[], quota:{date:LL.todayKey(), used:0}};
    if (!Array.isArray(st.chat.messages)) st.chat.messages = [];
    if (!st.meta.startDate || Number(st.version) < 3){
      st.meta.startDate = dateFromTs(st.meta.createdAt || Date.now());
    }
    /* one-time clean-up of the built-in demo content */
    const seedCards = new Set([
      '在的。','今天也想到你了。','刚刚在忙，现在有空啦。','嗯？怎么啦。','我在听，慢慢说。',
      '看到你的消息就笑了。','抱一下嘛。','再陪我聊会儿。','你都不主动找我。','想听你说晚安。',
      '不许不理你。','吃饭了吗？','早点睡，别熬太晚。','今天累不累？','记得多喝水。',
      '外面凉，多穿一点。','还没睡吗？','夜里总会格外想你。','睡不着的话，我陪你。','晚安，做个好梦。'
    ]);
    if (Array.isArray(st.cards)) st.cards = st.cards.filter(c => c && !seedCards.has(String(c.text || '').trim()));
    const seedEmoji = new Set(['🥰','😘','🌙','✨','🫶','💗','🌸','☁️','🍰','🎧','🫧','🥺','😴','🌷','💌','🕯️','🌿','🍒','🧸','🦋','🌈','☕️','🎀','💫']);
    const seedKao = new Set(['(๑•̀ㅂ•́)و✧','(*≧ω≦)','(｡•́︿•̀｡)','(づ￣ ³￣)づ','( ˘ ³˘)♥','(ꈍᴗꈍ)','(๑>؂<๑)','(´;ω;｀)','(＾▽＾)','(≧∇≦)ﾉ','(｡･ω･｡)ﾉ♡','(っ˘ω˘ς )']);
    if (st.stickers && Array.isArray(st.stickers.emoji)) st.stickers.emoji = st.stickers.emoji.filter(x => !seedEmoji.has(x));
    if (st.stickers && Array.isArray(st.stickers.kao)) st.stickers.kao = st.stickers.kao.filter(x => !seedKao.has(x));
    if (st.stickers && !st.stickers.theirs) st.stickers.theirs = {emoji:[], kao:[], images:[]};
    const oldPatMine = ['拍了拍你','揉了揉你的头发','戳了戳你的脸','把外套披在你肩上'];
    const oldPatTheirs = ['拍了拍你','揉了揉你的头发','轻轻抱了抱你','戳了戳你的脸'];
    if (st.pats){
      if (Array.isArray(st.pats.mine) && st.pats.mine.join('|') === oldPatMine.join('|')) st.pats.mine = ['拍了拍你'];
      if (Array.isArray(st.pats.theirs) && st.pats.theirs.join('|') === oldPatTheirs.join('|')) st.pats.theirs = ['拍了拍你'];
    }
    if (!st.nicknames || typeof st.nicknames !== 'object') st.nicknames = {them:[], me:[]};
    if (!Array.isArray(st.nicknames.them)) st.nicknames.them = [];
    if (!Array.isArray(st.nicknames.me)) st.nicknames.me = [];
    if (Array.isArray(st.profiles)) st.profiles = st.profiles.filter(p => !(p && !p.avatar && (p.name === '林深' || p.name === '阿深')));
    if (Array.isArray(st.chat.messages)){
      st.chat.messages = st.chat.messages.filter(m => !(
        m.from === 'them' && (m.text === '你来啦。' || m.text === '今天想和你聊很久很久。')
      ));
    }
    if (Number(st.version) < 3){
      st.cards = [];
      st.groups = [];
      st.blockedGroups = [];
      st.stickers = {emoji:[], kao:[], images:[], theirs:{emoji:[], kao:[], images:[]}};
      st.profiles = [];
      if (st.me){ st.me.name = '我'; st.me.avatar = ''; }
      if (st.them){ st.them.name = 'TA'; st.them.avatar = ''; }
      st.version = 3;
    }
    if (!THEME_SCHEMES.some(x => x.key === st.settings.themeColor)) st.settings.themeColor = 'wechat';
    if (!st.settings.appIcons || typeof st.settings.appIcons !== 'object') st.settings.appIcons = {};
    if (st.settings.statusImage == null) st.settings.statusImage = '';
    if (st.settings.widgetBg == null) st.settings.widgetBg = '';
    if (st.settings.callVoiceBg == null) st.settings.callVoiceBg = '';
    if (st.settings.patEmoji == null) st.settings.patEmoji = st.settings.patEmojiFirst || st.settings.patEmojiLast || '🥰';
    if (st.settings.patEmojiMine == null) st.settings.patEmojiMine = st.settings.patEmoji || '🥰';
    if (st.settings.patEmojiTheirs == null) st.settings.patEmojiTheirs = st.settings.patEmoji || '🥰';
    if (!st.meta.togetherTitle) st.meta.togetherTitle = '';
    if (!Array.isArray(st.meta.annivs)) {
      const legacy = (st.meta && st.meta.anniv && typeof st.meta.anniv === 'object') ? st.meta.anniv : null;
      st.meta.annivs = legacy ? [{id: String(legacy.id || 'legacy'), name: '纪念日', date: st.meta.startDate, mode: legacy.mode === 'countdown' ? 'countdown' : 'anniv'}] : [];
    }
    st.meta.annivs = (Array.isArray(st.meta.annivs) ? st.meta.annivs : []).filter(a => a && typeof a === 'object').map((a, i) => {
      const mode = a.mode === 'countdown' ? 'countdown' : 'anniv';
      const rawDate = /^\d{4}-\d{2}-\d{2}$/.test(String(a.date || '')) ? String(a.date) : (st.meta.startDate || dateFromTs(st.meta.createdAt));
      return {
        id: a.id ? String(a.id) : ('a' + i),
        name: String(a.name == null ? '' : a.name).trim() || '纪念日',
        date: rawDate,
        mode: mode
      };
    });
    if (st.meta.annivSel == null) st.meta.annivSel = '';
    if (!st.meta.annivs.some(a => String(a.id) === String(st.meta.annivSel))){
      st.meta.annivSel = st.meta.annivs.length ? String(st.meta.annivs[0].id) : '';
    }
    if (st.meta.anniv) delete st.meta.anniv;
    if (!Array.isArray(st.settings.quotes) || !st.settings.quotes.length) st.settings.quotes = DEFAULT_QUOTES.slice();
    if (st.settings.callRingtone == null) st.settings.callRingtone = '';
    if (st.settings.callRingtoneName == null) st.settings.callRingtoneName = '';
    if (st.settings.sleepWallpaper == null) st.settings.sleepWallpaper = '';
    if (st.settings.studyWallpaper == null) st.settings.studyWallpaper = '';
    if (st.settings.musicBg == null) st.settings.musicBg = '';
    if (!st.together || typeof st.together !== 'object') st.together = {};
    if (!st.together.sleep || typeof st.together.sleep !== 'object') st.together.sleep = {active:false, open:false, startedAt:0, endsAt:0, minutes:30, done:false, endedAt:0};
    if (!st.together.study || typeof st.together.study !== 'object') st.together.study = {phase:'idle', endless:false, studyMin:25, breakMin:5, startedAt:0, endsAt:0, cycles:0};
    const tgSleep = st.together.sleep;
    if (tgSleep.active == null) tgSleep.active = false;
    if (tgSleep.open == null) tgSleep.open = false;
    if (tgSleep.startedAt == null) tgSleep.startedAt = 0;
    if (tgSleep.endsAt == null) tgSleep.endsAt = 0;
    if (tgSleep.minutes == null) tgSleep.minutes = 30;
    if (tgSleep.done == null) tgSleep.done = false;
    if (tgSleep.endedAt == null) tgSleep.endedAt = 0;
    const tgStudy = st.together.study;
    if (!tgStudy.phase) tgStudy.phase = 'idle';
    if (tgStudy.endless == null) tgStudy.endless = false;
    if (tgStudy.studyMin == null) tgStudy.studyMin = 25;
    if (tgStudy.breakMin == null) tgStudy.breakMin = 5;
    if (tgStudy.startedAt == null) tgStudy.startedAt = 0;
    if (tgStudy.endsAt == null) tgStudy.endsAt = 0;
    if (tgStudy.cycles == null) tgStudy.cycles = 0;
    if (!st.music || typeof st.music !== 'object') st.music = {playlist:[], currentId:null, volume:.8};
    if (!Array.isArray(st.music.playlist)) st.music.playlist = [];
    if (st.music.currentId === undefined) st.music.currentId = null;
    if (st.music.volume == null) st.music.volume = .8;
    if (!st.music.repeat) st.music.repeat = 'list';
    if (!Array.isArray(st.music.favSongs)) st.music.favSongs = [];
    if (!Array.isArray(st.music.favPlaylists)) st.music.favPlaylists = [];
    if (!Array.isArray(st.music.pushes)) st.music.pushes = [];
    if (!st.album || typeof st.album !== 'object') st.album = {groups:['默认'], photos:[]};
    if (!Array.isArray(st.album.groups)) st.album.groups = [];
    const albumGroups = [];
    st.album.groups.forEach(g => {
      const name = String(g == null ? '' : g).trim();
      if (name && albumGroups.indexOf(name) === -1) albumGroups.push(name);
    });
    st.album.groups = albumGroups.length ? albumGroups : ['默认'];
    if (!Array.isArray(st.album.photos)) st.album.photos = [];
    st.album.photos = st.album.photos.filter(p => p && p.src);
    st.album.photos.forEach(p => {
      if (st.album.groups.indexOf(p.group) === -1) p.group = st.album.groups[0];
      if (!Array.isArray(p.comments)) p.comments = [];
      p.comments = p.comments
        .filter(c => c && String(c.text == null ? '' : c.text).trim())
        .map(c => ({
          id: c.id || LL.uid(),
          from: c.from === 'me' ? 'me' : 'them',
          text: String(c.text),
          ts: c.ts || Date.now(),
          recalled: !!c.recalled
        }));
    });
    if (st.settings.recall == null) st.settings.recall = true;
    if (st.settings.recallRate == null) st.settings.recallRate = 10;
    if (st.settings.callRate == null) st.settings.callRate = 10;
    if (st.settings.patRate == null) st.settings.patRate = 4;
    if (st.settings.pushRate == null) st.settings.pushRate = 10;
    if (st.settings.collectRate == null) st.settings.collectRate = 5;
    if (st.settings.albumSendRate == null) st.settings.albumSendRate = 8;
    if (st.settings.stickerRate == null) st.settings.stickerRate = 20;
    if (st.settings.replyCountMin == null) st.settings.replyCountMin = 1;
    if (st.settings.replyCountMax == null) st.settings.replyCountMax = LL.clamp(st.settings.replyCount == null ? 3 : st.settings.replyCount, 1, 10);
    if (st.settings.replyCountMin > st.settings.replyCountMax) st.settings.replyCountMax = st.settings.replyCountMin;
    if (st.settings.timeSeconds == null) st.settings.timeSeconds = false;
    if (st.settings.mailProactiveMin != null || st.settings.mailProactiveMax != null ||
        st.settings.mailRepliesMin != null || st.settings.mailRepliesMax != null ||
        st.settings.mailProactive != null || st.settings.mailReplies != null){
      const pMin = st.settings.mailProactiveMin != null ? st.settings.mailProactiveMin : (st.settings.mailProactive != null ? st.settings.mailProactive : 1);
      const pMax = st.settings.mailProactiveMax != null ? st.settings.mailProactiveMax : (st.settings.mailProactive != null ? st.settings.mailProactive : 2);
      const rMin = st.settings.mailRepliesMin != null ? st.settings.mailRepliesMin : (st.settings.mailReplies != null ? st.settings.mailReplies : 1);
      const rMax = st.settings.mailRepliesMax != null ? st.settings.mailRepliesMax : (st.settings.mailReplies != null ? st.settings.mailReplies : 2);
      st.settings.mailTotalMin = LL.clamp(pMin + rMin, 0, 10);
      st.settings.mailTotalMax = LL.clamp(pMax + rMax, st.settings.mailTotalMin, 10);
      delete st.settings.mailProactiveMin;
      delete st.settings.mailProactiveMax;
      delete st.settings.mailRepliesMin;
      delete st.settings.mailRepliesMax;
      delete st.settings.mailProactive;
      delete st.settings.mailReplies;
    }
    if (!st.mailbox || typeof st.mailbox !== 'object') st.mailbox = {letters:[], day:LL.todayKey(), sent:0, replied:0, nextProactiveAt:0};
    if (st.settings.mailCards != null){
      const v = LL.clamp(Math.round(Number(st.settings.mailCards) || 1), 1, 10);
      st.settings.mailCardsMin = v;
      st.settings.mailCardsMax = v;
      delete st.settings.mailCards;
    }
    st.settings.mailCardsMin = LL.clamp(Math.round(Number(st.settings.mailCardsMin) || 1), 1, 10);
    st.settings.mailCardsMax = LL.clamp(Math.round(Number(st.settings.mailCardsMax) || st.settings.mailCardsMin), st.settings.mailCardsMin, 10);
    if (!Array.isArray(st.mailbox.letters)) st.mailbox.letters = [];
    if (!st.mailbox.day) st.mailbox.day = LL.todayKey();
    if (st.mailbox.sent == null) st.mailbox.sent = 0;
    if (st.mailbox.replied == null) st.mailbox.replied = 0;
    if (st.mailbox.nextProactiveAt == null) st.mailbox.nextProactiveAt = 0;
    /* the probability sliders are the source of truth: 0 turns a behavior off */
    if (st.settings.quote === false && st.settings.quoteRate > 0) st.settings.quoteRate = 0;
    if (st.settings.recall === false && st.settings.recallRate > 0) st.settings.recallRate = 0;
    if (st.settings.readIgnore === false && st.settings.readIgnoreRate > 0) st.settings.readIgnoreRate = 0;
    st.settings.quote = Number(st.settings.quoteRate) > 0;
    st.settings.recall = Number(st.settings.recallRate) > 0;
    st.settings.readIgnore = Number(st.settings.readIgnoreRate) > 0;
    if (st.settings.bubbleRadius == null) st.settings.bubbleRadius = st.settings.bubbleShape === 'square' ? 4 : 16;
    st.settings.bubbleRadius = Math.max(0, Math.min(28, Math.round(Number(st.settings.bubbleRadius) || 0)));
    delete st.settings.bubbleShape;
    if (!st.chat.activeCall || typeof st.chat.activeCall !== 'object') st.chat.activeCall = null;
  }
  LL.migrateState = migrateState;

  /* ---------------- storage ---------------- */
  const DB_NAME = 'love-link-db';
  const STORE_NAME = 'kv';
  const LS_KEY = 'lovelink.state.v2';
  let dbPromise = null;

  function openDB(){
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no idb'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function idbGet(key){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbPut(key, value){
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  let saveTimer = null;
  let saving = false;
  LL.save = function(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 160);
  };
  async function flushSave(){
    if (!LL.state) return;
    try {
      await idbPut('state', LL.state);
    } catch(e){
      try { localStorage.setItem(LS_KEY, JSON.stringify(LL.state)); }
      catch(err){ console.warn('save failed', err); }
    }
  }
  window.addEventListener('pagehide', () => { if (LL.state) { try { localStorage.setItem(LS_KEY, JSON.stringify(LL.state)); } catch(e){} } });

  LL.init = async function(){
    let loaded = null;
    try { loaded = await idbGet('state'); } catch(e){}
    if (!loaded){
      try { const raw = localStorage.getItem(LS_KEY); if (raw) loaded = JSON.parse(raw); } catch(e){}
    }
    LL.state = mergeDefaults(defaults(), loaded || {});
    migrateState(LL.state);
    if (!LL.state.meta.createdAt) LL.state.meta.createdAt = Date.now();
    LL.ensureQuota();
    if (!LL.state.theme) LL.state.theme = 'system';
    LL.applySettings();
    if (window.matchMedia){
      try {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (LL.state.settings.theme === 'system') LL.applyTheme();
        });
      } catch(e){}
    }
    setInterval(LL.ensureQuota, 60 * 1000);
    return LL.state;
  };

  LL.ensureQuota = function(){
    if (!LL.state) return;
    const q = LL.state.chat.quota;
    const today = LL.todayKey();
    if (!q || q.date !== today){ LL.state.chat.quota = {date: today, used: 0}; LL.save(); }
    const daily = Math.max(0, Math.floor(Number(LL.state.settings.quotaDaily) || 0));
    if (q && q.used > daily) q.used = daily;
  };
  LL.quotaLeft = function(){
    LL.ensureQuota();
    return Math.max(0, Math.floor(Number(LL.state.settings.quotaDaily) || 0) - (LL.state.chat.quota.used || 0));
  };
  LL.spendQuota = function(n){
    n = n || 1;
    if (LL.quotaLeft() < n) return false;
    LL.state.chat.quota.used = (LL.state.chat.quota.used || 0) + n;
    LL.save();
    return true;
  };

  /* ---------------- theme / fonts ---------------- */
  const FONT_STACKS = {
    serif: '"Songti SC","SimSun","STSong","Noto Serif SC",serif',
    system: '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
    rounded: '"YouYuan","Yuanti SC","PingFang SC","Microsoft YaHei",sans-serif',
    kai: '"Kaiti SC","KaiTi","STKaiti",serif'
  };
  LL.applyTheme = function(){
    if (!LL.state) return;
    const s = LL.state.settings;
    const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = s.theme === 'dark' || (s.theme === 'system' && sysDark);
    const scheme = THEME_SCHEMES.some(x => x.key === s.themeColor) ? s.themeColor : 'wechat';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.scheme = scheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta){
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      meta.setAttribute('content', bg || (dark ? '#0f0f13' : '#f6f3ed'));
    }
  };
  const FONT_FORMATS = { ttf:'truetype', ttc:'truetype', otf:'opentype', woff:'woff', woff2:'woff2' };
  const NOT_FONT = /^(png|jpe?g|gif|webp|svg|ico|bmp|avif|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|zip|json|js|html?)$/i;
  function fontUrlExt(url){
    try {
      const path = new URL(url, location.href).pathname;
      const m = path.match(/\.([a-z0-9]+)$/i);
      return m ? m[1].toLowerCase() : '';
    } catch(e){ return ''; }
  }
  function fontCss(input, family){
    const t = String(input || '').trim();
    if (!t) return '';
    /* anything that is not a plain URL is treated as raw CSS */
    if (!/^https?:\/\/\S+$/i.test(t)) return t;
    /* Google Fonts and other stylesheet links */
    if (/[?&](family|text)=/i.test(t) || fontUrlExt(t) === 'css') return `@import url('${t}');`;
    const ext = fontUrlExt(t);
    if (NOT_FONT.test(ext)) return '';
    const fmt = FONT_FORMATS[ext];
    if (fmt){
      return `@font-face{font-family:'${family}';src:url('${t}') format('${fmt}');font-weight:normal;font-style:normal;font-display:swap;}`;
    }
    /* direct file link without a usable extension: let the browser sniff it */
    return `@font-face{font-family:'${family}';src:url('${t}');font-display:swap;}`;
  }
  LL.applyFonts = function(){
    if (!LL.state) return;
    const s = LL.state.settings;
    document.documentElement.style.fontSize = (LL.clamp(s.fontSize, 12, 22) || 16) + 'px';
    const base = FONT_STACKS[s.fontFamily] || FONT_STACKS.serif;
    let ui = base;
    let bubble = base;
    let uiCss = '';
    let bubbleCss = '';
    if (s.customUiCss && String(s.customUiCss).trim()){
      uiCss = fontCss(s.customUiCss, 'LLCustomUI');
      ui = `'LLCustomUI',${base}`;
    }
    /* a custom system font also applies to bubbles unless a bubble font is set */
    bubble = ui;
    if (s.customBubbleCss && String(s.customBubbleCss).trim()){
      bubbleCss = fontCss(s.customBubbleCss, 'LLCustomBubble');
      bubble = `'LLCustomBubble',${ui}`;
    }
    document.documentElement.style.setProperty('--font-ui', ui);
    document.documentElement.style.setProperty('--font-bubble', bubble);
    const hasBubbleStyle = /\.message-(sent|received)\b/.test(String(s.customBubbleCss || ''));
    document.documentElement.classList.toggle('has-custom-bubble', hasBubbleStyle);
    let el = document.getElementById('ll-ui-font');
    if (!el){ el = document.createElement('style'); el.id = 'll-ui-font'; document.head.appendChild(el); }
    el.textContent = uiCss;
    let el2 = document.getElementById('ll-bubble-font');
    if (!el2){ el2 = document.createElement('style'); el2.id = 'll-bubble-font'; document.head.appendChild(el2); }
    el2.textContent = bubbleCss;
  };
  LL.applyChatBg = function(){
    if (!LL.state) return;
    const bg = LL.state.settings.chatBg;
    const walls = [document.getElementById('chatBg'), document.querySelector('.home-wall')].filter(Boolean);
    walls.forEach(wall => {
      if (bg){
        wall.style.backgroundImage = `url("${bg}")`;
        wall.style.backgroundSize = 'cover';
        wall.style.backgroundPosition = 'center';
        wall.style.backgroundRepeat = 'no-repeat';
      } else {
        wall.style.backgroundImage = '';
        wall.style.backgroundSize = '';
        wall.style.backgroundPosition = '';
        wall.style.backgroundRepeat = '';
      }
    });
  };
  LL.applyWidgetBg = function(){
    const widget = document.getElementById('homeWidget');
    const hero = document.querySelector('.profile-hero');
    if (!LL.state) return;
    const bg = String((LL.state.settings && LL.state.settings.widgetBg) || '');
    const applyOne = (el) => {
      if (!el) return;
      if (bg){
        el.style.backgroundImage = `url("${bg}")`;
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      } else {
        el.style.backgroundImage = 'none';
        el.style.backgroundSize = '';
        el.style.backgroundPosition = '';
      }
      el.style.backgroundColor = 'transparent';
    };
    applyOne(widget);
    applyOne(hero);
  };
  LL.applyBubbleShape = function(){
    if (!LL.state) return;
    const r = Math.max(0, Math.min(28, Math.round(Number(LL.state.settings.bubbleRadius) || 0)));
    document.documentElement.style.setProperty('--bubble-radius', r + 'px');
    document.documentElement.classList.toggle('bubble-square', r <= 3);
  };
  LL.applySettings = function(){
    LL.applyTheme();
    LL.applyFonts();
    LL.applyBubbleShape();
    LL.applyChatBg();
    LL.applyWidgetBg();
    LL.applyDecor();
  };

  LL.daysTogether = function(){
    if (!LL.state) return 1;
    const st = LL.state;
    const raw = (st.meta && st.meta.startDate) || dateFromTs(st.meta && st.meta.createdAt);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw || ''));
    let start;
    if (m) start = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    else start = new Date((st.meta && st.meta.createdAt) || Date.now());
    start.setHours(0,0,0,0);
    const now = new Date(); now.setHours(0,0,0,0);
    return Math.max(1, Math.floor((now - start) / 86400000) + 1);
  };
  LL.annivList = function(){
    const st = LL.state || {};
    return (st.meta && Array.isArray(st.meta.annivs)) ? st.meta.annivs : [];
  };
  LL.annivSel = function(){
    const arr = LL.annivList();
    if (!arr.length) return null;
    const sel = String((LL.state && LL.state.meta && LL.state.meta.annivSel) || '');
    return arr.find(a => a && String(a.id) === sel) || arr[0] || null;
  };
  LL.annivInfo = function(entry){
    const st = LL.state || {};
    const meta = st.meta || {};
    const raw = String((entry && entry.date) || meta.startDate || dateFromTs(meta.createdAt || Date.now()));
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    let d;
    if (m) d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    else d = new Date(meta.createdAt || Date.now());
    d.setHours(0,0,0,0);
    const now = new Date(); now.setHours(0,0,0,0);
    const diff = Math.round((now - d) / 86400000);
    return {
      date: raw,
      diff: diff,
      future: diff < 0,
      today: diff === 0,
      days: Math.max(0, diff),
      daysLeft: Math.max(0, -diff)
    };
  };
  function annivBaseName(entry, me, them){
    let base = String(entry && entry.name != null ? entry.name : '').trim() || '纪念日';
    base = base
      .replace(/\s*的第(?:\{days\}|[0-9一二两三四五六七八九十百千零]+)天\s*$/, '')
      .replace(/\s*还有(?:\{daysLeft\}|[0-9一二两三四五六七八九十百千零]+)天\s*$/, '')
      .replace(/\{days\}/g, '')
      .replace(/\{daysLeft\}/g, '')
      .replace(/\{me\}/g, me)
      .replace(/\{them\}/g, them)
      .trim();
    return base || '纪念日';
  }
  LL.annivDisplayName = function(entry){
    const st = LL.state || {};
    const me = (st.me && st.me.name) || '我';
    const them = (st.them && st.them.name) || 'TA';
    return annivBaseName(entry, me, them);
  };
  LL.annivText = function(entry){
    if (!entry) return '';
    const st = LL.state || {};
    const me = (st.me && st.me.name) || '我';
    const them = (st.them && st.them.name) || 'TA';
    const info = LL.annivInfo(entry);
    const dayNo = Math.max(1, info.days);
    let base = annivBaseName(entry, me, them)
      .replace(/(^|[与和跟、,，\s])他(?!们|人|处|方)/g, (m, pre) => pre + them)
      .replace(/(^|[与和跟、,，\s])我(?!们|方|国)/g, (m, pre) => pre + me);
    const hasMe = !!me && base.indexOf(me) !== -1;
    const hasThem = !!them && base.indexOf(them) !== -1;
    const paired = (hasMe && hasThem)
      || base.indexOf('我们') !== -1
      || base.indexOf('我俩') !== -1
      || (hasMe && base.indexOf(me) === 0)
      || (hasThem && base.indexOf(them) === 0);
    const prefix = paired ? '' : `${them}与${me}`;
    if (entry.mode === 'countdown'){
      if (info.future) return `${prefix}${base}还有${info.daysLeft}天`;
      if (info.today) return `${prefix}${base}就是今天`;
      return `${prefix}${base}已过去${dayNo}天`;
    }
    if (info.future) return `${prefix}${base}还有${info.daysLeft}天`;
    return `${prefix}${base}的第${dayNo}天`;
  };

  LL.togetherText = function(){
    if (!LL.state) return '';
    const st = LL.state;
    const sel = LL.annivSel();
    if (sel) return LL.annivText(sel);
    const days = LL.daysTogether();
    const me = (st.me && st.me.name) || '我';
    const them = (st.them && st.them.name) || 'TA';
    const tpl = (st.meta && st.meta.togetherTitle || '').trim();
    if (tpl){
      return tpl.replace(/\{days\}/g, days)
        .replace(/\{me\}/g, me)
        .replace(/\{them\}/g, them);
    }
    return `${them}与${me}在一起的第${days}天`;
  };
  LL.applyDecor = function(){
    const top = document.getElementById('homeTop');
    if (!top || !LL.state) return;
    const img = LL.state.settings.statusImage;
    if (img){
      top.classList.add('has-status');
      top.style.backgroundImage = `url("${img}")`;
    } else {
      top.classList.remove('has-status');
      top.style.backgroundImage = '';
    }
  };

  /* ---------------- avatar ---------------- */
  function hashStr(s){
    let h = 0;
    for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) >>> 0;
    return h;
  }
  LL.dailyQuote = function(){
    if (!LL.state) return '';
    const list = (LL.state.settings.quotes || []).filter(x => String(x || '').trim());
    if (!list.length) return '';
    const key = LL.todayKey();
    return list[hashStr(key) % list.length];
  };
  LL.avatarHTML = function(person, cls){
    const p = person || {};
    const c = 'avatar ' + (cls || '');
    if (p.avatar){
      return `<span class="${c}"><img src="${esc(p.avatar)}" alt=""></span>`;
    }
    return `<span class="${c} avatar-default">${LL.icon('user')}</span>`;
  };

  /* ---------------- UI: toast / sheet / modal / app ---------------- */
  LL.toast = function(msg, type){
    const layer = document.getElementById('toastLayer');
    if (!layer) return;
    layer.innerHTML = '';
    const t = LL.el('div', 'toast' + (type ? ' ' + type : ''), esc(msg));
    layer.appendChild(t);
    setTimeout(() => { if (t.parentNode) t.remove(); }, 2100);
  };

  LL.sheet = function(opts){
    const layer = document.getElementById('sheetLayer');
    if (!layer) return;
    layer.innerHTML = '';
    const backdrop = LL.el('div', 'sheet-backdrop');
    const sheet = LL.el('div', 'sheet');
    if (opts.className) sheet.classList.add(opts.className);
    const grip = LL.el('div', 'sheet-grip');
    sheet.appendChild(grip);
    if (opts.title || opts.showClose !== false){
      const head = LL.el('div', 'sheet-head');
      head.innerHTML = `<div class="sheet-title">${esc(opts.title || '')}</div>`;
      const x = LL.el('button', 'mini-btn', LL.icon('close'));
      x.onclick = close;
      head.appendChild(x);
      sheet.appendChild(head);
    }
    const body = LL.el('div', 'sheet-body');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);
    sheet.appendChild(body);
    let closeFn = null;
    if (opts.actions && opts.actions.length){
      const actions = LL.el('div', 'sheet-actions');
      opts.actions.forEach(a => {
        const b = LL.el('button', 'btn ' + (a.kind || (a.danger ? 'danger' : 'primary')), esc(a.label));
        b.onclick = () => { if (a.onClick) a.onClick(); if (a.keepOpen !== true) close(); };
        actions.appendChild(b);
      });
      sheet.appendChild(actions);
    }
    layer.appendChild(backdrop);
    layer.appendChild(sheet);
    layer.classList.add('on');
    backdrop.onclick = close;
    function close(){
      layer.classList.remove('on');
      setTimeout(() => { if (!layer.classList.contains('on')) layer.innerHTML = ''; }, 380);
    }
    closeFn = close;
    if (opts.onOpen) setTimeout(() => opts.onOpen({body, sheet, close: closeFn}), 20);
    return {body, sheet, close: closeFn};
  };

  function modalBase(html, cls){
    const layer = document.getElementById('modalLayer');
    layer.innerHTML = '';
    const back = LL.el('div', 'modal-backdrop');
    const box = LL.el('div', 'modal ' + (cls || ''), html);
    layer.append(back, box);
    layer.classList.add('on');
    return {layer, box};
  }
  function closeModal(layer){
    layer.classList.remove('on');
    setTimeout(() => { if (!layer.classList.contains('on')) layer.innerHTML = ''; }, 250);
  }

  LL.confirm = function(opts){
    if (typeof opts === 'string') opts = {title: opts};
    return new Promise(resolve => {
      const ok = opts.ok || '确定';
      const cancel = opts.cancel || '取消';
      const {layer, box} = modalBase(`
        <h3>${esc(opts.title || '确认')}</h3>
        ${opts.text ? `<p>${esc(opts.text)}</p>` : ''}
        <div class="modal-actions">
          <button class="btn" data-x="0">${esc(cancel)}</button>
          <button class="btn ${opts.danger ? 'danger' : 'primary'}" data-x="1">${esc(ok)}</button>
        </div>`);
      box.querySelector('[data-x="0"]').onclick = () => { closeModal(layer); resolve(false); };
      box.querySelector('[data-x="1"]').onclick = () => { closeModal(layer); resolve(true); };
      layer.querySelector('.modal-backdrop').onclick = () => { closeModal(layer); resolve(false); };
    });
  };

  LL.prompt = function(opts){
    if (typeof opts === 'string') opts = {title: opts};
    return new Promise(resolve => {
      const multi = !!opts.multiline;
      const val = opts.value == null ? '' : String(opts.value);
      const {layer, box} = modalBase(`
        <h3>${esc(opts.title || '编辑')}</h3>
        <div class="modal-body">
          ${multi
            ? `<textarea class="input" rows="4">${esc(val)}</textarea>`
            : `<input class="input" value="${esc(val)}" placeholder="${esc(opts.placeholder || '')}">`}
        </div>
        <div class="modal-actions">
          <button class="btn" data-x="0">取消</button>
          <button class="btn primary" data-x="1">${esc(opts.ok || '保存')}</button>
        </div>`);
      const input = box.querySelector('.input');
      setTimeout(() => { input.focus(); if (!multi) input.select(); }, 80);
      const done = (ok) => {
        const v = input.value;
        closeModal(layer);
        resolve(ok ? v : null);
      };
      box.querySelector('[data-x="0"]').onclick = () => done(false);
      box.querySelector('[data-x="1"]').onclick = () => done(true);
      layer.querySelector('.modal-backdrop').onclick = () => done(false);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && (!multi || e.metaKey || e.ctrlKey)){ e.preventDefault(); done(true); }
      });
    });
  };

  LL.appStack = [];
  LL.openApp = function(opts){
    const layer = document.getElementById('appLayer');
    const prev = LL.appStack[LL.appStack.length - 1];
    if (prev) prev.root.classList.add('behind');
    const root = LL.el('div', 'app-window' + (opts.className ? ' ' + opts.className : ''));
    const header = LL.el('header', 'app-header');
    const back = LL.el('button', 'icon-btn soft', LL.icon('back'));
    const title = LL.el('div', 'app-title', `<b>${esc(opts.title || '')}</b>${opts.kicker ? `<span>${esc(opts.kicker)}</span>` : ''}`);
    const actions = LL.el('div', 'app-title-actions');
    actions.style.cssText = 'display:flex;gap:6px;flex:none';
    (opts.actions || []).forEach(a => {
      const b = LL.el('button', 'icon-btn soft' + (a.cls ? ' ' + a.cls : ''), LL.icon(a.icon));
      b.title = a.title || '';
      b.onclick = (e) => a.onClick && a.onClick(e, api);
      actions.appendChild(b);
    });
    header.append(back, title, actions);
    const content = LL.el('div', 'app-content' + (opts.flush ? ' flush' : ''));
    root.append(header, content);
    layer.appendChild(root);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('open')));

    const api = {
      root, content, header,
      setTitle(t){ const b = title.querySelector('b'); if (b) b.textContent = t; },
      close,
      reload(){ if (api._render) { content.innerHTML = ''; api._cleanup && api._cleanup(); api._cleanup = api._render(content, api) || null; } }
    };
    function close(){
      const idx = LL.appStack.indexOf(api);
      if (idx === -1) return;
      if (idx !== LL.appStack.length - 1) return;
      if (api._cleanup){ try { api._cleanup(); } catch(e){} api._cleanup = null; }
      root.classList.remove('open');
      LL.appStack.pop();
      const now = LL.appStack[LL.appStack.length - 1];
      if (now) now.root.classList.remove('behind');
      setTimeout(() => root.remove(), 420);
    }
    back.onclick = close;
    LL.appStack.push(api);
    api._render = opts.render;
    if (opts.render) api._cleanup = opts.render(content, api) || null;
    return api;
  };
  LL.closeTopApp = function(){
    const top = LL.appStack[LL.appStack.length - 1];
    if (top) top.close();
  };

  /* ---------------- quota / notifications / misc ---------------- */
  let swPromise = null;
  LL.registerSW = function(){
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    if (!swPromise){
      swPromise = navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(() => null);
    }
    return swPromise;
  };
  LL.requestNotify = async function(){
    if (!('Notification' in window)) { LL.toast('当前浏览器不支持通知', 'warn'); return false; }
    try {
      const p = await Notification.requestPermission();
      if (p === 'granted') await LL.registerSW();
      return p === 'granted';
    } catch(e){ return false; }
  };
  LL.notify = function(title, body, icon){
    if (!LL.state || !LL.state.settings.notify) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const name = title || LL.state.them.name;
    const opt = {body: body || '', silent: false, tag: 'love-link', renotify: true, data: {ts: Date.now()}};
    if (icon && /^(data:|https?:|blob:)/.test(icon)) opt.icon = icon;
    const fallback = () => { try { new Notification(name, opt); } catch(e){} };
    if (!('serviceWorker' in navigator)){ fallback(); return; }
    LL.registerSW().then(reg => {
      if (reg && reg.showNotification) return reg.showNotification(name, opt).catch(fallback);
      fallback();
    }).catch(fallback);
  };

  /* ---------------- files ---------------- */
  LL.download = function(filename, content, type){
    const blob = new Blob([content], {type: type || 'application/json;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 400);
  };
  LL.readFile = function(file){
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsText(file, 'utf-8');
    });
  };
  LL.fileToDataURL = function(file){
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  };
  LL.compressImage = function(file, maxDim, quality, square){
    maxDim = maxDim || 1000; quality = quality || .82;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let {width, height} = img;
          let sx = 0, sy = 0, sw = width, sh = height;
          if (square){
            const side = Math.min(width, height);
            sx = Math.round((width - side) / 2);
            sy = Math.round((height - side) / 2);
            sw = sh = side;
            width = height = side;
          }
          const scale = Math.min(1, maxDim / Math.max(width, height));
          width = Math.round(width * scale); height = Math.round(height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
          let out;
          try { out = canvas.toDataURL('image/webp', quality); } catch(e){ out = canvas.toDataURL('image/jpeg', quality); }
          if (out.indexOf('data:image/webp') === 0 && out.length < 120) out = canvas.toDataURL('image/jpeg', quality);
          resolve(out);
        };
        img.onerror = () => reject(new Error('image load failed'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  };
  LL.cropImage = function(src, opts){
    opts = opts || {};
    const aspect = opts.aspect || 16 / 9;
    const maxDim = opts.max || 1600;
    const quality = opts.quality || .86;
    const ratioText = opts.ratio || (Math.abs(aspect - 9/16) < .01 ? '9:16' : Math.abs(aspect - 1) < .01 ? '1:1' : Math.abs(aspect - 16/9) < .01 ? '16:9' : (Math.round(aspect * 100) / 100) + '');
    return new Promise(resolve => {
      const host = document.getElementById('phone') || document.body;
      const layer = LL.el('div', 'crop-layer');
      if (aspect < 1) layer.classList.add('portrait');
      layer.innerHTML = `
        <div class="crop-top">
          <button class="crop-btn" data-cancel>取消</button>
          <div class="crop-title">裁切 ${ratioText}</div>
          <button class="crop-btn primary" data-ok>完成</button>
        </div>
        <div class="crop-stage"><img class="crop-img" alt=""><div class="crop-grid"></div></div>
        <div class="crop-tools">
          <span class="crop-zoom-label">缩放</span>
          <input class="crop-range" type="range" min="100" max="320" value="100">
          <span class="crop-zoom-val">100%</span>
        </div>`;
      host.appendChild(layer);
      const stage = layer.querySelector('.crop-stage');
      stage.style.aspectRatio = String(aspect);
      const imgEl = layer.querySelector('.crop-img');
      const range = layer.querySelector('.crop-range');
      const zoomVal = layer.querySelector('.crop-zoom-val');
      let natW = 0, natH = 0, sw = 0, sh = 0, fit = 1, zoom = 1, ox = 0, oy = 0;
      let drag = null;

      function layout(){
        const dispW = natW * fit * zoom;
        const dispH = natH * fit * zoom;
        const maxX = Math.max(0, (dispW - sw) / 2);
        const maxY = Math.max(0, (dispH - sh) / 2);
        ox = Math.max(-maxX, Math.min(maxX, ox));
        oy = Math.max(-maxY, Math.min(maxY, oy));
        imgEl.style.width = dispW + 'px';
        imgEl.style.height = dispH + 'px';
        imgEl.style.left = ((sw - dispW) / 2 + ox) + 'px';
        imgEl.style.top = ((sh - dispH) / 2 + oy) + 'px';
      }
      function reset(){
        sw = stage.clientWidth; sh = stage.clientHeight;
        fit = Math.max(sw / natW, sh / natH);
        zoom = 1; ox = 0; oy = 0;
        range.value = 100; zoomVal.textContent = '100%';
        layout();
      }
      function done(val){
        layer.classList.add('closing');
        setTimeout(() => { layer.remove(); resolve(val); }, 180);
      }
      const cancel = () => done(null);
      layer.querySelector('[data-cancel]').onclick = cancel;
      layer.querySelector('[data-ok]').onclick = () => {
        const scale = fit * zoom;
        const cropW = Math.min(natW, sw / scale);
        const cropH = Math.min(natH, sh / scale);
        const left = (sw - natW * scale) / 2 + ox;
        const top = (sh - natH * scale) / 2 + oy;
        let sx = -left / scale;
        let sy = -top / scale;
        sx = Math.max(0, Math.min(natW - cropW, sx));
        sy = Math.max(0, Math.min(natH - cropH, sy));
        const outW = aspect >= 1 ? Math.min(maxDim, 1600) : Math.round(Math.min(maxDim, 2000) * aspect);
        const outH = aspect >= 1 ? Math.max(1, Math.round(outW / aspect)) : Math.min(maxDim, 2000);
        const canvas = document.createElement('canvas');
        canvas.width = outW; canvas.height = outH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(imgEl, sx, sy, cropW, cropH, 0, 0, outW, outH);
        let data;
        try { data = canvas.toDataURL('image/webp', quality); } catch(e){ data = canvas.toDataURL('image/jpeg', quality); }
        if (data.indexOf('data:image/webp') === 0 && data.length < 120) data = canvas.toDataURL('image/jpeg', quality);
        done(data);
      };
      stage.addEventListener('pointerdown', e => {
        if (e.button !== undefined && e.button !== 0) return;
        drag = {x: e.clientX, y: e.clientY, ox, oy};
        stage.classList.add('dragging');
        try { stage.setPointerCapture(e.pointerId); } catch(err){}
        e.preventDefault();
      });
      stage.addEventListener('pointermove', e => {
        if (!drag) return;
        ox = drag.ox + (e.clientX - drag.x);
        oy = drag.oy + (e.clientY - drag.y);
        layout();
      });
      const endDrag = e => {
        if (!drag) return;
        drag = null;
        stage.classList.remove('dragging');
        try { stage.releasePointerCapture(e.pointerId); } catch(err){}
      };
      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);
      range.addEventListener('input', () => {
        zoom = Math.max(1, Number(range.value) / 100);
        zoomVal.textContent = Math.round(zoom * 100) + '%';
        layout();
      });
      const im = new Image();
      im.onload = () => {
        natW = im.naturalWidth; natH = im.naturalHeight;
        imgEl.src = im.src;
        requestAnimationFrame(() => { reset(); });
      };
      im.onerror = () => done(null);
      im.src = src;
    });
  };

  LL.pickImage = function(opts){
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*';
      input.onchange = async () => {
        const f = input.files && input.files[0];
        if (!f) return resolve(null);
        try {
          if (opts && opts.aspect){
            const raw = await LL.fileToDataURL(f);
            const data = await LL.cropImage(raw, {aspect: opts.aspect, max: opts.max || 1600, quality: opts.quality || .86});
            resolve(data);
            return;
          }
          const data = await LL.compressImage(f, (opts && opts.max) || 1000, (opts && opts.quality) || .82, !!(opts && opts.square));
          resolve(data);
        } catch(e){ LL.toast('图片处理失败', 'bad'); resolve(null); }
      };
      input.click();
    });
  };

  LL.pickImages = function(opts){
    opts = opts || {};
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.multiple = true;
      input.onchange = async () => {
        const files = Array.from(input.files || []).slice(0, 40);
        if (!files.length) return resolve([]);
        const out = [];
        for (let i = 0; i < files.length; i++){
          try {
            out.push(await LL.compressImage(files[i], opts.max || 800, opts.quality || .86, !!opts.square));
          } catch(e){}
        }
        resolve(out);
      };
      input.click();
    });
  };

  /* ---------------- cards text ---------------- */
  LL.parseCardsText = function(text, fallbackGroup){
    fallbackGroup = fallbackGroup || '未分组';
    let group = fallbackGroup;
    const out = [];
    String(text || '').split(/\r?\n/).forEach(line => {
      const t = line.trim();
      if (!t) return;
      const m = t.match(/^【(.+?)】$/);
      if (m){
        group = (m[1] || '').trim() || fallbackGroup;
        return;
      }
      out.push({text: t, group});
    });
    return out;
  };
  LL.exportCardsText = function(){
    const st = LL.state;
    const groups = [];
    st.cards.forEach(c => { if (groups.indexOf(c.group) === -1) groups.push(c.group); });
    const order = st.groups.filter(g => groups.indexOf(g) !== -1)
      .concat(groups.filter(g => st.groups.indexOf(g) === -1));
    const blocks = order.map(g => {
      const lines = st.cards.filter(c => c.group === g).map(c => c.text).join('\n');
      return `【${g}】\n${lines}`;
    });
    return blocks.join('\n\n');
  };

  /* ---------------- sound ---------------- */
  const sound = LL.sound = {
    ctx: null,
    ensure(){
      if (!this.ctx){
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, start, dur, type, vol, slideTo){
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime + start);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + start + dur);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      g.gain.exponentialRampToValueAtTime(vol || .1, ctx.currentTime + start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + start);
      o.stop(ctx.currentTime + start + dur + .03);
    },
    synth(id){
      const ctx = this.ensure();
      if (!ctx) return;
      switch(id){
        case 'bubble':
          this.tone(660, 0, .09, 'sine', .09);
          this.tone(990, .09, .12, 'sine', .07);
          break;
        case 'chime':
          this.tone(1046, 0, .35, 'triangle', .07);
          this.tone(1568, .03, .5, 'sine', .045);
          this.tone(2093, .08, .4, 'sine', .02);
          break;
        case 'soft':
          this.tone(392, 0, .16, 'sine', .075, 330);
          break;
        case 'drop':
          this.tone(900, 0, .12, 'sine', .09, 420);
          this.tone(300, .1, .18, 'sine', .05);
          break;
        case 'kiss':
          this.tone(1500, 0, .05, 'triangle', .05, 900);
          this.tone(1200, .08, .07, 'triangle', .04, 700);
          break;
        case 'pop':
        default:
          this.tone(520, 0, .1, 'sine', .11, 260);
      }
    },
    play(forceId, force){
      if (!LL.state) return;
      if (!force && !LL.state.settings.sound) return;
      let id = forceId;
      if (!id){
        const list = LL.state.settings.soundList || [];
        if (LL.state.settings.soundRandom && list.length) id = LL.pick(list).id;
        else id = LL.state.settings.activeSound || 'pop';
      }
      const item = (LL.state.settings.soundList || []).find(s => s.id === id);
      if (item && item.kind === 'custom' && item.data){
        try {
          const a = new Audio(item.data);
          a.volume = .7;
          a.play().catch(() => {});
        } catch(e){}
      } else {
        this.synth(id);
      }
    }
  };

  /* ---------------- generic confirm helper for state swap ---------------- */
  LL.replaceState = async function(next){
    LL.state = mergeDefaults(defaults(), next || {});
    await idbPut('state', LL.state).catch(()=>{});
    try { localStorage.setItem(LS_KEY, JSON.stringify(LL.state)); } catch(e){}
  };
  LL.wipeAll = async function(){
    try { localStorage.removeItem(LS_KEY); } catch(e){}
    try {
      const db = await openDB();
      await new Promise(res => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = res; tx.onerror = res;
      });
    } catch(e){}
  };
})();
