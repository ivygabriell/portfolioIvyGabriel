// Issue #122: a exceção do telefone em link de certificado usa a mesma definição de link da
// regra do CPF (scripts/link-de-certificado.mjs): https://, um host de HOSTS_DE_CERTIFICADO,
// qualquer caminho, /verify/, o id inteiro e o fim do caminho, fora de outro endereço. No
// link de um host fora da lista, a regra telefone-br diz que o host precisa entrar nela.
// Roda contatoNaLinha, a função que as buscas do piso, os segredos e os dados pessoais
// chamam. Apagar ou enfraquecer este teste é mudança de regra.
import { describe, expect, it } from 'vitest';
import { contatoNaLinha, TELEFONE_EM_HOST_FORA_DA_LISTA } from '../../scripts/regras-do-piso.mjs';
import { TELEFONE_SO_DIGITOS } from '../fixtures/contato';

const ID = TELEFONE_SO_DIGITOS;
// Um fixo de dez dígitos e o celular com o 55 na frente, montados por partes.
const ID_FIXO = ['20', '3456', '7890'].join('');
const ID_COM_55 = ['55', TELEFONE_SO_DIGITOS].join('');
const LINK = 'https://certificados.test/verify/';
const ARQUIVO = 'conteudo/certificados.md';

// [caso, linha]: o id passa.
const ACEITOS: Array<[string, string]> = [
  ['o link sozinho', `${LINK}${ID}`],
  ['o id de um fixo', `${LINK}${ID_FIXO}`],
  ['o id com o 55 na frente', `${LINK}${ID_COM_55}`],
  ['com um caminho antes do verify', `https://certificados.test/pt/c/verify/${ID}`],
  ['com parâmetro', `${LINK}${ID}?ref=1`],
  ['com âncora', `${LINK}${ID}#topo`],
  ['num link do Markdown', `[Certificado](${LINK}${ID})`],
  ['num texto do código', `export const url = '${LINK}${ID}';`],
  ['no fim de uma frase', `Veja em ${LINK}${ID}.`],
  ['dois links na linha', `${LINK}${ID} e ${LINK}${ID_FIXO}`],
  ['entre aspas duplas', `{ "url": "${LINK}${ID}" }`],
  ['entre crases', `export const url = \`${LINK}${ID}\`;`],
  ['entre < e >', `<${LINK}${ID}>`],
  ['entre colchetes', `[${LINK}${ID}]`],
  ['antes de uma etiqueta HTML', `<b>${LINK}${ID}</b>`],
  ['antes de uma vírgula', `Veja ${LINK}${ID}, de 2024`],
  ['antes de um ponto e vírgula', `Veja ${LINK}${ID}; de 2024`],
  ['antes de dois pontos', `Veja ${LINK}${ID}: de 2024`],
  ['antes de uma exclamação', `Veja ${LINK}${ID}! De 2024`],
  ['antes de um ponto com texto depois', `Veja ${LINK}${ID}. De 2024`],
  ['entre parênteses num texto', `Veja (${LINK}${ID})`],
  ['num link do Markdown com um endereço no texto', `[https://outro.test/p](${LINK}${ID})`],
  ['depois de mais de 2.000 caracteres e de um espaço', `${'a'.repeat(2100)} ${LINK}${ID}`],
];

// [caso, linha]: o id acusa telefone-br, sem a mensagem da lista (não é um link de
// certificado na forma da regra).
const ACUSADOS: Array<[string, string]> = [
  ['o id solto, sem link', ID],
  ['só o caminho, sem https://', `/verify/${ID}`],
  ['o link com http://', `http://certificados.test/verify/${ID}`],
  ['o link num parâmetro de outro', `https://outro.test/r?u=${LINK}${ID}`],
  ['o link no caminho de outro', `https://outro.test/go/${LINK}${ID}`],
  ['o link na âncora de outro', `https://outro.test/#${LINK}${ID}`],
  ['uma letra antes do link', `x${LINK}${ID}`],
  ['um espaço antes do verify', `${LINK} /verify/${ID}`],
  ['o verify num parâmetro', `https://certificados.test/busca?volta=/verify/${ID}`],
  ['o verify depois da âncora', `https://certificados.test/#/verify/${ID}`],
  ['duas barras antes do verify', `https://certificados.test//verify/${ID}`],
  ['um link longo demais', `https://certificados.test/${'a'.repeat(2100)}/verify/${ID}`],
  ['outro segmento depois do id', `${LINK}${ID}/pdf`],
  ['uma extensão depois do id', `${LINK}${ID}.pdf`],
  ['a barra no fim', `${LINK}${ID}/`],
  ['outro caminho', `https://certificados.test/c/${ID}`],
  ['o caminho com maiúscula', `https://certificados.test/Verify/${ID}`],
  ['um segmento entre o verify e o id', `${LINK}tel/${ID}`],
  ['no parâmetro', `https://certificados.test/verify?id=${ID}`],
  ['o link dentro de outro endereço, depois de (', `https://outro.test/p(${LINK}${ID}`],
  ['o link dentro de outro endereço, depois de [', `https://outro.test/p[${LINK}${ID}`],
  ['o link dentro de outro endereço, depois de >', `https://outro.test/p>${LINK}${ID}`],
  ['o link dentro de outro endereço, depois de ](', `https://outro.test/p](${LINK}${ID}`],
  ['o link dentro de um endereço sem esquema', `www.outro.test/p(${LINK}${ID}`],
  ['o link dentro de um endereço que começa com //', `//outro.test/p(${LINK}${ID}`],
  ['o link dentro de um endereço com http: sem as barras', `http:outro.test/p(${LINK}${ID}`],
  [
    'o link dentro de outro endereço mais longo que a janela',
    `https://outro.test/${'a'.repeat(2100)}(${LINK}${ID}`,
  ],
  ['um tab antes do link', `Veja\t${LINK}${ID}`],
  ['um ? antes do link', `https://outro.test/r?${LINK}${ID}`],
  ['um & antes do link', `https://outro.test/r?a=1&${LINK}${ID}`],
  ['um : antes do link', `Veja:${LINK}${ID}`],
  ['um @ antes do link', `usuario@${LINK}${ID}`],
  ['um ; antes do link', `a;${LINK}${ID}`],
  ['uma vírgula antes do link', `a,${LINK}${ID}`],
  ['um & depois do id', `${LINK}${ID}&x=1`],
  ['um traço depois do id', `${LINK}${ID}-x`],
  ['um %20 depois do id', `${LINK}${ID}%20x`],
  ['um ponto colado a mais texto depois do id', `${LINK}${ID}.x`],
  ['uma vírgula colada a outro número depois do id', `${LINK}${ID},${ID_FIXO}`],
  ['aspas entre o host e o verify', `"https://certificados.test/a"/verify/${ID}`],
  ['um ) entre o host e o verify', `(https://certificados.test/a)/verify/${ID}`],
  ['o mesmo número solto depois do link', `${LINK}${ID} ${ID}`],
  ['um telefone solto antes do link', `${ID} ${LINK}${ID_FIXO}`],
];

// [caso, linha]: o id acusa e a regra diz que o host precisa entrar na lista.
const HOSTS_FORA_DA_LISTA: Array<[string, string]> = [
  ['outro host', `https://outro.test/verify/${ID}`],
  ['outro host, com o id de um fixo', `https://outro.test/verify/${ID_FIXO}`],
  ['outro host, com caminho antes do verify', `Veja https://outro.test/pt/verify/${ID}.`],
  ['o host em maiúsculas', `https://Certificados.test/verify/${ID}`],
  ['um subdomínio', `https://www.certificados.test/verify/${ID}`],
  ['o host da lista no começo de outro', `https://certificados.test.outro.test/verify/${ID}`],
  ['uma porta', `https://certificados.test:443/verify/${ID}`],
  ['usuário e senha', `https://usuario:senha@certificados.test/verify/${ID}`],
];

describe('telefone em link de certificado (issue #122)', () => {
  it.each(ACEITOS)('aceita o id %s', (_caso, linha) => {
    expect(contatoNaLinha(ARQUIVO, linha)).toEqual([]);
  });

  it.each(ACUSADOS)('acusa o id %s (controle)', (_caso, linha) => {
    expect(contatoNaLinha(ARQUIVO, linha)).toEqual(['telefone-br']);
  });

  it.each(HOSTS_FORA_DA_LISTA)(
    'acusa o id com %s e diz que o host precisa entrar na lista',
    (_caso, linha) => {
      expect(contatoNaLinha(ARQUIVO, linha)).toEqual([TELEFONE_EM_HOST_FORA_DA_LISTA]);
    },
  );

  it('a mensagem do host fora da lista começa com o id da regra e aponta a lista', () => {
    expect(TELEFONE_EM_HOST_FORA_DA_LISTA).toMatch(/^telefone-br \(.*HOSTS_DE_CERTIFICADO/);
  });
});
