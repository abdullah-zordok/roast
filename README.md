# ROAST

ROAST | Coffee storefront, brew timer and tasting journal

ديمو عربي وإنجليزي مستقل لمحمصة ودليل تحضير. مرّر الصفحة الرئيسية لتحمّص حبّة خضراء وتوقّف النار عند الدرجة اللي تحبها، ثم اشترِ القهوة المطابقة لها. من قسم «وش تحب في قهوتك؟» حدّد التقطير ونكهة فاكهية، اعرض الترشيح، افتح الكيس واضغط «حضّر الآن». جرعة 20 غ بنسبة 1 إلى 16 تعطي 320 غ ماء. ابدأ المؤقت أو أضف الكيس للسلة مباشرة. كل الأسعار والطلبات والعينات تجريبية.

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

The checkout form is a demo. Name, phone and city stay in page memory: they are not written to local storage, not part of the cloud snapshot and gone on reload. Shipping costs the same for both delivery choices.

While the brew timer runs, the page asks for a screen wake lock where the browser supports it. Sound and vibration at each pour are off until someone turns them on. The choice is saved on the device under `roast.alerts.v1`. Vibration does not exist in Safari on iPhone.

Both languages use the digits 0-9 on every screen. The scale reading and phone fields also accept Arabic digits.

The front page is one Three.js scene driven by the scroll position. `film/timeline.ts` holds the beats, `film/scene.ts` the camera and objects, `film/Film.tsx` the words and buttons, and `film/sound.ts` the optional sound, which stays off until someone turns it on. The 3D code loads after the page is usable. Visitors who ask for less motion, or whose browser has no WebGL, get the same story as pictures. After changing the scene, rebuild those pictures with `node --experimental-strip-types qa/film-stills.mjs`.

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

