// Aviso opcional no Telegram. Nunca leva nome, contato ou conteúdo do pedido.
export function avisarTelegram(tipo, env = process.env) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat_id } = env;
  if (!token || !chat_id) return;
  fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ chat_id, text: `${tipo}: novo envio pelo site. Abra o painel para ver.` }),
  }).then((r) => { if (!r.ok) console.error('Telegram respondeu', r.status); })
    .catch((e) => console.error('Falha ao avisar no Telegram:', e.name));
}
