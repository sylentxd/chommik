<p align="center"><img src="site/img/chomik-mark.svg" alt="" width="110"></p>

<h1 align="center">Škrečkuj</h1>

<p align="center">
  <b>Know what you can still spend.</b><br>
  A simple money manager. Type what you earn and pay, and it works out the rest.
</p>

<p align="center"><a href="https://skreckuj.sylent.eu"><b>Open Škrečkuj →</b></a></p>

<p align="center"><img src="assets/readme/month.webp" alt="A month in Škrečkuj" width="800"></p>

## What you get

- **Left to spend:** one number, and how much that is a day until payday.
- **I just spent:** add a payment in a few seconds.
- **In my account:** what you have now, and what's left after the bills still to come.
- **Goals and loans:** when you'll get there, and what paying a bit extra changes.
- **Bill reminders:** the day before, while Škrečkuj is open.
- **Together:** share one budget with someone.
- **Your way:** English, Slovak, Czech or Polish, light or dark, phone or computer. Works offline.

<table>
  <tr>
    <td width="50%"><img src="assets/readme/spent.webp" alt="Adding a payment"></td>
    <td width="50%"><img src="assets/readme/goals.webp" alt="Savings goals and loans"></td>
  </tr>
</table>

## Setup

Open [skreckuj.sylent.eu](https://skreckuj.sylent.eu) and press **Start**. It takes about a minute, and you can change everything later.

1. **Make it yours:** pick your language, your currency, and light or dark.
2. **Your pay:** type what you get each month and the day it comes. Your month then starts on that day. You can add what's in your account now, or skip it.
3. **What do you pay for?** Tap what fits: rent, internet, food, clothes and more. You fill in the amounts later.
4. **Last things:** a savings goal, just you or with someone, and bill reminders. Leave empty what you don't need.

<table>
  <tr>
    <td width="50%"><img src="assets/readme/setup-1.webp" alt="Step 1: language, currency and look"></td>
    <td width="50%"><img src="assets/readme/setup-2.webp" alt="Step 2: your pay"></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/readme/setup-3.webp" alt="Step 3: what you pay for"></td>
    <td width="50%"><img src="assets/readme/setup-4.webp" alt="Step 4: savings, sharing and reminders"></td>
  </tr>
</table>

You need an account only to use the same budget on more devices or with someone. It needs no email. You can protect it with a code from your phone (Authy or a similar app), and see where you're signed in. Škrečkuj is not connected to your bank: you type the numbers yourself.

<details>
<summary><b>For developers</b></summary>

- `site/` – the app. Plain HTML, CSS and JavaScript, no build step. Works offline.
- `worker/` – accounts, sync and sharing (Cloudflare Worker with a D1 database). On your own computer it also serves `site/`.
- `test/` – the checks.

### On this computer

Double-click `start.cmd`. It opens http://localhost:8787. Accounts made there exist only on this computer.

### Online

- The site is https://skreckuj.sylent.eu. GitHub Pages puts the folder `site/` online after every push (`.github/workflows/site.yml`).
- The accounts are a Cloudflare Worker. After a change in `worker/`, run this in that folder: `npm install` (only the first time), then `npm run deploy`. It adds any new tables first and keeps what is there.
- When both change, put the worker online first, then push.

### Checks

```
node test/core.mjs
node test/app.mjs        (needs start.cmd running, and Chrome)
```

### Good to know

- The languages are in `site/js/words.js`: English, then Slovak, Czech, Polish. A text that is missing there shows in English.
- The look (cards and colours) is in `site/css/fresh.css`, on top of the other two style files.
- The budget is saved in the browser. With an account it is also on the server, the same on every device.
- Passwords never reach the server, only a slow one-way version of them. The budget itself is not encrypted there: whoever runs the server can read it.
- Two-factor uses the usual 6-digit codes, so any code app works. The recovery code is the only way back in without the phone: it sets a new password and turns two-factor off.
- Bill reminders come only while Škrečkuj is open.
- “In my account” is not connected to a bank. You type the balance once, and it follows the payments, the ticked bills and the pay from there.
- The app was first called Chomik, then Chommik, at chommik.sylent.eu. The folder `moved/` is the page for that old address: it takes what is saved there along to the new one. It goes online on its own, in a second repository.
- That is why some names stay. The names it saves under in the browser (`chomik`, `chomik-account`…) and the `chomik:` in `site/js/sync.js` keep that spelling. Changing them would lose saved budgets and passwords.

</details>

---

<sub>Made by <a href="https://www.sylent.eu">Sylent</a>.</sub>
