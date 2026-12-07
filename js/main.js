/* Love-Link · boot */
(function(){
  'use strict';
  const LL = window.LL;
  const $ = LL.$;

  LL.currentTab = 'chat';

  function switchTab(tab){
    if (!tab) return;
    if (LL.chat && LL.chat.closePanels) LL.chat.closePanels();
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.toggle('active', s.dataset.screen === tab);
    });
    document.querySelectorAll('.tab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    LL.currentTab = tab;
    if (tab === 'chat'){
      LL.chat.render();
      setTimeout(() => LL.chat.scrollBottom(false), 60);
    } else if (tab === 'cards'){
      LL.cards.render();
    } else if (tab === 'profile'){
      LL.profile.render();
    } else if (tab === 'hub'){
      LL.hub.render();
    }
  }
  LL.switchTab = switchTab;

  function hideSplash(){
    const sp = $('#splash');
    if (!sp || sp.classList.contains('gone')) return;
    sp.classList.add('gone');
    setTimeout(() => { if (sp.parentNode) sp.remove(); }, 800);
  }

  async function boot(){
    const startedAt = performance.now();
    try {
      await LL.init();
    } catch(e){
      console.error('init failed', e);
    }

    /* service worker powers background system notifications */
    if (LL.registerSW) LL.registerSW();
    if ('serviceWorker' in navigator){
      navigator.serviceWorker.addEventListener('message', (e) => {
        if (e.data && e.data.type === 'll-open-chat'){
          switchTab('chat');
          if (LL.chat && LL.chat.scrollBottom) LL.chat.scrollBottom(true);
        }
      });
    }

    /* random opponent status */
    if (LL.state && LL.state.statuses && LL.state.statuses.length){
      LL.state.them.status = LL.pick(LL.state.statuses);
      LL.save();
    }

    try {
      LL.chat.start();
      LL.cards.start();
      LL.profile.start();
      LL.mail.start();
      LL.together.start();
      LL.music.start();
      LL.album.start();
      LL.hub.start();
    } catch(e){ console.error(e); }

    document.querySelectorAll('.tab').forEach(b => {
      b.addEventListener('click', () => switchTab(b.dataset.tab));
    });

    const splash = $('#splash');
    if (splash) splash.addEventListener('pointerdown', hideSplash, {once:true});

    switchTab('chat');
    LL.applySettings();

    const remain = Math.max(0, 2800 - (performance.now() - startedAt));
    setTimeout(hideSplash, remain);
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
