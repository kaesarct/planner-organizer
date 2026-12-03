# Trec1 Planner

Planner della Comunità Capi: resoconti delle riunioni, incarichi e link al Google Calendar condiviso.
Angular + Firebase (piano gratuito Spark), senza server.

- Produzione: https://trec1planner.web.app
- Progetto Firebase: `clan-planner-a7091`, sito Hosting `trec1planner`

## Requisiti

- Node.js ≥ 22.22.3 (richiesto da Angular 22)
- Firebase CLI (`npm install -g firebase-tools`)
- Java ≥ 21, per l'emulatore di Firestore

## Sviluppo in locale

In sviluppo l'app usa solo gli emulatori, con il progetto fittizio `demo-trec1planner`: non può raggiungere i dati di produzione.

```bash
npm install
npm run emulators   # terminale 1: emulatori Auth e Firestore (UI su http://127.0.0.1:4000)
npm start           # terminale 2: app su http://localhost:4200
```

In sviluppo l'accesso passa dall'emulatore Auth: "Accedi con Google" apre una finestra in cui si crea un account finto, e i link via email non vengono spediti ma compaiono nella UI degli emulatori (http://127.0.0.1:4000/auth). I capi invitati e `config/admin` si creano dalla stessa UI (http://127.0.0.1:4000/firestore).

## Test e build

```bash
npm test             # test dei componenti Angular
npm run test:rules   # test delle Security Rules: richiede "npm run emulators" acceso
npm run build
```

I test delle regole svuotano il database dell'emulatore a ogni caso: i dati inseriti a mano in sviluppo vanno persi.
L'emulatore ricarica da solo `firestore.rules` quando il file cambia.
Non si usa `firebase emulators:exec` perché su Windows lascia acceso il processo Java dell'emulatore, che occupa la porta 8080.

## Pubblicazione

```bash
npm run build
firebase deploy --only firestore:rules
firebase deploy --only hosting:trec1planner
```

Le Security Rules vanno pubblicate solo dopo che i loro test passano sull'emulatore.

### Configurazione della Console (una volta sola)

- **Authentication → Metodo di accesso**: Google attivo; "Email/password" attivo con "Link via email (accesso senza password)" attivo.
- **Authentication → Impostazioni → Domini autorizzati**: `trec1planner.web.app`.
- **Authentication → Impostazioni → Azioni utente**: protezione dall'enumerazione delle email attiva.
- **Impostazioni progetto → Generali → Nome pubblico**: "Trec1 Planner" (compare nel popup di Google).
- **Firestore → documento `config/admin`** con il campo `uid` (stringa) uguale all'UID dell'account amministratore (Authentication → Utenti). Da creare dopo il primo accesso dell'amministratore. Poi l'amministratore chiede l'accesso per sé dalla pagina "non invitato" e lo approva dalla pagina Amministrazione.

### Header di sicurezza

Sono in `firebase.json` (CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`). Se si aggiunge un servizio esterno va aggiunto alla CSP. Attenzione: le richieste passano dal service worker, che obbedisce a `connect-src`: anche gli script esterni (es. `apis.google.com`) devono comparire lì, altrimenti il service worker risponde 504. L'emulatore di Hosting non applica gli header: vanno verificati sul sito pubblicato. La build non incorpora CSS critico inline (`inlineCritical: false`) perché richiederebbe uno script inline vietato dalla CSP.

## Configurazione Firebase

In produzione l'app legge la configurazione da `/__/firebase/init.json`, fornito da Firebase Hosting: nel codice non c'è nessuna chiave.

## Vincolo di costo

Si usano solo servizi gratuiti del piano Spark, che non ha un metodo di pagamento collegato: oltre le quote il servizio si ferma, ma non c'è addebito. **Non passare al piano Blaze.** Non disponibili su Spark: Cloud Functions, Cloud Storage, accesso via SMS.

## Scelte tecniche

| Scelta | Motivo |
| --- | --- |
| Firestore Lite (`firebase/firestore/lite`) | Pacchetto iniziale da 750 KB a 401 KB. Niente aggiornamenti in tempo reale né cache offline, che la prima versione non richiede. Per averli: passare gli import a `firebase/firestore` |
| Firebase JS SDK senza AngularFire | Una dipendenza in meno |
| Nessun server | Le Security Rules sono l'unico controllo d'accesso |
| Font di sistema | Nessuna richiesta a Google Fonts (indirizzo IP a terzi) e nessun file da scaricare |

## Rischi accettati

| Data | Rischio | Motivazione | Ricontrollo |
| --- | --- | --- | --- |
| 2026-12-02 | `npm audit`: 4 vulnerabilità "high" in `@grpc/grpc-js` 1.9.x (GHSA-m9gg-hp2v-232j, GHSA-f596-whhp-79r4), dipendenza di `@firebase/firestore` | La libreria serve solo alla versione Node.js di Firestore e non entra nel pacchetto per il browser (verificato sulla build); le falle riguardano comportamenti lato server. La correzione proposta da npm riporterebbe Firebase alla 9.14 | A ogni aggiornamento di `firebase` |
| 2026-12-03 | CSP con `style-src 'unsafe-inline'` | Angular e Material inseriscono stili a runtime e Firebase Hosting non può generare un nonce per richiesta; gli script restano limitati a `'self'` e `apis.google.com` | Se si passa a un hosting con server |
| 2026-12-03 | Le regole controllano che gli incarichi abbiano da 1 a 10 responsabili, ma non il contenuto di ciascuno (le regole non hanno cicli) | Solo i capi, persone fidate, possono scrivere, e possono già riscrivere qualsiasi resoconto; un valore sbagliato rende l'incarico invisibile in "I miei", senza esporre dati | Se i capi diventano molti o meno conosciuti |
| 2026-12-03 | L'elenco dei resoconti legge tutti i documenti a ogni apertura, senza paginazione | Con circa 50 riunioni l'anno sono 50 letture per apertura, contro 50.000 gratuite al giorno | Oltre qualche centinaio di resoconti |
| 2026-12-03 | Link al Google Calendar del Gruppo scritto nel codice, in un repository pubblico | Scelta dell'utente: il calendario è pubblico e l'indirizzo è del Gruppo, non di una persona. Gli eventi non devono contenere dati personali | Se il calendario smette di essere pubblico |
| 2026-12-03 | Il link via email richiede il provider "Email/password": chiunque può creare un account con password | Senza email verificata le regole negano tutto; anche verificando l'email si può solo chiedere l'accesso, come con Google, e l'ingresso resta soggetto all'approvazione dell'amministratore | — |
