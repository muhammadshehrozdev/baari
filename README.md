# Baari

**Run a monthly committee in the open, with a draw every member can check.**

**Try it: [baari-indol.vercel.app](https://baari-indol.vercel.app)** (press "Try it as an organizer", no account needed)

[![CI](https://github.com/muhammadshehrozdev/baari/actions/workflows/ci.yml/badge.svg)](https://github.com/muhammadshehrozdev/baari/actions/workflows/ci.yml)

![The front page of Baari. A round plate shows eight members as petals: three have had their turn, the fourth receives Rs 80,000 this month.](docs/front-page.png)

A committee (also called a BC, a kameti or a ROSCA) is how millions of people save together. Ten friends each pay
Rs 10,000 a month, and every month one of them takes the whole Rs 100,000. *Baari* means "turn".

It works on trust, and it is usually kept in one person's notebook. Baari keeps it in one place that every member can
open: whose turn it is, who has paid, and how the order was drawn. It never touches the money.

**Contents:** [The problem](#the-problem) · [Features](#features) · [How it works](#how-it-works) ·
[Run it on your computer](#run-it-on-your-computer) · [The fair draw](#the-fair-draw) ·
[Architecture](#architecture) · [Security](#security) · [Strengths and limits](#strengths-and-limits) ·
[Tests](#tests) · [Put it online](#put-it-online)

## The problem

| What goes wrong today | What Baari does |
| --- | --- |
| The organizer draws the names alone, and the others have to believe it | Every member takes part in the draw and can check the result on their own phone |
| "I paid you last week." "No, you did not." | The member reports a payment, with a photo of the receipt if they like. The organizer confirms it or sends it back with a reason |
| Only the organizer knows who is late | Everyone sees the same table of every month |
| Strangers join through a friend of a friend | The organizer approves each person and sees how reliably they paid in earlier committees on Baari |
| The pot was handed over, but nobody else saw it | The organizer records the handover, and the receiver confirms it |

## Features

- **A draw nobody can quietly rig**, checked again on each member's own device
- **Invite by WhatsApp**, then approve who comes in
- **Payments** by cash, bank, Easypaisa or JazzCash, with an optional photo of the receipt
- **What to do next**: the home page lists what is waiting for you, late things first
- **All months in one table**: paid, waiting, sent back, late, and whose turn it was
- **A history** of who did what, and when
- **English and Roman Urdu**, dark mode, and a layout made for phones
- **A practice mode** without sign-up: play the organizer or a member and switch between them. It deletes itself after
  a day

| | | |
| --- | --- | --- |
| ![A member sees that it is time to pay](docs/phone-member.png) | ![The organizer's list of things to do, in dark mode](docs/phone-dark.png) | ![Reporting a payment in Roman Urdu](docs/phone-roman-urdu.png) |

## How it works

1. **Start.** The organizer sets the monthly amount, the number of people and the first payment date.
2. **Invite.** People open the link and ask to join. The organizer approves each one.
3. **Seal.** When every seat is taken, the organizer seals the draw. The list of members is now fixed.
4. **Draw.** Each member adds a number, then the organizer opens the draw. Every month now has a name.
5. **Pay.** Each month members send their share to the organizer, as they always did, and report it. The organizer
   confirms what arrived.
6. **Hand over.** The organizer gives the pot to the person whose turn it is, who confirms having received it. After the
   last month the committee is complete.

![A running committee seen by its organizer: whose turn it is, how many payments are in, and what to do next](docs/committee.png)

## Run it on your computer

You need [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org) 22.12 or newer. It works on Windows, macOS
and Linux. You do not need to install MongoDB or create any account.

**1. Clone the repository**

```bash
git clone https://github.com/muhammadshehrozdev/baari.git
```

**2. Go into the folder**

```bash
cd baari
```

**3. Install the packages**

```bash
npm install
```

**4. Start it**

```bash
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173).

The first start downloads MongoDB, which can take a few minutes. After that it starts in seconds. Your data stays in the
`.data` folder; delete that folder to start again.

### Use your own database

Copy `.env.example` to `.env` and set `MONGODB_URI` to your own MongoDB, for example a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

| Setting | Needed | What it is |
| --- | --- | --- |
| `MONGODB_URI` | Online: yes. On your computer: no | Address of the MongoDB database |
| `PORT` | No | Port of the API. The default is 4000 |

There are no other keys or secrets.

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the database, the API and the website for development |
| `npm run build` | Builds the website for production |
| `npm start` | Serves the built website and the API on port 4000. Needs `MONGODB_URI` |
| `npm test` | Runs the server and website tests |
| `npm run test:e2e` | Runs the browser tests. Run `npm run build` and `npx playwright install chromium` first |
| `npm run lint` | Checks the code style |
| `npm run verify-draw -- record.json` | Checks a downloaded draw record without the website |

## The fair draw

If the server simply picked a random order, members would have to believe it. So nobody decides alone:

```mermaid
sequenceDiagram
    participant O as Organizer
    participant S as Baari
    participant M as Every member
    O->>S: Seal the draw
    S->>S: Pick a random secret
    S->>M: Show the seal (fingerprint of the secret and the member list)
    M->>S: Add a number from 0 to 999999
    Note over S,M: Others see that you added a number, not which one
    O->>S: Open the draw
    S->>S: Secret + all numbers decide the order
    S->>M: Show the secret, every number and the order
    M->>M: Work it all out again on their own device
```

- The **seal** is a SHA-256 fingerprint. It is shown before anyone adds a number, so the secret and the member list
  cannot be changed afterwards without the seal no longer matching.
- The **numbers** come after the seal, so the secret was chosen without knowing them. Changing any single number
  changes the whole draw.
- The **order** comes from a Fisher-Yates shuffle, fed by SHA-256 of the secret and the numbers. Values that would favour
  some members are skipped, so every order is equally likely.
- The **check** runs in each member's browser, with the same file the server used: [`shared/draw.js`](shared/draw.js).
  The browser also remembers the seal it saw when you added your number and compares it.
- The **record** can be downloaded and checked years later, on the "Check a draw" page or with `npm run verify-draw`.

If someone never adds a number, the organizer can open the draw without it after 24 hours, and the record shows that.

![The check of a finished draw: four checks passed, followed by the turns and the number each member added](docs/draw-check.png)

**What this does not prove.** Whoever runs the server can see the secret after sealing. If that person also controls the
member who adds the last number, they could try numbers until they like the result. Members cannot do this, and neither
can an organizer who does not run the server. Mixing in a public source of randomness would close this gap.

## Architecture

One Node.js API, one React website and one database. On Vercel the website and the API are two services of one project,
named `client` and `server` in [`vercel.json`](vercel.json). They share a single address, so there is no cross-site access
to configure.

```mermaid
flowchart LR
    B["Browser<br>React, TanStack Query"] -->|HTTPS, same address| V["Vercel<br>one project"]
    V -->|every other address| W["Service: client<br>built website"]
    V -->|/api| F["Service: server<br>Express API"]
    F -->|Mongoose| D[("MongoDB Atlas")]
    B -.->|checks the draw| K["shared/draw.js"]
    F -.->|makes the draw| K
```

A request goes through the same layers every time:

| Layer | Folder | Its job |
| --- | --- | --- |
| Middleware | `server/src/middleware` | Same-site check, session, rate limits, errors |
| Routes | `server/src/routes` | Check the input and choose the service. No rules in here |
| Services | `server/src/services` | The rules of a committee, and saving |
| Domain | `server/src/domain` | Pure functions: due dates, what is late, what each person may see, what to do next |
| Models | `server/src/models` | Collections and indexes |

Decisions worth knowing:

- **Two people pressing at once.** A committee is one document with a version. If someone else changed it in between, the
  save is refused and the rules are checked again on the new version. A test lets 24 members add their number at the same
  moment.
- **One payment per person and month** is a unique index in the database, not only a check in the code.
- **No clock job.** What is late or due is worked out when someone looks, in Pakistan time, so nothing has to run at
  midnight.
- **Practice data deletes itself** through MongoDB expiry dates.

### Data

| Collection | Contents |
| --- | --- |
| `users` | Name, email, password hash, language |
| `sessions` | Fingerprint of the login token, with an expiry date |
| `committees` | Plan, members and their numbers, the draw, one entry per month |
| `payments` | One per member and month: amount, method, status, on time or late |
| `proofs` | Photos of receipts |
| `activities` | The history of each committee |
| `ratelimits` | Counters that expire |

### API

All answers are JSON. Errors carry a code such as `{ "error": { "code": "COMMITTEE_FULL" } }`, and the website has a
sentence for each code in both languages.

<details>
<summary>All addresses</summary>

| Method and address | What it does |
| --- | --- |
| `GET /api/health` | Tells whether the API and the database answer |
| `POST /api/auth/register`, `/login`, `/logout`, `/password` | Account and session |
| `GET` `PATCH /api/auth/me` | Who is logged in; change name or language |
| `POST /api/demo`, `GET /api/demo/people`, `POST /api/demo/switch` | Practice mode |
| `GET` `POST /api/invites/:code` | See an invitation; ask to join |
| `GET` `POST /api/committees` | My committees and to-dos; start a committee |
| `GET` `PATCH` `DELETE /api/committees/:id` | See, change or delete a committee |
| `GET /api/committees/:id/activity` | History |
| `POST /api/committees/:id/invite` | Make a new invite link |
| `POST` `DELETE /api/committees/:id/members/:memberId` | Approve; decline, remove or leave |
| `POST` `DELETE /api/committees/:id/seal` | Seal the draw; cancel it |
| `PUT /api/committees/:id/number` | Add my number |
| `POST` `GET /api/committees/:id/draw` | Open the draw; get its record |
| `POST /api/committees/:id/payments` | Report my payment, with an optional photo |
| `POST /api/committees/:id/payments/record` | The organizer writes down a payment |
| `POST` `DELETE /api/committees/:id/rounds/:round/hand-over` | Pot handed over; undo |
| `POST /api/committees/:id/rounds/:round/received` | The receiver confirms |
| `POST /api/payments/:id/confirm`, `/reject` | The organizer decides |
| `GET /api/payments/:id/photo` | The receipt |

</details>

### Folders

```text
client/     The website: pages, features, components, texts in two languages
server/     The API and its tests
shared/     The draw, used by the server, the browser and the command line
scripts/    npm run dev and the draw checker
e2e/        Browser tests
docs/       Pictures for this page
```

## Security

| Risk | What protects against it |
| --- | --- |
| Stolen passwords | Hashed with scrypt and a separate salt for each. At login, a wrong email and a wrong password get the same answer |
| Password guessing | In 15 minutes at most 10 wrong tries per account from one address, and 100 per account from all addresses together. They are counted before the password is checked, so many guesses at the same moment do not slip through |
| Stolen sessions | Random tokens in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie. The database keeps only their SHA-256 fingerprint. Changing the password logs out every other device |
| Reading other people's committees | Every request checks membership. To anyone else a committee looks as if it does not exist |
| Seeing too much inside a committee | Numbers stay hidden until the draw is open. Only the payer and the organizer can open a receipt |
| Requests from other websites | Changes are accepted only from the site's own address |
| Database injection | All input is checked with Zod, and query operators in user input are switched off in Mongoose |
| Script injection | React escapes all text, and a strict Content Security Policy blocks foreign scripts |
| Look-alike names | Invisible characters and marks that reorder letters are removed |
| Harmful uploads | Only JPEG, PNG and WebP up to 4 MB. They are opened and written again as a new JPEG, which also removes the location stored in phone photos |

Baari never asks for a CNIC, a phone number or bank details. Error messages never contain settings or internals.

Found a security problem? Please open an issue without the details, and I will contact you.

## Strengths and limits

**Strengths**

- The draw can be checked by people who trust neither the organizer nor the server's word
- Nothing to install for members: a link is enough
- It fits how committees already work. Nobody has to change how they send money
- It costs nothing to run for small groups: one free Vercel project and one free Atlas database

**Limits**

- It keeps records; it cannot make anyone pay. Start a committee only with people you trust
- The organizer decides whether a payment arrived. A member who disagrees can point to the history, but there is no
  judge in the app
- Whoever runs the server has to be trusted with the secret of the draw, as explained [above](#the-fair-draw)
- The record of earlier payments is only as honest as the organizers who confirmed them
- There is no "forgot password" email yet, and accounts cannot be deleted from the website yet
- Reminders are WhatsApp messages the organizer sends; the app sends none by itself
- Payments are monthly, everyone pays the same amount and has one seat, and turns cannot be swapped after the draw
- Receipts are stored in MongoDB. That is simple, but a large service should move them to file storage

## Tests

| Kind | What it covers |
| --- | --- |
| Draw | Known results, tampering with every part of a record, and a statistical test that all turns are equally likely |
| API | Every rule against a real MongoDB: accounts, permissions, payments, uploads and many people at the same moment |
| Website | Both languages complete, a text for every error, the draw check |
| Browser | The full story with three people, from the invitation to the first pot, on a computer and on a phone |
| Accessibility | Every main page with axe, in light and dark mode |

They run on every push through [GitHub Actions](.github/workflows/ci.yml).

## Put it online

You need a free [MongoDB Atlas](https://www.mongodb.com/atlas) account and a free [Vercel](https://vercel.com) account.

1. **Database.** Create a free cluster in Atlas. Add a database user, and under *Network Access* allow access from
   anywhere (`0.0.0.0/0`), because Vercel has no fixed address. Use a long random password, since it is what protects the
   database.
2. **Address.** Press *Connect*, choose *Drivers* and copy the address. Put your password in it, and the name `baari`
   before the question mark: `mongodb+srv://user:password@cluster.mongodb.net/baari?...`
3. **Website.** Fork this repository and import it in Vercel, which finds the two services `client` and `server`. Leave
   the root directory as it is, add the environment variable `MONGODB_URI` with that address and press *Deploy*.
   Everything else is already set in [`vercel.json`](vercel.json).
4. **Check.** Open `/api/health` on your new address. It should answer `{"ok":true}`.

The API runs in Mumbai (`"regions": ["bom1"]` in `vercel.json`), so create the Atlas cluster in Mumbai as well, or change
the region to the one nearest your cluster. With the two on different continents every page took more than three times as
long.

## Built with

MongoDB, Express, React and Node.js, with Mongoose, Zod, Vite, React Router, TanStack Query, Vitest and Playwright

## Author

[Muhammad Shehroz](https://github.com/muhammadshehrozdev)

## License

[MIT](LICENSE)
