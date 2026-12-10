import { renderDirectoryList } from '../components/directory-list';
import { renderProfileLinks } from '../components/profile-links';
import { afterDialogRender, beforeDialogRender } from '../components/dialog-focus';
import * as deadlines from '../domain/deadlines';
import * as deliverableWorkflow from '../domain/deliverable-workflow';
import { scopingNoteReminders, scopingTiming } from '../domain/scoping';
import * as proposals from '../domain/proposals';
import { routeDialog, staffDecisionKinds } from '../app/dialog-routing';
import * as internalReviews from '../domain/internal-reviews';
import { createThemeSettings } from '../features/settings/theme';
import {
  renderFilterControls,
  renderPreservingSearchSelection,
} from '../features/search/filter-controls';
import { buildPlanningTimeline } from '../features/planning/timeline';
import { moveCalendarDate } from '../features/agenda/calendar-navigation';
import { renderDialog, setDialog } from '../components/dialog-state';
import * as components from '../components/primitives';
import * as icons from '../components/icons';
import * as navigationComponents from '../components/navigation';
import * as shell from '../components/shell';
import { escapeHtml } from '../utils/html';
import * as queries from '../data/repositories/queries';
import * as providers from '../data/providers/demo';
import * as integrity from '../domain/integrity';
import * as core from '../core/state';
import * as rendering from '../core/render';
import * as extensions from '../core/extensions';
import * as events from '../core/events';
import * as router from '../core/router';
import * as navigation from '../core/navigation';
import * as migrations from '../data/demo/migrations';
import * as demo from '../data/demo/fixtures';
import * as storage from '../data/storage/local';
import * as dates from '../domain/dates';
import * as ratings from '../domain/ratings';
import * as kpi from '../domain/kpi';
import * as trainerMetrics from '../domain/trainer-metrics';
import * as sessions from '../domain/sessions';
import * as staffing from '../domain/staffing';
import * as documents from '../domain/documents';
import { applyRealWording, rewriteRealWording } from '../core/real-wording';
import type { buildLegacyDataset } from '../data/real/legacy-dataset';
import type { RealSnapshot } from '../data/real/snapshot';

export interface RealRuntime {
  mode: 'real';
  identity: { role: 'amo' } | { role: 'formateur'; trainerId: number };
  dataset: ReturnType<typeof buildLegacyDataset>;
  sources: RealSnapshot['sources'];
  generatedAt: string;
  signOut: () => Promise<void>;
}

/** Real mode keeps business data in memory only: nothing real is written to browser storage. */
const memoryStorage = Object.freeze({
  ...storage,
  loadData: <T>(_store: unknown, _key: string, initial: T): T => storage.clone(initial),
  // Real data is never written to the browser; tell the page an action was not persisted.
  saveData: (): void => { globalThis.dispatchEvent?.(new Event('hub-unsaved')); },
  persistStrict: (): void => { throw new Error('Real data is not stored in the browser.'); },
});

/** Publish the TypeScript APIs still consumed by classic scripts and inline actions. */
export function installClassicBridge(target: Window, runtime?: RealRuntime): void {
  if (runtime) navigation.lockIdentity(runtime.identity);
  const namespaces = {
    HubDemoData: runtime ? Object.freeze(runtime.dataset) : demo,
    HubStorage: runtime ? memoryStorage : storage,
    HubRuntime: Object.freeze(runtime
      ? { mode: 'real' as const, identity: Object.freeze({ ...runtime.identity }), sources: runtime.sources, generatedAt: runtime.generatedAt, signOut: runtime.signOut }
      : { mode: 'demo' as const }),
    HubQueries: queries,
    HubCore: Object.freeze({
      ...core,
      ...router,
      ...navigation,
      ...events,
      moveCalendarDate,
      buildPlanningTimeline,
      routeDialog,
      staffDecisionKinds,
      createThemeSettings,
      renderPreservingSearchSelection,
      applyRealWording,
      rewriteRealWording,
    }),
    HubMigrations: migrations,
    HubComponents: Object.freeze({
      ...components,
      renderProfileLinks,
      renderDirectoryList,
      ...icons,
      ...navigationComponents,
      ...shell,
      escapeHtml,
      renderDialog,
      beforeDialogRender,
      afterDialogRender,
      setDialog,
      renderFilterControls,
    }),
    HubRender: rendering,
    HubExtensions: extensions,
    HubData: Object.freeze({ ...providers, ...integrity }),
    HubDomain: Object.freeze({
      ...dates,
      ...ratings,
      ...sessions,
      ...documents,
      ...deadlines,
      ...deliverableWorkflow,
      ...staffing,
      ...proposals,
      scopingTiming,
      scopingNoteReminders,
      ...kpi,
      ...trainerMetrics,
      ...internalReviews,
    }),
  };
  for (const [name, value] of Object.entries(namespaces)) {
    Object.defineProperty(target, name, { value, configurable: false, writable: false });
  }
}
