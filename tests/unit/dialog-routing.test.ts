import { describe, expect, it, vi } from 'vitest';
import { routeDialog } from '../../src/app/dialog-routing';

describe('dialog routing', () => {
  const render = vi.fn(() => 'dialog content');
  const handlers = {
    'hub-settings': render,
    'amo-notifications': render,
    'trainer-notifications': render,
  };

  it('passes the current dialog to a handler visible to both roles', () => {
    const dialog = { kind: 'hub-settings' };
    expect(routeDialog('formateur', dialog, handlers)).toBe('dialog content');
    expect(render).toHaveBeenLastCalledWith(dialog);
  });

  it('keeps inbox renderers scoped to their respective spaces', () => {
    render.mockClear();
    expect(routeDialog('amo', { kind: 'trainer-notifications' }, handlers)).toBe('');
    expect(routeDialog('formateur', { kind: 'amo-notifications' }, handlers)).toBe('');
    expect(render).not.toHaveBeenCalled();
  });

  it('ignores unknown dialogs and prototype properties', () => {
    expect(routeDialog('amo', { kind: 'constructor' }, handlers)).toBe('');
  });
});
