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

`exceljs`, used for Excel import and export, depends on older packages that `npm audit` reports. There is no compatible fixed version yet. Only let trusted users import Excel files.
