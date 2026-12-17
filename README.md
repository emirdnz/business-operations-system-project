# Business Operations System

An open-source ERP for small manufacturers. It follows one job from the first quote to the paid invoice: customers, orders, production, stock, quality, delivery, finance and accounting in a single web app.

It grew out of the daily work of a CNC turning workshop, so it speaks the language of the shop floor: bar stock, work orders, machines, shifts, scrap and due dates.

[Türkçe](README.tr.md) · [Installation](#installation) · [Demo data](#try-it-with-demo-data) · [Self-hosting](#self-hosting)

![Overview screen with demo data](docs/screenshots/overview.jpg)

## What it does

| Area | Modules |
|---|---|
| **Sales** | Customers and suppliers, quotes with cost breakdown, orders, complaints and returns |
| **Production** | Bill of materials and MRP, work orders and routes, capacity calendar, quality control, scrap |
| **Stock** | Material cards, stock movements, critical levels, cutting tools, purchasing |
| **Logistics** | Delivery notes and shipment tracking |
| **Finance** | Cash and bank, account balances, invoices, cheques and promissory notes, tax calendar, exchange rates |
| **Accounting** | Chart of accounts, vouchers, trial balance, Excel bridge for the Luca accounting program |
| **People and assets** | Employee files, attendance, payroll and advances, fixed assets, machine maintenance |
| **Administration** | Roles and permissions, activity log, backups, reports, PDF and Excel export |

| Orders | Production |
|---|---|
| ![Orders](docs/screenshots/orders.jpg) | ![Production tracking](docs/screenshots/production.jpg) |
| **Stock** | **Finance** |
| ![Stock](docs/screenshots/stock.jpg) | ![Finance](docs/screenshots/finance.jpg) |

## Good to know first

- **Language:** the screens open in English. Turkish can be selected in Settings.
- **Printed documents are in Turkish.** PDFs and print pages (quotes, invoices, delivery notes) are not translated.
- **Tax and accounting follow Turkish rules:** VAT, withholding, social security and the Turkish uniform chart of accounts. Using it in another country needs changes in the code.
- **Invoices are records, not legal e-invoices.** The app does not send anything to a tax authority.
- Some names in the code and page addresses are Turkish, such as `/modul/siparis` for orders.

## Installation

You need [Node.js](https://nodejs.org) 22 or newer, and PostgreSQL 16 or newer. If you have Docker, it can run PostgreSQL for you.

**1. Get the code**

```bash
git clone https://github.com/emirdnz/business-operations-system-project.git
cd business-operations-system-project
npm install
```

**2. Start the database**

With Docker:

```bash
cp .env.example .env
docker compose up -d
```

With your own PostgreSQL: copy `.env.example` to `.env` and write your connection in `DATABASE_URL`.

**3. Set up and run**

```bash
npm run setup
npm run dev
```

`setup` creates the secret key, the tables, the roles, the chart of accounts and the work calendar. It is safe to run again.

Open http://localhost:3000. On the first visit, the app asks for your company name and creates the first administrator. There is no default password.

## Try it with demo data

The demo fills a separate database with made-up customers, orders, invoices and stock. The script only works when the database name contains `demo`, so it cannot touch your real data.

1. In `.env`, change the database name at the end of `DATABASE_URL` to `business_ops_demo`.
2. Run:

```bash
npm run setup
npm run demo:data
npm run dev
```

3. Sign in with first name `Demo`, last name `Demo`, password `demo123`.

## Self-hosting

Any server that runs Node.js and PostgreSQL works.

```bash
npm ci --include=dev
npm run build
npm run db:migrate
npm start
```

| Setting | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `AUTH_SECRET` | Long random value that signs the sessions |
| `NEXT_PUBLIC_APP_URL` | Public address of the site |
| `FILE_STORAGE` | `database` keeps uploaded files in PostgreSQL. Use it when the server has no permanent disk |
| `AUTO_BACKUP` | `0` turns off the daily backup on the server |

All settings are explained in [.env.example](.env.example).

**Free cloud hosting.** The app also runs on a free web service such as Render with a free PostgreSQL such as Neon:

1. Create the database and write its address in your local `.env`. Run `npm run setup` once from your computer.
2. Create the web service. Build command: `npm ci --include=dev && npm run build`. Start command: `npm start`.
3. Add `DATABASE_URL`, `AUTH_SECRET`, `FILE_STORAGE=database` and `AUTO_BACKUP=0`.
4. Open the site and create the administrator right away.

Free services go to sleep when nobody uses them, so the first page can take about a minute.

**Backups.** `npm run backup` saves the database to `storage/backups`. It needs the PostgreSQL client tools (`pg_dump`). Keep a copy on another machine. To restore, create a new, empty database and run `DATABASE_URL="<new database>" npm run restore -- <backup.dump>`. It also opens backups taken from Neon, which a plain `pg_restore` cannot load into ordinary PostgreSQL, and it refuses a database that already has tables.

## Built with

Next.js 16, React 19, TypeScript, Prisma 6, PostgreSQL and Tailwind CSS 4.

```
src/app/modul     pages of each module
src/app/api       file, report and export endpoints
src/lib           business rules, reports, translation
prisma            database schema, migration, reference data
scripts           setup, demo data, backup, checks
```

Passwords are hashed with scrypt. Sessions are signed, HTTP-only cookies. Access to every module depends on the user's role.

Checks before a change: `npm run typecheck`, `npm run lint`, `npm run smoke:modules`, `npm run build`. There is no automated test suite yet.

## Contributing

Issues and pull requests are welcome. For a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
