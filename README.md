# ROAST

ROAST | Coffee storefront, brew timer and tasting journal

ديمو عربي وإنجليزي مستقل لمحمصة ودليل تحضير. افتح الصفحة الرئيسية واضغط «اختر قهوتك». حدّد التقطير ونكهة فاكهية، اعرض الترشيح، افتح الكيس واضغط «حضّر الآن». جرعة ٢٠ غ بنسبة ١ إلى ١٦ تعطي ٣٢٠ غ ماء. ابدأ المؤقت أو أضف الكيس للسلة مباشرة. كل الأسعار والطلبات والعينات تجريبية.

## Quick start

Node.js 24 and npm

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by the development server. The production build is in `dist/`.

This portfolio demo runs in the browser. Use sample data only.

[Asset credits and licensing](ASSETS.md)

## ROAST workspace data

Use the cloud toolbar to explicitly save the current recipe, language, basket, latest demo receipt, shelf, favorites, planned days, tasting session and up to 100 journal entries. Recipe names and journal notes are included, so use demo text only. The running timer and its unfinished readings stay local. Finish or cancel a running or paused brew before restoring. Restore replaces the local workspace, including temporary navigation and undo state. Reset removes only ROAST data and its pending write.

The server rebuilds the catalog and its standard weight variants from the app data. It checks availability, package quantities, unique product lines, kit compatibility, sample selections and imported receipt units. Basket and latest order totals include shipping and use integer halalas. These are demo prices and availability flags, with no payment or merchant stock reservation.

Shelf balances come from the initial weight minus non-reversed uses. A session stamp can consume beans only once across all bags. Deleting a journal entry leaves the corresponding usage intact. The snapshot checks consistency, not proof that a physical brew happened.

With Node 24, run `npm test`, `node --experimental-strip-types --test qa/domain-cloud.test.mjs` and `npm run build`. The domain tests use the nonempty `fixture()` in `qa/fixture.mjs` without a database.

## Guest workspace API

الحفظ السحابي اختياري لكل متصفح. استخدم بيانات تجريبية فقط. الحفظ والاستعادة والحذف تتم من زر السحابة. مسح ملفات تعريف الارتباط يفقدك الوصول للنسخة المحفوظة.

The local UI works offline after loading. A manual save sends a validated snapshot to a Node Vercel Function. No sign-in is required. The server uses Zod, Drizzle and PostgreSQL. A random HttpOnly cookie identifies this browser for 30 days of inactivity. Only its scoped hash is stored in the database. Restore explicitly before editing a copy from another tab. A version conflict preserves the local changes and rejects the write.

1. Use Node 24 and run `npm ci`. In a disposable local PostgreSQL database run `db/schema.sql` once as an administrator. Set the generated application role's password separately using psql's `\password`.
2. Set `DATABASE_URL` in the server process environment with that restricted role. Use a loopback host for local tests. Never expose the URL through a Vite variable.
3. Run `npm test`, `npm run build`, `npm run test:api` and `npm run preview:api`. The standard front-end dev server alone does not serve the API. Integration tests require a disposable local database.
4. Deploy with the normal build command and a sensitive `DATABASE_URL` pointing to Supabase's transaction pooler on port 6543. Schedule `db/expire.sql` hourly as the migration owner. The build generates the server bundle outside the static site.

The endpoint at `/api/workspace` requires the header `X-Workspace: 1`. GET reads the snapshot. PUT and DELETE require same-origin JSON and a matching version. Writes replace the snapshot and its domain rows in one transaction under row-level security. Limits include 512 KiB input, 2,500 projected rows and 40 writes per IP per minute. Only use sample data.

