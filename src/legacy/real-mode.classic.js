/**
 * Real-data mode only. 1) Demo wording is rewritten everywhere it appears, including dialogs and toasts.
 * 2) A user action that only changed in-memory data (not yet backed by a server command) is announced,
 *    so nobody believes it was saved. Background timers never trigger the notice.
 */
(function () {
  if (window.HubRuntime.mode !== 'real') return;
  // Watch the whole body: the app root can be replaced after sign-in, and dialogs and toasts live outside it.
  let scheduled = false;
  const rewrite = () => { scheduled = false; window.HubCore.rewriteRealWording(document.body); };
  new MutationObserver(() => { if (!scheduled) { scheduled = true; requestAnimationFrame(rewrite); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  rewrite();

  let lastInteraction = 0, lastNotice = 0;
  for (const type of ['click', 'submit', 'change', 'keydown']) {
    document.addEventListener(type, () => { lastInteraction = Date.now(); }, true);
  }
  window.addEventListener('hub-unsaved', () => {
    const now = Date.now();
    if (now - lastInteraction > 1500 || now - lastNotice < 8000) return;
    lastNotice = now;
    setTimeout(() => flash('Non enregistré : cette action n’est pas encore reliée au serveur pendant la bêta. Elle sera perdue au rechargement.'), 50);
  });
})();
