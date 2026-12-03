# Clan Planner — Documentazione tecnica e funzionale

| Voce | Valore |
|---|---|
| Branch documentato | `firebase` (versione attiva dell'app) |
| Commit di riferimento | `ae350dc` — "added sonsaggi" (2025-11-27) |
| Data dell'analisi | 2026-12-02 |
| Metodo | Lettura integrale dei 24 file tracciati da git; nessuna esecuzione a runtime |
| Classificazione | Interno |

> **Come leggere questo documento.** Ogni affermazione è ricavata dal codice e, dove utile, riporta il riferimento `file:riga`.
> Quando un comportamento è *dedotto* dal codice ma non è stato provato nel browser, è indicato come **(dedotto, non verificato a runtime)**.
> Il `README.md` esistente è in parte superato: le discrepanze sono elencate nel [§5](#5-discrepanze-tra-readme-e-codice).

---

## Indice

1. [Panoramica](#1-panoramica)
2. [Documentazione funzionale](#2-documentazione-funzionale)
3. [Documentazione tecnica](#3-documentazione-tecnica)
4. [Rischi, bug e limitazioni note](#4-rischi-bug-e-limitazioni-note)
5. [Discrepanze tra README e codice](#5-discrepanze-tra-readme-e-codice)
6. [Glossario](#6-glossario)

---

## 1. Panoramica

**Clan Planner** è una web app (installabile come PWA) per organizzare la vita di un clan scout AGESCI: eventi, task, sondaggi e resoconti delle riunioni.

- **Tipo**: Single Page Application statica, senza backend proprietario né build step.
- **Piattaforma**: Firebase — Hosting (file statici), Authentication (login), Cloud Firestore (database).
- **Lingua dell'interfaccia**: italiano.
- **Utenti**: membri del clan, divisi in quattro ruoli (`base`, `segretario`, `reviewer`, `admin`).

Moduli funzionali:

| Modulo | Cosa permette |
|---|---|
| Autenticazione | Registrazione email/password con verifica email, login Google |
| Dashboard | Riepilogo di resoconti, task personali, prossimi eventi e ultimi sondaggi |
| Eventi | Lista, calendario mese/settimana, ricerca del luogo su mappa, export su calendario |
| Task | Board a 4 colonne (Da fare, In corso, Completati, Annullati) |
| Sondaggi | Domanda a scelta singola con scadenza, voto modificabile, risultati nominativi |
| Resoconti | Verbali testuali delle riunioni |
| Admin | Gestione di utenti, ruoli, contenuti e della matrice dei permessi |

---

## 2. Documentazione funzionale

### 2.1 Ruoli

| Ruolo | Come si ottiene | Note |
|---|---|---|
| `base` | Assegnato automaticamente al primo accesso ([auth.js:26-31](public/js/auth.js#L26-L31)) | Ruolo di default |
| `segretario` | Assegnato da un admin | Può creare sondaggi e resoconti (lato database) |
| `reviewer` | Assegnato da un admin | Può creare e modificare eventi e task |
| `admin` | Assegnato da un admin | Accesso al pannello Admin; unico ruolo che può modificare utenti e permessi ed eliminare sondaggi e resoconti |

> Il primo admin va creato a mano: si modifica il campo `role` del proprio documento `users/{uid}` dalla Firebase Console. Il codice non prevede un bootstrap automatico.

Quello che ogni ruolo può fare *davvero* dipende da due livelli che non coincidono: l'interfaccia e le regole Firestore. La matrice effettiva è nel [§2.10](#210-matrice-effettiva-ruoli--azioni).

### 2.2 Registrazione, verifica e login

```mermaid
flowchart TD
    A[Pagina di accesso] -->|Registrati: nome, email, password| B[createUserWithEmailAndPassword]
    B --> C[Invio email di verifica]
    C --> D[Nome salvato in localStorage: pendingUserName]
    A -->|Accedi: email, password| E{Email verificata?}
    A -->|Accedi con Google| E
    D --> E
    E -->|No| F[Schermata 'Verifica la tua email']
    F -->|'Ho verificato, accedi' = ricarica pagina| E
    E -->|Sì| G{Esiste users/uid?}
    G -->|No| H[Crea users/uid con role 'base' e nome da localStorage o 'Utente']
    G -->|Sì| I[Carica ruolo]
    H --> I
    I -->|role = admin| J[Aggiunge la voce 'Admin' al menu]
    I --> K[Mostra la Dashboard]
```

Dettagli verificati nel codice ([auth.js](public/js/auth.js)):

- Finché l'email non è verificata l'app mostra solo la schermata di verifica ([auth.js:8-14](public/js/auth.js#L8-L14)). Il controllo avviene **solo lato client** (vedi [R4](#4-rischi-bug-e-limitazioni-note)).
- Con il login Google l'email risulta di norma già verificata. Il nome non viene preso dal profilo Google: il documento utente viene creato con `name: "Utente"`. Per questo in Sondaggi e Admin, quando il nome è `"Utente"`, compare la parte dell'email prima della `@` ([polls.v2.js:26-28](public/js/polls.v2.js#L26-L28)).
- Al login l'app svuota la Cache Storage del browser ([auth.js:16-18](public/js/auth.js#L16-L18)).
- Gli errori di login e registrazione sono mostrati con `alert()` e riportano il messaggio originale di Firebase, in inglese.

### 2.3 Navigazione

La barra in alto contiene: **Dashboard · Eventi · Task · 📊 Sondaggi · Logout**, più **Admin** se il ruolo è `admin`. Le sezioni cambiano senza ricaricare la pagina e l'URL non cambia (nessun deep link, il tasto "indietro" del browser non torna alla sezione precedente). Su mobile il menu si chiude da solo quando si sceglie una voce ([app.js:15-24](public/js/app.js#L15-L24)).

### 2.4 Dashboard

Fonte: [dashboard.js](public/js/dashboard.js). I blocchi, dall'alto verso il basso:

1. **Resoconti riunioni**: gli ultimi 5, dal più recente per data della riunione, con un'anteprima di 150 caratteri e il pulsante "Leggi" che apre il testo completo. Il pulsante "+ Aggiungi Resoconto" compare solo se il documento `permissions/{ruolo}` ha `report_create = true` ([dashboard.js:15-16](public/js/dashboard.js#L15-L16)).
2. **Contatori**: I miei task, In corso, Da fare, Completati. "I miei task" comprende i task visibili **assegnati all'utente oppure non assegnati a nessuno** ([dashboard.js:6](public/js/dashboard.js#L6)).
3. **Prossimi eventi**: i primi 5 con data di inizio futura. Le date vicine sono mostrate come "Oggi", "Domani" o "Tra N giorni".
4. **I miei task**: tabella dei primi 10, con priorità, stato e scadenza.
5. **Ultimi sondaggi**: gli ultimi 3 creati, con stato Attivo o Scaduto e numero di voti. Un clic apre la sezione Sondaggi e poi il dettaglio.

### 2.5 Eventi

Fonte: [events.js](public/js/events.js).

**Tipi di evento** (valori ammessi nel form, [events.js:88](public/js/events.js#L88)):

| Valore | Etichetta | Colore nel calendario |
|---|---|---|
| `riunione` | Riunione | blu (primary) |
| `uscita` | Uscita | verde (success) |
| `campo` | Campo | giallo (warning) |
| `evento` | Evento | azzurro (info) |

**Vista Lista**: eventi futuri a schede; gli eventi passati sono raccolti in una sezione comprimibile, dal più recente.

**Vista Calendario**:
- *Mese*: griglia di 6 settimane che inizia di **domenica** (D L M M G V S).
- *Settimana*: tabella a 7 colonne su desktop, elenco per giorno su schermi sotto i 768 px.
- Le frecce ‹ › spostano di un mese o di una settimana. Un evento appare solo nel giorno di inizio, anche se dura più giorni.

**Creazione e modifica** (modale):
- Campi: Titolo, Descrizione, Tipo, Luogo, Data inizio, Data fine (`datetime-local`).
- Validazioni lato client ([events.js:149-153](public/js/events.js#L149-L153)):
  - la data di inizio deve essere **almeno 1 ora dopo l'istante attuale**, anche quando si modifica un evento esistente;
  - la data di fine deve essere successiva a quella di inizio;
  - il titolo **non** è validato: si può salvare un evento senza titolo.
- Quando si cambia la data di inizio, la data di fine si sposta a inizio + 1 ora (solo in creazione).
- **Luogo**: digitando almeno 3 caratteri parte, dopo 500 ms, una ricerca sul servizio pubblico OpenStreetMap Nominatim, che restituisce fino a 5 risultati. Scegliendo un risultato si salvano nome, latitudine e longitudine.
- Gli eventi passati non si possono modificare: il pulsante "Modifica" è nascosto e c'è un controllo esplicito ([events.js:200](public/js/events.js#L200), [events.js:210](public/js/events.js#L210)). Di conseguenza si possono eliminare solo dal pannello Admin.
- L'eliminazione (pulsante "Elimina" nella modale di modifica) è **definitiva**.

**Dettaglio evento**:
- Mostra tipo, date, descrizione e luogo.
- **Aggiungi al calendario**: link precompilato a Google Calendar, oppure download di un file `.ics` compatibile con iCal e Outlook.
- Se sono presenti le coordinate: mappa OpenStreetMap incorporata e link "Indicazioni stradali" a Google Maps.

### 2.6 Task

Fonte: [tasks.js](public/js/tasks.js).

| Stato (`status`) | Colonna |
|---|---|
| `pending` | 📋 Da Fare |
| `in_progress` | ⚙️ In Corso |
| `completed` | ✅ Completati |
| `cancelled` | ❌ Annullati |

| Priorità (`priority`) | Etichetta |
|---|---|
| `low` | Bassa |
| `medium` | Media (default) |
| `high` | Alta |

- **Layout**: 4 colonne affiancate su desktop (≥ 992 px), accordion su mobile.
- **Board**: mostra **tutti** i task con `visible = true`, non solo quelli dell'utente.
- **Creazione e modifica**: un clic sulla card apre la modale con Titolo, Descrizione, Stato, Priorità, Scadenza e "Assegnato a" (elenco di tutti gli utenti). Lo stato si cambia dalla modale; il drag & drop non esiste.
- **Eliminazione dalla board**: è una *eliminazione logica*. Il task resta nel database con `visible = false` ([tasks.js:174](public/js/tasks.js#L174)) e un admin può renderlo di nuovo visibile o eliminarlo definitivamente dal pannello Admin.

### 2.7 Sondaggi

Fonte: [polls.v2.js](public/js/polls.v2.js).

- **Creazione**: riservata ai ruoli `segretario`, `reviewer` e `admin`, sia nell'interfaccia ([polls.v2.js:38](public/js/polls.v2.js#L38)) sia nelle regole. Si inseriscono una domanda, almeno 2 opzioni (aggiungibili e rimovibili) e una scadenza almeno 1 ora nel futuro.
- **Voto**: scelta singola. Si può cambiare il voto fino alla scadenza. Dopo la scadenza il voto è bloccato (controllo lato client, [polls.v2.js:487](public/js/polls.v2.js#L487)).
- **Risultati**: visibili a tutti e in ogni momento, anche prima di votare. Per ogni opzione l'app mostra conteggio, percentuale e **nomi di chi l'ha votata**. Il sondaggio è quindi **non anonimo**. In fondo compare l'elenco di chi non ha ancora votato.
- Il sondaggio non si può modificare dopo la creazione; un admin può solo cambiarne la scadenza o eliminarlo.

### 2.8 Resoconti

- Si creano dalla Dashboard con data della riunione e testo libero ([dashboard.js:195-207](public/js/dashboard.js#L195-L207)).
- Non si possono modificare, nemmeno a livello di regole: manca una regola `update`.
- Li elimina solo un admin, dal pannello Admin.

### 2.9 Pannello Admin

Fonte: [admin.js](public/js/admin.js). È raggiungibile dalla voce "Admin", visibile solo agli admin.

| Tab | Funzioni |
|---|---|
| 👥 Utenti | Elenco con nome, email e ruolo; cambio ruolo immediato da menu a tendina; rinomina (clic sul nome); eliminazione |
| ✅ Task | Tutti i task, anche quelli nascosti; mostra/nascondi (`visible`); eliminazione definitiva |
| 📅 Eventi | Elenco ed eliminazione definitiva |
| 📊 Sondaggi | Elenco con numero di opzioni, voti e stato; modifica della scadenza (con un `prompt()` che chiede il formato `YYYY-MM-DDTHH:MM`); eliminazione |
| 📝 Resoconti | Elenco con anteprima; eliminazione |
| ⚙️ Permessi | Matrice di checkbox per ruolo (Base, Segretario, Reviewer; la colonna Admin è in sola lettura). Ogni modifica è salvata subito su `permissions/{ruolo}` |

Comportamenti da conoscere:
- **"Elimina utente" cancella solo il documento Firestore**, non l'account di Firebase Authentication. Se la persona accede di nuovo, il documento viene ricreato con ruolo `base` ([auth.js:24-33](public/js/auth.js#L24-L33)).
- Se mancano, i documenti `permissions/*` vengono creati con valori di default alla prima apertura della tab Permessi ([admin.js:336-362](public/js/admin.js#L336-L362)).
- **Della matrice permessi, l'app applica solo `report_create`** (vedi [§2.10](#210-matrice-effettiva-ruoli--azioni) e [R6](#4-rischi-bug-e-limitazioni-note)).

### 2.10 Matrice effettiva ruoli × azioni

Legenda: **UI** = cosa mostra l'interfaccia; **DB** = cosa consentono le regole Firestore ([firestore.rules](firestore.rules)), cioè il vincolo che conta davvero. "Autore" = `created_by` uguale all'utente; "Assegnatario" = `assigned_to` uguale all'utente.

| Azione | UI | DB (regole) |
|---|---|---|
| Creare evento | Pulsante visibile a **tutti** | `reviewer`, `admin` |
| Modificare / eliminare evento | Visibile a tutti (solo eventi futuri) | `reviewer`, `admin`, autore |
| Creare task | Pulsante visibile a **tutti** | `reviewer`, `admin` |
| Modificare task (tutti i campi) | Visibile a tutti | `reviewer`, `admin`, autore, assegnatario |
| "Eliminare" task dalla board (logica, è un update) | Visibile a tutti | `reviewer`, `admin`, autore, assegnatario |
| Eliminare task definitivamente | Solo pannello Admin | `reviewer`, `admin`, autore |
| Creare sondaggio | `segretario`, `reviewer`, `admin` | `segretario`, `reviewer`, `admin` |
| Votare | Tutti | Tutti gli autenticati (vedi [R3](#4-rischi-bug-e-limitazioni-note)) |
| Eliminare sondaggio | Solo pannello Admin | `admin` |
| Creare resoconto | Ruoli con `report_create = true` | `segretario`, `reviewer`, `admin` |
| Eliminare resoconto | Solo pannello Admin | `admin` |
| Modificare utenti / ruoli | Solo pannello Admin | `admin` |
| Modificare permessi | Solo pannello Admin | `admin` |

Quando l'interfaccia permette un'azione che le regole negano, ad esempio un utente `base` che crea un task, la scrittura fallisce. Il codice di salvataggio non gestisce l'errore (non c'è `try/catch`), quindi l'utente non riceve nessun messaggio e l'errore compare solo nella console del browser **(dedotto, non verificato a runtime)**.

### 2.11 PWA e installazione

- È presente un manifest ([manifest.json](public/manifest.json)): nome "Clan Planner", tema verde `#2E7D32`, modalità `standalone`, orientamento verticale, icone 180, 192 e 512 px.
- Sui browser che emettono l'evento `beforeinstallprompt` (Chrome, Edge, Android) compare in basso a destra il pulsante "📱 Installa App" ([index.html:111-125](public/index.html#L111-L125)). Su iOS l'installazione si fa da "Aggiungi a Home".
- **L'app non funziona offline**: il service worker non mette nulla in cache e, senza rete, risponde con un testo "Offline" e stato 503 (vedi [§3.11](#311-service-worker)).

---

## 3. Documentazione tecnica

### 3.1 Stack e dipendenze esterne

Il repository non ha `package.json` né dipendenze gestite: tutte le librerie arrivano da CDN a runtime.

| Componente | Versione | Origine | Dove |
|---|---|---|---|
| Firebase JS SDK (modulare): app, auth, firestore | 10.7.1 | `www.gstatic.com/firebasejs/` (ES modules) | [config.js:1-3](public/js/config.js#L1-L3) e import nei moduli |
| Bootstrap CSS + JS bundle | 5.3.0 | `cdn.jsdelivr.net` | [index.html:24](public/index.html#L24), [index.html:108](public/index.html#L108) |
| OpenStreetMap Nominatim (geocoding) | API pubblica | `nominatim.openstreetmap.org` | [events.js:361](public/js/events.js#L361) |
| OpenStreetMap embed (mappa) | — | `www.openstreetmap.org/export/embed.html` | [events.js:194](public/js/events.js#L194) |
| Google Maps (indicazioni) / Google Calendar (template) | link esterni | — | [events.js:196](public/js/events.js#L196), [events.js:389](public/js/events.js#L389) |

Servizi Firebase usati: **Hosting**, **Authentication** (provider Email/Password e Google), **Cloud Firestore** in modalità nativa, database `(default)`, location `eur3` ([firebase.json:40-45](firebase.json#L40-L45)). Il progetto non usa Cloud Functions, Storage né App Check.

### 3.2 Struttura del repository

```
planner/
├── .firebaserc              # alias progetto Firebase "default"
├── .gitignore               # include anche residui della vecchia versione Python
├── .vscode/launch.json      # residuo: debug remoto Python (debugpy), non usato dall'app attuale
├── firebase.json            # configurazione Hosting + Firestore
├── firestore.rules          # regole di sicurezza
├── firestore.indexes.json   # nessun indice composito definito
├── README.md                # quick start (in parte superato, vedi §5)
└── public/                  # root servita da Firebase Hosting
    ├── index.html           # unica pagina: navbar, schermate auth/verifica, contenitore SPA, registrazione SW
    ├── manifest.json        # Web App Manifest (PWA)
    ├── sw.js                # service worker senza cache
    ├── css/style.css        # personalizzazioni sopra Bootstrap (palette scout)
    ├── icons/               # favicon e icone PWA
    └── js/
        ├── config.js        # init Firebase, export auth/db/currentUser
        ├── app.js           # entry point: init auth + router showPage()
        ├── auth.js          # ciclo di vita autenticazione, login/registrazione/logout
        ├── dashboard.js     # dashboard + resoconti (visualizza/crea)
        ├── events.js        # eventi, calendario, geocoding, export ICS/Google
        ├── tasks.js         # board task
        ├── polls.v2.js      # sondaggi
        └── admin.js         # pannello admin + matrice permessi
```

Sono presenti in locale ma **non tracciati** da git: `.env`, `.firebase/`, `.venv/`, `__pycache__/`, `node_modules/` e `.claude-history/`. Il file `.env` non è stato aperto durante l'analisi e l'app attuale non lo usa: nessun file JS lo legge.

### 3.3 Architettura

```mermaid
flowchart LR
    subgraph Browser
        HTML[index.html] --> APP[app.js<br/>router showPage]
        APP --> AUTH[auth.js]
        APP --> DASH[dashboard.js]
        APP --> EV[events.js]
        APP --> TK[tasks.js]
        APP --> PL[polls.v2.js]
        APP --> AD[admin.js]
        AUTH & DASH & EV & TK & PL & AD --> CFG[config.js<br/>auth, db, currentUser]
        SW[sw.js]
    end
    CFG -->|Firebase SDK| FA[(Firebase Auth)]
    CFG -->|Firebase SDK| FS[(Cloud Firestore<br/>eur3)]
    FH[Firebase Hosting] -->|file statici| HTML
    EV -->|fetch| NOM[Nominatim OSM]
    EV -->|iframe / link| EXT[OSM embed, Google Maps, Google Calendar]
```

Principi architetturali osservati:

- **Client "spesso", nessun backend**: tutta la logica (rendering, validazione, controllo dei ruoli nell'interfaccia) gira nel browser. L'unico confine di sicurezza reale sono le **Firestore Security Rules**.
- **Rendering con template string**: ogni modulo `renderX()` restituisce una stringa HTML, che il router assegna a `#page-content.innerHTML`.
- **Funzioni globali**: gli handler usati dagli attributi `onclick` inline sono assegnati a `window.*` (ad esempio `window.saveTask`). È il collante tra i moduli ES e l'HTML generato.
- **Lettura a richiesta**: i dati vengono letti con `getDocs` / `getDoc` a ogni cambio di pagina e dopo ogni salvataggio. **Non ci sono listener real-time** (`onSnapshot` non compare nel codice), quindi le modifiche degli altri utenti si vedono solo cambiando sezione o ricaricando.
- **Stato condiviso minimo**: `currentUser` esportato da `config.js` e impostato da `auth.js`, più alcune variabili di modulo (`calendarDate`, `calendarView`, `currentEventId`, `currentPollId`).

### 3.4 Avvio e ciclo di vita

```mermaid
sequenceDiagram
    participant B as Browser
    participant H as index.html
    participant A as app.js
    participant Au as auth.js
    participant F as Firebase
    B->>H: GET / (rewrite ** → index.html)
    H->>H: carica Bootstrap, registra sw.js
    H->>A: <script type="module" src="/js/app.js?v=7">
    A->>Au: import (side-effect: window.login/register/...)
    A->>Au: initAuth(() => showPage('dashboard'))
    Au->>F: onAuthStateChanged
    alt nessun utente
        Au->>H: mostra #auth-container
    else utente non verificato
        Au->>H: mostra #verify-container
    else utente verificato
        Au->>F: getDoc(users/uid) → setDoc se assente
        Au->>H: mostra navbar (+ Admin se ruolo admin) e #app-container
        Au->>A: callback → showPage('dashboard')
    end
```

Il parametro `?v=7` su `app.js` e `style.css` serve a forzare l'aggiornamento della cache del browser; vale solo per l'entry point, perché i moduli importati da `app.js` non lo hanno. La politica degli header di Hosting rende comunque tutti i `.js` non cacheabili ([§3.10](#310-firebase-hosting)).

### 3.5 Router

[app.js:11-40](public/js/app.js#L11-L40) — `window.showPage(page)`:

| `page` | Azione |
|---|---|
| `dashboard` | `renderDashboard()` |
| `events` | `renderEvents()`, poi `renderCalendar()` dopo 100 ms (il calendario si disegna nella tab nascosta) |
| `tasks` | `renderTasks()` |
| `polls` | `renderPolls()` |
| `admin` | `renderAdmin()` |

Il router non verifica il ruolo: chiunque sia autenticato può aprire il pannello con `showPage('admin')` dalla console. Il pannello in sé non espone nulla di più di quanto le regole già permettano di leggere, e le scritture riservate all'admin falliscono lato database.

### 3.6 Moduli JavaScript

#### `config.js` — [public/js/config.js](public/js/config.js)
Inizializza l'app Firebase con la configurazione web del progetto ed esporta `auth`, `db`, `currentUser` (binding live) e `setCurrentUser()`.
> La configurazione contiene la *Web API key* di Firebase. Non è un segreto: per design Firebase è un identificativo pubblico incluso in ogni client web. La protezione dei dati dipende interamente dalle Security Rules ([§3.8](#38-firestore-security-rules)). Per ridurre gli abusi conviene restringere la chiave ai domini dell'app dalla Google Cloud Console e valutare App Check.

#### `auth.js` — [public/js/auth.js](public/js/auth.js)
| Simbolo | Tipo | Descrizione |
|---|---|---|
| `initAuth(onUserChange)` | export | Registra `onAuthStateChanged`; gestisce le schermate auth/verifica/app, crea il documento utente se manca e aggiunge la voce Admin |
| `window.login` | globale | `signInWithEmailAndPassword` |
| `window.register` | globale | `createUserWithEmailAndPassword` + `sendEmailVerification`; salva il nome in `localStorage.pendingUserName` |
| `window.loginWithGoogle` | globale | `signInWithPopup` con `GoogleAuthProvider` |
| `window.logout` | globale | `signOut` |
| `window.toggleAuth` | globale | Alterna i form login e registrazione |

#### `dashboard.js` — [public/js/dashboard.js](public/js/dashboard.js)
| Simbolo | Descrizione |
|---|---|
| `renderDashboard()` | Esegue 6 letture: `tasks` (visible == true), `events` (orderBy start_date), `reports` (orderBy meeting_date desc), `polls` (orderBy created_at desc, limit 3), `users/{uid}`, `permissions/{ruolo}` |
| `window.showReportModal(id, date, content)` | Modale di lettura di un resoconto |
| `window.showAddReportModal()` / `window.saveReport()` | Creazione di un resoconto (`addDoc` su `reports`) |

#### `events.js` — [public/js/events.js](public/js/events.js)
| Simbolo | Descrizione |
|---|---|
| `renderEvents()` | Lista eventi futuri e passati, struttura delle tab e delle modali |
| `renderCalendar()` (export) | Rilegge **tutti** gli eventi e disegna la vista mese o settimana |
| `window.showEventModal` / `window.editEventFromDetails` / `window.saveEvent` / `window.deleteEventConfirm` | CRUD eventi |
| `window.showEventDetails(id)` | Modale di dettaglio con mappa ed export |
| `window.changePeriod(±1)` / `window.setCalendarView('month'\|'week')` | Navigazione del calendario |
| `setupLocationSearch()` / `window.selectLocation(...)` | Autocompletamento del luogo con Nominatim (debounce 500 ms, minimo 3 caratteri) |
| `window.addToGoogleCalendar(id)` / `window.downloadICS(id)` | Export. L'ICS usa date in UTC (`...Z`), `UID = {eventId}@clanplanner`, `PRODID:-//Clan Planner//Event//IT` |
| `window.formatEventDate`, `window.togglePastEvents` | Funzioni di supporto per la UI |

#### `tasks.js` — [public/js/tasks.js](public/js/tasks.js)
| Simbolo | Descrizione |
|---|---|
| `renderTasks()` | Legge `tasks` (visible == true) e `users` (per i nomi degli assegnatari) e disegna la board |
| `window.showTaskModal` / `window.editTask(id)` / `window.saveTask` | Creazione e modifica. Un nuovo task riceve `created_by`, `visible: true`, `created_at` |
| `window.deleteTaskConfirm` | Eliminazione logica: `visible: false` |

#### `polls.v2.js` — [public/js/polls.v2.js](public/js/polls.v2.js)
| Simbolo | Descrizione |
|---|---|
| `renderPolls()` | Legge `polls`, `users` e il ruolo corrente; separa sondaggi attivi e scaduti |
| `window.showPollModal` / `addPollOption` / `removePollOption` / `savePoll` | Creazione (minimo 2 opzioni, scadenza ≥ ora + 1 h) |
| `window.showPollDetails(id)` | Dettaglio, voto e risultati con nomi dei votanti |
| `window.votePoll(index)` | Legge il documento, aggiorna la mappa `votes[uid] = index` e la riscrive per intero |
| `window.toggleExpiredPolls` | Funzione di supporto per la UI |

Il suffisso `.v2` è parte del nome del file e non indica una seconda versione presente nel repo.

#### `admin.js` — [public/js/admin.js](public/js/admin.js)
| Simbolo | Descrizione |
|---|---|
| `renderAdmin()` | Legge `users`, `tasks` ed `events` e disegna le tab. La tabella dei task e i permessi sono popolati dopo 100 ms |
| `window.changeUserRole`, `window.deleteUser`, `window.openEditUserModal`, `window.saveUserName` | Gestione utenti |
| `window.toggleTaskVisibility`, `window.deleteTaskAdmin`, `window.deleteEventAdmin` | Gestione contenuti |
| `window.loadPolls`, `window.editPollDeadline`, `window.deletePoll` | Gestione sondaggi |
| `window.loadReports`, `window.deleteReport` | Gestione resoconti |
| `window.loadPermissions`, `window.togglePermission(role, key, value)` | Matrice permessi (`setDoc` con `merge: true`) |
| `window.db` | Espone l'istanza Firestore come globale ([admin.js:12](public/js/admin.js#L12)), probabilmente per debug da console |

La funzione locale `renderTable` ([admin.js:367](public/js/admin.js#L367)) è definita ma mai chiamata: si usa solo `renderTableWithSegretario`.

### 3.7 Modello dati Firestore

Schema ricostruito dalle scritture effettive nel codice. Firestore è schemaless: le regole non validano né i campi né i tipi.

#### `users/{uid}`
Il document ID è l'UID di Firebase Auth. Scritto da [auth.js:26-31](public/js/auth.js#L26-L31) e da [admin.js](public/js/admin.js).
| Campo | Tipo | Note |
|---|---|---|
| `name` | string | Dal form di registrazione, oppure `"Utente"` (sempre per gli utenti Google) |
| `email` | string | Dall'account Auth |
| `role` | string | `base` \| `segretario` \| `reviewer` \| `admin` |
| `created_at` | timestamp | `serverTimestamp()` |

#### `events/{autoId}`
Scritto da [events.js:154-168](public/js/events.js#L154-L168).
| Campo | Tipo | Note |
|---|---|---|
| `title` | string | Può essere vuoto (non validato) |
| `description` | string | |
| `type` | string | `riunione` \| `uscita` \| `campo` \| `evento` |
| `location` | string \| null | Nome restituito da Nominatim o testo libero |
| `location_lat`, `location_lng` | number \| null | |
| `start_date`, `end_date` | string | Formato `YYYY-MM-DDTHH:mm` (valore di `datetime-local`), **ora locale senza fuso** |
| `created_by` | string (uid) | Solo in creazione |
| `created_at` | timestamp | Solo in creazione |

#### `tasks/{autoId}`
Scritto da [tasks.js:154-166](public/js/tasks.js#L154-L166).
| Campo | Tipo | Note |
|---|---|---|
| `title`, `description` | string | |
| `status` | string | `pending` \| `in_progress` \| `completed` \| `cancelled` |
| `priority` | string | `low` \| `medium` \| `high` |
| `due_date` | string \| null | `YYYY-MM-DD` |
| `assigned_to` | string (uid) \| null | |
| `visible` | boolean | `false` = eliminato logicamente |
| `created_by`, `created_at` | uid, timestamp | Solo in creazione |

#### `polls/{autoId}`
Scritto da [polls.v2.js:294-303](public/js/polls.v2.js#L294-L303).
| Campo | Tipo | Note |
|---|---|---|
| `question` | string | |
| `options` | array\<string\> | ≥ 2 elementi |
| `deadline` | string | `YYYY-MM-DDTHH:mm`, ora locale |
| `votes` | map\<uid, number\> | Valore = indice dell'opzione scelta |
| `created_by`, `created_at` | uid, timestamp | |

#### `reports/{autoId}`
Scritto da [dashboard.js:199-204](public/js/dashboard.js#L199-L204).
| Campo | Tipo | Note |
|---|---|---|
| `meeting_date` | string | `YYYY-MM-DD` |
| `content` | string | Testo libero, multilinea |
| `created_by`, `created_at` | uid, timestamp | |

#### `permissions/{ruolo}`
Il document ID è `base`, `segretario`, `reviewer` o `admin`. I default sono in [admin.js:337-360](public/js/admin.js#L337-L360).
| Chiave | Default | Applicata da qualche parte? |
|---|---|---|
| `event_create`, `event_edit`, `event_delete` | `true` tranne `base` | No |
| `event_field_title` … `event_field_end_date` (6 chiavi) | `true` tranne `base` | No |
| `task_create`, `task_delete` | `true` tranne `base` | No |
| `task_edit` | `true` per tutti | No |
| `task_field_title`, `task_field_description`, `task_field_status` | `true` per tutti | No |
| `task_field_priority`, `task_field_due_date`, `task_field_assigned` | `true` tranne `base` | No |
| `poll_create` | `true` tranne `base` | No (la creazione usa una lista di ruoli fissa nel codice) |
| `poll_vote` | `true` per tutti | No |
| `poll_delete` | solo `admin` | No |
| `report_create` | `true` tranne `base` | **Sì**, solo per mostrare il pulsante in Dashboard ([dashboard.js:16](public/js/dashboard.js#L16)) |

### 3.8 Firestore Security Rules

File: [firestore.rules](firestore.rules). Funzioni di supporto:

| Funzione | Condizione |
|---|---|
| `isAuthenticated()` | `request.auth != null` |
| `isAdmin()` | `users/{auth.uid}.role == 'admin'` |
| `isReviewer()` | `role in ['admin', 'reviewer']` |
| `canManageReports()` | `role in ['admin', 'reviewer', 'segretario']` |

| Collection | read | create | update | delete |
|---|---|---|---|---|
| `users` | autenticato | **autenticato, senza vincoli** | admin | admin |
| `events` | autenticato | reviewer+ | reviewer+ o autore | reviewer+ o autore |
| `tasks` | autenticato | reviewer+ | reviewer+, autore o assegnatario | reviewer+ o autore |
| `permissions` | autenticato | admin | admin | admin |
| `polls` | autenticato | segretario, reviewer, admin | **qualsiasi autenticato** | admin |
| `reports` | autenticato | segretario, reviewer, admin | *(negato: nessuna regola)* | admin |

Osservazioni:

- I ruoli si leggono dal documento `users/{uid}` con `get()`: ogni valutazione costa una lettura in più.
- Nessuna regola valida lo **schema** (campi ammessi, tipi) né **quali campi** cambiano in un update.
- Nessuna regola controlla `request.auth.token.email_verified`.
- Le criticità sono descritte nel [§4](#4-rischi-bug-e-limitazioni-note) (R1, R3, R4, R7).

### 3.9 Indici

[firestore.indexes.json](firestore.indexes.json) non definisce indici compositi. Le query usate (un solo `where` di uguaglianza oppure un solo `orderBy`, più `limit`) sono coperte dagli indici single-field automatici di Firestore.

### 3.10 Firebase Hosting

[firebase.json](firebase.json):

- **Root pubblica**: `public/`. Sono esclusi i file nascosti, `firebase.json` e `node_modules`.
- **Rewrite**: `**` → `/index.html` (fallback SPA).
- **Header**:
  - tutti i `**/*.js`: `Cache-Control: no-cache, no-store, must-revalidate`;
  - `/sw.js`: in più `max-age=0` e `Service-Worker-Allowed: /`.
- Non sono configurati header di sicurezza (Content-Security-Policy, X-Frame-Options / frame-ancestors, Referrer-Policy, Permissions-Policy): vedi R13.

### 3.11 Service worker

[sw.js](public/sw.js), versione "v7 — NO CACHE":

| Evento | Comportamento |
|---|---|
| `install` | `skipWaiting()` |
| `activate` | Elimina **tutte** le cache, poi `clients.claim()` |
| `fetch` | Ignora le richieste `.css` e quelle con "bootstrap" nell'URL. Tutte le altre passano dalla rete (`fetch`); alle risposte `.js` aggiunge header no-cache. Se la rete fallisce risponde `503 "Offline"` |
| `message` | `skipWaiting` → attiva subito; `clearCache` → svuota le cache |

Lato pagina ([index.html:152-183](public/index.html#L152-L183)): il SW controlla aggiornamenti ogni 60 secondi e, quando ne trova uno, ricarica la pagina, sia allo stato `installed` sia su `controllerchange`. È disponibile `window.clearAllCaches()` da console per deregistrare il SW e svuotare le cache.

Scopo evidente della scelta: evitare che i client restino su versioni vecchie del JS. Il prezzo è che l'app non funziona offline. Il SW serve in pratica solo a soddisfare i criteri di installabilità PWA.

### 3.12 Configurazione e ambienti

- **Progetto Firebase**: alias `default` in [.firebaserc](.firebaserc). C'è un solo ambiente: non esiste separazione dev/staging/prod.
- **Configurazione web**: scritta direttamente in [config.js](public/js/config.js). Non esistono variabili d'ambiente né build.
- **Prerequisiti in console Firebase**:
  - Authentication con i provider *Email/Password* e *Google* abilitati;
  - template dell'email di verifica;
  - domini autorizzati per il popup Google (il dominio di Hosting è incluso di default; `localhost` serve per i test locali).

### 3.13 Sviluppo locale e deploy

Prerequisiti: Node.js e Firebase CLI (`npm install -g firebase-tools`), poi `firebase login`.

```bash
# Server locale dei file statici, collegato al progetto Firebase REALE (Auth e Firestore di produzione)
firebase serve --only hosting
# oppure
firebase emulators:start --only hosting
```

> Attenzione: il codice non chiama mai `connectFirestoreEmulator` / `connectAuthEmulator`. Anche avviando gli emulatori di Firestore e Auth, l'app in locale **scrive sul database di produzione**. Per sviluppare in isolamento bisogna aggiungere questi collegamenti in `config.js` quando l'host è `localhost`.

```bash
# Deploy
firebase deploy                          # hosting + regole + indici
firebase deploy --only hosting
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes
```

Il repository non contiene test automatici, linter, formatter né pipeline CI.

### 3.14 Storia del repository e branch

| Branch | Contenuto |
|---|---|
| `master` | Prima versione (fino al commit `faa714c`): backend **Python** con struttura `main.py`, `routers/`, `models/`, `schemas/`, template HTML server-side, `schema.sql`, Docker. Non è più l'app in uso |
| `firebase` | Riscrittura serverless su Firebase (dal commit `37eaabc` "firebase develop"), poi PWA, resoconti e sondaggi |

Restano tracce della versione Python: la sezione "Old files" di [.gitignore](.gitignore#L25-L38), [.vscode/launch.json](.vscode/launch.json) (attach di debugpy su `/app`) e le cartelle locali `.venv/` e `__pycache__/`.

---

## 4. Rischi, bug e limitazioni note

Severità: **Alta** = sfruttabile da un utente registrato con impatto su riservatezza o integrità dell'intero sistema; **Media** = impatto limitato o che richiede condizioni particolari; **Bassa** = qualità, costi, UX. Le correzioni suggerite sono indicazioni: prima di applicarle vanno valutate e approvate secondo il change management.

| ID | Sev. | Rif. CWE / OWASP | Dove | Problema | Correzione suggerita |
|---|---|---|---|---|---|
| R1 | **Alta** | CWE-269, CWE-285 / A01 Broken Access Control | [firestore.rules:22](firestore.rules#L22) | `users` create consente a qualsiasi utente autenticato, anche con email non verificata, di creare un documento utente con **qualsiasi ID e qualsiasi `role`**. Chi crea il proprio documento prima che lo faccia l'app può assegnarsi il ruolo `admin` (escalation di privilegi) | `allow create: if request.auth.uid == userId && request.resource.data.role == 'base' && request.resource.data.keys().hasOnly(['name','email','role','created_at'])` |
| R2 | **Alta** | CWE-79 / A03 Injection (Stored XSS) | Tutti i `render*` e le modali, ad esempio [dashboard.js:40](public/js/dashboard.js#L40), [dashboard.js:151](public/js/dashboard.js#L151), [tasks.js:18](public/js/tasks.js#L18), [polls.v2.js:68](public/js/polls.v2.js#L68), [events.js:364](public/js/events.js#L364) | I dati inseriti dagli utenti (titoli, descrizioni, nomi utente, domande e opzioni dei sondaggi, testo dei resoconti) e quelli da Nominatim finiscono in `innerHTML` e in attributi `onclick` inline **senza escaping**. Il nome scelto in registrazione basta a chiunque per iniettare codice che verrà eseguito nel browser degli altri utenti, admin compresi. Il resoconto è anche interpolato in un template literal JS dentro `onclick`, che è un contesto di esecuzione | Funzione di escape HTML centralizzata (oppure `textContent` / DOM API); niente dati negli handler inline, solo ID con lookup; valutare una CSP restrittiva (R13) |
| R3 | Media | CWE-285 / A01 | [firestore.rules:47](firestore.rules#L47) | `polls` update aperto a ogni autenticato: si possono alterare domanda, opzioni, scadenza e **i voti altrui** | Consentire l'update solo se `diff(...).affectedKeys().hasOnly(['votes'])` e se cambia solo la chiave `votes[request.auth.uid]`, entro la scadenza; separare l'update admin (scadenza) |
| R4 | Media | CWE-287 / A07 | [firestore.rules](firestore.rules), [auth.js:8](public/js/auth.js#L8) | La verifica dell'email è controllata solo dall'interfaccia: un account non verificato può leggere e scrivere tramite SDK quanto le regole consentono | Aggiungere `request.auth.token.email_verified == true` a `isAuthenticated()` |
| R5 | Media | CWE-362 (race condition, lost update) | [polls.v2.js:493-496](public/js/polls.v2.js#L493-L496) | Il voto legge la mappa `votes` e la riscrive tutta: con voti simultanei uno sovrascrive l'altro | `updateDoc(pollDoc, { ['votes.' + uid]: index })`, aggiornando solo il campo dell'utente |
| R6 | Media | CWE-284 / A04 Insecure Design | [admin.js:331-470](public/js/admin.js#L331-L470) | La matrice permessi dà l'impressione di controllare le azioni, ma solo `report_create` è usato, e solo per nascondere un pulsante. Le regole lavorano solo sui ruoli. Un admin che toglie un permesso **non ottiene alcun effetto** | Decidere un unico modello (ruoli fissi oppure permessi configurabili) e applicarlo nelle regole; oppure rimuovere la matrice |
| R7 | Media | GDPR, minimizzazione (art. 5.1.c) | [firestore.rules:21](firestore.rules#L21) | Ogni autenticato può leggere tutti i documenti `users`, email comprese. Inoltre i sondaggi espongono i nomi dei votanti | Separare i dati pubblici (nome) da quelli riservati (email); limitare la lettura delle email agli admin; informare gli utenti che i voti sono nominativi. Da validare con il DPO |
| R8 | Media | Bug funzionale (fuso orario) | [events.js:125-132](public/js/events.js#L125-L132), [events.js:227](public/js/events.js#L227), [polls.v2.js:224-227](public/js/polls.v2.js#L224-L227) | I valori di default e `min` dei campi `datetime-local` sono calcolati con `toISOString()` (UTC) ma interpretati come ora locale. In Italia (UTC+1/+2) il default "ora + 1 h" corrisponde a "ora" o "ora − 1 h" locale, quindi salvando il default si ottiene l'errore "almeno 1 ora dopo adesso" **(dedotto, non verificato a runtime)** | Formattare la data in ora locale, ad esempio con `getFullYear()/getMonth()/...`, oppure sottraendo `getTimezoneOffset()` prima di `toISOString()` |
| R9 | Bassa | Integrità | [admin.js:308-312](public/js/admin.js#L308-L312) | "Elimina utente" non cancella l'account Auth: la persona può rientrare e viene ricreata come `base` | Disabilitare o eliminare l'account con l'Admin SDK (richiede una Cloud Function) oppure introdurre uno stato "bloccato" verificato nelle regole |
| R10 | Bassa | CWE-285 | [firestore.rules:35](firestore.rules#L35), [tasks.js:174](public/js/tasks.js#L174) | L'assegnatario di un task può modificarne tutti i campi e "eliminarlo" (l'eliminazione logica è un update) | Limitare i campi modificabili dall'assegnatario (ad esempio solo `status`) con `affectedKeys()` |
| R11 | Bassa | UX / gestione errori | [events.js:19](public/js/events.js#L19), [tasks.js:32](public/js/tasks.js#L32), `save*` | I pulsanti di creazione sono visibili anche a ruoli che le regole bloccano; i salvataggi non hanno `try/catch`, quindi in caso di errore non c'è nessun messaggio e la modale resta aperta | Nascondere i pulsanti in base al ruolo e gestire gli errori con un messaggio all'utente |
| R12 | Bassa | Costi / prestazioni | [events.js:174](public/js/events.js#L174), [tasks.js:128](public/js/tasks.js#L128), [polls.v2.js:309](public/js/polls.v2.js#L309), [dashboard.js:7-9](public/js/dashboard.js#L7-L9) | Per aprire un singolo elemento l'app legge **l'intera collection**; Dashboard e Calendario leggono tutti gli eventi e i resoconti senza limiti. Le letture crescono con i dati (piano Spark: 50K letture al giorno) | `getDoc(doc(db, 'events', id))`; filtri per data e `limit()` nelle query |
| R13 | Bassa | A05 Security Misconfiguration, A08 | [firebase.json](firebase.json), [index.html:24](public/index.html#L24) | Mancano gli header di sicurezza (CSP, frame-ancestors, ecc.); gli script CDN sono caricati senza Subresource Integrity; App Check non è attivo | Aggiungere header in `firebase.json`; SRI per Bootstrap; valutare App Check |
| R14 | Bassa | Bug UI | [auth.js:39](public/js/auth.js#L39) | La voce "Admin" viene aggiunta con `innerHTML +=` e mai rimossa: dopo logout e login con un altro utente nella stessa sessione resta visibile, oppure compare duplicata | Ricostruire il menu a ogni cambio di stato dell'autenticazione |
| R15 | Bassa | Robustezza | [polls.v2.js:28](public/js/polls.v2.js#L28) | In `renderPolls` il fallback sul nome usa `u.email.split(...)` senza controllare che `email` esista: un documento utente senza email blocca il rendering della pagina | Usare lo stesso fallback protetto di `showPollDetails` |
| R16 | Info | — | [sw.js](public/sw.js) | La PWA non funziona offline (scelta voluta, vedi §3.11) | — |
| R17 | Info | — | — | Nessun test, lint o CI; nessun ambiente di sviluppo separato; in locale l'app usa il database di produzione (§3.13) | — |
| R18 | Info | — | [admin.js:12](public/js/admin.js#L12) | `window.db` esposto globalmente: non aggiunge rischio reale, perché l'SDK è comunque accessibile dal client, ma è un residuo di debug | Rimuovere |

**Priorità consigliata**: R1 e R2 per prime, perché insieme permettono a un qualsiasi utente registrato di ottenere il controllo dell'applicazione; poi R4, R3 e R5. Gli interventi sulle Security Rules vanno provati con l'emulatore Firestore e con test delle regole prima del deploy.

---

## 5. Discrepanze tra README e codice

| README | Codice reale |
|---|---|
| "incolla la configurazione in `public/js/app.js`" | La configurazione è in [public/js/config.js](public/js/config.js) |
| La struttura elenca solo `app.js` | I moduli sono 8 (§3.2) |
| Ruoli: Admin, Reviewer, Base | C'è anche `segretario` |
| Tipo evento `consiglio` | Il form prevede `evento`; `consiglio` non compare nel codice |
| "Real-time: aggiornamenti automatici" | Non ci sono listener `onSnapshot`; i dati si aggiornano solo cambiando pagina |
| "Kanban board" | Board a colonne senza drag & drop: lo stato si cambia dalla modale |
| Mancano le collection `polls` e `reports` | Esistono (§3.7) |
| "Gli utenti possono modificare solo i propri task" | Possono modificare i task di cui sono autori o assegnatari; reviewer e admin tutti |
| `firebase functions:log` | Il progetto non usa Cloud Functions |
| Login solo Email/Password | Anche login Google |

---

## 6. Glossario

| Termine | Significato |
|---|---|
| Clan | Unità scout AGESCI della branca Rover/Scolte |
| Uscita / Campo | Attività esterna breve / di più giorni |
| Resoconto | Verbale testuale di una riunione |
| Eliminazione logica | Il dato resta nel database ma viene nascosto (`visible: false`) |
| Security Rules | Regole dichiarative di Firestore, valutate lato server a ogni lettura e scrittura: sono l'unico controllo d'accesso reale dell'app |
| SPA | Single Page Application: una sola pagina HTML il cui contenuto cambia via JavaScript |
| PWA | Progressive Web App: sito installabile come app grazie a manifest e service worker |
