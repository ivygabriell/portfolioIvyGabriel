// Prova da linha "Segredos" do CONSTRAINTS.md para o telefone em link de certificado (issue
// #122): o gitleaks, com o .gitleaks.toml do projeto, só aceita o id de um link de um host de
// HOSTS_DE_CERTIFICADO (scripts/link-de-certificado.mjs), com https://, o /verify/, o id
// inteiro e o fim do caminho (regra telefone-br-certificado). Um telefone no caminho do link
// ou logo depois dele continua acusado pela regra telefone-br, igual à da main. O gitleaks lê
// o arquivo inteiro, e não linha a linha: um link no começo de uma linha passa. O script roda
// uma vez, com um arquivo por caso. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TELEFONE_SO_DIGITOS } from '../fixtures/contato';
import { limparPastas, pasta, varrer } from './segredos-apoio';

const ID = TELEFONE_SO_DIGITOS;
// Um fixo de dez dígitos, montado por partes.
const ID_FIXO = ['20', '3456', '7890'].join('');
// O celular com o 55 e com o zero do DDD na frente, montados por partes.
const ID_COM_55 = ['55', ID].join('');
const ID_COM_ZERO = ['0', ID].join('');
const LINK = 'https://certificados.test/verify/';
// O mesmo telefone com traços e com pontos, montado por partes.
const COM_TRACOS = ['20', '98765', '4321'].join('-');

// [caso, arquivo, conteúdo]: passam.
const ACEITOS: Array<[string, string, string]> = [
  ['o link no começo de uma linha', 'conteudo/comeco.md', `Certificados\n${LINK}${ID}\n`],
  ['o link no começo do arquivo', 'conteudo/arquivo.md', `${LINK}${ID}\n`],
  ['num link do Markdown', 'conteudo/markdown.md', `[Certificado](${LINK}${ID})\n`],
  ['no fim de uma frase', 'conteudo/frase.md', `Veja em ${LINK}${ID}.\n`],
  ['com parâmetro', 'conteudo/parametro.md', `Veja ${LINK}${ID}?ref=1\n`],
  ['num texto do código', 'conteudo/certificados.ts', `export const url = '${LINK}${ID}';\n`],
  [
    'com um caminho antes do verify',
    'conteudo/idioma.md',
    `https://certificados.test/pt/verify/${ID}\n`,
  ],
  ['entre aspas duplas', 'conteudo/aspas.json', `{ "url": "${LINK}${ID}" }\n`],
  ['entre < e >', 'conteudo/autolink.md', `<${LINK}${ID}>\n`],
  ['num arquivo com CRLF', 'conteudo/crlf.md', `Certificados\r\n${LINK}${ID}\r\nfim\r\n`],
  ['depois de um período de anos', 'conteudo/periodo.md', `10/2023-2024 ${LINK}${ID}\n`],
  // Como o RE2 lê o (?:55)? da regra (revisão do PR #138).
  ['com o 55 na frente', 'conteudo/com-55.md', `Veja ${LINK}${ID_COM_55}\n`],
];

// [caso, arquivo, conteúdo]: o id acusa telefone-br-certificado.
const ACUSADOS: Array<[string, string, string]> = [
  ['outro host', 'conteudo/outro-host.md', `https://outro.test/verify/${ID}\n`],
  ['um subdomínio', 'conteudo/subdominio.md', `https://www.certificados.test/verify/${ID}\n`],
  ['uma porta', 'conteudo/porta.md', `https://certificados.test:443/verify/${ID}\n`],
  ['o host em maiúsculas', 'conteudo/maiusculo.md', `https://Certificados.test/verify/${ID}\n`],
  [
    'um host que difere só no ponto',
    'conteudo/ponto-no-host.md',
    `https://certificadosXtest/verify/${ID}\n`,
  ],
  ['o link com http://', 'conteudo/http.md', `http://certificados.test/verify/${ID}\n`],
  ['só o caminho, sem https://', 'conteudo/caminho.md', `/verify/${ID}\n`],
  // O 55 e o zero na frente do id (revisão do PR #138).
  [
    'outro host, com o 55 antes do id',
    'conteudo/outro-host-55.md',
    `https://outro.test/verify/${ID_COM_55}\n`,
  ],
  [
    'outro host, com o zero antes do id',
    'conteudo/outro-host-zero.md',
    `https://outro.test/verify/${ID_COM_ZERO}\n`,
  ],
  ['só o caminho, com o 55 antes do id', 'conteudo/caminho-55.md', `/verify/${ID_COM_55}\n`],
  // O link no parâmetro de outro endereço, depois de ? e de & (revisão do PR #138).
  [
    'o link depois do ? de outro',
    'conteudo/depois-de-interrogacao.md',
    `https://outro.test/r?${LINK}${ID}\n`,
  ],
  [
    'o link depois do & de outro',
    'conteudo/depois-de-e.md',
    `https://outro.test/r?a=1&${LINK}${ID}\n`,
  ],
  [
    'o link num parâmetro de outro',
    'conteudo/parametro-de-outro.md',
    `https://outro.test/r?u=${LINK}${ID}\n`,
  ],
  ['uma letra antes do link', 'conteudo/letra.md', `x${LINK}${ID}\n`],
  ['um tab antes do link', 'conteudo/tab.md', `Veja\t${LINK}${ID}\n`],
  ['outro segmento depois do id', 'conteudo/segmento.md', `${LINK}${ID}/pdf\n`],
  ['uma extensão depois do id', 'conteudo/extensao.md', `${LINK}${ID}.pdf\n`],
  ['um traço depois do id', 'conteudo/traco.md', `${LINK}${ID}-x\n`],
  // Um telefone num /verify/ do meio do caminho de um link aceito (segunda rodada do PR #137).
  [
    'num /verify/ do meio do caminho, com extensão',
    'conteudo/meio-extensao.md',
    `${LINK}${ID}.pdf/verify/${ID_FIXO}\n`,
  ],
  [
    'num /verify/ do meio do caminho, entre segmentos',
    'conteudo/meio-segmentos.md',
    `https://certificados.test/x/verify/${ID}/y/verify/${ID_FIXO}\n`,
  ],
];

// [caso, arquivo, conteúdo]: limite conhecido, só no gitleaks (segunda rodada do PR #137). O
// gitleaks não sobrepõe achados: o primeiro link consome o espaço ou a quebra de linha do fim,
// e o segundo link, sem o que o abre, só casa pelo /verify/, que a lista não aceita. Acusa sem
// haver telefone (falha fechada); as buscas do piso e os dados pessoais aceitam. Com aspas,
// parênteses, "- " ou CRLF antes de cada link, passa.
const LINKS_COLADOS: Array<[string, string, string]> = [
  [
    'dois links separados por uma quebra de linha',
    'conteudo/links-linhas.md',
    `${LINK}${ID}\n${LINK}${ID_FIXO}\n`,
  ],
  [
    'dois links separados por um espaço',
    'conteudo/links-espaco.md',
    `${LINK}${ID} ${LINK}${ID_FIXO}\n`,
  ],
];

// [caso, arquivo, conteúdo]: um telefone no caminho de um link aceito ou logo depois dele
// acusa telefone-br, como na main (revisões do PR #137).
const TELEFONES_JUNTO_DO_LINK: Array<[string, string, string]> = [
  [
    'no caminho do link',
    'conteudo/no-caminho.md',
    `Veja https://certificados.test/${ID}/verify/${ID_FIXO} ok\n`,
  ],
  [
    'com traços no caminho do link',
    'conteudo/no-caminho-tracos.md',
    `Veja https://certificados.test/u/${COM_TRACOS}/verify/${ID_FIXO}\n`,
  ],
  [
    'depois do link, de um ponto e de um espaço',
    'conteudo/ponto-espaco.md',
    `Veja ${LINK}${ID_FIXO}. ${ID}\n`,
  ],
  [
    'na linha seguinte ao link com ponto',
    'conteudo/ponto-linha.md',
    `Veja ${LINK}${ID_FIXO}.\n${ID}\n`,
  ],
  [
    'depois do link, de uma vírgula e de um espaço',
    'conteudo/virgula-espaco.md',
    `${LINK}${ID_FIXO}, ${ID}\n`,
  ],
];

let resultado = { codigo: null as number | null, saida: '' };

beforeAll(() => {
  const arquivos = Object.fromEntries(
    [...ACEITOS, ...ACUSADOS, ...TELEFONES_JUNTO_DO_LINK, ...LINKS_COLADOS].map(
      ([, arquivo, conteudo]) => [arquivo, conteudo],
    ),
  );
  resultado = varrer(pasta(arquivos));
}, 60_000);

afterAll(limparPastas);

describe('segredos: telefone em link de certificado (issue #122)', () => {
  it.each(ACEITOS)('aceita o id %s', (_caso, arquivo) => {
    expect(resultado.saida).not.toContain(`${arquivo}:`);
  });

  it.each(ACUSADOS)('acusa o id %s', (_caso, arquivo) => {
    expect(resultado.codigo, resultado.saida).toBe(1);
    expect(resultado.saida).toContain(`telefone-br-certificado em ${arquivo}:`);
  });

  it.each(LINKS_COLADOS)('acusa %s (limite conhecido do gitleaks)', (_caso, arquivo) => {
    expect(resultado.saida).toContain(`telefone-br-certificado em ${arquivo}:`);
  });

  it.each(TELEFONES_JUNTO_DO_LINK)('acusa o telefone %s', (_caso, arquivo) => {
    expect(resultado.codigo, resultado.saida).toBe(1);
    expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
  });
});
