# Schoenen Webshop API

REST API voor een schoenen-webshop, gemaakt voor het olod **Web Services** (HOGENT, 2026-2027).
De API beheert merken, categorieën, producten met voorraad per schoenmaat en bestellingen van klanten.
Productfoto's kunnen geüpload worden en worden automatisch verkleind en omgezet naar WebP.

Gebouwd met NestJS 11, TypeScript, Drizzle ORM, MySQL 8, JWT + argon2, Swagger en sharp.

## Vereisten

- [NodeJS v24 (LTS)](https://nodejs.org/)
- [pnpm](https://pnpm.io/) (`corepack enable`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop) (voor de databank, de testen en het opstarten met Docker Compose)

## Snel starten met Docker (1 commando)

```bash
docker compose up -d --build
```

Dit start een MySQL-databank en de API. Bij het opstarten voert de API automatisch de migraties uit.
De API draait daarna op <http://localhost:3000/api> en de documentatie op <http://localhost:3000/docs>.

Testdata toevoegen (optioneel, wist eerst alle data):

```bash
pnpm db:seed:docker
# of zonder pnpm:
docker compose exec api node dist/src/drizzle/seed.js
```

Stoppen: `docker compose down` (voeg `-v` toe om ook de databank en uploads te wissen).

Je kan de standaardwaarden overschrijven met een `.env`-bestand naast `docker-compose.yml`, bv.:

```bash
AUTH_JWT_SECRET=een-lang-willekeurig-geheim
MYSQL_PASSWORD=een-sterk-wachtwoord
API_PORT=3000
```

## Lokaal ontwikkelen

1. Installeer de dependencies: `pnpm install`
2. Maak een `.env` aan op basis van `.env.example` (`cp .env.example .env`) en vul je eigen geheimen in.
3. Start enkel de databank: `docker compose up -d db`
4. Seed de databank: `pnpm db:seed` (de tabellen worden aangemaakt bij de eerste start van de server, of via `pnpm db:migrate`)
5. Start de server in watch mode: `pnpm start:dev`

### Omgevingsvariabelen

| Variabele | Beschrijving | Standaard |
| --- | --- | --- |
| `NODE_ENV` | `development`, `production` of `testing` | |
| `PORT` | Poort van de API | `3000` |
| `CORS_ORIGINS` | JSON-array met toegelaten origins | `[]` |
| `DATABASE_URL` | MySQL connection string | |
| `AUTH_JWT_SECRET` | Geheim om JWT's te ondertekenen | |
| `AUTH_JWT_AUDIENCE` / `AUTH_JWT_ISSUER` | Audience en issuer van de JWT | `webshop.hogent.be` |
| `AUTH_HASH_*` | argon2-parameters | zie `.env.example` |
| `AUTH_MAX_DELAY` | Max. willekeurige vertraging (ms) bij inloggen tegen timing-aanvallen | `5000` |
| `UPLOADS_DIR` | Map waar productfoto's bewaard worden | `uploads` |
| `UPLOADS_MAX_FILE_SIZE` | Max. grootte van een upload in bytes | `5242880` (5 MB) |
| `LOG_LEVELS` / `LOG_DISABLED` | Logging configureren | `["log","error","warn"]` / `false` |

### Testgebruikers (na het seeden)

| E-mail | Wachtwoord | Rollen |
| --- | --- | --- |
| `admin@webshop.be` | `12345678` | admin, user |
| `jan.janssens@webshop.be` | `12345678` | user |
| `sara.peeters@webshop.be` | `12345678` | user |

## Testen

De integratietesten starten zelf een MySQL-container via Testcontainers, Docker moet dus draaien.

1. Maak een `.env.test` aan (zelfde variabelen als `.env.example`, zonder `DATABASE_URL`), bv.:

   ```bash
   NODE_ENV=testing
   CORS_ORIGINS=["http://localhost:5173"]
   AUTH_JWT_SECRET=eenveeltemoeilijksecretdatniemandooitzalraden
   AUTH_JWT_AUDIENCE=webshop.hogent.be
   AUTH_JWT_ISSUER=webshop.hogent.be
   AUTH_MAX_DELAY=0
   UPLOADS_DIR=uploads-test
   UPLOADS_MAX_FILE_SIZE=1048576
   LOG_DISABLED=true
   ```

2. Alle testen uitvoeren: `pnpm test:e2e`
3. Met coverage-rapport: `pnpm test:e2e:cov` (HTML-rapport in `coverage/lcov-report/index.html`)

## Overzicht van de API

Alle routes (behalve inloggen, registreren, health en productfoto's bekijken) vereisen een `Authorization: Bearer <token>` header.
De volledige documentatie met voorbeelden staat in Swagger op `/docs`.

| Methode | Route | Wie |
| --- | --- | --- |
| `POST` | `/api/sessions` | iedereen (inloggen) |
| `POST` | `/api/users` | iedereen (registreren) |
| `GET` | `/api/users` | admin |
| `GET/PUT/DELETE` | `/api/users/:id` (of `me`) | zichzelf of admin |
| `GET` | `/api/users/:id/orders` | zichzelf of admin |
| `GET` | `/api/brands`, `/api/brands/:id` | ingelogd |
| `POST/PUT/DELETE` | `/api/brands[/:id]` | admin |
| `GET` | `/api/categories`, `/api/categories/:id` | ingelogd |
| `POST/PUT/DELETE` | `/api/categories[/:id]` | admin |
| `GET` | `/api/products?search=&brandId=&categoryId=&gender=&minPrice=&maxPrice=&size=&page=&pageSize=` | ingelogd |
| `GET` | `/api/products/:id` | ingelogd |
| `POST/PUT/DELETE` | `/api/products[/:id]` | admin |
| `PUT/DELETE` | `/api/products/:id/image` | admin (multipart, veld `image`) |
| `GET` | `/api/uploads/products/:fileName` | iedereen |
| `GET` | `/api/orders?status=&page=&pageSize=` | eigen bestellingen, admin ziet alles |
| `GET` | `/api/orders/:id` | eigenaar of admin |
| `POST` | `/api/orders` | ingelogd |
| `PUT` | `/api/orders/:id` | eigenaar of admin (adres, enkel als status `pending`) |
| `PUT` | `/api/orders/:id/status` | eigenaar mag annuleren, admin mag verzenden/leveren |
| `DELETE` | `/api/orders/:id` | admin |
| `GET` | `/api/health/ping` | iedereen |

## Projectstructuur

```text
src/
├── auth/          # JWT, argon2, guards (auth, rollen, eigen gebruiker), decorators
├── brand/         # merken (module, controller, service, dto)
├── category/      # categorieën
├── product/       # producten + maattabel + upload van productfoto's
├── order/         # bestellingen, voorraadbeheer en statusovergangen
├── image/         # extra technologie: verwerking en serveren van afbeeldingen met sharp
├── user/          # gebruikers
├── session/       # inloggen
├── drizzle/       # schema, provider, module, seed en vertaling van databankfouten
├── config/        # configuratie op basis van omgevingsvariabelen
├── lib/ core/     # logging en foutafhandeling
└── main.ts
migrations/        # door drizzle-kit gegenereerde migraties
test/              # integratietesten (Jest + Supertest + Testcontainers)
docs/              # ERD
```
