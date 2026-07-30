# UF14 - Migrazione Architetturale

Documentazione per l'esame UF14. Task 1 sul branch `migrazione/task-1`, task 2 sul branch `migrazione/task-2` (creato a partire da `migrazione/task-1`).

## Task 1: Isolamento Infrastrutturale

### Situazione di partenza

Nel `docker-compose.yml` originale non erano definite reti personalizzate, quindi Docker Compose mette automaticamente tutti i container nella stessa rete di default. Questo vuol dire che ogni container può vedere e contattare qualsiasi altro container, compreso il database. In più il servizio `db` aveva anche la porta 5432 pubblicata verso l'host (`ports: - "5432:5432"`), quindi era raggiungibile pure da fuori Docker.

Il problema: se uno dei frontend (es. `fe-prod`) viene compromesso, chi lo controlla può provare a connettersi direttamente al database senza passare dal backend, perché sono sulla stessa rete e si vedono tra loro.

```
prima:
[host] --80/8080/8999--> gateway --> fe-prod / fe-test / fe-sio
                                  --> backend --> db
tutti nella stessa rete: fe-prod può raggiungere db direttamente
db raggiungibile anche dall'host esterno sulla 5432
```

### Cosa ho cambiato

Nel `docker-compose.yml` ho aggiunto due reti:

- `frontend-net`: ci stanno solo `fe-prod`, `fe-test`, `fe-sio`
- `backend-net`: ci stanno `backend` e `db`

Il `gateway` è l'unico servizio collegato a entrambe le reti, perché deve girare le richieste sia verso i frontend che verso il backend. Ho dato a ogni servizio la sua lista di `networks:` esplicita, così nessuno finisce più sulla rete di default di Compose.

Ho anche tolto `ports: - "5432:5432"` dal servizio `db`: prima era raggiungibile anche da fuori Docker, ora solo dal `backend`, che è l'unico altro servizio sulla `backend-net`.

```
dopo:
frontend-net: fe-prod, fe-test, fe-sio
backend-net: backend, db
gateway: collegato a entrambe, unico con porte pubblicate verso l'host (80, 8080, 8999)
```

Non ho dovuto modificare `gateway/default.conf`: usa già i nomi dei servizi/container (`fe-prod`, `sio-backend`, ecc.) e questi restano risolvibili perché il gateway è collegato a entrambe le reti.

### Perché farlo

Il motivo è la sicurezza: nel database ci sono i dati dei pazienti, quindi se un frontend viene bucato non deve poter arrivare fino al DB. Con due reti separate, per `fe-prod` il database semplicemente non esiste a livello di rete: non riesce nemmeno a risolverne il nome. Anche riuscendo a compromettere un container frontend, un aggressore non avrebbe nessuna strada di rete verso i dati sensibili.

C'è anche il discorso della porta 5432 aperta sull'host: prima chiunque sulla rete locale (non solo dentro Docker) poteva provare a connettersi al database. Ora l'unico modo per raggiungerlo è passare dal backend.

### Come testare

Con lo stack avviato (`docker compose up -d --build`):

**1. Solo il gateway deve pubblicare porte**

```bash
docker compose ps --format "table {{.Name}}\t{{.Ports}}"
```

Solo `sio-gateway` deve avere porte nel formato `0.0.0.0:80->80/tcp`. Gli altri container devono mostrare solo la porta interna (es. `3000/tcp`), senza nessun mapping verso l'host.

**2. fe-prod non deve vedere il database**

```bash
docker exec sio-fe-prod getent hosts db
```

Deve fallire (nessun output, exit diverso da 0). Ho provato anche `nslookup db` dallo stesso container e dà `NXDOMAIN`: il nome non esiste proprio per lui.

Controprova, dal backend la stessa risoluzione deve funzionare:

```bash
docker exec sio-backend getent hosts db
```

Restituisce l'IP del container `db`, quindi l'isolamento riguarda solo i frontend e non è un errore di configurazione generale.

**3. L'app deve continuare a funzionare**

```bash
curl -s http://localhost/api/health
curl -s -o /dev/null -w "%{http_code}\n" http://localhost/
```

Il primo deve rispondere con `"database":"CONNECTED"`, il secondo con `200`. Ho controllato anche le porte 8080 e 8999 (ambiente test e sviluppo) e rispondono entrambe 200.

**4. La porta del DB non deve più essere esposta**

```bash
docker port sio-postgres
```

Non deve restituire niente.

### Output dei test eseguiti

```
$ docker compose ps --format "table {{.Name}}\t{{.Ports}}"
NAME           PORTS
sio-backend    3000/tcp
sio-fe-prod    80/tcp
sio-fe-sio     80/tcp
sio-fe-test    80/tcp
sio-gateway    0.0.0.0:80->80/tcp, 0.0.0.0:8080->8080/tcp, 0.0.0.0:8999->8999/tcp
sio-postgres   5432/tcp

$ docker exec sio-fe-prod getent hosts db
(nessun output, exit code 2)

$ docker exec sio-fe-prod nslookup db
** server can't find db: NXDOMAIN

$ docker exec sio-backend getent hosts db
172.20.0.2   db  db

$ curl -s http://localhost/api/health
{"status":"success","data":{"service":"UP","database":"CONNECTED","uptime":136.9}}

$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost/
200
(stesso risultato su :8080 e :8999)

$ docker port sio-postgres
(nessun output)
```

Tutto come previsto: `fe-prod` non trova `db`, il `backend` sì, solo il gateway ha porte pubblicate e l'applicazione continua a funzionare normalmente su tutti e tre gli ambienti.

## Limiti e cosa farei diversamente

Questa soluzione va bene per il contesto del corso (un solo host, Docker Compose), ma ha dei limiti che vale la pena segnalare invece di far finta che l'architettura sia perfetta così.

Primo limite: l'isolamento è "a rete intera", non granulare. Il gateway, dovendo stare sia su `frontend-net` che su `backend-net` per fare da ponte, di fatto riesce a risolvere anche `db` (l'ho verificato: `docker exec sio-gateway getent hosts db` funziona), anche se nella configurazione attuale nessuna `location` di nginx lo usa mai per contattarlo direttamente. Con le sole reti Docker non si può dire "questo container può parlare solo con quest'altro, solo su questa porta": si può solo dividere per reti intere.

Secondo limite: gira tutto su un solo host. Se il gateway si ferma, si ferma tutto il traffico in ingresso, e non c'è nessun bilanciamento del carico vero o failover automatico tra repliche.

Se dovessi portare questa architettura su scala più grande, le cose che cambierei sono:

- passare a Kubernetes e usare le `NetworkPolicy`, che permettono regole più precise (tipo "solo il backend può parlare con il db, solo sulla porta 5432") invece di isolare per reti intere come ho fatto qui;
- al posto di nginx configurato a mano, usare un Ingress Controller tipo Traefik, che si integra meglio con un orchestratore e permette di cambiare il routing (utile anche per gli scenari blue/green delle altre task opzionali) senza modificare file di configurazione a mano e fare reload;
- per variabili come `APP_ENV`/`APP_VERSION`, che ora vengono passate al deploy dei container, in un sistema più maturo userei un servizio di feature flag (es. Unleash) per cambiare comportamento a runtime senza dover rifare il deploy.

Non le ho implementate perché vanno oltre quello che abbiamo visto a lezione (Docker Compose + NGINX), ma mi sembrava giusto scriverle qui visto che la traccia lo chiedeva esplicitamente.

## Task 2 (opzionale): Cambio di Binario delle API

Branch: `migrazione/task-2`, creato da `migrazione/task-1` (serve la segregazione di rete della task 1, il backend deve comunque stare solo sulla `backend-net`).

### Cosa ho fatto

Nel `docker-compose.yml` il servizio `backend` unico è diventato due servizi separati, `backend-blue` e `backend-green` (container `sio-backend-blue` e `sio-backend-green`). Sono identici: stesso Dockerfile, stesse variabili d'ambiente, entrambi collegati alla `backend-net` e allo stesso `db`. Non ho toccato il codice del backend: le due istanze sono solo due copie in esecuzione contemporaneamente, non due versioni diverse del codice (per la task andava bene così, l'obiettivo era dimostrare lo switch del traffico).

Per far scegliere al gateway quale istanza usare senza dover modificare `default.conf` (che ha tre blocchi server, uno per prod/test/svi, tutti con la loro `location /api/`), ho creato un file a parte, `gateway/upstream-backend.conf`:

```nginx
upstream backend_active {
    server sio-backend-blue:3000;
}
```

e in `default.conf` ho sostituito le tre righe `proxy_pass http://sio-backend:3000;` con `proxy_pass http://backend_active;`. Così tutti e tre gli ambienti puntano allo stesso upstream, e per spostare il traffico basta cambiare quell'unica riga nel file `upstream-backend.conf` e ricaricare nginx, senza toccare nient'altro. Il file viene letto automaticamente perché tutta la cartella `gateway/` è già montata dentro il container in `/etc/nginx/conf.d/`.

### Come si fa lo switch

```bash
# 1. modificare gateway/upstream-backend.conf, cambiare la riga server con:
#    server sio-backend-green:3000;
# 2. ricaricare nginx dentro il container gateway
docker exec sio-gateway nginx -s reload
```

`nginx -s reload` non riavvia il container e non chiude le connessioni in corso: nginx legge la nuova configurazione, apre nuovi worker con quella e lascia che i vecchi worker finiscano le richieste che stavano già gestendo. Per questo lo switch non causa downtime.

### Test che ho fatto

Con lo stack su (entrambi i backend attivi, gateway che punta a blue di default):

**Verificare che di default giri su blue.** Ho fermato green e controllato che l'API continuasse a rispondere:

```bash
docker stop sio-backend-green
curl -s -o /dev/null -w "%{http_code}\n" http://localhost/api/health
# 200 -> il traffico non passava da green, quindi il default è davvero blue
docker start sio-backend-green
```

**Switch a caldo, controllando che non ci siano richieste fallite.** Ho lanciato un loop di curl ogni 0.2 secondi e, mentre girava, ho cambiato l'upstream e ricaricato nginx:

```bash
for i in $(seq 1 25); do
  curl -s -o /dev/null -w "%{http_code} " http://localhost/api/health
  sleep 0.2
done
# in mezzo, da un altro terminale:
#   sed -i 's/sio-backend-blue/sio-backend-green/' gateway/upstream-backend.conf
#   docker exec sio-gateway nginx -s reload
```

Risultato: 25 richieste, tutte `200`, nessuna fallita durante il cambio.

**Verificare che il traffico sia davvero passato a green.** Stessa idea di prima ma al contrario: ho fermato blue e controllato che l'API rispondesse ancora:

```bash
docker stop sio-backend-blue
curl -s -o /dev/null -w "%{http_code}\n" http://localhost/api/health
# 200 -> con blue spento il servizio funziona lo stesso, quindi sta usando green
docker start sio-backend-blue
```

### Rollback

Per tornare a blue la procedura è identica, al contrario:

```bash
# gateway/upstream-backend.conf -> server sio-backend-blue:3000;
docker exec sio-gateway nginx -s reload
```

Anche qui l'ho verificato fermando green dopo il rollback: l'API rispondeva comunque `200`, quindi il traffico era tornato su blue. Il rollback è istantaneo quanto lo switch in avanti, perché è la stessa identica operazione (cambiare una riga + reload).

### Riflessione: se green scrive nel DB e poi si fa rollback, il dato rimane?

Sì, rimane. Blue e green sono due processi diversi ma puntano allo stesso identico database (`db`, stesso volume `pg_data`). Il gateway decide solo quale delle due istanze riceve le richieste HTTP: non ha nessun controllo su cosa è già stato scritto nel database. Se mentre gira green viene salvato un accesso o modificato un paziente, quella riga resta nel DB anche dopo aver rispostato il traffico su blue, perché blue legge dallo stesso database e quindi la vede.

Questo in pratica vuol dire che il rollback del gateway è un rollback del codice, non dei dati. Se green ha un bug che fa crashare il processo, il rollback risolve subito il problema perché blue torna a rispondere. Ma se il bug di green è più subdolo, tipo salva un valore sbagliato senza crashare, tornare a blue non cancella quel dato sbagliato: bisognerebbe accorgersene e sistemarlo a mano (o ripristinare un backup del database), perché il rollback a livello di gateway non tocca il database. È lo stesso discorso che viene fatto nella task 3 (che non ho svolto) a proposito del "dilemma del database".
