(() => {
  const install = document.getElementById('pawper-install-app');
  let pendingPrompt;
  if (install) {
    const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      pendingPrompt = event;
      if (!standalone()) install.hidden = false;
    });
    install.addEventListener('click', async () => {
      if (!pendingPrompt) return;
      const event = pendingPrompt;
      pendingPrompt = null;
      install.hidden = true;
      try { await event.prompt(); await event.userChoice; } catch (_) { /* native install may be dismissed */ }
    });
    window.addEventListener('appinstalled', () => { pendingPrompt = null; install.hidden = true; });
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', {scope:'/'}).catch(() => {
        // Normal online PDF functionality remains available if installation is unsupported.
      });
    });
  }
})();
