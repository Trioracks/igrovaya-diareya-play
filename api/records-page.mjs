import "../campaign-score.js";

const { formatDuration, formatFinish } = globalThis.CampaignScore;

function escapeText(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function recordsPage({ scores, more }, offset, recoveryUrl) {
  const rows = scores.map((entry, index) =>
    `<tr><td>${offset + index + 1}</td><td>${escapeText(entry.name)}</td><td>${escapeText(entry.score)}</td>` +
    `<td>${escapeText(formatDuration(entry))}</td><td>${escapeText(formatFinish(entry, ""))}</td></tr>`).join("");
  return new Response(`<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Рекорды · Игровая Диарея</title>
<style>
body{background:#101c13;color:#e3e5b7;font:1rem/1.6 system-ui,sans-serif;margin:2rem auto;padding:0 1rem;max-width:38rem}
a{color:#d9ec9e;display:inline-block;padding:.65rem .15rem;margin-right:1rem}
table{width:100%;border-collapse:collapse;text-align:left}th,td{border-bottom:1px solid #536445;padding:.3rem;overflow-wrap:anywhere}
td:nth-child(4){white-space:nowrap}
@media(max-width:30rem){th,td{font-size:.875rem;padding:.2rem}}
</style>
<main><h1>Рекорды</h1>
${rows ? `<table><thead><tr><th>Место</th><th>Имя</th><th>Очки</th><th aria-label="Время прохождения">Время</th><th>Уровень</th></tr></thead><tbody>${rows}</tbody></table>` : "<p>Пока нет записей.</p>"}
${offset ? `<a href="/records?offset=${Math.max(0, offset - 10)}">Назад</a>` : ""}
${more ? `<a href="/records?offset=${offset + 10}">Следующие 10</a>` : ""}
<a href="${escapeText(recoveryUrl)}">К отправке рекорда</a></main></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      "Referrer-Policy": "no-referrer",
    },
  });
}
