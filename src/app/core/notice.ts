// Avviso passato con router.navigate(..., { state: { notice } }): lo si legge una volta sola, così non ricompare ricaricando.
export function takeNotice(): string | null {
  const { notice, ...state } = (history.state ?? {}) as { notice?: string };
  if (!notice) {
    return null;
  }
  history.replaceState(state, '');
  return notice;
}
