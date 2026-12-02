export function createExtension<A extends unknown[],R>() {
 let implementation: ((base:(...args:A)=>R,...args:A)=>R)|undefined;
 return {
  register(fn:(base:(...args:A)=>R,...args:A)=>R):void {if(implementation)throw new Error('Extension already registered');implementation=fn;},
  run(base:(...args:A)=>R,...args:A):R {return implementation?implementation(base,...args):base(...args);}
 };
}
type Entry={date:string;start:string;end:string};
type ConflictOptions=Record<string,unknown>;
type Tab=readonly [string,string,string];
export const calendarConflict=createExtension<[Entry,number|null,ConflictOptions],string>();
export const staffingAvailable=createExtension<[unknown,unknown],boolean>();
export const trainerCalendar=createExtension<[],string>();
export const monthlyReport=createExtension<[],unknown>();
export const monthlyTableRows=createExtension<[unknown],unknown[][]>();
export const mobileTabItems=createExtension<[boolean],readonly Tab[]>();
export const mobileIsActive=createExtension<[string,boolean],boolean>();
export const mobileMoreSheet=createExtension<[],string>();
