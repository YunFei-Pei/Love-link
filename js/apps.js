/* Love-Link · apps (settings / questionnaire / data) */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;
  const esc = LL.esc;

  function st(){ return LL.state; }

  const FONTS = [['serif','宋体'],['system','系统'],['rounded','圆体'],['kai','楷体']];

  /* built-in bubble presets (applied through the custom bubble CSS field) */
  const BUBBLE_PRESETS = {
    blue: { name: '蓝白', radius: 22, css: [
      '.message-sent{background:linear-gradient(145deg,#5cb2ff,#0a7aff) !important;border-radius:22px !important;color:#fff !important;box-shadow:0 2px 8px rgba(10,122,255,.28) !important;overflow:visible !important}',
      '.message-received{background:#e9e9eb !important;border-radius:22px !important;color:#141414 !important;box-shadow:0 2px 8px rgba(0,0,0,.08) !important;overflow:visible !important}'
    ].join('') },
    frost: { name: '灰白', radius: 18, css: [
      '.message-sent{background:rgba(243,243,246,0.85) !important;border-radius:18px !important;color:#555 !important;position:relative !important;padding:7px 14px !important;border:0.5px solid rgba(243,243,246,0.9) !important;box-shadow:0 4px 14px rgba(52,40,26,.08) !important;backdrop-filter:blur(17px) !important;-webkit-backdrop-filter:blur(17px) !important;overflow:visible !important}',
      '.message-received{background:rgba(243,243,246,0.85) !important;border-radius:18px !important;color:#555 !important;position:relative !important;padding:7px 14px !important;border:0.5px solid rgba(243,243,246,0.9) !important;box-shadow:0 4px 14px rgba(52,40,26,.08) !important;backdrop-filter:blur(17px) !important;-webkit-backdrop-filter:blur(17px) !important;overflow:visible !important}'
    ].join('') },
    qq: { name: '仿Q蓝', radius: 16, css: [
      '.message-sent{background:#7cc4ff !important;border-radius:16px !important;color:#0b2c4d !important;overflow:visible !important;box-shadow:0 2px 8px rgba(60,130,200,.25) !important}',
      '.message-received{background:#eaf4ff !important;border-radius:16px !important;color:#12314e !important;overflow:visible !important;box-shadow:0 2px 8px rgba(60,130,200,.12) !important}'
    ].join('') },
    bw: { name: '黑白', radius: 16, css: [
      '.message-sent{background:#26262b !important;border-radius:16px !important;color:#f4f4f6 !important;overflow:visible !important;box-shadow:0 2px 8px rgba(0,0,0,.28) !important}',
      '.message-received{background:#f1f1f3 !important;border-radius:16px !important;color:#1a1a1e !important;overflow:visible !important;box-shadow:0 2px 8px rgba(0,0,0,.08) !important}'
    ].join('') },
    square: { name: '方正', radius: 0, css: [
      '.message-sent{background:#7edb64 !important;border-radius:0 !important;color:#16300d !important;overflow:visible !important;box-shadow:0 2px 8px rgba(72,150,40,.18) !important}',
      '.message-received{background:#fffefb !important;border-radius:0 !important;color:#24211d !important;overflow:visible !important;box-shadow:0 2px 8px rgba(52,40,26,.06) !important}'
    ].join('') }
  };

  /* custom font / bubble CSS fields (shared by settings + beautify) */
  function bindCssFields(content, set){
    content.querySelectorAll('[data-css]').forEach(ta => {
      const key = ta.dataset.css;
      ta.addEventListener('change', async () => {
        const val = ta.value.trim();
        set[key] = ta.value;
        LL.save(); LL.applyFonts();
        const isFontLink = /^https?:\/\/\S+$/i.test(val) && /\.(ttf|ttc|otf|woff2?)(\?|#|$)/i.test(val);
        if (!isFontLink){ LL.toast('样式已应用', 'good'); return; }
        const family = key === 'customUiCss' ? 'LLCustomUI' : 'LLCustomBubble';
        LL.toast('字体加载中…');
        try {
          await document.fonts.load(`16px '${family}'`);
          const ok = document.fonts.check(`16px '${family}'`);
          LL.toast(ok ? '字体已加载' : '字体加载失败，已回退默认字体', ok ? 'good' : 'warn');
        } catch(e){
          LL.toast('字体加载失败，已回退默认字体', 'warn');
        }
      });
    });
  }

  /* =====================================================================
     SETTINGS
     ===================================================================== */
  function openSettings(){
    LL.openApp({
      title:'设置', kicker:'SETTINGS',
      render(content){
        const s = st();
        const set = s.settings;
        const sw = key => `<label class="switch"><input type="checkbox" data-toggle="${key}" ${set[key] ? 'checked' : ''}><i></i></label>`;
        const themes = [['light','浅色','sun'],['dark','深色','moon'],['system','跟随','refresh']];
        const bgStyle = set.chatBg ? `background-image:url('${esc(set.chatBg)}')` : '';

        content.innerHTML = `<div class="settings-wrap">

          <div class="settings-title">Appearance</div>
          <div class="settings-card">
            <div class="set-row col" style="padding-bottom:2px">
              <div class="set-label">显示模式</div>
              <div class="theme-choice">
                ${themes.map(([k,label,ic]) => `<button class="theme-opt${set.theme===k?' active':''}" data-theme="${k}">${LL.icon(ic)}<span>${label}</span></button>`).join('')}
              </div>
            </div>
            <div class="set-row"><div class="set-label">显示头像</div>${sw('showAvatar')}</div>
            <div class="set-row">
              <div class="set-label">美化</div>
              <button class="btn sm" id="openBeautifyBtn">打开</button>
            </div>
          </div>

          <div class="settings-title">Chat</div>
          <div class="settings-card">
            <div class="set-row">
              <div class="set-label">回复延迟</div>
              <div class="dual">
                <input class="input" type="number" data-num="delayMin" min="1" max="240" value="${set.delayMin}"><span>~</span>
                <input class="input" type="number" data-num="delayMax" min="1" max="240" value="${set.delayMax}"><span>秒</span>
              </div>
            </div>
            <div class="set-row"><div class="set-label">主动消息</div>${sw('proactive')}</div>
            <div class="set-row">
              <div class="set-label">主动间隔</div>
              <div class="dual">
                <input class="input" type="number" data-num="proactiveMin" min="1" max="1440" value="${set.proactiveMin}"><span>~</span>
                <input class="input" type="number" data-num="proactiveMax" min="1" max="1440" value="${set.proactiveMax}"><span>分</span>
              </div>
            </div>
            <div class="set-row"><div class="set-label">拼字卡</div>${sw('merge')}</div>
            <div class="set-row" style="border-bottom:0">
              <div class="set-label">对方每次回复条数</div>
              <div class="dual">
                <input class="input" type="number" data-num="replyCountMin" min="1" max="10" value="${set.replyCountMin}"><span>~</span>
                <input class="input" type="number" data-num="replyCountMax" min="1" max="10" value="${set.replyCountMax}"><span>条</span>
              </div>
            </div>
            <div class="set-row" style="border-bottom:0"><div class="set-label">拼卡数量</div><span class="set-value" data-val="mergeCount">${set.mergeCount}</span></div>
            <div class="range-row"><input type="range" data-range="mergeCount" min="1" max="10" step="1" value="${set.mergeCount}"></div>
            <div class="set-row"><div class="set-label">连句</div>${sw('multiSentence')}</div>
            <div class="set-row stacked">
              <div class="set-label">分隔符号</div>
              <input class="input wide" data-text="separators" value="${esc(set.separators)}" maxlength="12">
            </div>
            <div class="set-row"><div class="set-label">自动转换人称</div>${sw('convertPerson')}</div>
            <div class="set-row stacked">
              <div class="set-label">正在输入文案</div>
              <input class="input wide" data-text="typingText" value="${esc(set.typingText)}" maxlength="24">
            </div>
            <div class="set-row stacked">
              <div class="set-label">我的拍一拍小表情</div>
              <input class="input wide" data-text="patEmojiMine" value="${esc(set.patEmojiMine || set.patEmoji || '')}" maxlength="8">
            </div>
            <div class="set-row stacked">
              <div class="set-label">对方的拍一拍小表情</div>
              <input class="input wide" data-text="patEmojiTheirs" value="${esc(set.patEmojiTheirs || set.patEmoji || '')}" maxlength="8">
            </div>
          </div>

          <div class="settings-title">Mailbox</div>
          <div class="settings-card">
            <div class="set-row">
              <div class="set-label">对方每天写信总数</div>
              <div class="dual">
                <input class="input" type="number" data-num="mailTotalMin" min="0" max="10" value="${set.mailTotalMin}"><span>~</span>
                <input class="input" type="number" data-num="mailTotalMax" min="0" max="10" value="${set.mailTotalMax}"><span>封</span>
              </div>
            </div>
            <div class="set-row" style="border-bottom:0">
              <div class="set-label">每封信字卡数</div>
              <div class="dual">
                <input class="input" type="number" data-num="mailCardsMin" min="1" max="10" value="${set.mailCardsMin}"><span>~</span>
                <input class="input" type="number" data-num="mailCardsMax" min="1" max="10" value="${set.mailCardsMax}"><span>条</span>
              </div>
            </div>
            <p class="settings-note">TA 写信或回信时，会从字卡库随机挑选这个范围内的条数拼成一封。</p>
          </div>

          <div class="settings-title">Probability</div>
          <div class="settings-card">
            <div class="set-row" style="border-bottom:0"><div class="set-label">来电概率</div><span class="set-value" data-val="callRate">${set.callRate}%</span></div>
            <div class="range-row"><input type="range" data-range="callRate" min="0" max="100" step="5" value="${set.callRate}"></div>
            <div class="set-row" style="border-bottom:0"><div class="set-label">拍一拍概率</div><span class="set-value" data-val="patRate">${set.patRate}%</span></div>
            <div class="range-row"><input type="range" data-range="patRate" min="0" max="100" step="5" value="${set.patRate}"></div>
            <div class="set-row" style="border-bottom:0"><div class="set-label">发表情包概率</div><span class="set-value" data-val="stickerRate">${set.stickerRate}%</span></div>
            <div class="range-row"><input type="range" data-range="stickerRate" min="0" max="100" step="5" value="${set.stickerRate}"></div>
            <div class="set-row" style="border-bottom:0"><div class="set-label">相册发图概率</div><span class="set-value" data-val="albumSendRate">${set.albumSendRate}%</span></div>
            <div class="range-row"><input type="range" data-range="albumSendRate" min="0" max="100" step="5" value="${set.albumSendRate}"></div>
            <p class="settings-note">TA 会从相册随机挑一张照片发到聊天。</p>
            <div class="set-row" style="border-bottom:0"><div class="set-label">引用概率</div><span class="set-value" data-val="quoteRate">${set.quoteRate}%</span></div>
            <div class="range-row"><input type="range" data-range="quoteRate" min="0" max="100" step="5" value="${set.quoteRate}"></div>
            <div class="set-row" style="border-bottom:0"><div class="set-label">已读不回概率</div><span class="set-value" data-val="readIgnoreRate">${set.readIgnoreRate}%</span></div>
            <div class="range-row"><input type="range" data-range="readIgnoreRate" min="0" max="100" step="5" value="${set.readIgnoreRate}"></div>
            <div class="set-row" style="border-bottom:0"><div class="set-label">撤回概率</div><span class="set-value" data-val="recallRate">${set.recallRate}%</span></div>
            <div class="range-row"><input type="range" data-range="recallRate" min="0" max="100" step="5" value="${set.recallRate}"></div>
          </div>

          <div class="settings-title">Read &amp; Time</div>
          <div class="settings-card">
            <div class="set-row"><div class="set-label">显示时间戳</div>${sw('showTime')}</div>
            <div class="set-row"><div class="set-label">时间戳显示秒</div>${sw('timeSeconds')}</div>
            <div class="set-row"><div class="set-label">显示已读</div>${sw('showRead')}</div>
            <div class="set-row">
              <div class="set-label">已读样式</div>
              <select class="input" data-select="readStyle">
                <option value="text"${set.readStyle==='text'?' selected':''}>文字</option>
                <option value="dot"${set.readStyle==='dot'?' selected':''}>圆点</option>
                <option value="check"${set.readStyle==='check'?' selected':''}>双勾</option>
              </select>
            </div>
          </div>

          <div class="settings-title">Wallpaper</div>
          <div class="settings-card">
            <div class="set-row">
              <div class="set-label">聊天背景</div>
              <div class="dual" style="align-items:center">
                <span style="width:38px;height:38px;border-radius:11px;background:var(--surface-2);background-size:cover;background-position:center;${bgStyle}"></span>
                <button class="btn sm" id="pickChatBg">上传</button>
                <button class="btn sm ghost" id="clearChatBg">清除</button>
              </div>
            </div>
          </div>

          <div class="settings-title">Sound &amp; Notice</div>
          <div class="settings-card">
            <div class="set-row"><div class="set-label">系统通知</div>${sw('notify')}</div>
            <div class="set-row"><div class="set-label">发送音效</div>${sw('sound')}</div>
            <div class="set-row"><div class="set-label">随机音效</div>${sw('soundRandom')}</div>
            <div id="soundList"></div>
          </div>
          <div class="set-row" style="padding:12px 0">
            <button class="btn block ghost" id="addSoundBtn">${LL.icon('upload')}上传音效</button>
          </div>

          <div class="settings-title">Backup</div>
          <button class="btn block ghost" id="openDataBtn" style="margin-bottom:22px">${LL.icon('database')}数据与备份</button>
        </div>`;

        /* theme */
        content.querySelectorAll('[data-theme]').forEach(btn => {
          btn.onclick = () => {
            set.theme = btn.dataset.theme;
            LL.save(); LL.applyTheme();
            content.querySelectorAll('[data-theme]').forEach(x => x.classList.toggle('active', x.dataset.theme === set.theme));
          };
        });

        /* ranges */
        content.querySelectorAll('[data-range]').forEach(input => {
          const key = input.dataset.range;
          input.addEventListener('input', () => {
            const v = Number(input.value);
            set[key] = v;
            const label = content.querySelector(`[data-val="${key}"]`);
            if (label){
              if (key === 'fontSize') label.textContent = v;
              else if (['readIgnoreRate','quoteRate','recallRate','callRate','patRate','stickerRate','albumSendRate'].includes(key)) label.textContent = v + '%';
              else label.textContent = v;
            }
            if (key === 'readIgnoreRate') set.readIgnore = v > 0;
            if (key === 'quoteRate') set.quote = v > 0;
            if (key === 'recallRate') set.recall = v > 0;
            if (key === 'fontSize') LL.applyFonts();
            LL.save();
          });
        });

        /* numbers */
        content.querySelectorAll('[data-num]').forEach(input => {
          const key = input.dataset.num;
          input.addEventListener('change', () => {
            const lo = input.min === '' ? 1 : Number(input.min);
            const hi = input.max === '' ? 9999 : Number(input.max);
            let v = parseInt(input.value, 10);
            if (isNaN(v)) v = lo;
            v = LL.clamp(v, lo, hi);
            set[key] = v;
            input.value = v;
            if (key === 'delayMin' || key === 'delayMax'){
              const minEl = content.querySelector('[data-num="delayMin"]');
              const maxEl = content.querySelector('[data-num="delayMax"]');
              if (Number(minEl.value) > Number(maxEl.value)){
                if (key === 'delayMin'){ set.delayMax = set.delayMin; maxEl.value = set.delayMax; }
                else { set.delayMin = set.delayMax; minEl.value = set.delayMin; }
              }
            }
            if (key === 'replyCountMin' || key === 'replyCountMax'){
              const minEl = content.querySelector('[data-num="replyCountMin"]');
              const maxEl = content.querySelector('[data-num="replyCountMax"]');
              if (Number(minEl.value) > Number(maxEl.value)){
                if (key === 'replyCountMin'){ set.replyCountMax = set.replyCountMin; maxEl.value = set.replyCountMax; }
                else { set.replyCountMin = set.replyCountMax; minEl.value = set.replyCountMin; }
              }
            }
            if (key === 'mailTotalMin' || key === 'mailTotalMax'){
              const minEl = content.querySelector('[data-num="mailTotalMin"]');
              const maxEl = content.querySelector('[data-num="mailTotalMax"]');
              if (Number(minEl.value) > Number(maxEl.value)){
                if (key === 'mailTotalMin'){ set.mailTotalMax = set.mailTotalMin; maxEl.value = set.mailTotalMax; }
                else { set.mailTotalMin = set.mailTotalMax; minEl.value = set.mailTotalMin; }
              }
              if (LL.mail) LL.mail.rollQuota();
            }
            if (key === 'mailCardsMin' || key === 'mailCardsMax'){
              const minEl = content.querySelector('[data-num="mailCardsMin"]');
              const maxEl = content.querySelector('[data-num="mailCardsMax"]');
              if (Number(minEl.value) > Number(maxEl.value)){
                if (key === 'mailCardsMin'){ set.mailCardsMax = set.mailCardsMin; maxEl.value = set.mailCardsMax; }
                else { set.mailCardsMin = set.mailCardsMax; minEl.value = set.mailCardsMin; }
              }
            }
            if (key === 'proactiveMin' || key === 'proactiveMax'){
              const minEl = content.querySelector('[data-num="proactiveMin"]');
              const maxEl = content.querySelector('[data-num="proactiveMax"]');
              if (Number(minEl.value) > Number(maxEl.value)){
                if (key === 'proactiveMin'){ set.proactiveMax = set.proactiveMin; maxEl.value = set.proactiveMax; }
                else { set.proactiveMin = set.proactiveMax; minEl.value = set.proactiveMin; }
              }
              LL.chat.restartProactive();
            }
            LL.save();
          });
        });

        /* toggles */
        content.querySelectorAll('[data-toggle]').forEach(input => {
          const key = input.dataset.toggle;
          input.addEventListener('change', async () => {
            let v = input.checked;
            if (key === 'notify' && v){
              const ok = await LL.requestNotify();
              if (!ok){
                input.checked = false;
                set.notify = false;
                LL.save();
                LL.toast('通知未开启', 'warn');
                return;
              }
            }
            set[key] = v;
            LL.save();
            if (['showAvatar','showTime','showRead','timeSeconds'].includes(key)) LL.chat.render();
            if (key === 'proactive') LL.chat.restartProactive();
          });
        });

        /* selects */
        content.querySelectorAll('[data-select]').forEach(sel => {
          const key = sel.dataset.select;
          sel.addEventListener('change', () => {
            set[key] = sel.value;
            LL.save();
            if (key === 'fontFamily') LL.applyFonts();
            if (key === 'readStyle') LL.chat.render();
          });
        });

        /* text */
        content.querySelectorAll('[data-text]').forEach(input => {
          const key = input.dataset.text;
          input.addEventListener('change', () => {
            set[key] = input.value;
            LL.save();
            if (key === 'typingText') LL.chat.render();
          });
        });

        /* custom font css / bubble css */
        bindCssFields(content, set);

        /* chat background */
        content.querySelector('#pickChatBg').onclick = async () => {
          const img = await LL.pickImage({max: 1800, quality:.86});
          if (!img) return;
          set.chatBg = img; LL.save(); LL.applyChatBg();
          LL.toast('背景已更换', 'good');
          const sw2 = content.querySelector('#pickChatBg').previousElementSibling;
          if (sw2) sw2.style.backgroundImage = `url('${img}')`;
        };
        content.querySelector('#clearChatBg').onclick = () => {
          set.chatBg = ''; LL.save(); LL.applyChatBg();
          LL.toast('已清除', 'good');
        };

        /* sounds */
        const paintSounds = () => {
          const box = content.querySelector('#soundList');
          if (!box) return;
          box.innerHTML = '';
          const list = set.soundList || [];
          list.forEach(item => {
            const row = LL.el('div', 'sound-row' + (set.activeSound === item.id ? ' active' : ''));
            row.innerHTML = `<span class="s-ico">${LL.icon(item.kind === 'custom' ? 'music' : 'volume')}</span>
              <span class="s-name">${esc(item.name)}</span>`;
            const acts = LL.el('div', 's-actions');
            const test = LL.el('button', 'mini-btn', LL.icon('play'));
            test.onclick = (e) => { e.stopPropagation(); LL.sound.play(item.id, true); };
            acts.appendChild(test);
            const del = LL.el('button', 'mini-btn', LL.icon('trash'));
            del.onclick = (e) => {
              e.stopPropagation();
              set.soundList = set.soundList.filter(x => x.id !== item.id);
              if (set.activeSound === item.id) set.activeSound = (set.soundList[0] || {}).id || '';
              LL.save(); paintSounds();
              LL.toast('已删除', 'good');
            };
            acts.appendChild(del);
            row.appendChild(acts);
            row.onclick = () => {
              set.activeSound = item.id;
              LL.save(); paintSounds();
            };
            box.appendChild(row);
          });
          if (!list.length) box.appendChild(LL.el('div', 'set-row', '<div class="set-label" style="color:var(--text-3)">还没有音效</div>'));
        };
        paintSounds();
        content.querySelector('#addSoundBtn').onclick = () => {
          const input = document.createElement('input');
          input.type = 'file'; input.accept = 'audio/*';
          input.onchange = async () => {
            const f = input.files && input.files[0];
            if (!f) return;
            if (f.size > 3 * 1024 * 1024){ LL.toast('音频文件过大', 'warn'); return; }
            try {
              const data = await LL.fileToDataURL(f);
              set.soundList.push({id: LL.uid(), name: f.name.replace(/\.[^.]+$/, ''), kind:'custom', data});
              LL.save(); paintSounds();
              LL.toast('已添加', 'good');
            } catch(e){ LL.toast('添加失败', 'bad'); }
          };
          input.click();
        };

        content.querySelector('#openBeautifyBtn').onclick = () => openBeautify();
        content.querySelector('#openDataBtn').onclick = () => openData();
      }
    });
  }

  /* =====================================================================
     QUESTIONNAIRE
     ===================================================================== */
  function openQuestionnaire(){
    LL.openApp({
      title:'问卷', kicker:'QUESTIONNAIRE',
      render(content, api){
        let type = 'text';
        let q = '';
        let options = ['', ''];
        let correct = 1;
        let minSec = 5;
        let maxSec = 15;

        const typeLabel = t => t === 'text' ? '文字' : t === 'single' ? '单选' : '多选';

        function ask(question, min, max){
          const record = Object.assign({}, question, {
            id: LL.uid(), ts: Date.now(), minSec: min, maxSec: max
          });
          st().questions.unshift(record);
          LL.save();
          LL.chat.pushQuestion(question);
          LL.chat.scheduleAnswer(question, min, max);
          if (LL.switchTab) LL.switchTab('chat');
          api.close();
          setTimeout(() => LL.chat.scrollBottom(true), 350);
        }

        function paint(){
          const history = st().questions || [];
          content.innerHTML = `<div class="qn-wrap">
            <div class="qn-card">
              <div class="field" style="margin-bottom:12px">
                <label>问题</label>
                <textarea class="input" id="qnText" rows="3" placeholder="想问对方什么…">${esc(q)}</textarea>
              </div>
              <div class="qn-type">
                <button data-t="text" class="${type==='text'?'active':''}">文字</button>
                <button data-t="single" class="${type==='single'?'active':''}">单选</button>
                <button data-t="multiple" class="${type==='multiple'?'active':''}">多选</button>
              </div>
              ${type !== 'text' ? `
              <div class="qn-options">
                ${options.map((o,i) => `<div class="qn-option">
                  <span class="opt-key">${String.fromCharCode(65+i)}</span>
                  <input class="input" data-opt="${i}" value="${esc(o)}" placeholder="选项">
                  <button class="mini-btn" data-del="${i}">${LL.icon('close')}</button>
                </div>`).join('')}
              </div>
              <button class="qn-add-opt" id="qnAddOpt">${LL.icon('plus')}选项</button>
              ${type === 'multiple' ? `<div class="qn-row"><span class="lbl">正确选项数</span><input class="input" type="number" id="qnCorrect" min="1" max="${Math.max(1,options.length)}" value="${correct}"></div>` : ''}
              ` : ''}
              <div class="qn-row">
                <span class="lbl">回复时间</span>
                <input class="input" type="number" id="qnMin" min="1" max="600" value="${minSec}">
                <span class="lbl">~</span>
                <input class="input" type="number" id="qnMax" min="1" max="600" value="${maxSec}">
                <span class="lbl">秒</span>
              </div>
              <button class="btn primary block qn-send" id="qnSend">${LL.icon('send')}提问</button>
            </div>

            <div class="mini-head"><h2>历史提问</h2><span style="font-size:.62rem;color:var(--text-3)">${history.length}</span></div>
            <div id="qnHistory"></div>
          </div>`;

          const ta = content.querySelector('#qnText');
          ta.addEventListener('input', () => { q = ta.value; });
          content.querySelectorAll('.qn-type button').forEach(b => {
            b.onclick = () => { type = b.dataset.t; paint(); };
          });
          const minEl = content.querySelector('#qnMin');
          const maxEl = content.querySelector('#qnMax');
          minEl.addEventListener('change', () => { minSec = LL.clamp(parseInt(minEl.value,10) || 1, 1, 600); minEl.value = minSec; });
          maxEl.addEventListener('change', () => { maxSec = LL.clamp(parseInt(maxEl.value,10) || 1, 1, 600); maxEl.value = maxSec; });

          content.querySelectorAll('[data-opt]').forEach(inp => {
            inp.addEventListener('input', () => { options[Number(inp.dataset.opt)] = inp.value; });
          });
          content.querySelectorAll('[data-del]').forEach(b => {
            b.onclick = () => {
              const i = Number(b.dataset.del);
              if (options.length <= 2){ LL.toast('至少两个选项', 'warn'); return; }
              options.splice(i,1);
              correct = LL.clamp(correct, 1, options.length);
              paint();
            };
          });
          const addOpt = content.querySelector('#qnAddOpt');
          if (addOpt) addOpt.onclick = () => {
            if (options.length >= 8){ LL.toast('最多八个选项', 'warn'); return; }
            options.push(''); paint();
          };
          const correctEl = content.querySelector('#qnCorrect');
          if (correctEl) correctEl.addEventListener('change', () => {
            correct = LL.clamp(parseInt(correctEl.value,10) || 1, 1, Math.max(1, options.length));
            correctEl.value = correct;
          });

          content.querySelector('#qnSend').onclick = () => {
            const text = ta.value.trim();
            if (!text){ LL.toast('写下问题', 'warn'); return; }
            if (type !== 'text'){
              const opts = options.map(x => x.trim()).filter(Boolean);
              if (opts.length < 2){ LL.toast('至少两个选项', 'warn'); return; }
              if (opts.length !== options.length){ LL.toast('选项不能为空', 'warn'); return; }
              if (minSec > maxSec){ const t = minSec; minSec = maxSec; maxSec = t; }
              const question = {q:text, type, options:opts, correctCount: type==='multiple' ? LL.clamp(correct,1,opts.length) : 1};
              ask(question, minSec, maxSec);
            } else {
              if (minSec > maxSec){ const t = minSec; minSec = maxSec; maxSec = t; }
              ask({q:text, type:'text', options:[], correctCount:1}, minSec, maxSec);
            }
          };

          const his = content.querySelector('#qnHistory');
          if (!history.length){
            his.appendChild(LL.el('div', 'empty', `${LL.icon('clipboard')}<p>还没有提问</p>`));
          }
          history.forEach(rec => {
            const item = LL.el('div', 'qn-history-item');
            item.innerHTML = `<div class="qn-history-main">
              <b>${esc(rec.q)}</b>
              <span>${esc(typeLabel(rec.type))} · ${esc(LL.fmtDay(rec.ts))}</span>
            </div>`;
            const again = LL.el('button', 'qn-again', `${LL.icon('refresh')}再问`);
            again.onclick = () => {
              ask({q:rec.q, type:rec.type, options:rec.options || [], correctCount:rec.correctCount || 1}, rec.minSec || 5, rec.maxSec || 15);
            };
            item.appendChild(again);
            his.appendChild(item);
          });
        }

        paint();
      }
    });
  }

  /* =====================================================================
     BEAUTIFY
     ===================================================================== */
  const BEAUTY_APPS = [
    {key:'mail', name:'信箱', icon:'mail', cls:'g-plum'},
    {key:'sleep', name:'一起睡觉', icon:'moon', cls:'g-violet'},
    {key:'study', name:'一起学习', icon:'book', cls:'g-mint'},
    {key:'music', name:'一起听歌', icon:'music', cls:'g-gold'},
    {key:'q', name:'问卷', icon:'clipboard', cls:'g-rose'},
    {key:'album', name:'相册', icon:'camera', cls:'g-amber'},
    {key:'pat', name:'拍一拍', icon:'hand', cls:'g-peach'},
    {key:'status', name:'状态', icon:'sparkle', cls:'g-mint'},
    {key:'anniv', name:'纪念日', icon:'cal', cls:'g-rose'},
    {key:'beautify', name:'美化', icon:'image', cls:'g-rose'},
    {key:'settings', name:'设置', icon:'settings', cls:'g-slate'},
    {key:'data', name:'数据', icon:'database', cls:'g-green'}
  ];

  function previewIcon(def, img, onDone){
    const body = LL.el('div', 'icon-preview');
    body.innerHTML = `
      <div class="ip-stage">
        <div class="ip-tile ${esc(def.cls || '')} has-image"><img src="${img}" alt=""></div>
        <div class="ip-copy">
          <b>${esc(def.name || '')}</b>
          <span>圆角方形 · 功能大全同款样式</span>
        </div>
      </div>`;
    LL.sheet({
      title:'预览样式',
      body,
      actions:[
        {label:'取消', kind:'ghost', onClick:() => onDone && onDone(false)},
        {label:'使用', kind:'primary', onClick:() => onDone && onDone(true)}
      ]
    });
  }

  function openBeautify(){
    LL.openApp({
      title:'美化', kicker:'BEAUTIFY',
      render(content){
        function paint(){
          const set = st().settings;
          if (!set.appIcons || typeof set.appIcons !== 'object') set.appIcons = {};
          const icons = set.appIcons;
          const bgStyle = set.statusImage ? `background-image:url('${esc(set.statusImage)}')` : '';
          const sleepBgStyle = set.sleepWallpaper ? `background-image:url('${esc(set.sleepWallpaper)}')` : '';
          const studyBgStyle = set.studyWallpaper ? `background-image:url('${esc(set.studyWallpaper)}')` : '';
          const musicBgStyle = set.musicBg ? `background-image:url('${esc(set.musicBg)}')` : '';
          const callVoiceBgStyle = set.callVoiceBg ? `background-image:url('${esc(set.callVoiceBg)}')` : '';
          content.innerHTML = `<div class="beautify-wrap">
            <div class="beautify-card small">
              <div class="beautify-head">
                <h3>状态栏</h3>
                <span class="bh-note">首页顶部</span>
              </div>
              <div class="beautify-preview" style="${bgStyle}">
                <div class="bp-greet">晚上好</div>
                <div class="bp-clock">21:08</div>
              </div>
              <div class="beautify-actions">
                <button class="btn sm primary" id="pickStatus">${LL.icon('upload')}上传图片</button>
                <button class="btn sm ghost" id="clearStatus">清除</button>
              </div>
            </div>

            <div class="beautify-card small">
              <div class="beautify-head">
                <h3>一起睡觉 · 一起学习 · 一起听歌</h3>
                <span class="bh-note">壁纸</span>
              </div>
              <div class="tg-bg-grid">
                <div class="tg-bg-tile sleep" style="${sleepBgStyle}"><span>睡觉</span></div>
                <div class="tg-bg-tile study" style="${studyBgStyle}"><span>学习</span></div>
                <div class="tg-bg-tile music" style="${musicBgStyle}"><span>听歌</span></div>
              </div>
              <div class="beautify-actions">
                <button class="btn sm primary" id="pickSleepBg">${LL.icon('upload')}睡觉壁纸</button>
                <button class="btn sm ghost" id="clearSleepBg">清除</button>
              </div>
              <div class="beautify-actions">
                <button class="btn sm primary" id="pickStudyBg">${LL.icon('upload')}学习壁纸</button>
                <button class="btn sm ghost" id="clearStudyBg">清除</button>
              </div>
              <div class="beautify-actions">
                <button class="btn sm primary" id="pickMusicBg">${LL.icon('upload')}听歌背景</button>
                <button class="btn sm ghost" id="clearMusicBg">清除</button>
              </div>
            </div>

            <div class="beautify-card">
              <div class="beautify-head">
                <h3>功能图标</h3>
                <span class="bh-note">${Object.keys(icons).filter(k => icons[k]).length} 个已自定义</span>
              </div>
              <div class="beautify-app-list">
                ${BEAUTY_APPS.map(a => `
                  <div class="beautify-row" data-app="${a.key}">
                    <span class="app-icon ${a.cls}${icons[a.key] ? ' has-image' : ''}">
                      ${icons[a.key] ? `<img src="${esc(icons[a.key])}" alt="">` : LL.icon(a.icon)}
                    </span>
                    <div class="b-name">${esc(a.name)}</div>
                    <div class="b-actions">
                      <button class="${icons[a.key] ? 'primary' : ''}" data-upload="${a.key}">${icons[a.key] ? '更换' : '上传'}</button>
                      ${icons[a.key] ? `<button data-clear="${a.key}">还原</button>` : ''}
                    </div>
                  </div>`).join('')}
              </div>
              <button class="beautify-reset" id="beautyReset">还原所有图标</button>
            </div>

            <div class="beautify-card">
              <div class="beautify-head">
                <h3>主题色</h3>
                <span class="bh-note">整体色系</span>
              </div>
              <div class="scheme-row">
                ${LL.THEME_SCHEMES.map(t => `
                  <button class="scheme-opt${set.themeColor === t.key ? ' active' : ''}" data-scheme="${t.key}">
                    <span class="scheme-dot s-${t.key}"></span>
                    <span>${esc(t.name)}</span>
                  </button>`).join('')}
              </div>
            </div>

            <div class="beautify-card">
              <div class="beautify-head">
                <h3>字体</h3>
                <span class="bh-note">系统字体</span>
              </div>
              <div class="set-row" style="border-bottom:0;padding-top:2px">
                <div class="set-label">字体大小</div>
                <span class="set-value" id="fontSizeVal">${set.fontSize}</span>
              </div>
              <div class="range-row"><input type="range" id="fontSizeRange" min="12" max="22" step="1" value="${set.fontSize}"></div>
              <div class="set-row">
                <div class="set-label">系统字体</div>
                <select class="input" id="fontFamilySel">
                  ${FONTS.map(([k,label]) => `<option value="${k}"${set.fontFamily===k?' selected':''}>${label}</option>`).join('')}
                </select>
              </div>
              <div class="set-stack"><textarea class="input" data-css="customUiCss" placeholder="https://…/font.ttf 或 @font-face { … }">${esc(set.customUiCss)}</textarea></div>
              <div class="beautify-actions">
                <button class="btn sm ghost" id="clearFont">${LL.icon('trash')}一键清空字体 CSS</button>
              </div>
            </div>

            <div class="beautify-card">
              <div class="beautify-head">
                <h3>气泡</h3>
                <span class="bh-note">样式与圆角</span>
              </div>
              <div class="bubble-demo" id="bubbleDemo">
                <span class="bd them message-received" style="border-radius:${set.bubbleRadius}px">对方</span>
                <span class="bd me message-sent" style="border-radius:${set.bubbleRadius}px">我</span>
              </div>
              <div class="set-row" style="border-bottom:0;padding-top:2px">
                <div class="set-label">气泡选择</div>
              </div>
              <div class="bubble-presets">
                ${Object.keys(BUBBLE_PRESETS).map(k => `<button class="bp-opt${set.customBubbleCss === BUBBLE_PRESETS[k].css ? ' active' : ''}" data-bp="${k}">${BUBBLE_PRESETS[k].name}</button>`).join('')}
              </div>
              <div class="set-row" style="border-bottom:0;padding-top:2px">
                <div class="set-label">圆角大小</div>
                <span class="set-value" id="bubbleRadiusVal">${set.bubbleRadius}px</span>
              </div>
              <div class="range-row"><input type="range" id="bubbleRadiusRange" min="0" max="28" step="1" value="${set.bubbleRadius}"></div>
              <div class="set-stack"><textarea class="input" data-css="customBubbleCss" placeholder="https://…/font.ttf 或气泡 CSS">${esc(set.customBubbleCss)}</textarea></div>
              <div class="beautify-actions">
                <button class="btn sm ghost" id="clearBubble">${LL.icon('trash')}一键清空气泡 CSS</button>
              </div>
            </div>

            <div class="beautify-card small">
              <div class="beautify-head">
                <h3>语音通话</h3>
                <span class="bh-note">通话界面</span>
              </div>
              <div class="set-row" style="border-bottom:0;padding:2px 0 0">
                <div class="set-label">背景</div>
                <div class="dual" style="align-items:center">
                  <span class="call-bg-thumb" style="${callVoiceBgStyle}"></span>
                  <button class="btn sm" id="pickCallVoiceBg">${LL.icon('upload')}上传</button>
                  <button class="btn sm ghost" id="clearCallVoiceBg">清除</button>
                </div>
              </div>
              <div class="beautify-head" style="margin-top:16px">
                <h3>来电铃声</h3>
                <span class="bh-note">${set.callRingtone ? '已设置' : '未设置'}</span>
              </div>
              <div class="beautify-actions">
                <button class="btn sm primary" id="pickRingtone">${LL.icon('upload')}上传</button>
                <button class="btn sm" id="testRingtone">${LL.icon('play')}试听</button>
                <button class="btn sm ghost" id="clearRingtone">清除</button>
              </div>
              ${set.callRingtoneName ? `<p class="beautify-note tiny" id="ringtoneName">${esc(set.callRingtoneName)}</p>` : ''}
            </div>
          </div>`;

          bindCssFields(content, set);
          const fsRange = content.querySelector('#fontSizeRange');
          if (fsRange){
            fsRange.addEventListener('input', () => {
              set.fontSize = Math.max(12, Math.min(22, Math.round(Number(fsRange.value) || 16)));
              const lab = content.querySelector('#fontSizeVal');
              if (lab) lab.textContent = set.fontSize;
              LL.applyFonts();
              LL.save();
            });
          }
          const ffSel = content.querySelector('#fontFamilySel');
          if (ffSel){
            ffSel.addEventListener('change', () => {
              set.fontFamily = ffSel.value;
              LL.applyFonts();
              LL.save();
            });
          }
          content.querySelectorAll('.scheme-opt').forEach(btn => {
            btn.onclick = () => {
              const key = btn.dataset.scheme;
              if (!LL.THEME_SCHEMES.some(x => x.key === key)) return;
              set.themeColor = key;
              LL.applyTheme();
              LL.save();
              content.querySelectorAll('.scheme-opt').forEach(x => x.classList.toggle('active', x === btn));
            };
          });
          const brRange = content.querySelector('#bubbleRadiusRange');
          if (brRange){
            brRange.addEventListener('input', () => {
              const r = Math.round(Number(brRange.value) || 0);
              set.bubbleRadius = r;
              const lab = content.querySelector('#bubbleRadiusVal');
              if (lab) lab.textContent = r + 'px';
              content.querySelectorAll('#bubbleDemo .bd').forEach(el => { el.style.borderRadius = r + 'px'; });
              LL.applyBubbleShape();
              LL.save();
            });
          }
          content.querySelectorAll('[data-bp]').forEach(btn => {
            btn.onclick = () => {
              const k = btn.dataset.bp;
              const p = BUBBLE_PRESETS[k];
              if (!p) return;
              set.customBubbleCss = p.css;
              set.bubbleRadius = p.radius;
              LL.save(); LL.applyFonts(); LL.applyBubbleShape();
              content.querySelectorAll('[data-bp]').forEach(x => x.classList.toggle('active', x.dataset.bp === k));
              const br = content.querySelector('#bubbleRadiusRange');
              if (br){ br.value = String(p.radius); }
              const brLab = content.querySelector('#bubbleRadiusVal');
              if (brLab){ brLab.textContent = p.radius + 'px'; }
              content.querySelectorAll('#bubbleDemo .bd').forEach(el => { el.style.borderRadius = p.radius + 'px'; });
              LL.toast('已切换为' + p.name + '气泡', 'good');
            };
          });

          content.querySelector('#clearFont').onclick = () => {
            set.customUiCss = '';
            LL.applyFonts(); LL.save(); paint();
            LL.toast('已清除自定义字体', 'good');
          };
          content.querySelector('#clearBubble').onclick = () => {
            set.customBubbleCss = '';
            LL.applyFonts(); LL.save(); paint();
            LL.toast('已清除自定义气泡', 'good');
          };

          content.querySelector('#pickStatus').onclick = async () => {
            const img = await LL.pickImage({max: 1600, quality:.86, aspect: 9/16});
            if (!img) return;
            set.statusImage = img;
            LL.save(); LL.applyDecor(); paint();
            LL.toast('状态栏已更新', 'good');
          };
          content.querySelector('#clearStatus').onclick = () => {
            set.statusImage = '';
            LL.save(); LL.applyDecor(); paint();
            LL.toast('已还原', 'good');
          };
          const pickTogetherBg = async (which) => {
            const img = await LL.pickImage({max: 1600, quality: .86, aspect: 9/16});
            if (!img) return;
            set[which] = img;
            LL.save();
            if (LL.together) LL.together.refresh();
            paint();
            LL.toast('壁纸已更新', 'good');
          };
          const clearTogetherBg = (which) => {
            set[which] = '';
            LL.save();
            if (LL.together) LL.together.refresh();
            paint();
            LL.toast('已清除', 'good');
          };
          content.querySelector('#pickSleepBg').onclick = () => pickTogetherBg('sleepWallpaper');
          content.querySelector('#clearSleepBg').onclick = () => clearTogetherBg('sleepWallpaper');
          content.querySelector('#pickStudyBg').onclick = () => pickTogetherBg('studyWallpaper');
          content.querySelector('#clearStudyBg').onclick = () => clearTogetherBg('studyWallpaper');
          content.querySelector('#pickMusicBg').onclick = () => pickTogetherBg('musicBg');
          content.querySelector('#clearMusicBg').onclick = () => clearTogetherBg('musicBg');
          const pickCallBg = async (which) => {
            const img = await LL.pickImage({max: 1600, quality:.86, aspect: 9/16});
            if (!img) return;
            set[which] = img;
            LL.save(); if (LL.chat && LL.chat.applyCallBgs) LL.chat.applyCallBgs(); paint();
            LL.toast('已更新', 'good');
          };
          content.querySelector('#pickCallVoiceBg').onclick = async () => pickCallBg('callVoiceBg');
          content.querySelector('#clearCallVoiceBg').onclick = () => {
            set.callVoiceBg = '';
            LL.save(); if (LL.chat && LL.chat.applyCallBgs) LL.chat.applyCallBgs(); paint();
            LL.toast('已清除', 'good');
          };

          /* call ringtone */
          content.querySelector('#pickRingtone').onclick = () => {
            const input = document.createElement('input');
            input.type = 'file'; input.accept = 'audio/*';
            input.onchange = async () => {
              const f = input.files && input.files[0];
              if (!f) return;
              if (f.size > 3 * 1024 * 1024){ LL.toast('音频文件过大', 'warn'); return; }
              try {
                const data = await LL.fileToDataURL(f);
                set.callRingtone = data;
                set.callRingtoneName = f.name.replace(/\.[^.]+$/, '');
                LL.save(); paint();
                LL.toast('铃声已更新', 'good');
              } catch(e){ LL.toast('上传失败', 'bad'); }
            };
            input.click();
          };
          content.querySelector('#testRingtone').onclick = () => {
            if (!set.callRingtone){ LL.toast('还没有设置铃声', 'warn'); return; }
            try {
              const a = new Audio(set.callRingtone);
              a.volume = .9;
              const p = a.play();
              if (p && p.catch) p.catch(() => LL.toast('浏览器阻止了播放', 'warn'));
            } catch(e){ LL.toast('播放失败', 'bad'); }
          };
          content.querySelector('#clearRingtone').onclick = () => {
            set.callRingtone = '';
            set.callRingtoneName = '';
            LL.save(); paint();
            LL.toast('已清除', 'good');
          };
          content.querySelectorAll('[data-upload]').forEach(btn => {
            btn.onclick = async () => {
              const key = btn.dataset.upload;
              const def = BEAUTY_APPS.find(a => a.key === key) || {key, name:'', cls:'g-slate'};
              const img = await LL.pickImage({max: 420, quality:.86, square:true});
              if (!img) return;
              previewIcon(def, img, (use) => {
                if (!use) return;
                set.appIcons[key] = img;
                LL.save(); if (LL.hub) LL.hub.render(); paint();
                LL.toast('图标已更换', 'good');
              });
            };
          });
          content.querySelectorAll('[data-clear]').forEach(btn => {
            btn.onclick = () => {
              delete set.appIcons[btn.dataset.clear];
              LL.save(); if (LL.hub) LL.hub.render(); paint();
              LL.toast('已还原', 'good');
            };
          });
          content.querySelector('#beautyReset').onclick = async () => {
            const ok = await LL.confirm({title:'还原所有图标', text:'所有自定义图标都会恢复为默认。', ok:'还原', danger:true});
            if (!ok) return;
            set.appIcons = {};
            LL.save(); if (LL.hub) LL.hub.render(); paint();
            LL.toast('已全部还原', 'good');
          };
        }
        paint();
      }
    });
  }

  /* =====================================================================
     DATA
     ===================================================================== */
  function openData(){
    LL.openApp({
      title:'数据与备份', kicker:'DATA',
      render(content){
        const raw = JSON.stringify(st());
        const bytes = new Blob([raw]).size;
        const msgCount = st().chat.messages.length;
        const cardCount = st().cards.length;
        const mailCount = st().mailbox && st().mailbox.letters ? st().mailbox.letters.length : 0;
        const pct = Math.min(100, bytes / (5 * 1024 * 1024) * 100);

        content.innerHTML = `<div style="padding-top:4px">
          <div class="about-card">
            <div class="about-mark">${LL.icon('heart')}</div>
            <h3>Love-Link</h3>
            <p>与你的每一次连接</p>
          </div>

          <div class="data-card">
            <h3>${LL.icon('database')}本地存储</h3>
            <div class="storage-bar"><i style="width:${Math.max(2, pct)}%"></i></div>
            <div class="storage-info"><span>${LL.fmtBytes(bytes)}</span><span>${msgCount} 消息 · ${cardCount} 字卡 · ${mailCount} 信件</span></div>
          </div>

          <div class="data-card">
            <h3>${LL.icon('download')}全量备份</h3>
            <p>包括聊天、信箱、一起睡觉、一起学习、一起听歌、相册、字卡、表情、拍一拍、状态、问卷、形象与全部设置。</p>
            <div class="data-actions">
              <button class="btn primary" id="exportAll">${LL.icon('download')}导出</button>
              <button class="btn" id="importAll">${LL.icon('upload')}导入</button>
            </div>
          </div>

          <div class="data-card">
            <h3>${LL.icon('cards')}字卡库</h3>
            <p>以 TXT 格式单独备份字卡，分组会一起保存。</p>
            <div class="data-actions">
              <button class="btn" id="exportCards">${LL.icon('download')}导出</button>
              <button class="btn" id="importCards">${LL.icon('upload')}导入</button>
            </div>
          </div>

          <div class="data-card danger-card">
            <h3>${LL.icon('trash')}重置所有数据</h3>
            <p>清空全部内容，回到最初的样子。</p>
            <button class="btn danger block" id="resetAll">重置所有数据</button>
          </div>
        </div>`;

        content.querySelector('#exportAll').onclick = () => {
          LL.download(`love-link-backup-${LL.todayKey()}.json`, JSON.stringify(st(), null, 2));
          LL.toast('已导出', 'good');
        };
        content.querySelector('#importAll').onclick = () => {
          const input = document.createElement('input');
          input.type = 'file'; input.accept = '.json,application/json';
          input.onchange = async () => {
            const f = input.files && input.files[0];
            if (!f) return;
            try {
              const txt = await LL.readFile(f);
              const data = JSON.parse(txt);
              if (!data || typeof data !== 'object' || !data.settings || !data.chat) throw new Error('bad');
              const ok = await LL.confirm({title:'导入备份', text:'当前数据会被覆盖，确定继续吗？', ok:'导入', danger:true});
              if (!ok) return;
              await LL.replaceState(data);
              LL.toast('导入成功', 'good');
              setTimeout(() => location.reload(), 500);
            } catch(e){ LL.toast('文件无法读取', 'bad'); }
          };
          input.click();
        };
        content.querySelector('#exportCards').onclick = () => LL.cards.exportTxt();
        content.querySelector('#importCards').onclick = () => LL.cards.importTxt();
        content.querySelector('#resetAll').onclick = async () => {
          const ok = await LL.confirm({title:'重置所有数据', text:'聊天、字卡、设置与所有记录都会消失。', ok:'重置', danger:true});
          if (!ok) return;
          const twice = await LL.confirm({title:'再次确认', text:'这一步无法撤销。', ok:'全部清空', danger:true});
          if (!twice) return;
          await LL.wipeAll();
          location.reload();
        };
      }
    });
  }

  LL.apps = { openSettings, openQuestionnaire, openData, openBeautify };
})();
