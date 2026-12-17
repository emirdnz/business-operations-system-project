# Security

## Reporting a problem

Please do not open a public issue for a security problem. Use **Security › Report a vulnerability** on the GitHub page of this repository. Describe the steps, the affected page or file and what an attacker could do.

## Running it safely

- Put the app behind HTTPS before you open it to the internet.
- Create the first administrator right after the installation. Until then, anyone who can reach the address can do it.
- Keep `.env` out of Git. `AUTH_SECRET` signs the session cookies: use a long random value and a different one for every installation.
- Never load the demo data into a real database. The demo account has a public password.
- Backups contain all personal and financial data. Keep them encrypted.

## Known limits

`exceljs`, used for Excel import and export, still depends on an old `glob` through `archiver`. `npm audit` reports it as moderate. Excel export does not use that part of `glob`, and no compatible fixed version exists yet. The other packages `npm audit` reported (`effect`, `deepmerge-ts`, `uuid`, `unzipper`) are pinned to fixed versions in `overrides` in `package.json`. Only let trusted users import Excel files.
