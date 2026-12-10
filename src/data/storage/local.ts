export function repairDemoEncoding(value: unknown): unknown{
  if(typeof value==='string'){
    for(const [broken,correct] of [["ðŸ¼", "🏼"], ["ðŸ‘‹", "👋"], ["ðŸ”¥", "🔥"], ["â€“", "–"], ["â€”", "—"], ["â€™", "’"], ["â€¢", "•"], ["â€¦", "…"], ["â€¹", "‹"], ["â€º", "›"], ["â‚¬", "€"], ["â†", "←"], ["â†’", "→"], ["â†—", "↗"], ["â†º", "↺"], ["â‰ ", "≠"], ["â“˜", "ⓘ"], ["âš¡", "⚡"], ["âœ¦", "✦"], ["ï¸", "️"], ["ï¼‹", "＋"], ["Â«", "«"], ["Â·", "·"], ["Â»", "»"], ["Ã€", "À"], ["Ã‰", "É"], ["Ã—", "×"], ["Ã ", "à"], ["Ã§", "ç"], ["Ã¨", "è"], ["Ã©", "é"], ["Ãª", "ê"], ["Ã®", "î"], ["Ã´", "ô"]])value=(value as string).split(broken).join(correct);
    return value;
  }
  if(Array.isArray(value))return value.map(repairDemoEncoding);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,repairDemoEncoding(item)]));
  return value;
}


export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

type StorageLike = Pick<Storage,'getItem'|'setItem'>;

/** Preserve V1 storage envelope and accept the same saved data as the legacy Hub. */
export function loadData<T extends {sessions: unknown[]}>(storage: StorageLike, key: string, initialData: T): T {
  try {
    const raw = JSON.parse(storage.getItem(key) ?? 'null');
    if(raw && raw.version===1 && raw.data && Array.isArray(raw.data.sessions)) return repairDemoEncoding(raw.data) as T;
  } catch { /* legacy fallback */ }
  return clone(initialData);
}
export function saveData(storage: StorageLike, key: string, data: unknown): void {
  try { storage.setItem(key,JSON.stringify({version:1,data})); } catch { /* legacy quota/unavailable fallback */ }
}

/** Strict write used where the UI must report a failed save (quota, private mode). */
export function persistStrict(storage: Pick<Storage,'setItem'>, key: string, data: unknown): void {
  storage.setItem(key,JSON.stringify({version:1,data}));
}
