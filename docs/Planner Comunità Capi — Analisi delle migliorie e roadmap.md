# Planner Comunità Capi — Analisi delle migliorie e roadmap

Dec 2, 2026 · @Claudio Faro · aggiornato dopo la definizione della prima versione

La Co.Ca. oggi usa WhatsApp e un Google Calendar condiviso. Manca **un posto unico dove trovare i resoconti delle riunioni e sapere chi deve fare cosa**. La prima versione del Planner fa solo questo, a **0 €** e senza server: Firebase (piano gratuito Spark), accesso con Google e avvisi condivisi su WhatsApp.

Le decisioni chiave:

1. **Poche funzioni, quelle che servono:** resoconti, incarichi, link al calendario. Tutto il resto si valuta solo se l'app verrà usata davvero.
2. **Il Google Calendar resta com'è.** Lo aggiorna il segretario; l'app mostra solo un pulsante per aprirlo.
3. **Nessun ruolo.** Tutti i capi scrivono, modificano e assegnano. Solo l'amministratore (Claudio) ha una pagina di amministrazione.
4. **WhatsApp al posto delle notifiche push:** dopo ogni salvataggio, l'app prepara un messaggio da condividere nel gruppo.
5. **Nuova app nel progetto Firebase già esistente, con un nuovo indirizzo `.web.app`.** L'app del Clan, non più usata, è stata chiusa e i suoi dati cancellati.
6. **Niente dati dei ragazzi nell'app**, e nessun passaggio al piano a pagamento Blaze.

## Cosa serve alla Comunità Capi

| Problema di oggi | Soluzione nella prima versione |
| --- | --- |
| I resoconti delle riunioni si perdono o non si trovano | Archivio dei resoconti, consultabile da tutti i capi |
| Non è chiaro chi deve fare cosa ed entro quando | Incarichi con uno o più responsabili, scadenza e stato |
| Gli incarichi decisi in riunione restano solo nel resoconto | Dal resoconto, ogni "incarico emerso" diventa un task con un clic |
| I prossimi appuntamenti sono su Google Calendar | Pulsante "Prossimi appuntamenti" che apre il calendario condiviso |
| Le novità vanno comunicate nel gruppo | Pulsante "Condividi su WhatsApp" con messaggio e link già pronti |

Contesto: un solo Gruppo, meno di 40 capi, un solo Google Calendar condiviso.

## Prima versione: funzioni

### Accesso e capi

- Accesso **con Google**. Per chi non usa Google: **link di accesso via email**.
- Si entra **solo con l'approvazione dell'amministratore** (decisione del 2026-12-03). Chi entra per la prima volta e non è tra i capi scrive il proprio nome e preme "Chiedi l'accesso"; in alternativa l'amministratore aggiunge direttamente un capo con nome ed email.
- L'amministratore approva o rifiuta dalla pagina di amministrazione. Non ci sono notifiche automatiche, perché richiederebbero un server: chi chiede avvisa su WhatsApp.
- La gestione dei capi (aggiunta, rimozione, cambio del nome) spetta solo all'amministratore (decisione del 2026-12-03): non esiste una pagina "Capi" per gli altri.

### Resoconti

- Contenuto: data della riunione, tipo (Co.Ca., Consiglio di Gruppo, Altro) e testo semplice (niente formattazione), con l'avviso di non scrivere dati sanitari o personali dei ragazzi.
- Gli **incarichi emersi** si creano dal dettaglio del resoconto con "Aggiungi incarico": nascono già collegati alla riunione.
- Tutti i capi possono scrivere e modificare un resoconto. Ogni resoconto mostra chi l'ha modificato per ultimo e quando. Se due capi modificano insieme, vale l'ultimo salvataggio.
- Possono eliminarlo solo chi l'ha scritto e l'amministratore. Gli incarichi collegati restano e indicano che il resoconto è stato eliminato.
- Nel dettaglio di un resoconto compaiono i task nati da quella riunione.

### Incarichi (task)

- Campi: titolo, descrizione, **uno o più responsabili**, scadenza (facoltativa), stato.
- Stati: **Da fare**, **In corso**, **Fatto**. Non c'è la priorità: basta la scadenza.
- Tutti i capi possono creare e aggiornare qualsiasi task. Possono eliminarlo solo chi l'ha creato e l'amministratore.
- Due viste: *I miei incarichi* e *Tutti*, con filtro per stato.

### Prossimi appuntamenti

Nella home, il pulsante "Calendario" apre il Google Calendar pubblico del Gruppo (link `…/calendar/u/0/r?cid=…`, scritto nel codice e quindi visibile a chiunque). Il link funziona per chi ha un account Google e solo se il calendario è pubblico. Gli eventi restano gestiti dal segretario in Google Calendar: l'app non li legge e non li scrive, e non devono contenere dati personali.

### Avvisi su WhatsApp

Nel dettaglio di un resoconto o di un incarico c'è il pulsante "Condividi". Il messaggio è già scritto e contiene solo il riferimento e il link diretto alla pagina, per esempio "Resoconto Co.Ca. — 12/03/2027: [link]" o "Incarico: [titolo]: [link]"; il testo del resoconto e la descrizione dell'incarico non vengono mai inviati. Dove c'è, si apre il menu di condivisione del sistema; altrimenti WhatsApp Web in una nuova scheda. L'invio automatico nei gruppi WhatsApp non è previsto: l'API ufficiale è a pagamento e non è pensata per i gruppi.

### Pagina di amministrazione (solo l'amministratore)

È visibile e utilizzabile solo dall'amministratore, cioè dall'account Google personale di Claudio, proprietario del progetto Firebase. Il controllo è fatto dalle Security Rules, non solo dall'interfaccia.

- **Richieste di accesso**: elenco con nome, email e data; accanto alla voce "Amministrazione" compare il numero di richieste in attesa. Per ogni richiesta:
  - **Approva**: la persona diventa capo e la richiesta viene cancellata;
  - **Rifiuta**: la richiesta viene cancellata e la persona può riprovare;
  - **Rifiuta e blocca**: la richiesta viene cancellata e l'email bloccata.
- **Aggiungere un capo** direttamente con nome ed email, senza richiesta.
- **Cambiare il nome** di un capo.
- **Rimuovere un capo**, oppure **rimuoverlo e bloccarlo**: da quel momento non ha più accesso a nessun dato.
- **Bloccare un'email** (rifiutando una richiesta o rimuovendo un capo): quell'email non può più chiedere l'accesso né essere aggiunta.
- **Sbloccare** un'email bloccata.
- **Eliminare qualsiasi resoconto o task**, per togliere in fretta contenuti inappropriati o dati che non devono stare nell'app, ad esempio informazioni sanitarie di un ragazzo scritte per errore in un resoconto.

La cancellazione definitiva dell'account Firebase di una persona non si può fare dall'app sul piano gratuito, perché richiede un server. Si fa a mano, gratis, da Firebase Console → Authentication.

### Chi può fare cosa

| Azione | Chi |
| --- | --- |
| Leggere resoconti, task ed elenco capi | Tutti i capi |
| Creare e modificare resoconti e task | Tutti i capi |
| Eliminare un resoconto o un task | Chi l'ha creato e l'amministratore |
| Chiedere l'accesso per sé | Chiunque abbia fatto l'accesso, tranne le email bloccate e chi è già capo |
| Vedere le richieste in attesa | Solo l'amministratore |
| Approvare o rifiutare una richiesta | Solo l'amministratore |
| Aggiungere, rinominare o rimuovere un capo | Solo l'amministratore |
| Bloccare e sbloccare email | Solo l'amministratore |

## Fuori dalla prima versione

| Esclusa | Perché |
| --- | --- |
| Calendario interno | C'è già il Google Calendar condiviso |
| Ruoli e permessi | Non servono a una comunità di meno di 40 capi che lavora alla pari |
| Notifiche push, feed iCal | Richiedono un server; WhatsApp copre il bisogno |
| Sondaggi e votazioni | Non richiesti. La votazione anonima, in particolare, non si può realizzare in modo affidabile senza un server |
| Uso offline dei dati | Non richiesto; l'app resta installabile |
| Ordine del giorno, verbale formale, PEG, staff, percorso formativo, disponibilità, magazzino, cassa | Da valutare dopo qualche mese di uso reale |
| Funzioni di intelligenza artificiale | Non richieste; un'eventuale introduzione andrà valutata anche sul piano privacy |
| Valutazioni dei tirocinanti, Progetto del Capo | Dati personali ad alto impatto: da decidere con il referente privacy prima di qualsiasi progetto |

## Architettura e scelte tecniche

L'app è senza server: il browser parla direttamente con Firebase. Le **Security Rules di Firestore sono l'unico controllo d'accesso** e ogni permesso viene verificato lì.

```
Browser (app Angular installabile)
   ├── Firebase Authentication  (Google, link via email)
   ├── Cloud Firestore          (capi, richieste, resoconti, task, email bloccate)
   ├── Firebase Hosting         (file dell'app)
   └── link esterni             (Google Calendar condiviso, WhatsApp)
```

| Area | Scelta | Motivo |
| --- | --- | --- |
| Piattaforma | Progetto Firebase esistente `clan-planner-a7091` sull'account personale di Claudio, piano Spark, ripulito dai dati del Clan | Gratuito, senza metodo di pagamento; nessun nuovo progetto da creare |
| Indirizzo | Nuovo sito di Hosting nello stesso progetto: `trec1planner.web.app`; il vecchio sito `clan-planner-a7091.web.app` è stato spento il 2026-12-03 | L'ID del progetto non si può cambiare, ma l'indirizzo dell'app sì |
| Proprietario del progetto | Solo Claudio (scelta esplicita: nessun altro Owner) | Vedi i rischi |
| Codice | Stesso repository `planner` del Clan, branch `trec1` (decisione dell'utente del 2026-12-03); il codice del Clan resta nella storia dei branch `master` e `firebase` | Un solo repository da gestire |
| Frontend | Angular + TypeScript, componenti standalone | Stack conosciuto da chi sviluppa. Angular protegge per impostazione predefinita dall'inserimento di codice malevolo nelle pagine, il problema più grave dell'app del Clan (R2) |
| Accesso ai dati | Firebase JS SDK, incapsulato in pochi service Angular | Una dipendenza in meno rispetto ad AngularFire |
| Interfaccia | Angular Material | Componenti accessibili, selettore di date pronto |
| App installabile | Service worker di Angular | Installazione su telefono; i file vengono scaricati solo quando l'app si aggiorna |
| Indirizzi | Ogni resoconto e task ha un indirizzo proprio | I link condivisi su WhatsApp aprono direttamente la pagina giusta |

### Modello dati

| Collection | Campi | Lettura | Scrittura |
| --- | --- | --- | --- |
| `members/{email}` | `name`, `approvedAt` | Capi, amministratore | Creazione, modifica del solo `name` ed eliminazione: solo amministratore |
| `requests/{email}` | `name`, `requestedAt` | Amministratore; chi ha chiesto vede solo la propria | Creazione: solo l'interessato per sé, una sola per email, non modificabile. Eliminazione: solo amministratore |
| `reports/{id}` | `date`, `meetingType` (`coca` \| `consiglio` \| `altro`), `body`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt` | Capi | Creazione e modifica: capi. Eliminazione: autore e amministratore |
| `tasks/{id}` | `title`, `description`, `assignees` (elenco di email), `dueDate`, `status` (`todo` \| `doing` \| `done`), `reportId` (facoltativo), `createdBy`, `createdAt`, `updatedBy`, `updatedAt` | Capi | Creazione e modifica: capi. Eliminazione: autore e amministratore |
| `blocked/{email}` | `blockedAt` | Amministratore | Amministratore |

Le date sono salvate come `Timestamp` di Firestore e mostrate nel fuso orario italiano. Questo evita l'errore di fuso orario dell'app del Clan (R8).

L'email come identificativo del capo permette alle regole di verificare l'accesso in modo semplice. In compenso le email sono visibili a tutti i capi, che in una Co.Ca. si scambiano già i contatti.

Le richieste di accesso contengono nome ed email di persone che non fanno ancora parte della Co.Ca.: restano salvate solo finché l'amministratore non decide, e la decisione le cancella.

### Regole di sicurezza

- Ogni operazione richiede un utente autenticato, con email verificata e presente in `members`. Fa eccezione la richiesta di accesso, che chiunque abbia fatto l'accesso può creare solo per la propria email. L'amministratore è riconosciuto dal suo UID Firebase, salvato nel documento `config/admin` creato a mano da Console e non scrivibile dall'app: un identificativo tecnico, così nel codice non compare l'email.
- Su ogni creazione e modifica le regole controllano:
  - campi ammessi e tipi;
  - lunghezza massima dei testi;
  - valori ammessi per stato e tipo di riunione;
  - che `createdBy` non cambi mai e che `updatedBy` sia l'utente che modifica.
- Un'email presente in `blocked` non può chiedere l'accesso, né essere approvata o aggiunta.
- Le regole vengono verificate con test automatici sull'emulatore Firebase prima di ogni pubblicazione.

### Schermate

1. **Accesso**: Google oppure link via email. Chi non è ancora capo vede la pagina "Non sei ancora tra i capi" con "Chiedi l'accesso", oppure lo stato della sua richiesta.
2. **Home**: i miei incarichi non completati, ordinati per scadenza; ultimi 3 resoconti; pulsante "Prossimi appuntamenti".
3. **Resoconti**: elenco, dettaglio con i task collegati, modulo di creazione e modifica con gli incarichi emersi.
4. **Incarichi**: elenco con filtri, creazione e modifica.
5. **Amministrazione** (solo amministratore): richieste da approvare o rifiutare, capi (aggiunta, cambio nome, rimozione), email bloccate.

## Budget zero

Una Co.Ca. di meno di 40 capi resta ampiamente nel piano gratuito Spark. Il piano Spark non richiede un metodo di pagamento, quindi non ci sono addebiti a sorpresa.

| Servizio | Limite gratuito | Uso previsto |
| --- | --- | --- |
| Firestore, letture | 50.000 al giorno | Poche migliaia: le query sono filtrate e limitate |
| Firestore, scritture | 20.000 al giorno | Poche decine |
| Firestore, dati | 1 GiB | Pochi MB, solo testo |
| Hosting, trasferimento | 360 MB al giorno | Basso: ogni capo scarica i file dell'app solo quando cambia versione |
| Hosting, spazio | 10 GB | Pochi MB |
| Authentication | 50.000 utenti attivi al mese | Meno di 40 |
| Link di accesso via email | Limite giornaliero di invii sul piano Spark | **5 email al giorno per progetto** (verificato il 2026-12-03 su firebase.google.com/docs/auth/limits); è una riserva: oltre il limite l'app invita a riprovare il giorno dopo o ad accedere con Google |

Cosa non usare, perché non è disponibile sul piano Spark: Cloud Functions, Cloud Storage (allegati e foto restano su un Drive condiviso del Gruppo, collegato con un link), accesso via SMS.

I limiti vanno ricontrollati sulle pagine ufficiali prima dell'avvio e poi una volta l'anno.

## Chiusura dell'app del Clan

L'app del Clan non era più usata, ma era ancora online, con nomi ed email degli ex utenti esposti a una falla grave (R1, vedi la documentazione tecnica del Clan Planner). Il progetto Firebase viene riusato per la nuova app, quindi va ripulito.

| Passo | Stato |
| --- | --- |
| Regole Firestore che negano ogni accesso | **Fatto** (2 dicembre 2026) |
| Cancellazione di tutti i dati Firestore del Clan (`users`, `events`, `tasks`, `polls`, `reports`, `permissions`) | **Fatto** (2 dicembre 2026), su decisione di non conservare nulla |
| Cancellazione degli account degli ex utenti da Authentication | Da fare a mano, da Firebase Console |
| Disattivazione del vecchio sito `clan-planner-a7091.web.app` | Quando il nuovo sito è online |

## Roadmap a fasi

Ogni fase parte solo quando la precedente è conclusa e verificata. Le fasi non hanno date, perché dipendono dal tempo dei volontari.

| Fase | Contenuto | Si chiude quando |
| --- | --- | --- |
| **0 — Preparazione** | Blocco e pulizia del progetto del Clan (vedi sopra); verifica in due passaggi sull'account dell'amministratore | Il progetto non contiene più dati né account del Clan |
| **1 — Fondamenta** | Progetto Angular; nuovo sito di Hosting; accesso con Google e link via email; richieste di accesso con approvazione dell'amministratore, elenco capi, pagina di amministrazione; Security Rules con test automatici; prima pubblicazione; disattivazione del vecchio sito | Un capo approvato entra, chi non è approvato no, un'email bloccata non può chiedere l'accesso; tutti i test delle regole passano |
| **2 — Resoconti e incarichi** | Resoconti con incarichi emersi; task con più responsabili; home; link al calendario; condivisione su WhatsApp. **Sviluppata il 2026-12-03** | La Co.Ca. usa l'app per almeno una riunione reale |
| **3 — Uso e ascolto** | Alcuni mesi di uso; raccolta dei commenti dei capi | La Co.Ca. decide se e cosa aggiungere |

## Rischi

| Rischio | Probabilità | Mitigazione |
| --- | --- | --- |
| Un account di un capo viene compromesso | Bassa | Può solo leggere e scrivere resoconti e task: la gestione dei capi è riservata all'amministratore; verifica in due passaggi consigliata a tutti |
| Richieste di accesso di sconosciuti | Media | Al massimo una richiesta per email, solo per la propria email verificata; l'amministratore rifiuta o blocca. Gli account Firebase Auth di chi è rifiutato si cancellano a mano da Console |
| L'amministratore non è disponibile e nessuno può entrare | Media | Accettato: è il prezzo del controllo esclusivo sugli ingressi |
| Un capo scrive dati dei ragazzi in un resoconto o nel titolo di un incarico (ad esempio allergie) | Media | Avviso nei moduli di resoconti e incarichi (il titolo dell'incarico finisce nei messaggi WhatsApp); linee guida d'uso approvate in Co.Ca.; eliminazione da parte dell'amministratore |
| Progetto, codice e amministrazione dipendono da una sola persona: se Claudio lascia la Co.Ca. o perde l'accesso all'account, l'app resta senza gestione | Media | Rischio accettato (nessun altro Owner, per scelta). Restano documentazione e test automatici; un Owner aggiuntivo si può aggiungere in qualsiasi momento, gratis |
| L'account dell'amministratore viene compromesso | Bassa | Verifica in due passaggi sull'account; l'account controlla sia il progetto Firebase sia la pagina di amministrazione |
| Le quote gratuite cambiano | Bassa | Controllo annuale; nessuna dipendenza dal piano Blaze |
| I capi meno digitali non usano l'app | Media | Poche funzioni, accesso con Google, link diretti da WhatsApp |

## Decisioni

**Prese:**

- [x] Un solo Gruppo, meno di 40 capi
- [x] Funzioni della prima versione: resoconti, incarichi, link al Google Calendar
- [x] Nessun ruolo; tutti i capi scrivono, modificano e assegnano
- [x] Ingressi solo con approvazione dell'amministratore (richiesta propria o aggiunta diretta dell'amministratore); rifiuto semplice o con blocco (2026-12-03)
- [x] Gestione dei capi riservata all'amministratore, nessuna pagina "Capi" per gli altri (2026-12-03)
- [x] Eliminazione di resoconti e task da parte dell'autore e dell'amministratore
- [x] Fase 2 (2026-12-03): incarichi emersi creati dal dettaglio del resoconto; testo dei resoconti semplice; modifiche contemporanee: vale l'ultimo salvataggio; link pubblico al calendario nel codice
- [x] Più responsabili per task; tre stati senza priorità
- [x] Avvisi tramite condivisione su WhatsApp
- [x] Accesso con Google, con il link via email come riserva
- [x] Pagina di amministrazione solo per l'account personale di Claudio, che può anche eliminare qualsiasi resoconto o task
- [x] Riuso del progetto Firebase `clan-planner-a7091` (account personale, piano Spark), senza altri Owner
- [x] Nuovo indirizzo `.web.app` con un secondo sito di Hosting
- [x] Angular + TypeScript + Angular Material
- [x] Chiusura dell'app del Clan e cancellazione di tutti i suoi dati

**Aperte:**

- [x] Nome del nuovo sito: `trec1planner` (https://trec1planner.web.app)
- [x] Link di condivisione del Google Calendar: link pubblico del calendario del Gruppo (2026-12-03)
- [ ] Chi è titolare del trattamento: il Gruppo o un singolo capo?

## Conformità

Prima della messa in produzione vanno validati con il referente privacy o il DPO:
- informativa per i capi;
- conservazione e cancellazione dei dati di chi lascia la Co.Ca.;
- trasferimenti extra-UE verso Google.

Ogni modifica alle Security Rules e all'architettura segue il change management, con test sull'emulatore prima del deploy. Questo documento è una proposta tecnica e non sostituisce DPIA, risk assessment o approvazioni formali.

## Fonti

- [Firebase — Prezzi e limiti del piano Spark](https://firebase.google.com/pricing)
- [Cloud Firestore — Quote gratuite](https://firebase.google.com/docs/firestore/quotas)
- [Cloud Storage for Firebase — Obbligo del piano Blaze](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
- Documentazione tecnica del Clan Planner (`DOCUMENTAZIONE.md`), commit `ae350dc`
