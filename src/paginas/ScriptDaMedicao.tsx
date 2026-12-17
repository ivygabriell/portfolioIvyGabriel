// Cloudflare Web Analytics, instalado à mão (ADR 003). A forma do script é a da documentação:
// https://developers.cloudflare.com/web-analytics/faq/
export function ScriptDaMedicao({ token }: { token: string }) {
  return (
    <script
      type="module"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token })}
    />
  );
}
