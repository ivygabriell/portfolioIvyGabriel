// Confere se cada página carrega um script e uma folha de estilo de /assets/, e se esses
// arquivos existem no dist/ e não estão vazios. Sem isto, uma página com a ilha quebrada
// passaria. Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
import { caminhoLocal } from './conferir-enderecos.mjs';
import { lerHtml } from './ler-html.mjs';

const OBRIGATORIOS = [
  { nome: 'script', seletor: 'script[type="module"][src]', atributo: 'src' },
  { nome: 'folha de estilo', seletor: 'link[rel="stylesheet"][href]', atributo: 'href' },
];

/**
 * @param {string} html
 * @param {(caminho: string) => number} tamanho Os bytes do arquivo, ou 0 se ele não existir.
 */
export function conferirArquivosDaPagina(html, tamanho) {
  const documento = lerHtml(html);
  return OBRIGATORIOS.flatMap(({ nome, seletor, atributo }) => {
    const caminhos = [...documento.querySelectorAll(seletor)]
      .map((elemento) => caminhoLocal(elemento.getAttribute(atributo) ?? ''))
      .filter((caminho) => caminho !== null);
    if (!caminhos.some((caminho) => caminho.startsWith('/assets/')))
      return [`sem ${nome} em /assets/`];
    return caminhos
      .filter((caminho) => tamanho(caminho) === 0)
      .map((caminho) => `${caminho} não existe ou está vazio`);
  });
}
