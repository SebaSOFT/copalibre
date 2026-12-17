---
title: 'Per iniziare: self-hosting'
description: Esegui CopaLibre dal sorgente su Windows, macOS o Linux, poi scegli tra una topologia di distribuzione con reverse proxy o Kubernetes.
capabilities:
  - platform/self-hosted-deployment
  - platform/email-notifications
  - platform/security-assurance
roles:
  - super-admin
---

Questa pagina avvia un checkout appena scaricato sulla tua macchina o server, poi spiega i due modi
supportati per metterlo davanti a traffico reale. Per il riferimento dei comandi CLI vedi
[Installazione](/help/cli/installation/); per i dettagli su backup/ripristino e dati persistenti vedi
`docs/self-hosting.md` nel repository.

## 1. Prerequisiti, per piattaforma

Servono Docker, Docker Compose v2 e Git. Il wrapper del sorgente richiede anche Node.js 24 e Corepack sull’host. Il binario autonomo non richiede Node.js; vedi [Installazione](/it/help/cli/installation/).

**Linux** — installa Docker Engine e il plugin Compose dal gestore pacchetti della tua distribuzione
o dal [repository ufficiale di Docker](https://docs.docker.com/engine/install/) (`docker-ce`,
`docker-compose-plugin`). Aggiungi il tuo utente al gruppo `docker` così `./copalibre` non ha bisogno
di `sudo`.

**macOS** — installa [Docker Desktop](https://docs.docker.com/desktop/install/mac-install/) (Apple
Silicon o Intel). Funziona anche Colima con le CLI standalone `docker`/`docker-compose`, se preferisci
non eseguire Docker Desktop.

**Windows** — installa [Docker Desktop](https://docs.docker.com/desktop/install/windows-install/) con
il **backend WSL2** abilitato, ed esegui ogni comando qui sotto da una distro WSL2 (Ubuntu è quella
meglio testata), non da PowerShell o `cmd.exe` direttamente. `./copalibre` è uno script `sh` POSIX;
WSL2 gli dà una vera shell e permette all'integrazione WSL di Docker Desktop di esporgli il daemon
senza configurazione di rete aggiuntiva. Git Bash può eseguire `sh copalibre <command>` all'occorrenza,
ma i percorsi di mount dei volumi e i permessi dei file sono più prevedibili sotto WSL2 — preferiscilo
per qualsiasi cosa oltre a un rapido test locale.

## 2. Eseguilo dal sorgente

Compila entrambe le immagini dalla radice del repository, poi inizializza una directory vuota:

```bash
git clone https://github.com/SebaSOFT/copalibre.git
cd copalibre
docker build --target runtime -t copalibre:local .
docker build --target web -t copalibre-web:local .
mkdir my-league && cd my-league
../copalibre init
```

Prima dell’avvio modifica `.env`: usa `COPALIBRE_IMAGE=copalibre:local` e `COPALIBRE_WEB_IMAGE=copalibre-web:local` per queste immagini. Altrimenti `init` seleziona le immagini pubblicate della versione CLI. Sostituisci password di sviluppo e token di bootstrap; configura identità, email e URL pubblici. Imposta `GARAGE_RPC_SECRET` con `openssl rand -hex 32`; Compose interpola questo valore obbligatorio anche con lo storage opzionale disattivato.

```bash
../copalibre doctor
../copalibre start
../copalibre status
../copalibre restart
../copalibre stop
../copalibre create-admin --organization-alias my-league --organization-name "My League" --email admin@example.com
```

Usa copalibre status per controllare container e gateway. copalibre restart verifica PostgreSQL e doctor prima di avviare di nuovo i servizi. copalibre stop mantiene i volumi; --down rimuove container e reti. In modalità Kubernetes, start/stop/restart mostrano istruzioni Helm o kubectl.

Il gateway espone HTTP su `http://localhost:8080` (`COPALIBRE_PORT`). Compose espone anche le porte dei servizi; limitane l’accesso sull’host e sulla rete. TLS termina al proxy perimetrale.

## 3. Scegli come esporlo

### Opzione A — host singolo, reverse proxy al confine

Instrada il dominio applicativo verso `gateway:80` nella rete Compose, oppure `127.0.0.1:8080` per un proxy sull’host. Il gateway gestisce API, autenticazione, SSE e web sulla stessa origine; il contenitore web inoltra le pagine dinamiche a `web-ssr`. Usa `deploy/proxy/Caddyfile` o `deploy/proxy/nginx.conf`, configura TLS e URL pubblici e disattiva il buffering SSE. I domini API/events separati sono facoltativi con un’origine unica.

CopaLibre non carica font, script né stili da un'altra origine. Il container web serve i propri file di font sotto `/_astro/` come `font/woff2` e `font/woff`. Mantieni questi percorsi dietro il proxy con il loro `Content-Type`: una regola per file statici di un pannello di hosting per `.woff2`, `.css` o `.js` rompe l'applicazione.

Ogni pagina applica una politica di sicurezza dei contenuti: girano solo gli script della build e il browser si connette solo all'origine dell'applicazione. Con un provider OIDC esterno, configuralo tramite `copalibre init` (lo chiede, oppure usa `--oidc-issuer` e `--oidc-client-id`); `init` imposta `COPALIBRE_CSP_IDENTITY_ORIGIN` per consentire l'accesso. Lascia passare l'intestazione `Content-Security-Policy` invariata attraverso il proxy; `copalibre doctor --check-proxy` lo verifica.

L'accesso a Control imposta tre cookie strettamente necessari, nessuno sulle pagine pubbliche: il cookie di sessione (`__Host-copalibre_session` con HTTPS, `copalibre_session` con HTTP semplice), che conserva il token di accesso dove nessuno script può leggerlo; `copalibre_csrf`; e, per l'accesso con email e password, `copalibre_refresh_token`. Non richiedono alcun avviso di consenso. `copalibre init` chiede se si usa HTTPS e scrive `COPALIBRE_SESSION_COOKIE_SECURE`; mantieni `/api` e `/events` sul nome host di Control e lascia passare `Set-Cookie` invariato attraverso il proxy.

```bash
../copalibre doctor --check-proxy --proxy-url https://app.example/events/proxy-check
```

L'API e gli eventi si fidano di `X-Forwarded-For` solo da loopback e reti private. Un proxy con indirizzo pubblico va indicato in `COPALIBRE_TRUSTED_PROXIES`; un intervallo che copre tutti gli indirizzi viene rifiutato. Una raffica di richieste rifiutate dallo stesso account, 20 in dieci minuti per impostazione predefinita (`COPALIBRE_SECURITY_ALERT_THRESHOLD`), genera un avviso di sicurezza: una riga di log e un'email a `COPALIBRE_SECURITY_ALERT_EMAIL` se è impostato.

### Opzione B — Kubernetes (da K3s a cluster enterprise)

Per distribuzioni multi-nodo, scalate orizzontalmente, o su infrastruttura gestita, un chart Helm
(`deploy/helm/copalibre/`) distribuisce le stesse immagini, contratto d'ambiente, controlli di
salute e processo di migrazione dell'installazione Compose — installarlo con i valori predefiniti si
comporta in modo identico al solo chart base.

Esegui Helm dalla radice del repository dopo aver configurato `my-values.yaml` con database, identità, email e URL pubblici. Usa una versione già pubblicata per entrambe le immagini; 2.0.10 sarà disponibile dopo la pubblicazione.

```bash
cd ..
helm show values deploy/helm/copalibre/ > my-values.yaml
```

```bash
helm install my-copalibre deploy/helm/copalibre/ -f my-values.yaml \
  --set image.repository=ghcr.io/sebasoft/copalibre --set-string image.tag=2.0.10 \
  --set web.image.repository=ghcr.io/sebasoft/copalibre-web --set-string web.image.tag=2.0.10
```

Aggiungi questi gruppi `values.yaml` additivi, disattivati per impostazione predefinita, secondo le
necessità — nessuno richiede un fork del template:

- **`autoscaling`** — HPA per ruolo (`api` sul tasso di richieste HTTP, `events` sulle connessioni SSE
  attive, `worker` sulla profondità/età della coda outbox) — richiede un adattatore di metriche
  personalizzate (Prometheus Adapter, KEDA); nessuno di questi tre segnali è una metrica Kubernetes
  nativa.
- **`podDisruptionBudget`** e **`affinity.antiAffinity`** — protezione dalle interruzioni e
  distribuzione flessibile tra i nodi, indipendente dall'autoscaling.
- **`networkPolicy`** — negazione predefinita per ruolo, con `publicRoles` (predefinito `api`,
  `events`, più `web` sempre) aperto al traffico esterno.
- **`ingress`** — richiede un ingress controller e, per il TLS automatico, cert-manager.
- **`externalSecrets`** — richiede l'External Secrets Operator; ottiene `DATABASE_URL`, le credenziali
  `COPALIBRE_OBJECT_STORAGE_*`, ecc. dal tuo vero secret store invece che da un semplice manifesto
  `Secret`.

PostgreSQL gestito, storage a oggetti compatibile S3 (AWS S3, Garage, R2, B2), o un percorso VM gestita
(Kamal, `docs/deployment/kamal.md`) sono tutte configurazioni, non modifiche al codice —
`packages/persistence` li supporta già genericamente. Valida qualsiasi modifica al chart localmente su
un cluster multi-nodo usa e getta prima di toccarne uno reale:

```bash
k3d cluster create --config deploy/helm/k3s-dev-cluster.yaml
```

Elenco completo dei prerequisiti e le evidenze misurate di failover multi-nodo, backup-ripristino e
sicurezza degli upgrade su cui si basa questa affermazione: `docs/deployment/enterprise-kubernetes.md`
nel repository.

## 4. Email di notifica

L'attività di tornei e organizzazione viene segnalata via email tramite il provider configurato per gli inviti (`COPALIBRE_EMAIL_PROVIDER`); non serve alcuna altra impostazione. Nell'ambiente di sviluppo le email arrivano in Mailpit.

- Un nuovo torneo e un nuovo club vengono segnalati agli amministratori dell'organizzazione.
- Una nuova iscrizione, e un club che invia la propria rosa, vengono segnalati agli amministratori dell'organizzazione e agli amministratori di quel torneo. Chi ha causato l'evento non riceve l'email.
- Le email usano la lingua principale dell'organizzazione, riportano emblema e nome nell'intestazione e sono firmate CopaLibre con un link a [www.copalibre.app](https://www.copalibre.app).
- Le importazioni CSV e `copalibre dev demo` non inviano email.
- La stessa email non viene mai inviata due volte allo stesso destinatario. Se un provider va in timeout prima di confermare, quell'email non viene reinviata, quindi può mancare anziché essere duplicata.
- Chi gestisce l'installazione può vedere quante email potrebbero essere mancate: il worker conta ogni tentativo di invio per esito (inviata, già inviata, rifiutata, sconosciuto) nella risposta di `/jobs/metrics`, sotto `emailDelivery`, e registra ogni esito sconosciuto senza l'indirizzo del destinatario. Un `unknown` diverso da zero merita un allarme; i contatori ripartono da zero al riavvio del worker.

## 5. Prossimi passi

- [Il tuo primo torneo](/help/getting-started/) — crea e pubblica una competizione una volta attiva
  l'installazione.
- [Operatività e tracciabilità](/help/operations/) — gestire le partite e correggere i risultati in
  sicurezza.
- [Riferimento CLI](/help/cli/commands/) — ogni sottocomando `copalibre`, inclusi `backup`, `restore`
  e `upgrade-check`.
