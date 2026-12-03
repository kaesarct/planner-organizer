const MESSAGES: Record<string, string | null> = {
  'auth/popup-closed-by-user': null,
  'auth/cancelled-popup-request': null,
  'auth/popup-blocked': 'Il browser ha bloccato la finestra di accesso: consenti i popup per questo sito e riprova.',
  'auth/quota-exceeded': 'Oggi è stato raggiunto il limite di email di accesso: riprova domani oppure accedi con Google.',
  'auth/invalid-email': "L'indirizzo email non è valido oppure non corrisponde a quello a cui è stato inviato il link.",
  'auth/invalid-action-code': 'Il link è scaduto o è già stato usato: richiedine uno nuovo.',
  'auth/expired-action-code': 'Il link è scaduto: richiedine uno nuovo.',
  'auth/network-request-failed': 'Connessione assente: controlla la rete e riprova.',
  'auth/too-many-requests': 'Troppi tentativi: attendi qualche minuto e riprova.',
};

// null = nessun messaggio (es. l'utente ha chiuso la finestra di Google).
export function authErrorMessage(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && code in MESSAGES) {
    return MESSAGES[code];
  }
  return 'Accesso non riuscito: riprova.';
}
