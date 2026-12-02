/**
 * Invio del link di accesso. In produzione usa Resend (RESEND_API_KEY, EMAIL_FROM);
 * in sviluppo, senza chiave, il link viene stampato nel terminale e mostrato a schermo.
 */
export type SendResult = { sent: true } | { sent: false; devLink?: string; error?: string };

export async function sendLoginEmail(to: string, link: string): Promise<SendResult> {
  // Simbolo come PNG ospitato dall'app: molti programmi di posta non mostrano gli SVG.
  const mark = `${new URL(link).origin}/email-mark.png`;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[nafas] Link di accesso per ${to}:\n${link}\n`);
      return { sent: false, devLink: link };
    }
    return { sent: false, error: "L'invio delle email non è configurato (RESEND_API_KEY)." };
  }

  const res = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "Nafas Run Club <onboarding@resend.dev>",
      to: [to],
      subject: "Il tuo link per accedere a Nafas",
      text: `Ciao!\n\nPer accedere a Nafas Run Club apri questo link (vale 20 minuti, una sola volta):\n${link}\n\nSe non hai chiesto tu l'accesso, ignora questa email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;color:#17201d">
  <table role="presentation" style="margin:0 0 18px;border-collapse:collapse"><tr>
    <td style="padding-right:10px;vertical-align:middle"><img src="${mark}" width="36" height="36" alt="" style="display:block;border-radius:9px"></td>
    <td style="vertical-align:middle;line-height:1">
      <div style="font-size:24px;font-weight:800;letter-spacing:-0.5px">Nafas</div>
      <div style="font-size:10px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#1d4ed8;margin-top:3px">Run Club</div>
    </td>
  </tr></table>
  <p>Ciao! Premi il pulsante per accedere. Il link vale 20 minuti e si può usare una sola volta.</p>
  <p style="margin:28px 0"><a href="${link}" style="background:#1d4ed8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">Accedi a Nafas</a></p>
  <p style="color:#5d6a66;font-size:13px">Se il pulsante non funziona, copia questo indirizzo nel browser:<br>${link}</p>
  <p style="color:#5d6a66;font-size:13px">Se non hai chiesto tu l'accesso, ignora questa email.</p>
</div>`,
    }),
  });
  if (!res.ok) {
    console.error("[nafas] Invio email fallito:", res.status, await res.text().catch(() => ""));
    return { sent: false, error: "Non siamo riusciti a inviare l'email. Riprova tra poco." };
  }
  return { sent: true };
}
