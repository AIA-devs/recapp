# Hollow Oak Support, browser-only

The same inbox as `../app`, as plain static files: no server, no build step, no dependencies. It is served under `/product/` on the landing's domain.

## Serving it

Serve this folder at `/product/` and add one rewrite:

| Request | Serves |
| --- | --- |
| `/product/tickets/:id` (a numeric id) | `/product/ticket.html` |

On Vercel:

```json
{ "source": "/product/tickets/:id(\\d+)", "destination": "/product/ticket.html" }
```

`/product/` is the inbox (`index.html`); its filters stay in the query, for example `/product/?q=refund&status=open`. Both pages set `<base href="/product/">` and every other address in them is relative, so serving the app under another prefix means changing that one tag in `index.html` and `ticket.html` and the rewrite.

## How it works

- `api.js` wraps `fetch`: a request to `/product/api/...` never reaches the network and is answered in the page with the same routes, status codes and errors as `../app/server.js`. Everything else goes to the real `fetch`.
- `store.js` is `../app/store.js` with only loading and saving changed: the inbox lives in `sessionStorage` under `hollow-oak:inbox` instead of `data/inbox.json`.
- The first request in a tab copies `seed.json` into `sessionStorage` with the times moved so that the seed's moment is now, as `npm run reset` does. Assignments, replies and status changes survive moving between the inbox and the ticket pages.
- Removing `hollow-oak:inbox` from `sessionStorage` puts the inbox back to the seed on the next request.
