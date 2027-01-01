const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// Pravidla z public/_headers se na odpovědi Workeru nevztahují, proto je hlavička i tady.
function reply(status, success, message, headers = {}) {
  return Response.json({ success, message }, {
    status,
    headers: { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...headers },
  });
}

async function handleContact(request, env) {
  if (request.method !== 'POST') {
    return reply(405, false, 'Method not allowed.', { Allow: 'POST' });
  }
  // Formulář posílá jen náš web. Cizí stránka ani skript bez hlavičky Origin neprojde.
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return reply(403, false, 'Neplatný požadavek.');
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.CONTACT_LIMIT && !(await env.CONTACT_LIMIT.limit({ key: ip })).success) {
    return reply(429, false, 'Příliš mnoho pokusů. Zkuste to prosím za minutu.');
  }

  let body;
  try {
    body = (await request.json()) || {};
  } catch {
    return reply(400, false, 'Neplatný požadavek.');
  }

  const name = String(body.name || '').trim();
  const firma = String(body.firma || '').trim();
  const email = String(body.email || '').trim();
  const telefon = String(body.telefon || '').trim();
  const typ = String(body['typ projektu'] || '').trim();
  const rozpocet = String(body['rozpočet'] || '').trim();
  const message = String(body.message || '').trim();
  const honey = String(body._honey || '').trim();
  const souhlas = body['souhlas se zpracováním'];

  // Honeypot field filled in => bot. Pretend success, send nothing.
  if (honey) {
    return reply(200, true, 'Děkujeme! Vaše zpráva byla odeslána.');
  }

  if (!name || !email || !message || !souhlas) {
    return reply(400, false, 'Vyplňte prosím jméno, e-mail, zprávu a odsouhlaste zpracování údajů.');
  }
  if ([name, firma, email, telefon, typ, rozpocet].some((v) => v.length > 200) || message.length > 5000) {
    return reply(400, false, 'Některé pole je příliš dlouhé. Zpráva může mít nejvýš 5 000 znaků.');
  }
  if (!EMAIL_RE.test(email)) {
    return reply(400, false, 'Zadejte prosím platnou e-mailovou adresu.');
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'VeVit Software Studios <web@vevit.cz>',
        to: 'studio@vevit.cz',
        reply_to: email,
        subject: `Nová poptávka z webu — ${name}`,
        html: `
        <h2>Nová poptávka z webu VeVit Software Studios</h2>
        <p><strong>Jméno:</strong> ${escapeHtml(name)}</p>
        ${firma ? `<p><strong>Firma:</strong> ${escapeHtml(firma)}</p>` : ''}
        <p><strong>E-mail:</strong> ${escapeHtml(email)}</p>
        ${telefon ? `<p><strong>Telefon:</strong> ${escapeHtml(telefon)}</p>` : ''}
        ${typ ? `<p><strong>Co potřebuje:</strong> ${escapeHtml(typ)}</p>` : ''}
        ${rozpocet ? `<p><strong>Rozpočet:</strong> ${escapeHtml(rozpocet)}</p>` : ''}
        <p><strong>Zpráva:</strong></p>
        <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
      `,
      }),
    });

    if (!res.ok) {
      console.error('Resend send failed:', res.status, await res.text());
      return reply(502, false, 'Odeslání se nezdařilo. Zkuste to prosím později.');
    }

    return reply(200, true, 'Děkujeme! Vaše zpráva byla odeslána.');
  } catch (err) {
    console.error('Resend send failed:', err);
    return reply(502, false, 'Odeslání se nezdařilo. Zkuste to prosím později.');
  }
}

// Statické soubory z public/ vydává Cloudflare sám, sem se dostane jen zbytek.
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/contact') return handleContact(request, env);
    return new Response('404: Stránka nenalezena', { status: 404 });
  },
};
