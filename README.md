# rudrajoshi.dev

Source of [rudrajoshi.dev](https://rudrajoshi.dev): Vite, React and three.js, prerendered to static HTML and served by a Cloudflare Worker.

```sh
npm ci
npm run dev                          # local site
npm run build                        # writes ./dist
node --test worker/contact.test.mjs  # contact form tests
node --test src/chat/client.test.mjs # chat tests
node scripts/passages.mjs <path>     # after PersonaQuery's index is rebuilt: path to its chunks.jsonl
```

All copy is in `src/content.ts`. `worker/` receives the Let's talk form and mails it with Cloudflare Email Sending. It needs a `CONTACT_TO` secret (a verified destination address). Until that is set, the form offers the visitor's own email app instead.

Pushing to `main` deploys the site.
