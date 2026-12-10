/** True once the real-data runtime is installed. Demo wording must never appear on real data. */
export function isRealMode(): boolean {
  return (globalThis as { HubRuntime?: { mode?: string } }).HubRuntime?.mode === 'real';
}
