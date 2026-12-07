/* Love-Link · listen together (一起听歌)
   四个板块：一起听(头像+有线耳机+推歌) / 搜索添加(试听30s) / 播放列表 / 收藏 */
(function(){
  'use strict';
  const LL = window.LL;
  const esc = LL.esc;

  const API = {
    songMeta: id => 'https://api.injahow.cn/meting/?type=song&id=' + encodeURIComponent(id),
    songUrl:  id => 'https://api.injahow.cn/meting/?server=netease&type=url&id=' + encodeURIComponent(id),
    playlist: id => 'https://api.injahow.cn/meting/?type=playlist&id=' + encodeURIComponent(id),
    search:   kw => 'https://api.vkeys.cn/v2/music/netease?word=' + encodeURIComponent(kw) + '&limit=20',
    embedSong: id => 'https://music.163.com/outchain/player?type=2&id=' + encodeURIComponent(id) + '&auto=1&height=66',
    embedList: id => 'https://music.163.com/outchain/player?type=0&id=' + encodeURIComponent(id) + '&auto=1&height=430'
  };
  const PLAYLIST_CAP = 200;
  const PREVIEW_SEC = 30;
  const PUSH_CAP = 12;
  /* 对方“自行搜索”用的关键词与兜底歌单 */
  const TA_WORDS = ['晚安','晴天','小情歌','遇见','告白气球','慢慢喜欢你','起风了','红豆','后来','想见你','月亮代表我的心','稻香'];
  const TA_POOL = [
    {source:'netease', kind:'audio', neteaseId:'186016', title:'晴天', artist:'周杰伦'},
    {source:'netease', kind:'audio', neteaseId:'418603077', title:'告白气球', artist:'周杰伦'},
    {source:'netease', kind:'audio', neteaseId:'162326', title:'小情歌', artist:'苏打绿'},
    {source:'netease', kind:'audio', neteaseId:'176537', title:'遇见', artist:'孙燕姿'},
    {source:'netease', kind:'audio', neteaseId:'185809', title:'稻香', artist:'周杰伦'},
    {source:'netease', kind:'audio', neteaseId:'299755', title:'红豆', artist:'王菲'},
    {source:'netease', kind:'audio', neteaseId:'1330348068', title:'起风了', artist:'买辣椒也用券'},
    {source:'netease', kind:'audio', neteaseId:'557263936', title:'慢慢喜欢你', artist:'莫文蔚'},
    {source:'netease', kind:'audio', neteaseId:'255321', title:'月亮代表我的心', artist:'邓丽君'},
    {source:'netease', kind:'audio', neteaseId:'254574', title:'后来', artist:'刘若英'},
    {source:'netease', kind:'audio', neteaseId:'1368754751', title:'想见你想见你想见你', artist:'八三夭'},
    {source:'netease', kind:'audio', neteaseId:'1406646749', title:'晚安', artist:'颜人中'}
  ];

  let audio = null;
  let loadedSrc = '';
  let preview = null;              /* {key, audio, timer} */
  let view = null;
  let openApi = null;
  let started = false;
  let armed = null;                /* embed item allowed to render its iframe */
  let errStreak = 0;
  let cbSeq = 0;
  const embedFallback = new Set();
  const revealed = new Set();      /* search rows that finished a preview */
  const skipped = new Set();       /* search rows dismissed by 不添加 */
  let searchQ = '';
  let searchResults = [];
  let searchFrom = '';
  let favTab = 'songs';
  let pane = 'player';
  let sessionStart = 0;             /* ms timestamp of last playback start */

  const PANES = [
    {key: 'player', label: '一起听'},
    {key: 'search', label: '搜索添加'},
    {key: 'list',   label: '播放列表'},
    {key: 'fav',    label: '收藏'}
  ];

  /* ---------------- state ---------------- */
  function ensure(){
    const s = LL.state;
    if (!s) return null;
    if (!s.music || typeof s.music !== 'object') s.music = {};
    const m = s.music;
    if (!Array.isArray(m.playlist)) m.playlist = [];
    if (!Array.isArray(m.favSongs)) m.favSongs = [];
    if (!Array.isArray(m.favPlaylists)) m.favPlaylists = [];
    if (!Array.isArray(m.pushes)) m.pushes = [];
    if (m.currentId === undefined) m.currentId = null;
    if (m.volume == null) m.volume = .8;
    if (!m.repeat) m.repeat = 'list';
    if (m.sessionSec == null) m.sessionSec = 0;
    return m;
  }
  const playlist = () => { const m = ensure(); return m ? m.playlist : []; };
  const favSongs = () => { const m = ensure(); return m ? m.favSongs : []; };
  const favPlaylists = () => { const m = ensure(); return m ? m.favPlaylists : []; };
  const pushes = () => { const m = ensure(); return m ? m.pushes : []; };

  function findItem(id){
    if (!id) return null;
    return playlist().find(x => x.id === id)
        || favSongs().find(x => x.id === id)
        || pushes().find(x => x.id === id)
        || null;
  }
  function current(){
    const m = ensure();
    return m ? findItem(m.currentId) : null;
  }
  function srcOf(it){
    if (!it) return '';
    if (it.source === 'netease' && it.neteaseId) return API.songUrl(it.neteaseId);
    return it.url || '';
  }
  function keyOf(it){ return it.neteaseId ? 'n:' + it.neteaseId : 'u:' + (it.url || it.id || ''); }
  function httpsUrl(u){ return String(u || '').replace(/^http:\/\//i, 'https://'); }
  function fmt(sec){
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function tagOf(it){
    if (!it) return '';
    if (it.source === 'apple') return '试听';
    if (it.source === 'manual') return '直链';
    return it.kind === 'embed' ? '播放器' : '网易云';
  }
  function coverHTML(it, cls){
    const c = it && it.cover ? `<img src="${esc(httpsUrl(it.cover))}" alt="">` : LL.icon('music');
    return `<span class="${cls}">${c}</span>`;
  }

  /* ---------------- main player ---------------- */
  function ensureAudio(){
    if (audio) return audio;
    const m = ensure();
    audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = m ? m.volume : .8;
    audio.addEventListener('timeupdate', tick);
    audio.addEventListener('loadedmetadata', tick);
    audio.addEventListener('play', updatePlayBtn);
    audio.addEventListener('pause', updatePlayBtn);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onAudioError);
    audio.addEventListener('playing', () => { errStreak = 0; });
    return audio;
  }
  function stopAudio(){
    if (!audio) return;
    accumulate();
    try { audio.pause(); } catch(e){}
    loadedSrc = '';
    try { audio.removeAttribute('src'); audio.load(); } catch(e){}
  }
  function accumulate(){
    const m = ensure();
    if (m && sessionStart){
      m.sessionSec = (m.sessionSec || 0) + (Date.now() - sessionStart) / 1000;
      sessionStart = 0;
    }
  }
  function onAudioError(){
    if (!audio || !audio.getAttribute('src')) return;
    const it = current();
    if (it && it.source === 'netease' && it.neteaseId && it.kind !== 'embed' && !embedFallback.has(it.id)){
      embedFallback.add(it.id);
      stopAudio();
      LL.toast('已切换到网易云播放器');
      paint();
      return;
    }
    errStreak++;
    if (errStreak >= 3){ stopAudio(); LL.toast('这几首都播不了', 'bad'); paint(); return; }
    LL.toast('这首歌暂时播不了', 'bad');
    next(1);
  }
  function playItem(it){
    const m = ensure();
    if (!m || !it) return;
    if (!it.id){
      it = playlist().find(x => keyOf(x) === keyOf(it))
        || favSongs().find(x => keyOf(x) === keyOf(it))
        || pushes().find(x => keyOf(x) === keyOf(it))
        || null;
      if (!it) return;
    }
    stopPreview();
    m.currentId = it.id;
    LL.save();
    errStreak = 0;
    if (it.kind === 'embed'){
      stopAudio();
      armed = it.id;
      paint();
      return;
    }
    armed = null;
    const src = srcOf(it);
    if (!src){ LL.toast('这首歌没有可播放的地址', 'bad'); return; }
    const a = ensureAudio();
    if (loadedSrc !== src){ loadedSrc = src; a.src = src; }
    accumulate();
    sessionStart = Date.now();
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    paint();
  }
  function toggle(){
    const it = current();
    if (!it) return;
    if (it.kind === 'embed'){ armed = it.id; paint(); return; }
    const a = ensureAudio();
    if (a.paused){
      sessionStart = Date.now();
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } else { accumulate(); a.pause(); }
  }
  function next(dir){
    const arr = playlist();
    if (!arr.length) return;
    const cur = current();
    let i = cur ? arr.indexOf(cur) : -1;
    if (i === -1) i = dir > 0 ? -1 : 0;
    i = (i + (dir || 1) + arr.length) % arr.length;
    playItem(arr[i]);
  }

  const MODES = [
    {key: 'list',    label: '列表循环', icon: 'repeat'},
    {key: 'shuffle', label: '随机播放', icon: 'shuffle'},
    {key: 'one',     label: '单曲循环', icon: 'repeat'}
  ];
  function modeIndex(){
    const m = ensure();
    const i = MODES.findIndex(x => x.key === (m ? m.repeat : 'list'));
    return i < 0 ? 0 : i;
  }
  function cycleMode(){
    const m = ensure();
    if (!m) return;
    const i = (modeIndex() + 1) % MODES.length;
    m.repeat = MODES[i].key;
    LL.save();
    LL.toast(MODES[i].label, 'good');
    paint();
  }
  function onEnded(){
    const m = ensure();
    const mode = m ? m.repeat : 'list';
    const arr = playlist();
    if (mode === 'one' && arr.length){
      const a = ensureAudio();
      try { a.currentTime = 0; } catch(e){}
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      return;
    }
    if (mode === 'shuffle' && arr.length > 1){
      const cur = current();
      let i = Math.floor(Math.random() * arr.length);
      if (cur && arr[i].id === cur.id) i = (i + 1) % arr.length;
      playItem(arr[i]);
      return;
    }
    next(1);
  }
  /* ---------------- 30s preview ---------------- */
  function stopPreview(){
    if (!preview) return;
    const p = preview;
    preview = null;
    clearInterval(p.timer);
    try { p.audio.pause(); } catch(e){}
  }
  function startPreview(item){
    const key = keyOf(item);
    if (preview && preview.key === key){ stopPreview(); revealed.add(key); paint(); return; }
    stopPreview();
    const src = srcOf(item);
    if (!src){ LL.toast('这首歌没法试听', 'bad'); revealed.add(key); paint(); return; }
    if (audio && !audio.paused) audio.pause();
    const a = new Audio(src);
    const m = ensure();
    a.volume = m ? m.volume : .8;
    const rec = {key, audio: a, timer: null};
    preview = rec;
    const done = () => {
      if (preview !== rec) return;
      clearInterval(rec.timer);
      preview = null;
      revealed.add(key);
      paint();
    };
    a.addEventListener('ended', done);
    a.addEventListener('error', () => {
      if (preview !== rec) return;
      LL.toast('试听失败，可以直接添加', 'bad');
      done();
    });
    rec.timer = setInterval(() => {
      if (preview !== rec) return;
      if (a.currentTime >= PREVIEW_SEC){
        a.pause();
        done();
        return;
      }
      updatePreviewRow(key, a.currentTime);
    }, 300);
    paint();
    const p = a.play();
    if (p && p.catch) p.catch(() => { LL.toast('试听没启动成功，可以直接添加', 'bad'); done(); });
  }
  function updatePreviewRow(key, t){
    if (!view) return;
    const rows = view.content.querySelectorAll('.ms-item');
    for (let i = 0; i < rows.length; i++){
      if (rows[i].dataset.key !== key) continue;
      const note = rows[i].querySelector('.ms-prev-note');
      if (note) note.textContent = `试听中 ${fmt(t)} / ${fmt(PREVIEW_SEC)}`;
      const bar = rows[i].querySelector('.ms-prev-bar i');
      if (bar) bar.style.width = LL.clamp(t / PREVIEW_SEC * 100, 0, 100) + '%';
      return;
    }
  }

  /* ---------------- playlist ops ---------------- */
  function addItems(items){
    const m = ensure();
    if (!m || !items || !items.length) return 0;
    const seen = new Set(m.playlist.map(keyOf));
    let n = 0;
    items.forEach(raw => {
      const it = Object.assign({kind: 'audio', source: 'manual', addedAt: Date.now()}, raw);
      if (!it.url && !it.neteaseId) return;
      const k = keyOf(it);
      if (seen.has(k)) return;
      seen.add(k);
      it.id = LL.uid();
      m.playlist.push(it);
      n++;
    });
    if (n) LL.save();
    return n;
  }
  function removeItem(id){
    const m = ensure();
    if (!m) return;
    const idx = m.playlist.findIndex(x => x.id === id);
    if (idx === -1) return;
    const wasCurrent = m.currentId === id;
    m.playlist.splice(idx, 1);
    if (wasCurrent){ m.currentId = null; stopAudio(); armed = null; }
    LL.save();
    paint();
  }
  function clearList(){
    if (!playlist().length) return;
    LL.confirm({title: '清空播放列表', text: '列表里的歌曲会被全部移除，收藏不受影响。', ok: '清空', danger: true}).then(ok => {
      if (!ok) return;
      const m = ensure();
      m.playlist = [];
      m.currentId = null;
      stopAudio();
      armed = null;
      LL.save();
      paint();
      LL.toast('已清空', 'good');
    });
  }

  /* ---------------- 收藏 ---------------- */
  function isFav(it){
    const k = keyOf(it);
    return favSongs().some(x => keyOf(x) === k);
  }
  function toggleFav(it){
    const m = ensure();
    if (!m || !it) return;
    const k = keyOf(it);
    const idx = m.favSongs.findIndex(x => keyOf(x) === k);
    if (idx > -1){
      m.favSongs.splice(idx, 1);
      LL.save();
      paint();
      LL.toast('已取消收藏');
      return;
    }
    m.favSongs.push(Object.assign({}, it, {id: LL.uid(), favAt: Date.now()}));
    LL.save();
    paint();
    LL.toast('已收藏', 'good');
  }
  function removeFav(id){
    const m = ensure();
    if (!m) return;
    const idx = m.favSongs.findIndex(x => x.id === id);
    if (idx === -1) return;
    const wasCurrent = m.currentId === id;
    m.favSongs.splice(idx, 1);
    if (wasCurrent){ m.currentId = null; stopAudio(); }
    LL.save();
    paint();
  }
  function addFavPlaylist(rec){
    const m = ensure();
    if (!m || !rec || !rec.neteaseId) return false;
    if (m.favPlaylists.some(x => x.neteaseId === rec.neteaseId)) return false;
    m.favPlaylists.unshift(Object.assign({id: LL.uid(), ts: Date.now()}, rec));
    LL.save();
    paint();
    return true;
  }
  function removeFavPlaylist(id){
    const m = ensure();
    if (!m) return;
    m.favPlaylists = m.favPlaylists.filter(x => x.id !== id);
    LL.save();
    paint();
  }
  async function expandFavPlaylist(rec){
    LL.toast('正在读取歌单…');
    try {
      const r = await fetch(API.playlist(rec.neteaseId), {cache: 'no-store'});
      const j = await r.json();
      const arr = Array.isArray(j) ? j : [];
      const items = arr.slice(0, PLAYLIST_CAP).map(one => {
        const mid = (String(one.url || '').match(/[?&#]id=(\d+)/) || [])[1] || '';
        return {source: 'netease', kind: 'audio', neteaseId: mid, title: one.name || '',
                artist: one.artist || '', cover: one.pic || '', url: one.url || ''};
      }).filter(x => x.url && x.title);
      if (!items.length) throw new Error('empty');
      const n = addItems(items);
      LL.toast(n ? `已展开 ${n} 首到播放列表` : '这些歌都已经在列表里了', n ? 'good' : '');
      paint();
    } catch(e){
      LL.toast('歌单读取失败，稍后再试', 'bad');
    }
  }
  function openFavPlaylistLink(){
    const body = LL.el('div', 'msheet');
    body.innerHTML = `
      <div class="field">
        <label>网易云歌单链接</label>
        <textarea class="input" rows="3" id="mfText" placeholder="分享歌单《…》https://music.163.com/playlist?id=…"></textarea>
      </div>`;
    LL.sheet({
      title: '收藏歌单',
      body,
      actions: [
        {label: '取消', kind: 'ghost'},
        {label: '收藏', kind: 'primary', onClick(){
          const ta = body.querySelector('#mfText');
          const p = parseNetease(ta ? ta.value : '');
          if (p.error){ LL.toast(p.error, 'bad'); return; }
          if (p.type !== 'playlist'){ LL.toast('这里只能收藏歌单链接', 'bad'); return; }
          const ok = addFavPlaylist({neteaseId: p.id, title: p.title || '网易云歌单'});
          LL.toast(ok ? '歌单已收藏' : '这个歌单已经收藏过了', ok ? 'good' : '');
        }}
      ]
    });
  }

  /* ---------------- TA 推歌 ---------------- */
  function pushSong(){
    const pool = playlist().concat(favSongs());
    if (!pool.length){ LL.toast('还没有歌曲，先添加几首吧', 'bad'); return; }
    const pick = LL.pick(pool);
    if (!pick) return;
    const m = ensure();
    const rec = Object.assign({}, pick, {id: LL.uid(), pushedAt: Date.now()});
    const k = keyOf(rec);
    m.pushes = m.pushes.filter(x => keyOf(x) !== k);
    m.pushes.unshift(rec);
    if (m.pushes.length > PUSH_CAP) m.pushes.length = PUSH_CAP;
    LL.save();
    if (LL.chat && LL.chat.pushMusic) LL.chat.pushMusic(rec);
    paint();
    LL.toast(`TA 给你推了《${rec.title || '一首歌'}》`, 'good');
  }
  function inPushPool(it){
    return playlist().some(x => keyOf(x) === keyOf(it)) || favSongs().some(x => keyOf(x) === keyOf(it));
  }

  /* ---------------- 对方搜歌 / 打开推歌 / 对方收藏 ---------------- */
  function currentSong(){ return current(); }

  function taCollectFav(rec){
    const m = ensure();
    if (!m || !rec) return false;
    const k = keyOf(rec);
    if (m.favSongs.some(x => keyOf(x) === k)) return false;
    m.favSongs.unshift(Object.assign({}, rec, {id: LL.uid(), favAt: Date.now(), by: 'them'}));
    LL.save();
    if (view) paint();
    return true;
  }

  async function taSearchSong(){
    let rec = null;
    try {
      const res = await Promise.race([
        searchSongs(LL.pick(TA_WORDS)),
        new Promise(resolve => setTimeout(() => resolve(null), 6000))
      ]);
      if (res && res.items && res.items.length) rec = Object.assign({}, LL.pick(res.items));
    } catch(e){}
    if (!rec) rec = Object.assign({}, LL.pick(TA_POOL));
    rec.id = LL.uid();
    rec.pushedAt = Date.now();
    const m = ensure();
    if (!m) return null;
    const k = keyOf(rec);
    m.pushes = m.pushes.filter(x => keyOf(x) !== k);
    m.pushes.unshift(rec);
    if (m.pushes.length > PUSH_CAP) m.pushes.length = PUSH_CAP;
    LL.save();
    if (view) paint();
    return rec;
  }

  function openSong(rec){
    if (!rec) return;
    const m = ensure();
    if (!m) return;
    const k = keyOf(rec);
    let item = playlist().find(x => keyOf(x) === k)
      || favSongs().find(x => keyOf(x) === k)
      || pushes().find(x => keyOf(x) === k);
    if (!item){
      item = Object.assign({}, rec, {id: rec.id || LL.uid()});
      m.pushes = m.pushes.filter(x => keyOf(x) !== k);
      m.pushes.unshift(item);
      if (m.pushes.length > PUSH_CAP) m.pushes.length = PUSH_CAP;
      LL.save();
    }
    pane = 'player';
    if (openApi && LL.appStack.indexOf(openApi) !== -1) openApi.reload();
    else open();
    playItem(item);
    if (view) paint();
  }


  /* ---------------- 网易云链接 ---------------- */
  function parseNetease(text){
    const t = String(text || '').trim();
    if (!t) return {error: '请先粘贴分享文案或链接'};
    const tm = t.match(/《([^》]+)》/);
    const title = tm ? tm[1].trim() : '';
    const urls = t.match(/https?:\/\/[^\s<>"']+/gi) || [];
    const u = urls.find(x => /music\.163\.com|y\.music\.163\.com|163cn\.(tv|com)/i.test(x)) || urls[0] || '';
    if (!u) return {error: '没有找到链接'};
    if (/163cn\.(tv|com)/i.test(u)) return {error: '短链接识别不了，请在网易云里复制完整链接'};
    let type = '';
    let id = '';
    const pathId = u.match(/\/(song|playlist|album)\/(\d+)/i);
    const qid = u.match(/[?&#]id=(\d+)/i);
    if (pathId){ type = pathId[1].toLowerCase(); id = pathId[2]; }
    else if (qid) id = qid[1];
    if (!type){
      if (/\/playlist/i.test(u) || /toplist/i.test(u)) type = 'playlist';
      else if (/\/album/i.test(u)) type = 'album';
      else type = 'song';
    }
    if (!id) return {error: '没有识别到歌曲 ID'};
    if (type === 'album') return {error: '暂不支持专辑链接，试试单曲或歌单'};
    if (type !== 'playlist') type = 'song';
    return {type, id, title};
  }

  async function importLink(text){
    const p = parseNetease(text);
    if (p.error){ LL.toast(p.error, 'bad'); return; }
    LL.toast('正在读取网易云…');
    if (p.type === 'song'){
      let item = null;
      try {
        const r = await fetch(API.songMeta(p.id), {cache: 'no-store'});
        const j = await r.json();
        const one = Array.isArray(j) ? j[0] : null;
        if (one && one.url) item = {
          source: 'netease', kind: 'audio', neteaseId: String(p.id),
          title: one.name || p.title || '网易云歌曲', artist: one.artist || '',
          cover: one.pic || '', url: one.url
        };
      } catch(e){}
      if (!item) item = {
        source: 'netease', kind: 'embed', embedType: 'song', neteaseId: String(p.id),
        title: p.title || '网易云歌曲', artist: '', cover: '', url: ''
      };
      const n = addItems([item]);
      LL.toast(n ? '已加入播放列表' : '这首歌已经在列表里了', n ? 'good' : '');
      paint();
      if (n && !current()) playItem(playlist()[playlist().length - 1]);
      return;
    }
    let items = null;
    try {
      const r = await fetch(API.playlist(p.id), {cache: 'no-store'});
      const j = await r.json();
      const arr = Array.isArray(j) ? j : [];
      items = arr.slice(0, PLAYLIST_CAP).map(one => {
        const mid = (String(one.url || '').match(/[?&#]id=(\d+)/) || [])[1] || '';
        return {source: 'netease', kind: 'audio', neteaseId: mid, title: one.name || '',
                artist: one.artist || '', cover: one.pic || '', url: one.url || ''};
      }).filter(x => x.url && x.title);
      if (!items.length) items = null;
    } catch(e){}
    if (!items){
      addItems([{source: 'netease', kind: 'embed', embedType: 'playlist', neteaseId: String(p.id),
                 title: p.title || '网易云歌单', artist: '', cover: '', url: ''}]);
      LL.toast('歌单读不到，已放进一个网易云播放器卡片', 'good');
      paint();
      return;
    }
    const n = addItems(items);
    LL.toast(n ? `已添加 ${n} 首歌` : '这些歌都已经在列表里了', n ? 'good' : '');
    paint();
  }

  function openLinkSheet(){
    const body = LL.el('div', 'msheet');
    body.innerHTML = `
      <div class="field">
        <label>网易云分享文案或链接</label>
        <textarea class="input" rows="4" id="mlText" placeholder="分享单曲《晴天》https://y.music.163.com/m/song?id=186016&userid=…"></textarea>
      </div>`;
    LL.sheet({
      title: '网易云链接',
      body,
      actions: [
        {label: '取消', kind: 'ghost'},
        {label: '添加', kind: 'primary', onClick(){
          const ta = body.querySelector('#mlText');
          importLink(ta ? ta.value : '');
        }}
      ]
    });
  }

  /* ---------------- 搜索 ---------------- */
  function itunesSearch(kw){
    return new Promise((resolve, reject) => {
      const cb = 'llItunesCb' + (++cbSeq);
      const s = document.createElement('script');
      let done = false;
      const timer = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, 15000);
      function cleanup(){
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { delete window[cb]; } catch(e){ window[cb] = undefined; }
        if (s.parentNode) s.remove();
      }
      window[cb] = (data) => { cleanup(); resolve(data); };
      s.onerror = () => { cleanup(); reject(new Error('network')); };
      s.src = 'https://itunes.apple.com/search?term=' + encodeURIComponent(kw) +
        '&media=music&entity=song&limit=20&country=CN&callback=' + cb;
      document.head.appendChild(s);
    });
  }
  async function searchSongs(kw){
    try {
      const r = await fetch(API.search(kw), {cache: 'no-store'});
      const j = await r.json();
      if (j && j.code === 200 && Array.isArray(j.data) && j.data.length){
        const items = j.data.filter(d => d && d.id).map(d => ({
          source: 'netease', kind: 'audio', neteaseId: String(d.id),
          title: d.song || '未命名', artist: d.singer || '',
          cover: d.cover || '', url: API.songUrl(d.id)
        }));
        if (items.length) return {items, from: '网易云'};
      }
    } catch(e){}
    try {
      const j = await itunesSearch(kw);
      const items = (j && j.results || []).filter(x => x && x.previewUrl).map(x => ({
        source: 'apple', kind: 'audio', neteaseId: '',
        title: x.trackName || '未命名', artist: x.artistName || '',
        cover: String(x.artworkUrl100 || '').replace('100x100bb', '300x300bb'),
        url: x.previewUrl, duration: Math.round((x.trackTimeMillis || 0) / 1000)
      }));
      if (items.length) return {items, from: 'Apple 试听'};
    } catch(e){}
    return {items: [], from: ''};
  }
  let searching = false;
  async function runSearch(){
    if (searching) return;
    const q = String(searchQ || '').trim();
    if (!q) return;
    searching = true;
    paint();
    const res = await searchSongs(q);
    searching = false;
    searchResults = res.items;
    searchFrom = res.from;
    if (!res.items.length) searchResults = [];
    paint();
    if (!res.items.length) LL.toast('没有搜到，换个关键词试试', 'bad');
  }

  /* ---------------- view ---------------- */
  function playerHTML(it){
    if (!it){
      return `<div class="mp-empty">
        <span class="mp-empty-ico">${LL.icon('music')}</span>
        <b>还没有正在播放的歌</b>
        <p>去「搜索添加」试听一首，或粘贴网易云分享的歌曲 / 歌单链接</p>
      </div>`;
    }
    const playing = it.kind !== 'embed' && !!audio && !audio.paused && !audio.ended;
    const disc = `
      <div class="mp-disc${playing ? ' spin' : ''}" id="mpDisc">
        <span class="mp-disc-groove"></span>
        <span class="mp-disc-cover">${it.cover ? `<img src="${esc(httpsUrl(it.cover))}" alt="">` : LL.icon('music')}</span>
        <span class="mp-disc-hole"></span>
      </div>`;
    const fav = isFav(it);
    const center = `
      <div class="mp-center">
        <div class="mp-title">${esc(it.title || '未命名')}</div>
        <div class="mp-artist">${esc(it.artist || '未知歌手')}<i class="mp-src">${tagOf(it)}</i></div>
      </div>`;
    const mode = MODES[modeIndex()];
    const actions = (right) => `
      <div class="mp-actions">
        <button class="mp-fav-pill${fav ? ' on' : ''}" id="mpFav">${LL.icon('heart')}<span>${fav ? '已收藏' : '收藏'}</span></button>
        ${right}
      </div>`;
    const controls = `
      <div class="mp-controls">
        <button class="mp-btn mode${mode.key !== 'list' ? ' on' : ''}" id="mpMode" aria-label="${mode.label}" title="${mode.label}">${LL.icon(mode.icon)}${mode.key === 'one' ? '<i class="mp-mode-n">1</i>' : ''}</button>
        <button class="mp-btn" id="mpPrev" aria-label="上一首">${LL.icon('prev')}</button>
        <button class="mp-btn big" id="mpPlay" aria-label="播放">${LL.icon('play')}</button>
        <button class="mp-btn" id="mpNext" aria-label="下一首">${LL.icon('next')}</button>
        <button class="mp-btn" id="mpList" aria-label="播放列表">${LL.icon('list')}</button>
      </div>`;
    if (it.kind === 'embed'){
      const on = armed === it.id;
      const frame = on
        ? `<iframe class="mp-iframe${it.embedType === 'playlist' ? ' tall' : ''}" allow="autoplay" scrolling="no" frameborder="0"
             src="${esc(it.embedType === 'playlist' ? API.embedList(it.neteaseId) : API.embedSong(it.neteaseId))}"></iframe>`
        : `<button class="mp-embed-play" id="mpPlay">${LL.icon('play')}<span>用网易云播放器播放</span></button>`;
      return `<div class="mp-inner">${disc}${center}${actions('<i class="mp-src">一起听</i>')}<div class="mp-embed">${frame}</div></div>`;
    }
    return `<div class="mp-inner">
      ${disc}
      ${center}
      ${actions(`<i class="mp-mode-label">${mode.label}</i>`)}
      <div class="mp-seek" id="mpSeek"><div class="mp-track"><i id="mpBar"></i></div></div>
      <div class="mp-times"><span id="mpCur">0:00</span><span id="mpDur">--:--</span></div>
      ${controls}
    </div>`;
  }

  function pushHTML(){
    const arr = pushes();
    const latest = arr[0];
    let card = '';
    if (latest){
      const fav = isFav(latest);
      card = `<div class="push-card">
        <div class="push-tag">${LL.icon('heart')}TA 推歌</div>
        <div class="push-main">
          ${coverHTML(latest, 'push-cover')}
          <div class="push-meta">
            <b>${esc(latest.title || '未命名')}</b>
            <span>${esc(latest.artist || '未知歌手')} · ${tagOf(latest)}${arr.length > 1 ? ` · 共推过 ${arr.length} 首` : ''}</span>
          </div>
        </div>
        <div class="push-acts">
          <button class="btn sm primary" data-pp="${esc(latest.id)}">${LL.icon('play')}播放</button>
          <button class="btn sm ghost" data-pf="${esc(latest.id)}">${fav ? '已收藏' : '收藏'}</button>
        </div>
      </div>`;
    }
    return `<div class="push-box">
      ${card}
      <button class="push-btn" data-push>${LL.icon('shuffle')}让 TA 从现有歌曲里推一首</button>
    </div>`;
  }

  function rowHTML(it){
    const cur = current();
    const active = !!(cur && cur.id === it.id);
    const fav = isFav(it);
    return `<div class="ml-row${active ? ' active' : ''}" data-play="${esc(it.id)}">
      ${coverHTML(it, 'ml-cover')}
      <span class="ml-meta"><b>${esc(it.title || '未命名')}</b><i>${esc(it.artist || '未知歌手')} · ${tagOf(it)}</i></span>
      <button class="ml-fav${fav ? ' on' : ''}" data-fav="${esc(it.id)}" aria-label="收藏">${LL.icon('heart')}</button>
      <button class="ml-del" data-del="${esc(it.id)}" aria-label="删除">${LL.icon('trash')}</button>
    </div>`;
  }

  function searchItemHTML(it){
    const key = keyOf(it);
    if (skipped.has(key)) return '';
    const inList = playlist().some(x => keyOf(x) === key);
    const prev = preview && preview.key === key;
    const acts = revealed.has(key);
    const note = prev
      ? `<em class="ms-prev-note">试听中 00:00 / ${fmt(PREVIEW_SEC)}</em><span class="ms-prev-bar"><i></i></span>`
      : '';
    let action = '';
    if (inList){
      action = `<span class="ms-done">已添加</span>`;
    } else {
      action = `<button class="ms-try${prev ? ' on' : ''}" data-try="${esc(key)}">${prev ? '停止' : '试听30s'}</button>`;
    }
    const sub = acts && !inList
      ? `<div class="ms-acts">
           <button class="ms-add" data-add="${esc(key)}">添加</button>
           <button class="ms-skip" data-skip="${esc(key)}">不添加</button>
         </div>`
      : '';
    return `<div class="ms-item" data-key="${esc(key)}">
      <div class="ms-top">
        ${coverHTML(it, 'ms-cover')}
        <span class="ms-meta">
          <b>${esc(it.title || '未命名')}</b>
          <span>${esc(it.artist || '未知歌手')} · ${it.source === 'apple' ? 'Apple 试听' : '网易云'}</span>
          ${note}
        </span>
        ${action}
      </div>
      ${sub}
    </div>`;
  }

  function favSongsHTML(){
    const arr = favSongs();
    if (!arr.length){
      return `<div class="ml-empty">${LL.icon('heart')}<b>还没有收藏的歌</b><p>在播放列表里点一下心形，就能把歌收进来</p></div>`;
    }
    return arr.map(it => `
      <div class="ml-row" data-favplay="${esc(it.id)}">
        ${coverHTML(it, 'ml-cover')}
        <span class="ml-meta"><b>${esc(it.title || '未命名')}</b><i>${esc(it.artist || '未知歌手')} · ${tagOf(it)}</i></span>
        <button class="ml-del" data-favdel="${esc(it.id)}" aria-label="取消收藏">${LL.icon('trash')}</button>
      </div>`).join('');
  }
  function favPlaylistsHTML(){
    const arr = favPlaylists();
    if (!arr.length){
      return `<div class="ml-empty">${LL.icon('list')}<b>还没有收藏的歌单</b><p>点右上角「+」粘贴网易云歌单链接，之后一键展开</p></div>`;
    }
    return arr.map(rec => `
      <div class="ml-row">
        <span class="ml-cover fav-pl">${LL.icon('music')}</span>
        <span class="ml-meta"><b>${esc(rec.title || '网易云歌单')}</b><i>网易云歌单 · ID ${esc(rec.neteaseId)}</i></span>
        <button class="ml-act" data-expand="${esc(rec.id)}">展开</button>
        <button class="ml-del" data-pldel="${esc(rec.id)}" aria-label="删除">${LL.icon('trash')}</button>
      </div>`).join('');
  }

  function searchSectionHTML(){
    const visible = searchResults.filter(it => !skipped.has(keyOf(it)));
    let inner;
    if (searching){
      inner = `<div class="ml-empty">${LL.icon('search')}<b>正在搜索…</b></div>`;
    } else if (!searchResults.length){
      inner = '';
    } else if (!visible.length){
      inner = `<div class="ml-empty">${LL.icon('check')}<b>这一屏都处理完啦</b><p>换组关键词继续搜</p></div>`;
    } else {
      inner = visible.map(searchItemHTML).join('');
    }
    return `
      <div class="ms-bar">
        <input class="input" id="msQ" placeholder="歌名 / 歌手" maxlength="60" enterkeyhint="search" value="${esc(searchQ)}">
        <button class="btn sm primary" id="msGo">${LL.icon('search')}搜索</button>
      </div>
      <div class="ms-subacts">
        <button class="btn sm ghost" id="mLink">${LL.icon('link')}网易云链接</button>
        <button class="btn sm ghost" id="mManual">${LL.icon('plus')}手动</button>
        <i class="ms-from">${searchFrom && searchResults.length ? '来自' + esc(searchFrom) : ''}</i>
      </div>
      <div class="ms-list">${inner}</div>`;
  }

  function favSectionHTML(){
    const seg = `<div class="ms-seg">
      <button class="${favTab === 'songs' ? 'active' : ''}" data-favtab="songs">歌曲 ${favSongs().length}</button>
      <button class="${favTab === 'lists' ? 'active' : ''}" data-favtab="lists">歌单 ${favPlaylists().length}</button>
    </div>`;
    const plus = favTab === 'lists' ? `<button class="ms-plus" id="favAddPl" aria-label="收藏歌单">${LL.icon('plus')}</button>` : '';
    const body = favTab === 'songs' ? favSongsHTML() : favPlaylistsHTML();
    return `<div class="ms-head">${'<b>收藏</b>'}${seg}${plus}</div>
      <div class="music-list">${body}</div>`;
  }

  function bind(){
    const c = view.content;
    const on = (sel, fn) => { const e = c.querySelector(sel); if (e) e.onclick = fn; };

    /* 分栏 */
    c.querySelectorAll('#musicTabs .seg-btn').forEach(b => {
      b.onclick = () => goPane(b.dataset.pane);
    });
    const mini = c.querySelector('#mpMini');
    if (mini){
      mini.onclick = (e) => {
        if (e.target.closest('#mpMiniBtn')) return;
        goPane('player');
      };
      const mb = c.querySelector('#mpMiniBtn');
      if (mb) mb.onclick = (e) => { e.stopPropagation(); toggle(); paint(); };
    }

    /* 板块1 */
    on('#pushBtn', pushSong);
    on('[data-push]', pushSong);
    on('#mpFav', () => { const it = current(); if (it) toggleFav(it); });
    on('#mpMode', cycleMode);
    on('#mpList', () => goPane('list'));
    on('#mpPlay', toggle);
    on('#mpPrev', () => next(-1));
    on('#mpNext', () => next(1));
    const seek = c.querySelector('#mpSeek');
    if (seek) seek.onclick = (e) => {
      if (!audio || !isFinite(audio.duration) || audio.duration <= 0) return;
      const r = seek.getBoundingClientRect();
      audio.currentTime = LL.clamp((e.clientX - r.left) / r.width, 0, 1) * audio.duration;
      tick();
    };
    c.querySelectorAll('[data-pp]').forEach(b => {
      b.onclick = () => { const it = pushes().find(x => x.id === b.dataset.pp); if (it) playItem(it); };
    });
    c.querySelectorAll('[data-pf]').forEach(b => {
      b.onclick = () => { const it = pushes().find(x => x.id === b.dataset.pf); if (it) toggleFav(it); };
    });

    /* 板块2 搜索 */
    const qEl = c.querySelector('#msQ');
    if (qEl){
      qEl.oninput = () => { searchQ = qEl.value; };
      qEl.onkeydown = (e) => { if (e.key === 'Enter'){ e.preventDefault(); searchQ = qEl.value; runSearch(); } };
    }
    on('#msGo', () => {
      const el = c.querySelector('#msQ');
      if (el) searchQ = el.value;
      runSearch();
    });
    on('#mLink', openLinkSheet);
    on('#mManual', openManualSheet);
    c.querySelectorAll('[data-try]').forEach(b => {
      b.onclick = () => {
        const it = searchResults.find(x => keyOf(x) === b.dataset.try);
        if (it) startPreview(it);
      };
    });
    c.querySelectorAll('[data-add]').forEach(b => {
      b.onclick = () => {
        const it = searchResults.find(x => keyOf(x) === b.dataset.add);
        if (!it) return;
        const n = addItems([it]);
        if (n){
          LL.toast('已加入播放列表', 'good');
          if (!current()) playItem(it);
          else paint();
        } else paint();
      };
    });
    c.querySelectorAll('[data-skip]').forEach(b => {
      b.onclick = () => { skipped.add(b.dataset.skip); paint(); };
    });

    /* 板块3 播放列表 */
    on('#mClear', clearList);
    c.querySelectorAll('[data-play]').forEach(b => {
      b.onclick = (e) => {
        if (e.target.closest('[data-fav],[data-del]')) return;
        const it = playlist().find(x => x.id === b.dataset.play);
        if (it) playItem(it);
      };
    });
    c.querySelectorAll('[data-del]').forEach(b => {
      b.onclick = (e) => { e.stopPropagation(); removeItem(b.dataset.del); };
    });
    c.querySelectorAll('[data-fav]').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        const it = playlist().find(x => x.id === b.dataset.fav);
        if (it) toggleFav(it);
      };
    });

    /* 板块4 收藏 */
    c.querySelectorAll('[data-favtab]').forEach(b => {
      b.onclick = () => { favTab = b.dataset.favtab; paint(); };
    });
    on('#favAddPl', openFavPlaylistLink);
    c.querySelectorAll('[data-favplay]').forEach(b => {
      b.onclick = (e) => {
        if (e.target.closest('[data-favdel]')) return;
        const it = favSongs().find(x => x.id === b.dataset.favplay);
        if (it) playItem(it);
      };
    });
    c.querySelectorAll('[data-favdel]').forEach(b => {
      b.onclick = (e) => { e.stopPropagation(); removeFav(b.dataset.favdel); };
    });
    c.querySelectorAll('[data-expand]').forEach(b => {
      b.onclick = () => {
        const rec = favPlaylists().find(x => x.id === b.dataset.expand);
        if (rec) expandFavPlaylist(rec);
      };
    });
    c.querySelectorAll('[data-pldel]').forEach(b => {
      b.onclick = () => removeFavPlaylist(b.dataset.pldel);
    });
  }

  function tabsHTML(arr){
    return `<div class="seg mseg" id="musicTabs">${PANES.map(p => {
      let badge = '';
      if (p.key === 'list' && arr.length) badge = `<i>${arr.length}</i>`;
      if (p.key === 'fav' && (favSongs().length || favPlaylists().length)) badge = `<i>${favSongs().length + favPlaylists().length}</i>`;
      return `<button class="seg-btn${pane === p.key ? ' active' : ''}" data-pane="${p.key}">${p.label}${badge}</button>`;
    }).join('')}</div>`;
  }

  function miniNowHTML(){
    if (pane === 'player') return '';
    const it = current();
    if (!it) return '';
    const playing = it.kind !== 'embed' && !!audio && !audio.paused && !audio.ended;
    return `<button class="mp-mini" id="mpMini" data-pane="player">
      ${coverHTML(it, 'mp-mini-cover')}
      <span class="mp-mini-meta"><b>${esc(it.title || '未命名')}</b><i>${esc(it.artist || '未知歌手')} · ${tagOf(it)}</i></span>
      <span class="mp-mini-btn" id="mpMiniBtn" role="button" aria-label="${playing ? '暂停' : '播放'}">${LL.icon(playing ? 'pause' : 'play')}</span>
    </button>`;
  }

  function playerPane(s, it){
    const set = LL.state.settings || {};
    const bg = set.musicBg || (it && it.cover) || '';
    const boxCls = 'mp-box' + (bg ? ' has-bg' : '');
    const boxAttr = bg ? ` class="${boxCls}" style="background-image:url('${esc(bg)}')" title="一起听背景"` : ` class="${boxCls}"`;
    const pair = `
      <div class="mp-pair">
        <span class="mh-av l">${LL.avatarHTML(s.me)}</span>
        <span class="mh-av r">${LL.avatarHTML(s.them)}</span>
      </div>`;
    const mins = Math.floor((ensure().sessionSec || 0) / 60);
    const dur = `<div class="mp-dur">一起听了 ${mins} 分钟</div>`;
    const ecg = `<svg class="mp-ecg" viewBox="0 0 100 20" aria-hidden="true"><g><path d="M0 10 H12 C14 4 17 4 19 10 C21 16 24 16 26 10 C28 4 31 4 33 10 H100"/></g></svg>`;
    const inner = playerHTML(it);
    return `<section class="music-sec">
      <div class="ms-head">
        <b>同频中</b><i class="ms-sub">同一副耳机 · 同一首歌</i>
        <button class="ms-head-btn" id="pushBtn">${LL.icon('heart')}让 TA 推歌</button>
      </div>
      <div ${boxAttr}>${pair}${dur}${ecg}${inner}</div>
      ${pushHTML()}
    </section>`;
  }

  function searchPane(){
    return `<section class="music-sec">
      <div class="ms-head"><b>搜索添加</b><i class="ms-sub">先试听 30 秒，再决定加不加</i></div>
      ${searchSectionHTML()}
    </section>`;
  }

  function listPane(arr){
    return `<section class="music-sec">
      <div class="ms-head">
        <b>播放列表</b><i class="ml-count">${arr.length} 首</i>
        ${arr.length ? '<button class="ms-head-btn ghost" id="mClear">清空</button>' : ''}
      </div>
      <div class="music-list">${
        arr.length ? arr.map(rowHTML).join('') :
        `<div class="ml-empty">${LL.icon('list')}<b>播放列表是空的</b><p>搜索试听后添加，或粘贴网易云分享的歌曲 / 歌单链接</p></div>`
      }</div>
    </section>`;
  }

  function favPane(){
    return `<section class="music-sec">${favSectionHTML()}</section>`;
  }

  function paint(){
    if (!view) return;
    const s = LL.state;
    const it = current();
    const arr = playlist();
    let body = '';
    if (pane === 'player') body = playerPane(s, it);
    else if (pane === 'search') body = searchPane();
    else if (pane === 'list') body = listPane(arr);
    else body = favPane();
    view.content.innerHTML = `<div class="music-wrap">
      ${tabsHTML(arr)}
      ${miniNowHTML()}
      ${body}
    </div>`;
    bind();
    tick();
    updatePlayBtn();
    if (preview) updatePreviewRow(preview.key, preview.audio.currentTime || 0);
  }

  function goPane(next){
    if (pane === next) return;
    pane = next;
    if (pane !== 'search') stopPreview();
    paint();
    if (view) view.content.scrollTop = 0;
  }

  function tick(){
    if (!view || !audio) return;
    const bar = view.content.querySelector('#mpBar');
    if (!bar) return;
    const dur = audio.duration;
    const cur = audio.currentTime || 0;
    bar.style.width = (isFinite(dur) && dur > 0 ? LL.clamp(cur / dur * 100, 0, 100) : 0) + '%';
    const a = view.content.querySelector('#mpCur');
    if (a) a.textContent = fmt(cur);
    const b = view.content.querySelector('#mpDur');
    if (b) b.textContent = isFinite(dur) && dur > 0 ? fmt(dur) : '--:--';
  }

  function updatePlayBtn(){
    if (!view) return;
    const b = view.content.querySelector('#mpPlay');
    if (!b) return;
    const it = current();
    if (!it || it.kind === 'embed') return;
    const playing = !!audio && !audio.paused && !audio.ended;
    const ecg = view.content.querySelector('.mp-ecg');
    if (ecg) { ecg.classList.toggle('run', playing); ecg.classList.toggle('paused', !playing); }
    b.innerHTML = LL.icon(playing ? 'pause' : 'play');
    b.setAttribute('aria-label', playing ? '暂停' : '播放');
    const disc = view.content.querySelector('#mpDisc');
    if (disc) disc.classList.toggle('spin', playing);
    const mini = view.content.querySelector('#mpMiniBtn');
    if (mini) mini.innerHTML = LL.icon(playing ? 'pause' : 'play');
  }

  function openManualSheet(){
    const body = LL.el('div', 'msheet');
    body.innerHTML = `
      <div class="field"><label>音频直链</label><input class="input" id="muUrl" placeholder="https://…/song.mp3"></div>
      <div class="field"><label>歌名（选填）</label><input class="input" id="muTitle" maxlength="60" placeholder="未命名"></div>
      <div class="field"><label>歌手（选填）</label><input class="input" id="muArtist" maxlength="60" placeholder="未知歌手"></div>`;
    LL.sheet({
      title: '手动添加',
      body,
      actions: [
        {label: '取消', kind: 'ghost'},
        {label: '添加', kind: 'primary', onClick(){
          const url = (body.querySelector('#muUrl').value || '').trim();
          if (!/^https?:\/\//i.test(url)){ LL.toast('请填写有效的音频链接', 'bad'); return; }
          const n = addItems([{
            source: 'manual', kind: 'audio', neteaseId: '',
            title: (body.querySelector('#muTitle').value || '').trim() || '未命名',
            artist: (body.querySelector('#muArtist').value || '').trim() || '',
            cover: '', url
          }]);
          LL.toast(n ? '已加入播放列表' : '这首歌已经在列表里了', n ? 'good' : '');
          paint();
        }}
      ]
    });
  }

  /* ---------------- app ---------------- */
  function open(){
    if (openApi && LL.appStack.indexOf(openApi) !== -1){ openApi.reload(); return; }
    openApi = LL.openApp({
      title: '一起听歌', kicker: 'LISTEN TOGETHER',
      render(content){
        view = {content};
        if (armed && !findItem(armed)) armed = null;
        paint();
        return () => {
          if (view && view.content === content) view = null;
          stopPreview();
          if (audio && !audio.paused) audio.pause();
        };
      }
    });
  }

  function start(){
    if (started) return;
    started = true;
    ensure();
  }

  function refresh(){
    if (view) paint();
  }

  LL.music = {
    start, open, openSong, taSearchSong, currentSong, taCollectFav,
    parseNetease, addItems, importLink, pushSong, refresh
  };
})();
