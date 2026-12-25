(() => {
  const install = document.getElementById('pawper-install-app');
  const popup = document.getElementById('pawper-install-popup');
  const popupInstall = document.getElementById('pawper-popup-install');
  const dismiss = document.getElementById('pawper-popup-dismiss');
  const close = document.getElementById('pawper-popup-close');
  let pendingPrompt, engaged = false, timer;
  const KEY = 'pawper-install-dismissed-until';
  const SESSION = 'pawper-install-seen';
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function store(storage,key,value) { try { window[storage].setItem(key,value); } catch (_) {} }
  function read(storage,key) { try { return window[storage].getItem(key); } catch (_) { return null; } }
  function hidePopup() { clearTimeout(timer); if (popup) popup.hidden = true; }
  function postpone() {
    hidePopup();
    // A local preference only; no analytics or identity.
    store('localStorage',KEY,String(Date.now()+7*24*60*60*1000));
  }
  function shouldShow() {
    return popup && pendingPrompt && !standalone() && !engaged && window.scrollY < 120 &&
      !document.querySelector('dialog[open]') && document.visibilityState==='visible' &&
      Number(read('localStorage',KEY)||0)<Date.now() && !read('sessionStorage',SESSION);
  }
  async function promptInstall() {
    if (!pendingPrompt) return;
    const event = pendingPrompt;
    pendingPrompt = null;
    if (install) install.hidden = true;
    hidePopup();
    try {
      await event.prompt();
      const result = await event.userChoice;
      if (result.outcome !== 'accepted') postpone();
    } catch (_) { postpone(); }
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pendingPrompt = event;
    if (standalone()) return;
    if (install) install.hidden = false;
    if (shouldShow()) {
      clearTimeout(timer);
      timer=setTimeout(()=>{
        if (!shouldShow()) return;
        popup.hidden=false;
        store('sessionStorage',SESSION,'1');
      },1200);
    }
  });
  install?.addEventListener('click',promptInstall);
  popupInstall?.addEventListener('click',promptInstall);
  dismiss?.addEventListener('click',postpone);
  close?.addEventListener('click',postpone);
  document.addEventListener('keydown',event => {
    if (event.key==='Escape' && popup && !popup.hidden) postpone();
  });
  window.addEventListener('scroll',()=>{if(window.scrollY>=120)hidePopup();}, {passive:true});
  document.addEventListener('pointerdown',event => {
    if (event.target.closest('[data-mode],#pick-label,#pick,#demo,#camera-label,#pad,#preview-page')) {
      engaged=true;hidePopup();
    }
  },true);
  document.addEventListener('change',event => {
    if (event.target.matches('input[type=file]')) {engaged=true;hidePopup();}
  },true);
  window.addEventListener('appinstalled',()=>{pendingPrompt=null;hidePopup();if(install) install.hidden=true;});
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', {scope:'/'}).catch(() => {
        // Normal online PDF functionality remains available if installation is unsupported.
      });
    });
  }
})();
