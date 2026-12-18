# Dossier

- Student: Daniil Barykin
- E-mailadres: <mailto:daniil.barykin@student.hogent.be>
- Groep: werkt alleen (zie opmerking onderaan)
- GitHub-repository: <https://github.com/DaniilBarykin/Webservices>
- Web Services:
  - Online versie: <https://VICHOGENT-URL/api>
  - API-documentatie (Swagger): <https://VICHOGENT-URL/docs>

## Logingegevens

### Lokaal

| Rol | E-mail | Wachtwoord |
| --- | --- | --- |
| Admin | `admin@webshop.be` | `12345678` |
| Klant | `jan.janssens@webshop.be` | `12345678` |
| Klant | `sara.peeters@webshop.be` | `12345678` |

### Online

Dezelfde gebruikers als lokaal (de online databank werd geseed met `pnpm db:seed:docker`).

## Projectbeschrijving

De **Schoenen Webshop API** is de back-end van een online schoenenwinkel. Ik volg de specialisatie AI & Data Engineering, dus ik maak enkel de API (geen front-end).

Wat de API kan:

- **Catalogus beheren** (admin): merken, categorieën en producten. Elk product heeft een prijs, kleur, doelgroep (heren, dames, unisex) en een **maattabel** met de voorraad per EU-maat (hele en halve maten).
- **Catalogus doorzoeken** (klant): producten filteren op naam, merk, categorie, doelgroep, prijsvork en *maat die op voorraad is*, met paginering.
- **Bestellen** (klant): een bestelling met meerdere bestellijnen plaatsen. De voorraad wordt in dezelfde databanktransactie verlaagd; is er onvoldoende voorraad, dan wordt niets bewaard (409 Conflict). De prijs wordt per lijn vastgelegd zodat latere prijswijzigingen oude bestellingen niet veranderen.
- **Bestelstatus opvolgen**: `pending → shipped → delivered` of `pending → cancelled`. Een klant kan enkel zijn eigen openstaande bestelling annuleren (de voorraad komt terug), een admin kan verzenden en leveren. Ongeldige overgangen geven 409.
- **Productfoto's** (extra technologie): een admin uploadt een foto, de server verkleint ze, zet ze om naar WebP en verwijdert de EXIF-metadata.

### ERD

![ERD](./docs/erd.png)

Ontwerpkeuzes:

- `order_items` is de **veel-op-veel**-relatie tussen `orders` en `products`. Ze heeft extra kolommen (`size`, `quantity`, `unit_price`) en een samengestelde primaire sleutel `(order_id, product_id, size)`: hetzelfde product in twee maten zijn twee lijnen.
- `product_sizes` is een zwakke entiteit van `products` (samengestelde sleutel `(product_id, size)`), want voorraad hangt af van de maat. Ze heeft geen eigen REST-resource: de maten worden meegestuurd en teruggegeven met het product.
- `unit_price` wordt bewaard in `order_items` (bewuste denormalisatie) zodat de historiek van een bestelling klopt, ook na een prijswijziging.
- Referentiële integriteit: een merk, categorie of product dat nog gebruikt wordt, kan niet verwijderd worden (`ON DELETE RESTRICT` + nette 409-fout in de service). Verwijder je een gebruiker, dan verdwijnen zijn bestellingen mee (`CASCADE`).
- Prijzen zijn `DECIMAL(10,2)`, maten `DECIMAL(3,1)`, nooit floats in de databank.

## API calls

Volledige documentatie met voorbeelden: Swagger op `/docs`.

### Sessies en gebruikers

- `POST /api/sessions`: inloggen, geeft een JWT terug
- `POST /api/users`: registreren
- `GET /api/users`: alle gebruikers (admin)
- `GET /api/users/:id`: gebruiker ophalen (`me` = ingelogde gebruiker)
- `PUT /api/users/:id`: gebruiker aanpassen
- `DELETE /api/users/:id`: gebruiker verwijderen
- `GET /api/users/:id/orders`: bestellingen van een gebruiker

### Merken

- `GET /api/brands`: alle merken met het aantal producten
- `GET /api/brands/:id`: merk met zijn producten
- `POST /api/brands`, `PUT /api/brands/:id`, `DELETE /api/brands/:id`: beheer (admin)

### Categorieën

- `GET /api/categories`: alle categorieën met het aantal producten
- `GET /api/categories/:id`: categorie met haar producten
- `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id`: beheer (admin)

### Producten

- `GET /api/products`: lijst met filters `search`, `brandId`, `categoryId`, `gender`, `minPrice`, `maxPrice`, `size` en paginering `page`, `pageSize`
- `GET /api/products/:id`: product met merk, categorie, maattabel, totale voorraad
- `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`: beheer (admin), inclusief maattabel
- `PUT /api/products/:id/image`: productfoto uploaden (admin, `multipart/form-data`, veld `image`)
- `DELETE /api/products/:id/image`: productfoto verwijderen (admin)
- `GET /api/uploads/products/:fileName`: productfoto bekijken (publiek)

### Bestellingen

- `GET /api/orders`: eigen bestellingen (admin: alle), filter `status`, paginering
- `GET /api/orders/:id`: bestelling met bestellijnen, subtotalen en totaal
- `POST /api/orders`: bestelling plaatsen (verlaagt voorraad)
- `PUT /api/orders/:id`: leveradres wijzigen zolang de bestelling `pending` is
- `PUT /api/orders/:id/status`: status wijzigen (klant: annuleren, admin: verzenden/leveren)
- `DELETE /api/orders/:id`: bestelling verwijderen (admin)

### Overige

- `GET /api/health/ping`

## Behaalde minimumvereisten

### Web Services

#### Datalaag

- [x] voldoende complex en correct: 6 tabellen naast `users` (minstens 3 vereist), met `order_items` als veel-op-veel-relatie; alle tabellen hebben meerdere kolommen naast het id
- [x] één module beheert de connectie + connectie wordt gesloten bij sluiten server (`DrizzleModule`, `onModuleDestroy`)
- [x] heeft migraties (`migrations/`, automatisch uitgevoerd bij opstart)
- [x] heeft seeds (`src/drizzle/seed.ts`)

#### Repositorylaag

- [x] nvt: zoals in de voorbeeldapplicatie wordt Drizzle rechtstreeks gebruikt
- [x] kindrelaties worden opgevraagd met JOINs (`innerJoin`/`leftJoin` en Drizzle relational queries)

#### Servicelaag met een zekere complexiteit

- [x] bevat alle domeinlogica (voorraadcontrole, statusovergangen, totalen, maatvalidatie, eigenaarschap)
- [x] er wordt gerelateerde data uit meerdere tabellen opgevraagd (bv. productlijst met merk, categorie en totale voorraad; bestelling met lijnen en producten)
- [x] bevat geen services voor entiteiten die geen zin hebben zonder hun ouder (`order_items` en `product_sizes` hebben geen eigen service)

#### REST-laag

- [x] meerdere routes met invoervalidatie (class-validator + nestjs-swagger-dto, ook query parameters)
- [x] meerdere entiteiten met alle CRUD-operaties (merken, categorieën, producten, bestellingen, gebruikers)
- [x] degelijke foutboodschappen (uniform formaat via `HttpExceptionFilter`, databankfouten vertaald naar 404/409)
- [x] volgt de conventies van een RESTful API (juiste methodes en statuscodes 200/201/204/400/401/403/404/409/413)
- [x] bevat geen domeinlogica
- [x] geen API calls voor entiteiten die geen zin hebben zonder hun ouder
- [x] degelijke autorisatie/authenticatie op alle routes (globale `AuthGuard` + `RolesGuard`, eigenaarschap in de services)

#### Algemeen

- [x] er is een minimum aan logging en configuratie voorzien
- [x] een aantal niet-triviale én werkende integratietesten (156 testen; `orders` en `products` hebben ≥ 97% lijncoverage in de REST- en servicelaag)
- [x] minstens één extra technologie (sharp + Multer voor productfoto's)
- [x] node_modules, .env, productiecredentials... werden niet gepushed op GitHub
- [x] maakt gebruik van de laatste ES-features (async/await, object destructuring, spread operator...)
- [x] de applicatie start zonder problemen op a.d.h.v. de instructies in de README (`docker compose up -d --build`)
- [ ] de API draait online (in te vullen na deploy op vichogent)
- [x] duidelijke en volledige README.md
- [x] volledig en tijdig ingediend dossier

## Projectstructuur

De structuur volgt de voorbeeldapplicatie: één NestJS-module per entiteit met een controller (REST-laag), service (domeinlogica en databanktoegang via Drizzle) en DTO's (validatie en Swagger-documentatie).

Afwijkingen en toevoegingen:

- `src/image/`: aparte module voor de extra technologie. `ImageService` verwerkt en verwijdert afbeeldingen, `ImageController` serveert ze. Zo blijft `ProductService` onafhankelijk van sharp en het bestandssysteem.
- `src/order/order.service.ts`: de toegelaten statusovergangen staan in één constante `STATUS_TRANSITIONS`, zodat de regels op één plek staan en makkelijk uit te breiden zijn.
- `test/seeds/`: aparte testdata per domein (`catalog.ts`, `orders.ts`, `users.ts`).
- `docs/erd.png`: het ERD.

## Extra technologie

### Sharp + Multer (verwerking van productfoto's)

- **Multer** (via `@nestjs/platform-express`, `FileInterceptor`) ontvangt de upload als `multipart/form-data` in het geheugen, met een maximale bestandsgrootte uit de configuratie (te groot geeft 413).
- **[sharp](https://www.npmjs.com/package/sharp)** controleert of het echt een JPEG, PNG of WebP is (op basis van de inhoud, niet de extensie), draait de foto volgens de EXIF-oriëntatie, verkleint ze tot max. 1200×1200 px, zet ze om naar WebP (kwaliteit 80) en verwijdert zo ook alle metadata zoals GPS-locatie.
- Bestanden krijgen een willekeurige naam (`product-<id>-<uuid>.webp`); de oude foto wordt verwijderd bij een nieuwe upload of bij het verwijderen van het product.
- Bij het serveren wordt de bestandsnaam gecontroleerd met een reguliere expressie, zodat path traversal (`../`) onmogelijk is.
- In Docker worden de uploads in een apart volume bewaard, zodat ze een herstart overleven.

Waarom: in een webshop zijn productfoto's essentieel, en foto's van een smartphone zijn vaak meerdere MB groot. Door ze bij upload te verkleinen en naar WebP om te zetten, blijft de opslag klein en laden ze snel.

## Gekende bugs

- Geen gekende bugs.

## Reflectie

Wat goed ging: de opdeling in modules per entiteit maakte het makkelijk om features apart uit te werken en te testen. Het voorraadbeheer in een databanktransactie was het interessantste stuk: een bestelling mag nooit half bewaard worden.

Wat beter kan: de controle op eigenaarschap zit nu in de services; met een aparte guard of policy-laag zou dit herbruikbaarder zijn. Ook zou een aparte repositorylaag de services nog lichter maken.

**Opmerking over groepswerk:** ik heb dit project alleen gemaakt. Daardoor zijn er geen reviews van een medestudent op de pull requests.

**Gebruik van AI:** bij dit project heb ik Claude (Anthropic) gebruikt als hulp bij het schrijven van code, testen en documentatie, binnen level 3 van de AI Assessment Scale. Ik heb de code nagelezen, getest en kan ze uitleggen.

## Testresultaten en coverage

Uitvoeren met `pnpm test:e2e:cov`:

```text
Test Suites: 7 passed, 7 total
Tests:       156 passed, 156 total

File                     | % Stmts | % Branch | % Funcs | % Lines
-------------------------|---------|----------|---------|--------
All files                |   95.33 |    75.99 |   87.29 |   94.89
 src/brand               |   97.36 |    80.95 |   86.66 |   97.14
 src/category            |   97.26 |    80.00 |   86.66 |   97.01
 src/image               |   96.49 |    81.81 |  100.00 |   97.91
 src/order               |   97.43 |    78.12 |   87.09 |   97.24
  order.controller.ts    |  100.00 |    75.00 |  100.00 |  100.00
  order.service.ts       |  100.00 |    93.75 |  100.00 |  100.00
 src/product             |   97.91 |    79.41 |   89.47 |   97.74
  product.controller.ts  |  100.00 |    75.00 |  100.00 |  100.00
  product.service.ts     |  100.00 |    92.85 |  100.00 |  100.00
```
