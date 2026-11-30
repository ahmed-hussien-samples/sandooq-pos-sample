# sandooq-pos-sample  (Sandooq POS)
Static browser-only demo. Nothing is published. Fictional data only.
- Repo name: sandooq-pos-sample
- Vite base: /sandooq-pos-sample/   (hash routing, no 404 fallback needed)
- Build output folder: dist/   (deploy workflow in .github/workflows/deploy.yml, Pages)
- Pages: /login, /sell, /products, /inventory, /sales, /suppliers, /reports, /settings
- Demo logins: admin@sandooq.demo/admin1234, manager@sandooq.demo/manager1234, cashier@sandooq.demo/cashier1234
- How it works: the original Express API code runs inside the page (in-page router + sql.js). Data is saved in this browser's localStorage only; clearing site data resets it.
- Not functional in demo mode: No barcode scanner, receipt printer, card terminal or real payments, no server, no cross-device sync, fake password hashing
- A SAMPLE / DEMO banner is shown on every page. EN/AR and light/dark work.
