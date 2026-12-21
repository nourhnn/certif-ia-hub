/**
 * Real-data mode only: deliverable actions become server commands. Files go to the private bucket
 * through one-time signed URLs; decisions, shares and reopenings are checked on the server.
 * After a command the page reloads from the server snapshot, so what is shown is what was saved.
 */
(function () {
  if (window.HubRuntime.mode !== 'real') return;
  const token = () => { try { return JSON.parse(localStorage.getItem('certifia-hub-auth') || 'null')?.accessToken || ''; } catch { return ''; } };
  async function command(body) {
    const response = await fetch('/api/beta/deliverables', { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || 'Action impossible.');
    return data;
  }
  function reloadWith(message) {
    try { sessionStorage.setItem('hub-flash', message); } catch { /* the reload still shows the saved state */ }
    location.reload();
  }
  try {
    const pending = sessionStorage.getItem('hub-flash');
    if (pending) { sessionStorage.removeItem('hub-flash'); setTimeout(() => flash(pending), 400); }
  } catch { /* no pending message */ }

  window.allowedDepositFormats = () => ['file'];

  window.simulateUpload = async function (id, internal = false) {
    const deliverable = db.deliverables.find(item => item.id === id);
    if (!deliverable || !/^D-/.test(id)) return flash('Dépôt non disponible pour ce document.');
    if (internal) return flash('Le dépôt par l’AMO passe encore par Drive pendant la bêta.');
    const file = state.uploadFile || $('upload-file')?.files?.[0];
    if (!file) return flash('Choisissez un fichier.');
    const button = $('upload-submit');
    if (button?.disabled) return;
    if (button) button.disabled = true;
    try {
      const { path, uploadUrl } = await command({ action: 'request-upload', deliverableId: id, filename: file.name, mimeType: file.type, size: file.size });
      const upload = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: file });
      if (!upload.ok) throw new Error('L’envoi du fichier a échoué. Réessayez.');
      await command({ action: 'confirm-upload', deliverableId: id, path, filename: file.name, mimeType: file.type, note: $('upload-note')?.value.trim() || '' });
      state.uploadFile = null;
      reloadWith('Livrable envoyé : il est en vérification par l’AMO.');
    } catch (error) {
      if (button) button.disabled = false;
      flash(error.message);
    }
  };

  window.reviewDoc = async function (id, status) {
    if (state.role !== 'amo' || !/^D-/.test(id)) return flash('Aucune version à vérifier.');
    try {
      await command({ action: 'decide', deliverableId: id, decision: status, comment: $('review-comment')?.value.trim() || '' });
      reloadWith(status === 'Validé' ? 'Livrable validé.' : 'Livrable refusé : le formateur peut déposer une nouvelle version.');
    } catch (error) { flash(error.message); }
  };

  window.reopenDeliverable = async function (id) {
    if (state.role !== 'amo' || !/^D-/.test(id) || !confirm('Autoriser une nouvelle version de ce livrable ?')) return;
    try { await command({ action: 'reopen', deliverableId: id }); reloadWith('Nouvelle version autorisée.'); } catch (error) { flash(error.message); }
  };

  window.downloadDocumentVersion = async function (id, number) {
    const version = db.deliverables.find(item => item.id === id)?.versions.find(item => item.number === number);
    const key = version?.fileKey || '';
    if (key.startsWith('drive:')) return hubDownloadDocument(key.slice(6));
    if (!key.startsWith('remote:')) return flash('Fichier indisponible.');
    const response = await fetch('/api/beta/deliverables?version=' + encodeURIComponent(key.slice(7)), { headers: { Authorization: 'Bearer ' + token() }, cache: 'no-store' });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.url) return flash(data?.error || 'Téléchargement impossible.');
    const link = document.createElement('a');
    link.href = data.url;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
  };

  window.hubShareDocument = async function (id, visible) {
    if (state.role !== 'amo') return;
    try { await command({ action: 'share-document', documentId: id, visible }); reloadWith(visible ? 'Document partagé avec le formateur affecté.' : 'Partage retiré.'); } catch (error) { flash(error.message); }
  };
})();
