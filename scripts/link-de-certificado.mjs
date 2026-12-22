// O link de certificado em que um número passa: a mesma definição para a exceção do telefone
// (regras-do-piso.mjs e o .gitleaks.toml) e para a do CPF (regras-de-dados-pessoais.mjs),
// issue #122. Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// O link é https://<host>/<caminho>/verify/ seguido do id (só dígitos, juntos) e do fim do
// caminho, escrito assim, com o começo do texto ou o que abre um endereço num texto antes
// dele e fora de outro endereço. O id passa só quando o host está em HOSTS_DE_CERTIFICADO.
// Este arquivo não importa nenhum outro do projeto: os dois que o usam importam daqui, e
// regras-de-dados-pessoais.mjs já importa regras-do-piso.mjs.

// Os hosts dos links de certificado em que o id passa (issue #103). Lista fechada, comparada
// exata: o host em minúsculas como veio, sem subdomínio, porta, usuário nem senha. Cada host
// real entra aqui, um por um, com a aprovação da pessoa (é a área "regras"), e só de
// plataforma que sorteia o id, nunca de uma que usa o CPF ou o telefone do titular no
// endereço. Congelada, para não crescer em tempo de execução.
export const HOSTS_DE_CERTIFICADO = Object.freeze(['certificados.test']);

// As partes das expressões, em texto. As do telefone vão também para o .gitleaks.toml, e o
// Go (RE2) e o JavaScript as leem igual: sem lookbehind, sem lookahead e sem grupo de captura.
// Um segmento do endereço: o que vier até a barra, o parâmetro (?), a âncora (#), um espaço
// ou o que fecha o endereço num texto.
export const SEGMENTO = String.raw`[^/\s?#"'<>\x60)\]]+`;
// O que pode vir logo antes do https://, além do começo do texto: um espaço comum ou o que
// abre um endereço num texto (aspas, crase, (, [, < e o > de uma etiqueta). Um tab não (o
// navegador o tira de um endereço), nem um = ou uma barra: o link estaria dentro de outro
// endereço (?u=https://..., /go/https://...), cujo host é outro.
export const ABRE_O_LINK = String.raw`[ "'\x60(\[<>]`;
// O fim do caminho: o fim do texto, um espaço, o começo do parâmetro (?) ou da âncora (#), o
// que fecha o endereço num texto (aspas, crase, <, >, ), ]) ou uma pontuação de fim de frase
// seguida de espaço ou do fim do texto. A barra, o ponto de uma extensão e qualquer outro
// caractere não são.
export const FIM_DO_CAMINHO = String.raw`(?:$|[\s?#"'\x60<>)\]]|[.,;:!](?:\s|$))`;
// Do https:// até o primeiro /verify/ que vem antes de um número, de qualquer host. O caminho
// é preguiçoso (*?): numa expressão que segue com o número, o achado para no primeiro /verify/
// com um número depois, e um telefone num /verify/ do meio do caminho não fica escondido.
export const LINK_ATE_O_ID = String.raw`https://${SEGMENTO}(?:/${SEGMENTO})*?/verify/`;

/** @param {string} texto */
function escapar(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

// Os hosts da lista, como expressão.
export const HOSTS_DA_LISTA = `(?:${HOSTS_DE_CERTIFICADO.map(escapar).join('|')})`;

/** @param {string} host */
export function hostDaLista(host) {
  return HOSTS_DE_CERTIFICADO.includes(host);
}

// O começo do link, logo antes do id, com o host num grupo, para comparar com a lista.
const LINK_ANTES_DO_ID = new RegExp(String.raw`https://(${SEGMENTO})(?:/${SEGMENTO})*/verify/$`);
const ANTES_DO_LINK = new RegExp(ABRE_O_LINK);
const FIM = new RegExp(`^${FIM_DO_CAMINHO}`);
// Num texto, o trecho logo antes do link, até o espaço, as aspas, a crase ou o < mais
// próximos, é o que um endereço anterior poderia continuar. Se ele tem um esquema (https:,
// http:, mailto:), duas barras (//, \\) ou um www., o link está dentro de outro endereço
// (https://outro.test/p(https://...); menos no link do Markdown, [texto](https://...), em
// que o texto entre colchetes não é o endereço. Num atributo e na URI de um link de PDF, o
// valor inteiro é o endereço, e o link precisa ser ele todo (a opção endereco).
const FECHA_O_TRECHO = ' "\'`<';
// O esquema é procurado a partir da última letra antes do ":", com só dígitos, +, . e -
// entre ela e o ":". Aceita o mesmo que [a-z][a-z0-9+.-]*:, mas as sequências lidas depois de
// letras diferentes não se sobrepõem, e o custo cresce com o tamanho do trecho. A forma com
// [a-z0-9+.-]* relia o resto do trecho a partir de cada letra, e o custo era o quadrado dele
// (revisão do PR #138).
const OUTRO_ENDERECO = /[a-z][0-9+.-]*:|\/\/|\\\\|www\./i;
const LINK_DO_MARKDOWN = /^\[[^\]]*\]\($/;
// Quantos caracteres antes do id se procura o link. Um link mais longo acusa.
const JANELA = 2000;

/**
 * O link de certificado cujo id, de `tamanho` dígitos, começa na posição `indice` de `texto`,
 * ou null. O link é https://<host>/<caminho>/verify/ seguido do id e do fim do caminho, com
 * ABRE_O_LINK antes dele e fora de outro endereço (o trecho antes dele; ou, com `endereco`,
 * só espaços antes dele). O host pode estar fora da lista: quem chama confere (hostDaLista).
 * @param {string} texto
 * @param {number} indice
 * @param {number} tamanho Quantos dígitos tem o id.
 * @param {boolean} endereco Se o texto inteiro é um endereço (um atributo, a URI de um link).
 * @returns {{ link: string, host: string } | null} O link inteiro, com o id, e o host.
 */
export function linkDeCertificadoEm(texto, indice, tamanho, endereco) {
  const id = texto.slice(indice, indice + tamanho);
  if (id.length !== tamanho || !/^[0-9]+$/.test(id)) return null;
  if (!FIM.test(texto.slice(indice + tamanho))) return null;
  const inicio = Math.max(0, indice - JANELA);
  const link = LINK_ANTES_DO_ID.exec(texto.slice(inicio, indice));
  if (!link) return null;
  const comeco = inicio + link.index;
  if (endereco) {
    // Só o que o navegador tira do começo de um endereço: tab, quebra de linha e espaço.
    if (!/^[\t\n\f\r ]*$/.test(texto.slice(0, comeco))) return null;
  } else {
    if (comeco > 0 && !ANTES_DO_LINK.test(texto[comeco - 1] ?? '')) return null;
    // Um laço, e não uma regex sem âncora no começo, que custaria o quadrado da janela.
    const limite = Math.max(0, comeco - JANELA);
    let i = comeco;
    while (i > limite && !FECHA_O_TRECHO.includes(texto[i - 1] ?? ' ')) i -= 1;
    // Um trecho do tamanho da janela pode continuar antes dela: não dá para saber, acusa.
    if (comeco - i === JANELA) return null;
    const trecho = texto.slice(i, comeco);
    if (OUTRO_ENDERECO.test(trecho) && !LINK_DO_MARKDOWN.test(trecho)) return null;
  }
  return { link: `${link[0]}${id}`, host: link[1] ?? '' };
}
