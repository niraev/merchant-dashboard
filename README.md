# merchant-dashboard

[![CI](https://github.com/niraev/merchant-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/niraev/merchant-dashboard/actions/workflows/ci.yml)

**[Open the live demo](https://niraev.github.io/merchant-dashboard/)** (made-up data, the sign-in form is already filled in)

A web dashboard for a pay-in-4 service. Staff can see orders, payment schedules and webhook deliveries, and send a failed webhook again. React and TypeScript in front, my Go API [go-installments-api](https://github.com/niraev/go-installments-api) behind it.

<img src="docs/orders.png" alt="Orders page with totals per currency and a table of orders" width="620"> <img src="docs/webhooks-phone.png" alt="Failed webhooks on a phone, each with a Send again button" width="202">

## What I paid attention to

- **The sign-in can't be stolen by a script.** The session is a signed cookie that JavaScript can't read (`HttpOnly`) and that other sites can't send (`SameSite=Strict`). Nothing is kept in `localStorage`. nginx serves the page and the API from one address, so no CORS rules are needed.
- **Filters live in the URL.** You can share a link to one customer's orders, and the Back button does what you expect.
- **Lists use cursors, not page numbers.** If an order comes in while you scroll, no row is skipped or shown twice.
- **Server data stays in one place.** TanStack Query owns it. After "Send again", the list and the totals reload, also when it failed, because a failure often means our list was old.
- **Money stays in cents** until the moment it is shown. CAD and USD are never added together.
- **Dates are shown as the API means them.** Due dates have no time of day. A browser in Toronto would show them one day early, so the unit tests run in that time zone.
- **It works on a phone, with a keyboard and with a screen reader.** Table rows become cards on a small screen. axe checks both pages, in light and dark mode, on every push.

## Tests

| What | How |
|---|---|
| Formatting, the demo API, main screens | 16 tests with Vitest and Testing Library |
| The whole demo on desktop Chrome and iPhone Safari | Playwright, with axe |
| The whole system: nginx, the real Go API and Postgres | Playwright against `docker compose` |

The last one covers what a fake API can't: the cookie, the wrong password, a real failed webhook, and that the API refuses requests after sign-out.

The tests found three bugs for me. After signing out, the old screen stayed until a reload. The order page kept showing "Waiting" after a webhook had failed. And on a phone, the "Send again" button was off the edge of the screen.

## Run it

```bash
npm ci
npm run demo                  # made-up data, no server needed
docker compose up --build     # the real thing on http://localhost:3000
```

Sign in with `demo@example.com` and `local-demo-only`. Create an order to see something:

```bash
curl localhost:8080/orders -d '{"customer_id":"ada","total_cents":12999,"currency":"USD"}'
```

In this setup no store is listening, so its webhook fails and you can try "Send again".

```bash
npm run lint && npm test      # fast checks
npm run e2e                   # the demo in real browsers
npm run e2e:api               # against docker compose
```

## Layout

```
src/api/          types, the HTTP client, and a demo version with the same interface
src/pages/        sign in, orders, one order, webhooks
src/components/   the parts they share
e2e/              browser tests
nginx.conf        one address for page and API, and security headers
```

## Limits

- One account with one role. Real staff would need their own accounts, roles and a second factor.
- It only shows orders and resends webhooks. It can't change or refund an order.
- The live demo runs in the browser with made-up data. It doesn't talk to the Go API.

Built by [Mert Tellioglu](https://github.com/niraev), working AI-first with Claude Code.
