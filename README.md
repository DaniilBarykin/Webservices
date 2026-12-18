# Schoenen Webshop API

REST API voor een schoenen-webshop (HOGENT Web Services 2026-2027), gebouwd met NestJS, Drizzle en MySQL.

## Starten

```bash
pnpm install
cp .env.example .env
docker compose up -d db
pnpm start:dev
```

De API draait op <http://localhost:3000/api>, de documentatie op <http://localhost:3000/docs>.

## Testen

```bash
pnpm test:e2e
```
