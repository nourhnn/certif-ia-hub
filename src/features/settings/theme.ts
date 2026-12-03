export type ThemePreference = 'light' | 'dark' | 'auto';

const themeKey = 'certifia-hub-theme';

function isTheme(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'auto';
}

export function createThemeSettings(doc: Document, system: MediaQueryList, getAppearanceColor: () => string) {
  const root = doc.documentElement;

  function current(): ThemePreference {
    const value = root.dataset.hubTheme;
    return isTheme(value) ? value : 'auto';
  }

  function apply(preference: ThemePreference): void {
    const dark = preference === 'dark' || (preference === 'auto' && system.matches);
    root.dataset.hubTheme = preference;
    root.dataset.hubTone = dark ? 'dark' : 'light';
    doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#20182d' : getAppearanceColor());
  }

  function initialize(getStorage: () => Storage): void {
    let saved: string | null = null;
    try {
      saved = getStorage().getItem(themeKey);
    } catch {
      // Storage can be disabled by the browser.
    }
    apply(isTheme(saved) ? saved : 'auto');
    system.addEventListener('change', () => {
      if (current() === 'auto') apply('auto');
    });
  }

  function choose(value: unknown, getStorage: () => Storage): void {
    if (!isTheme(value)) return;
    apply(value);
    try {
      getStorage().setItem(themeKey, value);
    } catch {
      // The preference remains active for the current page.
    }
  }

  return { current, apply, initialize, choose };
}
