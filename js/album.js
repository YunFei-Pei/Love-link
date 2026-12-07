/* Love-Link · album */
(function(){
  'use strict';
  const LL = window.LL;

  function st(){ return LL.state; }

  function ensureAlbum(){
    const s = st();
    if (!s) return;
    if (!s.album || typeof s.album !== 'object') s.album = {groups:['默认'], photos:[]};
    const a = s.album;
    if (!Array.isArray(a.groups)) a.groups = [];
    const seen = [];
    a.groups.forEach(g => {
      const name = String(g == null ? '' : g).trim();
      if (name && seen.indexOf(name) === -1) seen.push(name);
    });
    a.groups = seen.length ? seen : ['默认'];
    if (!Array.isArray(a.photos)) a.photos = [];
    a.photos = a.photos.filter(p => p && p.src);
    a.photos.forEach(p => {
      if (a.groups.indexOf(p.group) === -1) p.group = a.groups[0];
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
  }

  function groups(){ ensureAlbum(); return st().album.groups; }
  function photos(){ ensureAlbum(); return st().album.photos; }

  function cardPool(){
    const s = st();
    if (!s || !Array.isArray(s.cards)) return [];
    const blocked = Array.isArray(s.blockedGroups) ? s.blockedGroups : [];
    return s.cards.filter(c => c && c.text && c.enabled !== false && blocked.indexOf(c.group) === -1);
  }

  /* TA 对照片的第一次评论不会立刻出现：可能几分钟、几小时，甚至几天后 */
  const REPLY_DELAYS = [
    {weight: 55, min: 2 * 60 * 1000, max: 45 * 60 * 1000},
    {weight: 30, min: 60 * 60 * 1000, max: 12 * 60 * 60 * 1000},
    {weight: 15, min: 24 * 60 * 60 * 1000, max: 7 * 24 * 60 * 60 * 1000}
  ];
  let replyTimer = null;
  let replyStarted = false;
  let liveRefresh = null;
  let liveComments = null;
  let liveScheduleRecall = null;

  function pickReplyDelay(){
    let r = Math.random() * 100;
    for (const bucket of REPLY_DELAYS){
      if (r < bucket.weight) return LL.randInt(bucket.min, bucket.max);
      r -= bucket.weight;
    }
    return LL.randInt(REPLY_DELAYS[0].min, REPLY_DELAYS[0].max);
  }

  function scheduleReply(photo, card){
    if (!photo) return;
    if (photo.replyAt) return;
    if (Array.isArray(photo.comments) && photo.comments.length) return;
    let chosen = card;
    if (!chosen){
      const pool = cardPool();
      if (!pool.length) return;
      chosen = LL.pick(pool);
    }
    if (!chosen) return;
    photo.pendingCard = chosen;
    photo.replyAt = Date.now() + pickReplyDelay();
    LL.save();
  }

  function tick(){
    const s = st();
    if (!s) return;
    ensureAlbum();
    const now = Date.now();
    const due = photos().filter(p => p && p.replyAt && p.replyAt <= now);
    if (!due.length) return;
    let changed = false;
    due.forEach(p => {
      const card = p.pendingCard || (pool.length ? LL.pick(pool) : null);
      if (!card) return;
      if (!Array.isArray(p.comments)) p.comments = [];
      const comment = {id: LL.uid(), from:'them', text: String(card.text == null ? '' : card.text).trim(), ts: now, recalled:false};
      p.comments.push(comment);
      delete p.replyAt;
      delete p.pendingCard;
      changed = true;
      if (liveScheduleRecall) liveScheduleRecall(comment);
    });
    if (!changed) return;
    LL.save();
    if (liveRefresh) liveRefresh();
    if (liveComments) liveComments();
    LL.toast('TA 评论了相册里的照片', 'good');
  }

  function start(){
    if (replyStarted) return;
    replyStarted = true;
    tick();
    replyTimer = setInterval(tick, 30000);
  }

  function compress(file){
    return new Promise(resolve => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const max = 1400;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h){ URL.revokeObjectURL(url); resolve(null); return; }
          const scale = Math.min(1, max / Math.max(w, h));
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/jpeg', .82));
        } catch(e){
          try { URL.revokeObjectURL(url); } catch(err){}
          resolve(null);
        }
      };
      img.onerror = () => { try { URL.revokeObjectURL(url); } catch(e){} resolve(null); };
      img.src = url;
    });
  }

  function open(){
    ensureAlbum();
    tick();
    let filter = '__all__';
    let viewToken = 0;
    let refresh = () => {};

    function pick(){
      const old = document.getElementById('albumFileInput');
      if (old) old.remove();
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.id = 'albumFileInput';
      input.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
      document.body.appendChild(input);
      input.onchange = async () => {
        const files = Array.from(input.files || []).filter(f => /^image\//.test(f.type || ''));
        if (!files.length){ input.remove(); return; }
        const group = filter === '__all__' ? groups()[0] : filter;
        LL.toast(`正在处理 ${files.length} 张照片…`);
        let added = 0;
        for (const file of files){
          const src = await compress(file);
          if (!src) continue;
          photos().unshift({id: LL.uid(), src, group, ts: Date.now()});
          added++;
        }
        input.remove();
        LL.save();
        refresh();
        LL.toast(added ? `已添加 ${added} 张照片` : '没有可用的图片', added ? 'good' : 'warn');
      };
      input.click();
    }

    function addComment(photo, text, from){
      const cur = photos().find(p => p.id === photo.id);
      if (!cur) return null;
      const val = String(text == null ? '' : text).trim();
      if (!val) return null;
      if (!Array.isArray(cur.comments)) cur.comments = [];
      const comment = {
        id: LL.uid(),
        from: from === 'me' ? 'me' : 'them',
        text: val,
        ts: Date.now(),
        recalled: false
      };
      cur.comments.push(comment);
      photo.comments = cur.comments;
      LL.save();
      refresh();
      return comment;
    }

    function view(photo){
      const token = ++viewToken;
      const them = st().them || {};
      const me = st().me || {};
      const body = LL.el('div', 'al-view');
      const head = LL.el('div', 'alv-head');
      head.innerHTML = `${LL.avatarHTML(them, 'alv-avatar')}
        <div class="alv-head-copy">
          <b>${LL.esc(them.name || 'TA')}</b>
          <span>${LL.fmtDate(photo.ts || Date.now())} · ${LL.esc(photo.group)}</span>
        </div>`;
      body.appendChild(head);

      const stage = LL.el('div', 'alv-stage');
      const img = document.createElement('img');
      img.src = photo.src;
      img.alt = '';
      stage.appendChild(img);
      body.appendChild(stage);

      const social = LL.el('div', 'alv-social');
      const socialHead = LL.el('div', 'alv-social-head');
      socialHead.innerHTML = `<span class="alv-label">${LL.icon('chat')}评论<i class="alv-count">0</i></span>`;
      const count = socialHead.querySelector('.alv-count');
      const taPick = LL.el('button', 'alv-ta-btn', `${LL.icon('sparkle')}TA 选字卡`);
      taPick.title = '让 TA 从字卡库里挑一条评论';
      socialHead.appendChild(taPick);
      social.appendChild(socialHead);
      const comments = LL.el('div', 'alv-comments');
      social.appendChild(comments);

      const renderComments = () => {
        const list = Array.isArray(photo.comments) ? photo.comments : [];
        comments.innerHTML = '';
        if (!list.length){
          comments.appendChild(LL.el('div', 'alv-comments-empty', '还没有评论，TA 会在几分钟到几天后回来看看这张照片'));
        } else {
          list.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0)).forEach(c => {
            const row = LL.el('div', 'alv-comment' + (c.recalled ? ' recalled' : '') + (c.from === 'me' ? ' mine' : ''));
            if (c.recalled){
              row.innerHTML = `<span class="alv-recalled">${LL.esc(c.from === 'me' ? (me.name || '我') : (them.name || 'TA'))} 撤回了一条评论</span>`;
            } else {
              row.innerHTML = `<b>${LL.esc(c.from === 'me' ? (me.name || '我') : (them.name || 'TA'))}</b><span>${LL.esc(c.text)}</span>`;
              if (c.from === 'me'){
                const recall = LL.el('button', 'alv-recall', '撤回');
                recall.onclick = async () => {
                  const ok = await LL.confirm({title:'撤回评论', text:'撤回后这条评论将不再显示。', ok:'撤回'});
                  if (!ok) return;
                  const cur = photos().find(p => p.id === photo.id);
                  const target = cur && Array.isArray(cur.comments) ? cur.comments.find(x => x.id === c.id) : null;
                  if (!target || target.recalled) return;
                  target.recalled = true;
                  photo.comments = cur.comments;
                  LL.save();
                  refresh();
                  renderComments();
                  LL.toast('评论已撤回', 'good');
                };
                row.appendChild(recall);
              }
              const time = LL.el('time', '', LL.fmtTime(c.ts));
              row.appendChild(time);
            }
            comments.appendChild(row);
          });
        }
        count.textContent = String(list.filter(c => !c.recalled).length);
      };
      liveComments = () => {
        const layer = document.getElementById('sheetLayer');
        if (token === viewToken && body.isConnected && layer && layer.classList.contains('on')) renderComments();
      };
      renderComments();

      const scheduleThemRecall = comment => {
        if (!comment || comment.from !== 'them' || comment.recalled) return;
        if (Math.random() >= 0.1) return;
        setTimeout(() => {
          const cur = photos().find(p => p.id === photo.id);
          if (!cur) return;
          const target = Array.isArray(cur.comments) ? cur.comments.find(x => x.id === comment.id) : null;
          if (!target || target.recalled) return;
          target.recalled = true;
          photo.comments = cur.comments;
          LL.save();
          refresh();
          const layer = document.getElementById('sheetLayer');
          if (token === viewToken && body.isConnected && layer && layer.classList.contains('on')){
            renderComments();
            LL.toast('TA 撤回了一条评论');
          }
        }, LL.randInt(1600, 5000));
      };
      liveScheduleRecall = scheduleThemRecall;

      const addThemCard = () => {
        const pool = cardPool();
        if (!pool.length){ LL.toast('字卡库还没有可用的字卡', 'warn'); return; }
        const card = LL.pick(pool);
        if (!card) return;
        if (photo.replyAt) delete photo.replyAt;
        if (photo.pendingCard) delete photo.pendingCard;
        scheduleReply(photo, card);
        LL.toast('TA 选好了，会在几天后回来评论你', 'good');
      };
      taPick.onclick = addThemCard;

      const composer = LL.el('form', 'alv-composer');
      composer.innerHTML = `<input class="alv-input" maxlength="200" placeholder="写下你的评论…" autocomplete="off">`;
      const send = LL.el('button', 'alv-send', LL.icon('send'));
      send.type = 'submit';
      send.title = '发送评论';
      composer.appendChild(send);
      composer.onsubmit = e => {
        e.preventDefault();
        const input = composer.querySelector('.alv-input');
        if (!input) return;
        const text = input.value.trim();
        if (!text) return;
        if (!addComment(photo, text, 'me')) return;
        input.value = '';
        renderComments();
      };
      social.appendChild(composer);
      body.appendChild(social);

      const tools = LL.el('div', 'alv-tools');
      const selWrap = LL.el('label', 'alv-select-wrap');
      selWrap.innerHTML = '<span>分组</span>';
      const sel = LL.el('select', 'input alv-select');
      groups().forEach(g => {
        const opt = document.createElement('option');
        opt.value = g; opt.textContent = g;
        if (g === photo.group) opt.selected = true;
        sel.appendChild(opt);
      });
      selWrap.appendChild(sel);
      const del = LL.el('button', 'btn danger alv-del', `${LL.icon('trash')}删除这张照片`);
      tools.append(selWrap, del);
      body.appendChild(tools);

      const sheet = LL.sheet({title:'照片', className:'album-sheet', body});

      sel.onchange = () => {
        photo.group = sel.value || groups()[0];
        LL.save();
        refresh();
        LL.toast(`已移动到「${photo.group}」`, 'good');
      };
      del.onclick = async () => {
        const ok = await LL.confirm({title:'删除照片', text:'删除后无法恢复。', ok:'删除', danger:true});
        if (!ok) return;
        const arr = photos();
        const i = arr.findIndex(x => x.id === photo.id);
        if (i !== -1) arr.splice(i, 1);
        LL.save();
        sheet.close();
        refresh();
        LL.toast('照片已删除', 'good');
      };

      /* 第一次打开这张照片时，TA 会在几分钟到几天后回来评论 */
      if (!(Array.isArray(photo.comments) && photo.comments.length)) scheduleReply(photo);
    }

    function manage(){
      const body = LL.el('div', 'al-manage');
      const renderGroups = () => {
        body.innerHTML = '';
        const list = LL.el('div', 'al-manage-list');
        groups().forEach(g => {
          const count = photos().filter(p => p.group === g).length;
          const row = LL.el('div', 'al-manage-row');
          row.innerHTML = `<span class="al-manage-ico">${LL.icon('folder')}</span>
            <span class="al-manage-name">${LL.esc(g)}<i>${count} 张照片</i></span>`;
          const edit = LL.el('button', 'mini-btn', LL.icon('edit'));
          edit.title = '重命名';
          edit.onclick = async () => {
            const v = await LL.prompt({title:'重命名分组', value:g});
            if (v == null) return;
            const name = v.trim();
            if (!name){ LL.toast('名称不能为空', 'warn'); return; }
            if (name !== g && groups().indexOf(name) !== -1){ LL.toast('已有同名分组', 'warn'); return; }
            const arr = groups();
            const i = arr.indexOf(g);
            if (i !== -1) arr[i] = name;
            photos().forEach(p => { if (p.group === g) p.group = name; });
            if (filter === g) filter = name;
            LL.save(); renderGroups(); refresh();
          };
          const del = LL.el('button', 'mini-btn', LL.icon('trash'));
          del.title = '删除分组';
          del.onclick = async () => {
            const arr = groups();
            if (arr.length <= 1){ LL.toast('至少保留一个分组', 'warn'); return; }
            const count2 = photos().filter(p => p.group === g).length;
            const target = arr.find(x => x !== g);
            const ok = await LL.confirm({
              title:'删除分组',
              text: count2 ? `「${g}」里的 ${count2} 张照片会移动到「${target}」。` : `确定删除「${g}」吗？`,
              ok:'删除', danger:true
            });
            if (!ok) return;
            photos().forEach(p => { if (p.group === g) p.group = target; });
            const live = st().album.groups;
            const i = live.indexOf(g);
            if (i !== -1) live.splice(i, 1);
            if (filter === g) filter = '__all__';
            LL.save(); renderGroups(); refresh();
            LL.toast('分组已删除', 'good');
          };
          row.append(edit, del);
          list.appendChild(row);
        });
        body.appendChild(list);

        const add = LL.el('button', 'add-chip', `${LL.icon('plus')}新建分组`);
        add.style.marginTop = '12px';
        add.onclick = async () => {
          const v = await LL.prompt({title:'新建分组', placeholder:'例如：日常、旅行'});
          if (v == null) return;
          const name = v.trim();
          if (!name) return;
          if (groups().indexOf(name) !== -1){ LL.toast('已有同名分组', 'warn'); return; }
          groups().push(name);
          LL.save(); renderGroups(); refresh();
          LL.toast('已新建分组', 'good');
        };
        body.appendChild(add);
      };
      renderGroups();
      LL.sheet({title:'分组管理', body, actions:[{label:'完成', kind:'primary'}]});
    }

    LL.openApp({
      title:'相册', kicker:'ALBUM',
      actions:[
        {icon:'plus', title:'上传照片', onClick:() => pick()},
        {icon:'settings', title:'管理分组', onClick:() => manage()}
      ],
      render(content){
        content.innerHTML = `<div class="album-wrap">
          <div class="al-chips" id="alChips"></div>
          <div class="al-body" id="alBody"></div>
        </div>`;
        const chips = content.querySelector('#alChips');
        const body = content.querySelector('#alBody');

        refresh = () => {
          ensureAlbum();
          const arr = groups();
          if (filter !== '__all__' && arr.indexOf(filter) === -1) filter = '__all__';

          chips.innerHTML = '';
          const chip = (key, label, count) => {
            const b = LL.el('button', 'al-chip' + (filter === key ? ' on' : ''),
              `<span>${LL.esc(label)}</span><i>${count}</i>`);
            b.onclick = () => { filter = key; refresh(); };
            return b;
          };
          chips.appendChild(chip('__all__', '全部', photos().length));
          arr.forEach(g => chips.appendChild(chip(g, g, photos().filter(p => p.group === g).length)));
          const addChip = LL.el('button', 'al-chip al-chip-add', LL.icon('plus'));
          addChip.title = '管理分组';
          addChip.onclick = () => manage();
          chips.appendChild(addChip);

          const list = filter === '__all__' ? photos() : photos().filter(p => p.group === filter);
          body.innerHTML = '';

          if (!list.length){
            const empty = LL.el('div', 'al-empty');
            empty.innerHTML = `${LL.icon('camera')}<b>还没有照片</b><p>把你们的日常留在这里，按分组整理。</p>`;
            const up = LL.el('button', 'btn primary', `${LL.icon('upload')}上传照片`);
            up.onclick = () => pick();
            empty.appendChild(up);
            body.appendChild(empty);
            return;
          }

          const grid = LL.el('div', 'al-grid');
          list.forEach(photo => {
            const item = LL.el('button', 'al-item');
            const img = document.createElement('img');
            img.src = photo.src;
            img.alt = '';
            img.loading = 'lazy';
            item.appendChild(img);
            const commentCount = Array.isArray(photo.comments) ? photo.comments.filter(c => !c.recalled).length : 0;
            if (commentCount){
              const badge = LL.el('span', 'al-badge', `${LL.icon('chat')}${commentCount}`);
              item.appendChild(badge);
            }
            item.onclick = () => view(photo);
            grid.appendChild(item);
          });
          body.appendChild(grid);
          body.appendChild(LL.el('div', 'al-hint',
            `共 ${list.length} 张${filter === '__all__' ? '' : ' · ' + LL.esc(filter)}`));
        };
        refresh();
        liveRefresh = refresh;
        return () => {
          if (liveRefresh === refresh) liveRefresh = null;
          liveComments = null;
          liveScheduleRecall = null;
        };
      }
    });
  }

  LL.album = {open, start, tick};
})();
