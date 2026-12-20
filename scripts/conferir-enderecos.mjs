// Confere para onde cada página, SVG ou XML aponta: tudo o que o navegador carrega vem do
// próprio site, fora o script da medição na produção; um link leva ao site, a um https:// ou
// a um e-mail; e o endereço do site é o SITE_URL do build. Mudar este arquivo para uma meta
// passar vale como mudar o CONSTRAINTS.md.
import { SCRIPT_DA_MEDICAO } from './conferir-medicao.mjs';
import { ehBlocoDeDados, elementos, lerHtml, lerXml } from './ler-html.mjs';

// Um endereço local continua aqui depois de resolvido. O domínio é reservado (RFC 2606).
const LOCAL = 'https://site.invalid';

// Os atributos em que o HTML e o SVG guardam um endereço que o navegador usa.
const COM_UM_ENDERECO = ['src', 'href', 'data', 'poster', 'action', 'formaction', 'background'];
const COM_VARIOS_ENDERECOS = ['srcset', 'imagesrcset', 'ping'];
// As medidas de um srcset, que não são endereços: 2x, 1.5x, 800w.
const MEDIDA = /^[\d.]+[xwh]$/;

/** @param {string} valor */
function resolver(valor) {
  return URL.canParse(valor, LOCAL) ? new URL(valor, LOCAL) : null;
}

/**
 * O caminho de um endereço do próprio site, ou null se ele for de outro. O endereço é
 * resolvido como no navegador: "//evil.com" e "/<tab>/evil.com" são de outro site. Ele
 * começa com "/", ou com "#" se for da mesma página: sem isso, "assets/a.js" seria um
 * arquivo em / e outro, que não existe, em /pt/.
 * @param {string} valor
 */
export function caminhoLocal(valor) {
  if (!/^[/#]/.test(valor)) return null;
  const url = resolver(valor);
  return url?.href.startsWith(`${LOCAL}/`) ? url.pathname : null;
}

/** @param {Element} elemento */
function ehLink(elemento) {
  return elemento.localName === 'a' || elemento.localName === 'area';
}

/**
 * O <link> que só informa um endereço do site, sem carregar nada.
 * @param {Element} elemento
 */
function ehEnderecoDoSite(elemento) {
  const rel = elemento.getAttribute('rel')?.trim().toLowerCase();
  return elemento.localName === 'link' && (rel === 'canonical' || rel === 'alternate');
}

/**
 * @param {Element} elemento
 * @param {string | null} token
 * @returns {string[]}
 */
function conferirElemento(elemento, token) {
  const { localName } = elemento;
  if (localName === 'base') return ['<base> não é aceito: muda o destino de todos os endereços'];
  if (localName === 'meta') {
    if (elemento.hasAttribute('http-equiv')) return ['<meta http-equiv> não é aceito'];
    if (elemento.getAttribute('name')?.trim().toLowerCase() === 'referrer')
      return ['<meta name="referrer"> não é aceito: vale o cabeçalho'];
  }

  return [...elemento.attributes].flatMap(({ localName: atributo, value }) => {
    if (atributo === 'href' && ehEnderecoDoSite(elemento)) return [];
    if (atributo === 'href' && ehLink(elemento)) {
      const permitido = ['https:', 'mailto:'].includes(resolver(value)?.protocol ?? '');
      return permitido ? [] : [`link que não é do site, https:// nem mailto: ${mostrar(value)}`];
    }
    if (token && localName === 'script' && atributo === 'src' && value === SCRIPT_DA_MEDICAO)
      return [];

    const enderecos = COM_VARIOS_ENDERECOS.includes(atributo)
      ? value.split(/[\s,]+/).filter((parte) => parte && !MEDIDA.test(parte))
      : COM_UM_ENDERECO.filter((nome) => nome === atributo).map(() => value);
    return enderecos
      .filter((endereco) => caminhoLocal(endereco) === null)
      .map(
        (endereco) => `${localName} de outro endereço ou sem a "/" inicial: ${mostrar(endereco)}`,
      );
  });
}

/**
 * Como o log mostra um endereço: um data: aparece só com o tipo e o tamanho, porque o
 * conteúdo pode ser uma imagem ou um texto inteiro.
 * @param {string} endereco
 */
function mostrar(endereco) {
  const dados = /^\s*data:([^;,]*)/i.exec(endereco);
  return dados ? `data:${dados[1]} (${endereco.length} caracteres)` : endereco;
}

/** @param {Element} bloco */
function urlDosDados(bloco) {
  try {
    const url = JSON.parse(bloco.textContent)?.url;
    return typeof url === 'string' ? [url] : [];
  } catch {
    // O JSON inválido é acusado pelo conferir-em-linha.mjs.
    return [];
  }
}

/**
 * Os endereços que a página diz serem do próprio site: o canonical, os alternate e a url
 * dos dados estruturados.
 * @param {string} texto
 * @param {'html' | 'xml'} formato
 */
export function enderecosDoSite(texto, formato = 'html') {
  const todos = elementos(formato === 'xml' ? lerXml(texto) : lerHtml(texto));
  return todos.flatMap((elemento) => {
    if (ehEnderecoDoSite(elemento)) return [elemento.getAttribute('href') ?? ''];
    if (ehBlocoDeDados(elemento)) return urlDosDados(elemento);
    return [];
  });
}

/**
 * @param {string} texto
 * @param {{ siteUrl: string, token: string | null }} site
 * @param {'html' | 'xml'} formato
 */
export function conferirEnderecos(texto, { siteUrl, token }, formato = 'html') {
  const todos = elementos(formato === 'xml' ? lerXml(texto) : lerHtml(texto));
  const trocados = enderecosDoSite(texto, formato).filter(
    (endereco) => !URL.canParse(endereco) || new URL(endereco).origin !== siteUrl,
  );
  return [
    ...todos.flatMap((elemento) => conferirElemento(elemento, token)),
    ...trocados.map((endereco) => `endereço do site diferente do SITE_URL ${siteUrl}: ${endereco}`),
  ];
}
