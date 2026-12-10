/** Initial UI state, separate from persisted business data. */
import type { DialogHost } from '../components/dialog-state';
import type { CalendarView } from '../features/agenda/calendar-navigation';
import { parisToday } from '../domain/dates';

export const MAX_PLANNING_TRAINERS = 5;

export function createUiState(trainerIds: readonly number[]) {
  return {contactAgenda:true,slotsExpanded:false,page:'home',role:'amo',trainerId:1,search:'',filter:'all',trainerView:'cards',staffTab:'todo',missionTab:'proposals',selectedSession:102,selectedFormation:'F1',selectedTrainer:1,candidate:null,modal:null as DialogHost['modal'],uploadFile:null as DialogHost['uploadFile'],calendarView:'week' as CalendarView,calendarDate:'2026-11-12',trainerCalendarView:'week' as CalendarView,profileEdit:false,menuOpen:false,toast:'',trainerDetailTab:'overview',clientView:'cards',selectedClient:'C1',selectedDocGroup:null,planningFiltersOpen:false,selectedAgendaIds:trainerIds.slice(0,MAX_PLANNING_TRAINERS),agendaShow:'both',dashboardFilter:'all',monthlyMonth:parisToday().slice(0,7),monthlyTab:'clients',monthlyDetail:null as string|null,monthlyWeek:null as string|null,reportTab:'monthly',staffExplain:null,reminderFilter:'all',trainerDocsFilter:'all',docSort:'calendar',docCategoryFilter:'all'};
}
