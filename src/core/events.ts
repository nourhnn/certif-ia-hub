/** Lifecycle listeners independent of the legacy global state. */
export function bindNavigationEvents(target:Window,doc:Document,actions:{onRoute:()=>void;onEscape:()=>void}):()=>void {
  const keydown=(event:KeyboardEvent)=>{if(event.key==='Escape')actions.onEscape();};
  target.addEventListener('hashchange',actions.onRoute);
  doc.addEventListener('keydown',keydown);
  return ()=>{target.removeEventListener('hashchange',actions.onRoute);doc.removeEventListener('keydown',keydown);};
}
