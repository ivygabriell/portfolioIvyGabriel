// Confere a linha "CSP e cabeçalhos" do CONSTRAINTS.md: o _headers do dist/ é igual à lista
// "Cabeçalhos exigidos" daquele arquivo. Mudar este arquivo para uma meta passar vale
// como mudar o CONSTRAINTS.md.

/**
 * O _headers que o CONSTRAINTS.md pede, linha por linha, lido da lista "Cabeçalhos exigidos".
 * @param {string} metas
 * @param {import('./ambiente.mjs').Ambiente} ambiente
 */
function cabecalhosExigidos(metas, ambiente) {
  const lista = /\*\*Cabeçalhos exigidos\*\*[^`]*```\n([^`]+)```/.exec(metas)?.[1];
  if (!lista) throw new Error('a lista "Cabeçalhos exigidos" não está no CONSTRAINTS.md.');

  const producao = ambiente === 'producao';
  const linhas = lista
    .trim()
    .split('\n')
    .filter((linha) => !producao || !linha.endsWith('(só nas prévias)'))
    .map((linha) => linha.replace(/\s*\(só nas prévias\)$/, ''))
    .map((linha) => linha.replace(/ \[produção: ([^\]]+)\]/g, producao ? ' $1' : ''));
  const desconhecida = linhas.find((linha) => linha.includes('['));
  if (desconhecida) throw new Error(`marca desconhecida no CONSTRAINTS.md: ${desconhecida}`);
  return ['/*', ...linhas.map((linha) => `  ${linha}`), ''];
}

/**
 * Compara o _headers com a lista do CONSTRAINTS.md e mostra a primeira linha diferente.
 * @param {string} texto
 * @param {string} metas
 * @param {import('./ambiente.mjs').Ambiente} ambiente
 */
export function conferirCabecalhos(texto, metas, ambiente) {
  const esperado = cabecalhosExigidos(metas, ambiente);
  const obtido = texto.split('\n');
  const total = Math.max(esperado.length, obtido.length);
  for (let i = 0; i < total; i++) {
    if (esperado[i] === obtido[i]) continue;
    const fim = '(fim do arquivo)';
    return [
      `linha ${i + 1} diferente do CONSTRAINTS.md:\n      esperado: ${esperado[i] ?? fim}\n      obtido:   ${obtido[i] ?? fim}`,
    ];
  }
  return [];
}
