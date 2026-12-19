// O bloco de dados para os buscadores. Pelo padrão HTML, um script application/ld+json é
// dado: o navegador não o executa, e a CSP nem chega a olhar para ele.
// https://html.spec.whatwg.org/multipage/scripting.html#prepare-the-script-element
export function DadosEstruturados({ dados }: { dados: Record<string, string> }) {
  // O React não escapa HTML dentro de <script>. Sem nenhum "<", o conteúdo não consegue
  // fechar o bloco, e no JSON o < vale o mesmo que "<".
  const json = JSON.stringify(dados).replaceAll('<', '\\u003c');
  return <script type="application/ld+json">{json}</script>;
}
