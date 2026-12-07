/* Love-Link · sleep & study together */
(function(){
  'use strict';
  const LL = window.LL;
  const esc = LL.esc;

  let sleepPaint = null;
  let studyPaint = null;
  let started = false;

  function st(){ return LL.state; }
  function set(){ return LL.state.settings; }
  function pad(n){ return String(n).padStart(2, '0'); }

  function ensure(){
    const s = st();
    if (!s) return null;
    if (!s.together || typeof s.together !== 'object') s.together = {};
    const t = s.together;
    if (!t.sleep || typeof t.sleep !== 'object') t.sleep = {};
    if (!t.study || typeof t.study !== 'object') t.study = {};
    const sl = t.sleep;
    if (sl.active == null) sl.active = false;
    if (sl.open == null) sl.open = false;
    if (sl.startedAt == null) sl.startedAt = 0;
    if (sl.endsAt == null) sl.endsAt = 0;
    if (sl.minutes == null) sl.minutes = 30;
    if (sl.done == null) sl.done = false;
    if (sl.endedAt == null) sl.endedAt = 0;
    if (!Array.isArray(sl.records)) sl.records = [];
    const sd = t.study;
    if (!sd.phase) sd.phase = 'idle';
    if (sd.endless == null) sd.endless = false;
    if (sd.studyMin == null) sd.studyMin = 25;
    if (sd.breakMin == null) sd.breakMin = 5;
    if (sd.startedAt == null) sd.startedAt = 0;
    if (sd.endsAt == null) sd.endsAt = 0;
    if (sd.cycles == null) sd.cycles = 0;
    if (!Array.isArray(sd.records)) sd.records = [];
    return t;
  }

  function fmtClock(ms){
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  function fmtHM(ts){
    const d = new Date(ts || Date.now());
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function pushSleepRecord(startedAt, endedAt){
    const t = ensure();
    if (!t) return;
    const sl = t.sleep;
    if (!Array.isArray(sl.records)) sl.records = [];
    sl.records.push({
      kind: 'sleep',
      startedAt: startedAt || 0,
      endedAt: endedAt || Date.now(),
      minutes: Math.max(1, Math.round(((endedAt || Date.now()) - (startedAt || Date.now())) / 60000)),
      ts: endedAt || Date.now()
    });
    if (sl.records.length > 60) sl.records = sl.records.slice(-60);
    LL.save();
  }

  function pushStudyRecord(startedAt, endedAt, phase){
    const t = ensure();
    if (!t) return;
    const sd = t.study;
    if (!Array.isArray(sd.records)) sd.records = [];
    let minutes = 0;
    if (phase === 'endless'){
      minutes = Math.max(1, Math.round(((endedAt || Date.now()) - (startedAt || Date.now())) / 60000));
    } else if (phase === 'study'){
      minutes = sd.studyMin || 25;
    }
    sd.records.push({ kind: 'study', startedAt: startedAt || 0, endedAt: endedAt || Date.now(), minutes: minutes, ts: endedAt || Date.now() });
    if (sd.records.length > 60) sd.records = sd.records.slice(-60);
    LL.save();
  }

  function settleSleep(){
    const t = ensure();
    if (!t) return false;
    const sl = t.sleep;
    if (sl.active && sl.open) return false;
    if (sl.active && !sl.endsAt){
      sl.active = false;
      LL.save();
      return true;
    }
    if (sl.active && sl.endsAt && Date.now() >= sl.endsAt){
      sl.active = false;
      sl.done = true;
      sl.endedAt = sl.endsAt;
      pushSleepRecord(sl.startedAt, sl.endsAt);
      LL.save();
      return true;
    }
    return false;
  }

  function advanceStudy(){
    const t = ensure();
    if (!t) return false;
    const sd = t.study;
    if (sd.phase === 'idle' || sd.phase === 'endless') return false;
    if (!sd.endsAt){
      sd.phase = 'idle';
      LL.save();
      return true;
    }
    const now = Date.now();
    let changed = false;
    let guard = 0;
    while (sd.phase !== 'idle' && sd.phase !== 'endless' && sd.endsAt && now >= sd.endsAt && guard++ < 500){
      if (sd.phase === 'study'){
        pushStudyRecord(sd.startedAt, sd.startedAt + LL.clamp(sd.studyMin, 1, 180) * 60000, 'study');
        sd.phase = 'break';
        sd.startedAt = sd.endsAt;
        sd.endsAt = sd.startedAt + LL.clamp(sd.breakMin, 1, 60) * 60000;
        sd.cycles = (sd.cycles || 0) + 1;
      } else {
        sd.phase = 'study';
        sd.startedAt = sd.endsAt;
        sd.endsAt = sd.startedAt + LL.clamp(sd.studyMin, 1, 180) * 60000;
      }
      changed = true;
    }
    if (changed) LL.save();
    return changed;
  }

  function avatars(){
    const s = st();
    return `<div class="tg-avatars">
      <span class="tg-av">${LL.avatarHTML(s.me)}</span>
      <span class="tg-heart">${LL.icon('heart')}</span>
      <span class="tg-av">${LL.avatarHTML(s.them)}</span>
    </div>`;
  }

  function stageStyle(img){
    return img ? `background-image:url('${esc(img)}')` : '';
  }

  /* ---------------- sleep ---------------- */
  function startSleep(minutes, open){
    const sl = ensure().sleep;
    const now = Date.now();
    sl.active = true;
    sl.open = !!open;
    sl.done = false;
    sl.startedAt = now;
    sl.endedAt = 0;
    if (sl.open){
      sl.minutes = 0;
      sl.endsAt = 0;
    } else {
      const mins = LL.clamp(Math.round(minutes) || 30, 1, 720);
      sl.minutes = mins;
      sl.endsAt = now + mins * 60000;
    }
    LL.save();
    if (sleepPaint) sleepPaint();
  }

  function openSleep(){
    LL.openApp({
      title:'一起睡觉', kicker:'SLEEP TOGETHER', flush:true,
      render(content, api){
        let selected = 30;
        let openMode = false;
        let recOpen = false;

        function paint(){
          if (recOpen){
            const sl = ensure().sleep;
            const img = set().sleepWallpaper;
            const recs = (sl.records || []).slice().reverse();
            content.innerHTML = `<div class="together-wrap">
              <div class="together-stage sleep-stage${img ? ' has-bg' : ''}" style="${stageStyle(img)}">
                <button class="tg-exit tg-top" id="sleepRecBack">${LL.icon('back')}返回</button>
                <div class="tg-kicker">SLEEP TOGETHER · 记录</div>
                <h2>睡眠记录</h2>
                <p class="tg-sub">和 ${esc(st().them.name)} 一起的夜晚</p>
                <div class="tg-list">${
                  recs.length ? recs.map(r => `<div class="tg-rec"><b>${fmtHM(r.startedAt)}</b><i>→</i><b>${fmtHM(r.endedAt)}</b><span>共 ${r.minutes} 分钟</span></div>`).join('') : `<div class="tg-empty">还没有一起睡过的记录</div>`
                }</div>
                <button class="btn primary tg-start tg-top" id="sleepRecClose">返回</button>
              </div>
            </div>`;
            const back = content.querySelector('#sleepRecBack');
            if (back) back.onclick = () => { recOpen = false; paint(); };
            const close = content.querySelector('#sleepRecClose');
            if (close) close.onclick = () => { recOpen = false; paint(); };
            return;
          }
          const sl = ensure().sleep;
          const img = set().sleepWallpaper;
          const running = !!sl.active;
          const done = !running && !!sl.done;
          const cls = 'together-stage sleep-stage' + (img ? ' has-bg' : '');
          if (running){
            const openSleep = !!sl.open;
            content.innerHTML = `<div class="together-wrap">
              <div class="${cls}" style="${stageStyle(img)}">
                <button class="tg-exit tg-top" id="sleepExit">${LL.icon('close')}退出</button>
                <button class="tg-record tg-top" id="sleepRecord">${LL.icon('clock')}</button>
                <button class="tg-eye tg-top" id="sleepEye">${LL.icon('eye')}</button>
                <div class="tg-kicker">GOOD NIGHT</div>
                ${avatars()}
                <h2>晚安</h2>
                <p class="tg-sub">${openSleep ? '想睡多久都可以，醒了再结束' : esc(st().them.name) + ' 也在你身边'}</p>
                <div class="tg-timer" id="sleepCountdown">${openSleep ? fmtClock(Date.now() - sl.startedAt) : fmtClock(sl.endsAt - Date.now())}</div>
                <button class="btn ghost tg-stop" id="sleepStop">结束睡眠</button>
              </div>
            </div>`;
            const exit = content.querySelector('#sleepExit');
            if (exit) exit.onclick = () => api.close();
            const stop = content.querySelector('#sleepStop');
            if (stop) stop.onclick = () => {
              const cur = ensure().sleep;
              const end = Date.now();
              cur.active = false;
              cur.open = false;
              cur.done = true;
              cur.endedAt = end;
              cur.minutes = Math.max(1, Math.round((end - (cur.startedAt || end)) / 60000));
              pushSleepRecord(cur.startedAt, end);
              LL.save();
              paint();
            };
            const sleepRecB = content.querySelector('#sleepRecord');
            if (sleepRecB) sleepRecB.onclick = () => { recOpen = true; paint(); };
            const sleepEyeB = content.querySelector('#sleepEye');
            if (sleepEyeB) sleepEyeB.onclick = () => { content.querySelector('.together-stage').classList.toggle('closed'); };
            return;
          }
          if (done){
            const mins = sl.minutes || 30;
            content.innerHTML = `<div class="together-wrap">
              <div class="${cls}" style="${stageStyle(img)}">
                <div class="tg-kicker">GOOD MORNING</div>
                <button class="tg-record tg-top" id="sleepRecord">${LL.icon('clock')}</button>
                <button class="tg-eye tg-top" id="sleepEye">${LL.icon('eye')}</button>
                ${avatars()}
                <h2>早安</h2>
                <p class="tg-sub">你们一起睡了 ${mins} 分钟</p>
                <div class="tg-done-mark">${LL.icon('sun')}</div>
                <button class="btn primary tg-start" id="sleepAgain">再睡一会儿</button>
                <button class="btn ghost tg-stop" id="sleepFinish">完成</button>
              </div>
            </div>`;
            content.querySelector('#sleepAgain').onclick = () => {
              const cur = ensure().sleep;
              cur.done = false;
              LL.save();
              paint();
            };
            content.querySelector('#sleepFinish').onclick = () => {
              const cur = ensure().sleep;
              cur.done = false;
              LL.save();
              paint();
            };
            const sleepRecB = content.querySelector('#sleepRecord');
            if (sleepRecB) sleepRecB.onclick = () => { recOpen = true; paint(); };
            const sleepEyeB = content.querySelector('#sleepEye');
            if (sleepEyeB) sleepEyeB.onclick = () => { content.querySelector('.together-stage').classList.toggle('closed'); };
            return;
          }

          content.innerHTML = `<div class="together-wrap">
            <div class="${cls}" style="${stageStyle(img)}">
              <div class="tg-kicker">SLEEP TOGETHER</div>
              <button class="tg-record tg-top" id="sleepRecord">${LL.icon('clock')}</button>
              <button class="tg-eye tg-top" id="sleepEye">${LL.icon('eye')}</button>
              ${avatars()}
              <h2>一起睡觉</h2>
              <p class="tg-sub">把今天放下，和 ${esc(st().them.name)} 一起好好休息。</p>
              <div class="tg-duration">
                <button class="tg-chip${selected === 30 && !openMode ? ' active' : ''}" data-min="30">30 分钟</button>
                <button class="tg-chip${selected === 60 && !openMode ? ' active' : ''}" data-min="60">60 分钟</button>
                <button class="tg-chip${openMode ? ' active' : ''}" data-open="1">眠</button>
              </div>
              <button class="btn primary tg-start" id="sleepStart">开始睡觉</button>
            </div>
          </div>`;
          content.querySelectorAll('[data-min]').forEach(btn => {
            btn.onclick = () => {
              selected = Number(btn.dataset.min) || 30;
              openMode = false;
              paint();
            };
          });
          content.querySelector('[data-open]').onclick = () => {
            openMode = true;
            paint();
          };
          content.querySelector('#sleepStart').onclick = () => {
            startSleep(selected, openMode);
          };
          const sleepRecB = content.querySelector('#sleepRecord');
          if (sleepRecB) sleepRecB.onclick = () => { recOpen = true; paint(); };
          const sleepEyeB = content.querySelector('#sleepEye');
          if (sleepEyeB) sleepEyeB.onclick = () => { content.querySelector('.together-stage').classList.toggle('closed'); };
        }

        sleepPaint = paint;
        paint();
        const sleepRec = content.querySelector('#sleepRecord');
        if (sleepRec) sleepRec.onclick = () => { recOpen = true; paint(); };
        const sleepEye = content.querySelector('#sleepEye');
        if (sleepEye) sleepEye.onclick = () => {
          const stEl = content.querySelector('.together-stage');
          if (stEl) stEl.classList.toggle('closed');
        };
        const iv = setInterval(() => {
          const sl = ensure().sleep;
          if (sl.active){
            const el = content.querySelector('#sleepCountdown');
            if (el) el.textContent = sl.open ? fmtClock(Date.now() - sl.startedAt) : fmtClock(sl.endsAt - Date.now());
            if (settleSleep()) paint();
          }
        }, 1000);
        return () => {
          clearInterval(iv);
          if (sleepPaint === paint) sleepPaint = null;
        };
      }
    });
  }

  /* ---------------- study ---------------- */
  function startStudy(studyMin, breakMin, endless){
    const sd = ensure().study;
    sd.studyMin = LL.clamp(Math.round(studyMin) || 25, 1, 180);
    sd.breakMin = LL.clamp(Math.round(breakMin) || 5, 1, 60);
    sd.endless = !!endless;
    sd.cycles = 0;
    sd.startedAt = Date.now();
    if (sd.endless){
      sd.phase = 'endless';
      sd.endsAt = 0;
    } else {
      sd.phase = 'study';
      sd.endsAt = sd.startedAt + sd.studyMin * 60000;
    }
    LL.save();
    if (studyPaint) studyPaint();
  }

  function stopStudy(){
    const sd = ensure().study;
    if (sd.phase === 'study' || sd.phase === 'endless') pushStudyRecord(sd.startedAt, Date.now(), sd.phase);
    sd.phase = 'idle';
    sd.startedAt = 0;
    sd.endsAt = 0;
    sd.cycles = 0;
    LL.save();
    if (studyPaint) studyPaint();
  }

  function openStudy(){
    LL.openApp({
      title:'一起学习', kicker:'STUDY TOGETHER', flush:true,
      render(content, api){
        let endlessMode = false;
        let recOpen = false;

        function paint(){
          if (recOpen){
            const sd = ensure().study;
            const img = set().studyWallpaper;
            const recs = (sd.records || []).slice().reverse();
            content.innerHTML = `<div class="together-wrap">
              <div class="together-stage study-stage${img ? ' has-bg' : ''}" style="${stageStyle(img)}">
                <button class="tg-exit tg-top" id="studyRecBack">${LL.icon('back')}返回</button>
                <div class="tg-kicker">STUDY TOGETHER · 记录</div>
                <h2>一起学习 · 记录</h2>
                <p class="tg-sub">和 ${esc(st().them.name)} 一起学习的日子</p>
                <div class="tg-list">${
                  recs.length ? recs.map(r => `<div class="tg-rec"><b>${fmtHM(r.startedAt)}</b><i>→</i><b>${fmtHM(r.endedAt)}</b><span>共 ${r.minutes} 分钟</span></div>`).join('') : `<div class="tg-empty">还没有一起学习的记录</div>`
                }</div>
                <button class="btn primary tg-start tg-top" id="studyRecClose">返回</button>
              </div>
            </div>`;
            const back = content.querySelector('#studyRecBack');
            if (back) back.onclick = () => { recOpen = false; paint(); };
            const close = content.querySelector('#studyRecClose');
            if (close) close.onclick = () => { recOpen = false; paint(); };
            return;
          }
          const sd = ensure().study;
          const img = set().studyWallpaper;
          const running = sd.phase !== 'idle';
          const cls = 'together-stage study-stage' + (img ? ' has-bg' : '');
          if (running){
            const isEndless = sd.phase === 'endless';
            const label = isEndless ? '一直学习中' : (sd.phase === 'study' ? '专注中' : '休息中');
            const sub = isEndless
              ? '不设休息，想停就停'
              : `学习 ${sd.studyMin} 分钟 · 休息 ${sd.breakMin} 分钟`;
            content.innerHTML = `<div class="together-wrap">
              <div class="${cls}" style="${stageStyle(img)}">
                <button class="tg-record tg-top" id="studyRecord">${LL.icon('clock')}</button>
                <button class="tg-eye tg-top" id="studyEye">${LL.icon('eye')}</button>
                <div class="tg-kicker">STUDY TOGETHER</div>
                ${avatars()}
                <div class="tg-phase">${label}</div>
                <div class="tg-timer" id="studyTimer">${isEndless ? fmtClock(Date.now() - sd.startedAt) : fmtClock(sd.endsAt - Date.now())}</div>
                <div class="tg-progress"><i id="studyBar"></i></div>
                <p class="tg-sub">${esc(st().them.name)} 在陪你 · ${sub}</p>
                <button class="btn ghost tg-stop" id="studyStop">结束学习</button>
              </div>
            </div>`;
            content.querySelector('#studyStop').onclick = stopStudy;
            updateRunning();
            const studyRecB = content.querySelector('#studyRecord');
            if (studyRecB) studyRecB.onclick = () => { recOpen = true; paint(); };
            const studyEyeB = content.querySelector('#studyEye');
            if (studyEyeB) studyEyeB.onclick = () => { content.querySelector('.together-stage').classList.toggle('closed'); };
            return;
          }

          endlessMode = !!sd.endless;
          content.innerHTML = `<div class="together-wrap">
            <div class="${cls}" style="${stageStyle(img)}">
              <div class="tg-kicker">STUDY TOGETHER</div>
              <button class="tg-record tg-top" id="studyRecord">${LL.icon('clock')}</button>
              <button class="tg-eye tg-top" id="studyEye">${LL.icon('eye')}</button>
              ${avatars()}
              <h2>一起学习</h2>
              <p class="tg-sub">番茄钟：专注一段时间，再和 ${esc(st().them.name)} 一起休息。</p>
              <div class="tg-duration">
                <button class="tg-chip" data-preset="25,5">25 / 5</button>
                <button class="tg-chip" data-preset="45,10">45 / 10</button>
                <button class="tg-chip" data-preset="50,10">50 / 10</button>
              </div>
              <div class="tg-fields">
                <label class="tg-field"><span>学习</span><input class="tg-input" type="number" id="studyMin" min="1" max="180" value="${sd.studyMin}"><span>分钟</span></label>
                <label class="tg-field"><span>休息</span><input class="tg-input" type="number" id="breakMin" min="1" max="60" value="${sd.breakMin}"${endlessMode ? ' disabled' : ''}><span>分钟</span></label>
              </div>
              <button class="tg-chip tg-endless${endlessMode ? ' active' : ''}" id="endlessToggle">一直学习</button>
              <button class="btn primary tg-start" id="studyStart">开始学习</button>
            </div>
          </div>`;
          content.querySelectorAll('[data-preset]').forEach(btn => {
            btn.onclick = () => {
              const parts = btn.dataset.preset.split(',').map(Number);
              sd.studyMin = LL.clamp(parts[0] || 25, 1, 180);
              sd.breakMin = LL.clamp(parts[1] || 5, 1, 60);
              sd.endless = false;
              LL.save();
              paint();
            };
          });
          content.querySelector('#endlessToggle').onclick = () => {
            sd.endless = !sd.endless;
            LL.save();
            paint();
          };
          content.querySelector('#studyStart').onclick = () => {
            const smEl = content.querySelector('#studyMin');
            const bmEl = content.querySelector('#breakMin');
            const sm = LL.clamp(parseInt(smEl && smEl.value, 10) || 25, 1, 180);
            const bm = LL.clamp(parseInt(bmEl && bmEl.value, 10) || 5, 1, 60);
            startStudy(sm, bm, sd.endless);
          };
          const studyRecB = content.querySelector('#studyRecord');
          if (studyRecB) studyRecB.onclick = () => { recOpen = true; paint(); };
          const studyEyeB = content.querySelector('#studyEye');
          if (studyEyeB) studyEyeB.onclick = () => { content.querySelector('.together-stage').classList.toggle('closed'); };
        }

        function updateRunning(){
          const sd = ensure().study;
          if (sd.phase === 'idle') return;
          const timer = content.querySelector('#studyTimer');
          const bar = content.querySelector('#studyBar');
          if (!timer) return;
          if (sd.phase === 'endless'){
            timer.textContent = fmtClock(Date.now() - sd.startedAt);
            if (bar) bar.style.width = '100%';
            return;
          }
          const total = (sd.phase === 'study' ? sd.studyMin : sd.breakMin) * 60000;
          const remain = Math.max(0, sd.endsAt - Date.now());
          timer.textContent = fmtClock(remain);
          if (bar) bar.style.width = Math.max(0, Math.min(100, (1 - remain / total) * 100)) + '%';
        }

        studyPaint = paint;
        paint();
        const studyRec = content.querySelector('#studyRecord');
        if (studyRec) studyRec.onclick = () => { recOpen = true; paint(); };
        const studyEye = content.querySelector('#studyEye');
        if (studyEye) studyEye.onclick = () => {
          const stEl = content.querySelector('.together-stage');
          if (stEl) stEl.classList.toggle('closed');
        };
        const iv = setInterval(() => {
          if (advanceStudy()) paint();
          else updateRunning();
        }, 1000);
        return () => {
          clearInterval(iv);
          if (studyPaint === paint) studyPaint = null;
        };
      }
    });
  }

  function refresh(){
    if (sleepPaint) sleepPaint();
    if (studyPaint) studyPaint();
  }

  function start(){
    if (started) return;
    started = true;
    ensure();
    settleSleep();
    advanceStudy();
    setInterval(() => {
      settleSleep();
      advanceStudy();
    }, 20000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden){
        settleSleep();
        advanceStudy();
      }
    });
  }

  LL.together = { start, openSleep, openStudy, refresh, settleSleep, advanceStudy };
})();
