# Main-web

Web studio.vevit.cz. Stránka je `index.html` a `src/` (notebook `intro.js`, sál `hall.js`, kniha `book.js`), hotové soubory jsou v `public/`, formulář (`/api/contact`) obsluhuje `worker/index.js`.

## Vývoj

```bash
npm install
echo 'RESEND_API_KEY=re_...' > .dev.vars   # jen pokud chcete zkoušet odesílání
npm run dev
```

## Nasazení na Cloudflare Workers

Workers Builds (propojení s GitHubem): Build command `npm run build`, Deploy command `npm run deploy`.
Název Workeru musí být `vevit-software-studio` (stejný jako v `cloudflare.config.ts`).

Ručně: `npx cf auth login`, pak `npm run build && npm run deploy`.

**Settings → Variables and Secrets** (ne „Build variables“):

| Název | Typ | Hodnota |
| --- | --- | --- |
| `RESEND_API_KEY` | Secret | API klíč z Resendu s právem odesílat z domény `vevit.cz` |
