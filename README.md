# Task Manager

Egyszerű, valós idejű feladatkezelő: **Angular 19** frontend, **NestJS 11** backend, **MongoDB 7** adatbázis, minden Dockerben.

## Indítás

Előfeltétel: Docker (Compose v2).

```bash
docker compose up -d --build
```

Az alkalmazás címe: **http://localhost:8080**.


- **Írás REST-en, értesítés WebSocketen.** Minden módosítás a REST API-n keresztül történik. A backend a sikeres adatbázis-írás után broadcastolja a változást (`task:created`, `task:updated`, `task:deleted`) az összes csatlakozott kliensnek. Így csak elmentett állapot jut el a kliensekhez, a REST hívások pedig rendes HTTP-státuszkódokkal és validációs hibákkal válaszolnak.
- **Kliensoldali állapot:** a `TaskStore` (Angular signals) az egyetlen igazságforrás. Az események upsert/remove műveletként futnak le, ezért a saját módosítás visszhangja nem okoz duplikációt. A régebbi `updatedAt` értékű eseményeket a store figyelmen kívül hagyja.
- **Újracsatlakozás:** a WebSocket újracsatlakozásakor a kliens újratölti a listát, így a kapcsolat nélkül eltelt idő alatti változások sem vesznek el.
- **Drag & drop:** optimista frissítés; ha a mentés nem sikerül, a kártya visszakerül a helyére.
- Az nginx ugyanarról az originről szolgálja ki a frontendet és proxyzza az API-t és a WebSocketet, ezért nincs szükség CORS-ra és környezetfüggő URL-ekre.

### REST API

| Metódus | Útvonal | Leírás |
|---|---|---|
| GET | `/api/tasks` | Összes task |
| GET | `/api/tasks/:id` | Egy task |
| POST | `/api/tasks` | Létrehozás: `{ title, description?, status? }` |
| PATCH | `/api/tasks/:id` | Részleges módosítás |
| DELETE | `/api/tasks/:id` | Törlés (204) |

`status` értéke: `TODO` \| `IN_PROGRESS` \| `DONE`. A bemenetet a `class-validator` ellenőrzi: kötelező cím, hosszkorlátok, enum és ObjectId-formátum.

## Projektstruktúra

```
backend/                 NestJS
  src/tasks/             schema, DTO-k, controller, service, WebSocket gateway (+ *.spec.ts unit tesztek)
  test/                  integrációs tesztek
frontend/                Angular (standalone komponensek, signals, CDK drag & drop)
  src/app/core/          modell, REST service, socket service, store
  src/app/components/    task kártya, létrehozó/szerkesztő dialógus
  src/app/testing/       teszt segédek (task factory, fake socket service)
  nginx.conf             statikus kiszolgálás + reverse proxy
mongo/init/seed.js       seed adatok (első induláskor fut le)
docker-compose.yml       mongo + backend + frontend
```

## Fejlesztői futtatás Docker nélkül

```bash
docker run -d -p 27017:27017 mongo:7          # vagy helyi MongoDB
cd backend  && npm install && npm run start:dev   # :3000
cd frontend && npm install && npm start           # :4200, proxy a :3000-re
```

## Tesztek

Mindkét oldalon **Jest** fut, külön unit és integrációs Jest-projekttel.

```bash
cd backend  && npm test     # vagy: npm run test:unit / npm run test:integration
cd frontend && npm test     # vagy: npm run test:unit / npm run test:integration
```
