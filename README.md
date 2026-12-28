# Chommik

A simple money manager. Type what you earn, and it works out the rest.

- `site/` – the app. Plain HTML, CSS and JavaScript, no build step. Works offline.
- `worker/` – accounts, sync and sharing (Cloudflare Worker with a D1 database). On your own computer it also serves `site/`.
- `test/` – the checks.

## On this computer

Double-click `start.cmd`. It opens http://localhost:8787. Accounts made there exist only on this computer.

## Online

- The site is https://chommik.sylent.eu. GitHub Pages puts the folder `site/` online after every push (`.github/workflows/site.yml`).
- The accounts are a Cloudflare Worker. After a change in `worker/`, run this in that folder: `npx wrangler deploy`
- When both change, put the worker online first, then push.

## Checks

```
node test/core.mjs
node test/app.mjs        (needs start.cmd running, and Chrome)
```

## Good to know

- The languages are in `site/js/words.js`: English, then Slovak, Czech, Polish. A text that is missing there shows in English.
- The look (cards and colours) is in `site/css/fresh.css`, on top of the other two style files.
- The budget is saved in the browser. With an account it is also on the server, the same on every device.
- Passwords never reach the server, only a slow one-way version of them. The budget itself is not encrypted there: whoever runs the server can read it.
- Bill reminders come only while Chommik is open.
- “In my account” is not connected to a bank. You type the balance once, and it follows the payments, the ticked bills and the pay from there.
- The app was first called Chomik. The names it saves under in the browser (`chomik`, `chomik-account`…) and the `chomik:` in `site/js/sync.js` keep that spelling. Changing them would lose saved budgets and passwords.
