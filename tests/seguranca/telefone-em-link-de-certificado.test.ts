// Issue #122: o telefone como id de um link de certificado usa a mesma definição de link da
// regra do CPF (scripts/link-de-certificado.mjs): https://, um host de HOSTS_DE_CERTIFICADO,
// qualquer caminho, /verify/, o id inteiro e o fim do caminho, fora de outro endereço. A
// regra é a telefone-br-certificado; a telefone-br continua igual à da main e acusa um número
// no caminho ou depois do link. No link de um host fora da lista, a regra diz que o host
// precisa entrar nela. Roda contatoNaLinha, a função que as buscas do piso, os segredos e os
// dados pessoais chamam. Apagar ou enfraquecer este teste é mudança de regra.
import { describe, expect, it } from 'vitest';
import {
  CPF_EM_HOST_FORA_DA_LISTA,
  dadosNaLinha,
} from '../../scripts/regras-de-dados-pessoais.mjs';
import { contatoNaLinha, TELEFONE_EM_HOST_FORA_DA_LISTA } from '../../scripts/regras-do-piso.mjs';
import { TELEFONE_SO_DIGITOS } from '../fixtures/contato';
import { CPF_SO_DIGITOS } from '../fixtures/pessoais';

const ID = TELEFONE_SO_DIGITOS;
// Um fixo de dez dígitos e o celular com o 55 na frente, montados por partes.
const ID_FIXO = ['20', '3456', '7890'].join('');
const ID_COM_55 = ['55', TELEFONE_SO_DIGITOS].join('');
// O celular com o zero do DDD na frente, montado por partes.
const ID_COM_ZERO = ['0', TELEFONE_SO_DIGITOS].join('');
const LINK = 'https://certificados.test/verify/';
// O mesmo telefone com traços e com pontos, montado por partes.
const COM_TRACOS = ['20', '98765', '4321'].join('-');
const COM_PONTOS = ['20', '98765', '4321'].join('.');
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
  ['dois links separados só por um espaço', `${LINK}${ID} ${LINK}${ID_FIXO}`],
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
  // Um esquema começa com uma letra: um : depois de só dígitos não é um endereço (revisão do
  // PR #138).
  ['depois de um : que segue só dígitos e sinais', `1+.-1:(${LINK}${ID}`],
  // O id a exatamente 2.000 caracteres do https://, o tamanho da janela (revisão do PR #138).
  ['o id no limite da janela', `https://certificados.test/${'a'.repeat(1966)}/verify/${ID}`],
];

// [caso, linha]: sem /verify/ logo antes, o id acusa só telefone-br.
const ACUSADOS_FORA_DO_LINK: Array<[string, string]> = [
  ['o id solto, sem link', ID],
  ['outro caminho', `https://certificados.test/c/${ID}`],
  ['o caminho com maiúscula', `https://certificados.test/Verify/${ID}`],
  ['um segmento entre o verify e o id', `${LINK}tel/${ID}`],
  ['no parâmetro', `https://certificados.test/verify?id=${ID}`],
];

// [caso, linha]: o id depois de /verify/, fora de um link de certificado na forma da regra,
// acusa telefone-br-certificado, sem a mensagem da lista.
const ACUSADOS: Array<[string, string]> = [
  ['só o caminho, sem https://', `/verify/${ID}`],
  // O 55 e o zero na frente do id (revisão do PR #138).
  ['só o caminho, com o 55 antes do id', `/verify/${ID_COM_55}`],
  ['só o caminho, com o zero antes do id', `/verify/${ID_COM_ZERO}`],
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
  ['o link dentro de outro endereço, depois de (', `https://outro.test/p(${LINK}${ID}`],
  ['o link dentro de outro endereço, depois de [', `https://outro.test/p[${LINK}${ID}`],
  ['o link dentro de outro endereço, depois de >', `https://outro.test/p>${LINK}${ID}`],
  ['o link dentro de outro endereço, depois de ](', `https://outro.test/p](${LINK}${ID}`],
  ['o link dentro de um endereço sem esquema', `www.outro.test/p(${LINK}${ID}`],
  ['o link dentro de um endereço que começa com //', `//outro.test/p(${LINK}${ID}`],
  ['o link dentro de um endereço com http: sem as barras', `http:outro.test/p(${LINK}${ID}`],
  // Esquemas que terminam em dígito, +, . ou - (revisão do PR #138).
  [
    'o link dentro de um endereço com esquema terminado em dígito',
    `tn3270:outro.test/p(${LINK}${ID}`,
  ],
  ['o link depois de um esquema com + e dígito', `web+3:(${LINK}${ID}`],
  ['o link depois de um esquema com . - e dígito', `a.-9:(${LINK}${ID}`],
  ['o link depois de um esquema terminado em + - e .', `x+-.:(${LINK}${ID}`],
  // O id a 2.001 caracteres do https://, um a mais que a janela (revisão do PR #138).
  [
    'o id a um caractere além da janela',
    `https://certificados.test/${'a'.repeat(1967)}/verify/${ID}`,
  ],
  [
    'o link dentro de outro endereço mais longo que a janela',
    `https://outro.test/${'a'.repeat(2100)}(${LINK}${ID}`,
  ],
  ['um tab antes do link', `Veja\t${LINK}${ID}`],
  ['um ? antes do link', `https://outro.test/r?${LINK}${ID}`],
  ['um & antes do link', `https://outro.test/r?a=1&${LINK}${ID}`],
  // Sem esquema no trecho, o que acusa é o caractere antes do link (revisão do PR #138).
  ['um ? sem esquema antes do link', `a?${LINK}${ID}`],
  ['um & sem esquema antes do link', `a&${LINK}${ID}`],
  ['um = sem esquema antes do link', `a=${LINK}${ID}`],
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
  // Um telefone num /verify/ do meio do caminho de um link aceito (segunda rodada do PR #137).
  ['num /verify/ do meio do caminho', `${LINK}${ID}/verify/${ID_FIXO}`],
  ['num /verify/ do meio do caminho, com extensão', `${LINK}${ID}.pdf/verify/${ID_FIXO}`],
  [
    'num /verify/ do meio do caminho, entre segmentos',
    `https://certificados.test/x/verify/${ID}/y/verify/${ID_FIXO}`,
  ],
];

// [caso, linha]: um telefone no caminho de um link aceito, ou logo depois dele, acusa
// telefone-br, como na main (achado das revisões do PR #137).
const TELEFONES_JUNTO_DO_LINK: Array<[string, string]> = [
  ['no caminho, só dígitos', `Veja https://certificados.test/${ID}/verify/${ID_FIXO} ok`],
  ['no caminho, com traços', `Veja https://certificados.test/u/${COM_TRACOS}/verify/${ID_FIXO}`],
  ['no caminho, com pontos', `Veja https://certificados.test/${COM_PONTOS}/verify/${ID_FIXO}`],
  ['no caminho, entre vírgulas', `Veja https://certificados.test/a,${ID},b/verify/${ID_FIXO}`],
  ['no parâmetro do link', `${LINK}${ID_FIXO}?tel=${ID}`],
  ['na âncora do link', `${LINK}${ID_FIXO}#${ID}`],
  ['depois do link e de um espaço', `${LINK}${ID_FIXO} ${ID}`],
  ['depois do link, de um ponto e de um espaço', `Veja ${LINK}${ID_FIXO}. ${ID}`],
  ['depois do link, de uma vírgula e de um espaço', `${LINK}${ID_FIXO}, ${ID}`],
  ['depois do link e de uma vírgula colada', `${LINK}${ID_FIXO},${ID}`],
  ['antes do link', `${ID} ${LINK}${ID_FIXO}`],
];

// [caso, linha]: o id acusa e a regra diz que o host precisa entrar na lista.
const HOSTS_FORA_DA_LISTA: Array<[string, string]> = [
  ['outro host', `https://outro.test/verify/${ID}`],
  ['outro host, com o id de um fixo', `https://outro.test/verify/${ID_FIXO}`],
  ['outro host, com o 55 antes do id', `https://outro.test/verify/${ID_COM_55}`],
  ['outro host, com o zero antes do id', `https://outro.test/verify/${ID_COM_ZERO}`],
  ['outro host, com caminho antes do verify', `Veja https://outro.test/pt/verify/${ID}.`],
  ['o host em maiúsculas', `https://Certificados.test/verify/${ID}`],
  ['um subdomínio', `https://www.certificados.test/verify/${ID}`],
  ['o host da lista no começo de outro', `https://certificados.test.outro.test/verify/${ID}`],
  ['uma porta', `https://certificados.test:443/verify/${ID}`],
  ['usuário e senha', `https://usuario:senha@certificados.test/verify/${ID}`],
  ['um host que difere só no ponto', `https://certificadosXtest/verify/${ID}`],
];

describe('telefone em link de certificado (issue #122)', () => {
  it.each(ACEITOS)('aceita o id %s', (_caso, linha) => {
    expect(contatoNaLinha(ARQUIVO, linha)).toEqual([]);
  });

  it.each(ACUSADOS_FORA_DO_LINK)('acusa com telefone-br o id %s', (_caso, linha) => {
    expect(contatoNaLinha(ARQUIVO, linha)).toEqual(['telefone-br']);
  });

  it.each(ACUSADOS)('acusa com telefone-br-certificado o id %s', (_caso, linha) => {
    expect(contatoNaLinha(ARQUIVO, linha)).toContain('telefone-br-certificado');
  });

  it.each(TELEFONES_JUNTO_DO_LINK)('acusa o telefone %s', (_caso, linha) => {
    expect(contatoNaLinha(ARQUIVO, linha)).toContain('telefone-br');
  });

  it('não acusa um id curto, sem a forma de um telefone, num host fora da lista', () => {
    expect(contatoNaLinha(ARQUIVO, 'https://outro.test/verify/12345')).toEqual([]);
  });

  // Achado do security-auditor no PR #137: o achado tem o tamanho do link, e procurar o id
  // com uma regex sem âncora custava o quadrado do caminho (10 s com 80 mil dígitos).
  it('lê um link com um caminho longo de dígitos em tempo linear', () => {
    const linha = ` https://certificados.test/${'1'.repeat(200_000)}/verify/${ID} `;
    const inicio = performance.now();
    const regras = contatoNaLinha(ARQUIVO, linha);
    expect(performance.now() - inicio).toBeLessThan(2000);
    expect(regras).toEqual(['telefone-br-certificado']);
  });

  // Achado do security-auditor no PR #138: conferir se o trecho antes do link tem um esquema
  // (OUTRO_ENDERECO) custava o quadrado do trecho, até 2.000 caracteres, a cada link aceito.
  // Cada teste compara com a mesma linha com um trecho de sublinhados, que não estão em
  // nenhuma classe da expressão e não custam nada em nenhuma forma: a carga da máquina se anula
  // na comparação. Com 1.000 links, a forma quadrática leva segundos no trecho de letras e
  // alguns milissegundos no de sublinhados; a linear, o mesmo nos dois.
  it('confere um trecho de letras antes de muitos links no tempo de um trecho neutro', () => {
    const neutro = `${'_'.repeat(1990)}(${LINK}${ID} `.repeat(1000);
    const letras = `${'a'.repeat(1990)}(${LINK}${ID} `.repeat(1000);
    const inicioDoNeutro = performance.now();
    expect(contatoNaLinha(ARQUIVO, neutro)).toEqual([]);
    const tempoDoNeutro = performance.now() - inicioDoNeutro;
    const inicio = performance.now();
    expect(contatoNaLinha(ARQUIVO, letras)).toEqual([]);
    expect(performance.now() - inicio).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // O w começa o www.: era o pior caso da forma quadrática (revisão adversária do PR #138).
  it('confere um trecho de w antes de muitos links no tempo de um trecho neutro', () => {
    const neutro = `${'_'.repeat(1990)}(${LINK}${ID} `.repeat(1000);
    const letras = `${'w'.repeat(1990)}(${LINK}${ID} `.repeat(1000);
    const inicioDoNeutro = performance.now();
    expect(contatoNaLinha(ARQUIVO, neutro)).toEqual([]);
    const tempoDoNeutro = performance.now() - inicioDoNeutro;
    const inicio = performance.now();
    expect(contatoNaLinha(ARQUIVO, letras)).toEqual([]);
    expect(performance.now() - inicio).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // Dígitos e sinais estão na classe que a expressão percorre depois da letra: uma forma que
  // os relesse a partir de cada posição seria quadrática neles (revisão do PR #138).
  it('confere um trecho de dígitos e sinais antes de muitos links no tempo de um trecho neutro', () => {
    const neutro = `${'_'.repeat(1990)}(${LINK}${ID} `.repeat(1000);
    const sinais = `${'1+.-'.repeat(497)}1:(${LINK}${ID} `.repeat(1000);
    const inicioDoNeutro = performance.now();
    expect(contatoNaLinha(ARQUIVO, neutro)).toEqual([]);
    const tempoDoNeutro = performance.now() - inicioDoNeutro;
    const inicio = performance.now();
    expect(contatoNaLinha(ARQUIVO, sinais)).toEqual([]);
    expect(performance.now() - inicio).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // O CPF passa pela mesma função, duas vezes por link, nos dados pessoais (revisão do PR #138).
  it('confere o trecho antes de muitos links com um CPF no tempo de um trecho neutro', () => {
    const neutro = `${'_'.repeat(1990)}(${LINK}${CPF_SO_DIGITOS} `.repeat(1000);
    const letras = `${'a'.repeat(1990)}(${LINK}${CPF_SO_DIGITOS} `.repeat(1000);
    const inicioDoNeutro = performance.now();
    expect(dadosNaLinha(ARQUIVO, neutro, { certificado: true })).toEqual([]);
    const tempoDoNeutro = performance.now() - inicioDoNeutro;
    const inicio = performance.now();
    expect(dadosNaLinha(ARQUIVO, letras, { certificado: true })).toEqual([]);
    expect(performance.now() - inicio).toBeLessThan(10 * tempoDoNeutro + 200);
  });

  // O mesmo trecho antes do link num CPF, dentro de outro endereço: acusa.
  it('acusa o CPF num link depois de um esquema terminado em dígito', () => {
    expect(dadosNaLinha(ARQUIVO, `x1:(${LINK}${CPF_SO_DIGITOS}`, { certificado: true })).toEqual([
      'cpf',
    ]);
  });

  it.each(HOSTS_FORA_DA_LISTA)(
    'acusa o id com %s e diz que o host precisa entrar na lista',
    (_caso, linha) => {
      expect(contatoNaLinha(ARQUIVO, linha)).toEqual([TELEFONE_EM_HOST_FORA_DA_LISTA]);
    },
  );

  it('a mensagem do host fora da lista começa com o id da regra e aponta a lista', () => {
    expect(TELEFONE_EM_HOST_FORA_DA_LISTA).toMatch(
      /^telefone-br-certificado \(.*HOSTS_DE_CERTIFICADO/,
    );
  });

  // A lista mudou de arquivo neste PR: as duas mensagens apontam o novo (revisão do PR #138).
  it('a mensagem do telefone aponta o arquivo da lista', () => {
    expect(TELEFONE_EM_HOST_FORA_DA_LISTA).toContain('scripts/link-de-certificado.mjs');
  });

  it('a mensagem do CPF aponta o arquivo da lista', () => {
    expect(CPF_EM_HOST_FORA_DA_LISTA).toContain('scripts/link-de-certificado.mjs');
  });
});
