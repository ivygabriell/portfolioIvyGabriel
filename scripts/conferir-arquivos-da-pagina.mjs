// Confere se cada página carrega um script e uma folha de estilo de /assets/, e se esses
// arquivos existem no dist/ e não estão vazios, assim como a imagem de prévia do link (R-07).
// Sem isto, uma página com a ilha ou com a imagem quebrada passaria. Mudar este arquivo para uma
// meta passar vale como mudar o CONSTRAINTS.md.
import { caminhoLocal, enderecoDaPrevia } from './conferir-enderecos.mjs';
import { lerHtml } from './ler-html.mjs';

/** @param {string} caminho */
const naoExiste = (caminho) => `${caminho} não existe ou está vazio`;

const OBRIGATORIOS = [
  { nome: 'script', seletor: 'script[type="module"][src]', atributo: 'src' },
  { nome: 'folha de estilo', seletor: 'link[rel="stylesheet"][href]', atributo: 'href' },
];

const DA_IMAGEM = /^(?:og|twitter):image(?::url|:secure_url|:src)?$/;

/**
 * O caminho da imagem de prévia. O domínio e o formato do endereço são do conferir-enderecos.mjs.
 * @param {Document} documento
 */
function imagensDaPrevia(documento) {
  return [...documento.querySelectorAll('meta')].flatMap((meta) => {
    const endereco = enderecoDaPrevia(meta, DA_IMAGEM);
    return endereco && URL.canParse(endereco) ? [new URL(endereco).pathname] : [];
  });
}

/**
 * @param {string} html
 * @param {(caminho: string) => number} tamanho Os bytes do arquivo, ou 0 se ele não existir.
 */
export function conferirArquivosDaPagina(html, tamanho) {
  const documento = lerHtml(html);
  const doNavegador = OBRIGATORIOS.flatMap(({ nome, seletor, atributo }) => {
    const caminhos = [...documento.querySelectorAll(seletor)]
      .map((elemento) => caminhoLocal(elemento.getAttribute(atributo) ?? ''))
      .filter((caminho) => caminho !== null);
    if (!caminhos.some((caminho) => caminho.startsWith('/assets/')))
      return [`sem ${nome} em /assets/`];
    return caminhos.filter((caminho) => tamanho(caminho) === 0).map(naoExiste);
  });
  const semImagem = new Set(imagensDaPrevia(documento).filter((caminho) => tamanho(caminho) === 0));
  return [...doNavegador, ...[...semImagem].map(naoExiste)];
}
