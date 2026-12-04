const controls = 'button:not(:disabled), a[href], input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';
const overlay = '.modal[aria-modal=true], .mobile-more-sheet[aria-modal=true]';

function visibleControls(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(controls)).filter(node => node.getClientRects().length > 0);
}

type FocusKey = { id: string; action: string | null; label: string | null };
let opener: FocusKey | undefined;

export function beforeDialogRender(root: HTMLElement): boolean {
  const hadDialog = Boolean(root.querySelector(overlay));
  const active = root.ownerDocument.activeElement;
  if (!hadDialog && active instanceof HTMLElement && root.contains(active)) {
    opener = { id: active.id, action: active.getAttribute('onclick'), label: active.getAttribute('aria-label') };
  }
  return hadDialog;
}

function bindDialogGrip(dialog: HTMLElement): void {
  const grip = dialog.querySelector<HTMLElement>('.dialog-grip');
  if (!grip) return;
  let start: { pointerId: number; y: number } | undefined;

  grip.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = { pointerId: event.pointerId, y: event.clientY };
    grip.setPointerCapture(event.pointerId);
  });
  grip.addEventListener('pointermove', event => {
    if (start?.pointerId !== event.pointerId) return;
    dialog.style.setProperty('--dialog-drag', `${Math.max(0, event.clientY - start.y)}px`);
  });
  grip.addEventListener('pointerup', event => {
    if (start?.pointerId !== event.pointerId) return;
    if (event.clientY - start.y >= 72) dialog.querySelector<HTMLButtonElement>('.modal-close')?.click();
    start = undefined;
    dialog.style.removeProperty('--dialog-drag');
  });
  grip.addEventListener('lostpointercapture', () => {
    start = undefined;
    dialog.style.removeProperty('--dialog-drag');
  });
}

export function afterDialogRender(root: HTMLElement, hadDialog: boolean): void {
  const dialog = root.querySelector<HTMLElement>(overlay);
  if (!dialog) {
    if (!hadDialog || !opener) return;
    const { id, action, label } = opener;
    opener = undefined;
    const trigger = visibleControls(root).find(node => id ? node.id === id :
      action !== null ? node.getAttribute('onclick') === action :
        label !== null && node.getAttribute('aria-label') === label);
    if (trigger) trigger.focus({ preventScroll: true });
    else root.querySelector<HTMLElement>('#main-content')?.focus({ preventScroll: true });
    return;
  }
  dialog.tabIndex = -1;
  bindDialogGrip(dialog);
  if (!dialog.contains(root.ownerDocument.activeElement)) {
    (visibleControls(dialog)[0] ?? dialog).focus({ preventScroll: true });
  }
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const items = visibleControls(dialog);
    const target = event.shiftKey ? items.at(-1) : items[0];
    const boundary = event.shiftKey ? items[0] : items.at(-1);
    if (items.includes(root.ownerDocument.activeElement as HTMLElement) && root.ownerDocument.activeElement !== boundary) return;
    event.preventDefault();
    (target ?? dialog).focus();
  });
}
