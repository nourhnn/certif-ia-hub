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

/** Publish the TypeScript APIs still consumed by classic scripts and inline actions. */
export function installClassicBridge(target: Window): void {
  const namespaces = {
    HubDemoData: demo,
    HubStorage: storage,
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
