// Prova da linha "Segredos" do CONSTRAINTS.md para o telefone em link de certificado (issue
// #122): o gitleaks, com o .gitleaks.toml do projeto, só aceita o id de um link de um host de
// HOSTS_DE_CERTIFICADO (scripts/link-de-certificado.mjs), com https://, o /verify/, o id
// inteiro e o fim do caminho (regra telefone-br-certificado). Um telefone no caminho do link
// ou logo depois dele, mesmo com um só separador entre os dois, acusa pela regra telefone-br, e
// links aceitos em sequência passam (issue #139). O gitleaks lê o arquivo inteiro, e não linha
// a linha: um link no começo de uma linha passa. O script roda uma vez, com um arquivo por
// caso. Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PERIODOS_FORA_DE_ORDEM, TELEFONE_SO_DIGITOS } from '../fixtures/contato';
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
  ['um ; e uma letra depois do id', 'conteudo/ponto-e-virgula.md', `${LINK}${ID};x\n`],
  ['um ! e uma letra depois do id', 'conteudo/exclamacao.md', `${LINK}${ID}!x\n`],
  ['um : e uma letra depois do id', 'conteudo/dois-pontos.md', `${LINK}${ID}:x\n`],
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

// [caso, arquivo, conteúdo]: links aceitos em sequência passam (issue #139). O gitleaks não
// sobrepõe achados: enquanto a regra punha no achado o espaço ou a quebra de linha do fim, o
// link seguinte ficava sem o que o abre e acusava.
const LINKS_EM_SEQUENCIA: Array<[string, string, string]> = [
  [
    'um por linha',
    'conteudo/links-linhas.md',
    `${LINK}${ID}\n${LINK}${ID_FIXO}\n${LINK}${ID_COM_55}\n`,
  ],
  [
    'separados por um espaço',
    'conteudo/links-espaco.md',
    `${LINK}${ID} ${LINK}${ID_FIXO} ${LINK}${ID_COM_55}\n`,
  ],
  [
    'um por linha, com CRLF',
    'conteudo/links-crlf.md',
    `${LINK}${ID}\r\n${LINK}${ID_FIXO}\r\n${LINK}${ID_COM_55}\r\n`,
  ],
  [
    'separados por uma vírgula e um espaço',
    'conteudo/links-virgula.md',
    `${LINK}${ID}, ${LINK}${ID_FIXO}, ${LINK}${ID_COM_55}.\n`,
  ],
];

// [caso, arquivo, conteúdo]: o segundo link acusa, como na main: o que vem antes dele não abre
// um endereço, ou o link não é de um host da lista (issue #139).
const SEGUNDO_LINK_ACUSADO: Array<[string, string, string]> = [
  [
    'de outro host, na linha seguinte',
    'conteudo/segundo-outro-host.md',
    `${LINK}${ID}\nhttps://outro.test/verify/${ID_FIXO}\n`,
  ],
  [
    'de outro host, depois de um espaço',
    'conteudo/segundo-outro-host-espaco.md',
    `${LINK}${ID} https://outro.test/verify/${ID_FIXO}\n`,
  ],
  ['com uma extensão', 'conteudo/segundo-extensao.md', `${LINK}${ID}\n${LINK}${ID_FIXO}.pdf\n`],
  ['depois de um tab', 'conteudo/segundo-tab.md', `${LINK}${ID}\t${LINK}${ID_FIXO}\n`],
  ['depois de um ?', 'conteudo/segundo-interrogacao.md', `${LINK}${ID}?${LINK}${ID_FIXO}\n`],
  ['depois de um #', 'conteudo/segundo-cerquilha.md', `${LINK}${ID}#${LINK}${ID_FIXO}\n`],
  ['depois de um CR sozinho', 'conteudo/segundo-cr.md', `${LINK}${ID}\r${LINK}${ID_FIXO}\n`],
  [
    'depois de uma vírgula e de um CR sozinho',
    'conteudo/segundo-virgula-cr.md',
    `${LINK}${ID},\r${LINK}${ID_FIXO}\n`,
  ],
];

// [caso, arquivo, conteúdo]: um telefone depois de um link aceito, com um só separador entre os
// dois, acusa telefone-br (issue #139). O separador ficava no achado do link, e o telefone
// ficava sem o caractere que precisa vir antes dele.
const TELEFONES_COLADOS: Array<[string, string, string]> = [
  ['uma quebra de linha', 'conteudo/colado-lf.md', `${LINK}${ID_FIXO}\n${ID}\n`],
  ['um CR sozinho', 'conteudo/colado-cr.md', `${LINK}${ID_FIXO}\r${ID}\n`],
  ['um espaço', 'conteudo/colado-espaco.md', `${LINK}${ID_FIXO} ${ID}\n`],
  ['um tab', 'conteudo/colado-tab.md', `${LINK}${ID_FIXO}\t${ID}\n`],
  ['aspas duplas', 'conteudo/colado-aspas.md', `${LINK}${ID_FIXO}"${ID}\n`],
  ['aspas simples', 'conteudo/colado-aspas-simples.md', `${LINK}${ID_FIXO}'${ID}\n`],
  ['uma crase', 'conteudo/colado-crase.md', `${LINK}${ID_FIXO}\`${ID}\n`],
  ['um )', 'conteudo/colado-parentese.md', `[Certificado](${LINK}${ID_FIXO})${ID}\n`],
  ['um ]', 'conteudo/colado-colchete.md', `[${LINK}${ID_FIXO}]${ID}\n`],
  ['um >', 'conteudo/colado-maior.md', `<${LINK}${ID_FIXO}>${ID}\n`],
  ['um <', 'conteudo/colado-menor.md', `${LINK}${ID_FIXO}<${ID}\n`],
  ['um ?', 'conteudo/colado-interrogacao.md', `${LINK}${ID_FIXO}?${ID}\n`],
  ['um #', 'conteudo/colado-cerquilha.md', `${LINK}${ID_FIXO}#${ID}\n`],
  [
    'uma quebra de linha, com o fixo com traços',
    'conteudo/colado-tracos.md',
    `${LINK}${ID_FIXO}\n${['20', '3456', '7890'].join('-')}\n`,
  ],
  // Um fixo, e não um celular: sem o DDD, o fim de um celular formatado já acusa sozinho.
  [
    'aspas duplas, com o fixo com traços',
    'conteudo/colado-aspas-tracos.md',
    `${LINK}${ID_FIXO}"${['20', '3456', '7890'].join('-')}\n`,
  ],
  [
    'uma quebra de linha, com o 55 junto',
    'conteudo/colado-55.md',
    `${LINK}${ID_FIXO}\n${ID_COM_55}\n`,
  ],
  [
    'uma quebra de linha, com o 55 junto do DDD',
    'conteudo/colado-55-ddd.md',
    `${LINK}${ID_FIXO}\n${['5520 3456', '7890'].join('-')}\n`,
  ],
  [
    'uma quebra de linha, com o DDD junto do 9',
    'conteudo/colado-ddd-junto.md',
    `${LINK}${ID_FIXO}\n${['2098765', '4321'].join('-')}\n`,
  ],
  [
    'uma quebra de linha, com o telefone sem o DDD',
    'conteudo/colado-sem-ddd.md',
    `${LINK}${ID_FIXO}\n${['98765', '4321'].join('-')}\n`,
  ],
  [
    'uma quebra de linha, com o telefone em trincas',
    'conteudo/colado-trincas.md',
    `${LINK}${ID_FIXO}\n${['987', '654', '321'].join(' ')}\n`,
  ],
  [
    'uma quebra de linha, com o telefone com pontos',
    'conteudo/colado-pontos.md',
    `${LINK}${ID_FIXO}\n${['20', '98765', '4321'].join('.')}\n`,
  ],
  [
    'uma quebra de linha, com a barra depois do DDD',
    'conteudo/colado-ddd-barra.md',
    `${LINK}${ID_FIXO}\n20/${ID.slice(2)}\n`,
  ],
  [
    'uma quebra de linha, depois de dois links',
    'conteudo/colado-dois-links.md',
    `${LINK}${ID_FIXO}\n${LINK}${ID_FIXO}\n${ID}\n`,
  ],
];

// [caso, arquivo, conteúdo]: o mesmo defeito depois de um período de anos, que a regra
// telefone-br também aceita (issue #139).
const TELEFONES_DEPOIS_DE_PERIODO: Array<[string, string, string]> = [
  ['uma quebra de linha', 'conteudo/periodo-lf.md', `10/2023-2024\n${ID}\n`],
  ['um espaço', 'conteudo/periodo-espaco.md', `10/2023-2024 ${ID}\n`],
  ['uma barra', 'conteudo/periodo-barra.md', `10/2023-2024/${ID}\n`],
  ['um sublinhado', 'conteudo/periodo-sublinhado.md', `10/2023-2024_${ID}\n`],
];

// [caso, arquivo, conteúdo]: dois achados aceitos e um telefone, que a main já acusava. Se o
// separador entre os dois primeiros ficasse livre, o período casaria e esconderia o telefone
// (revisão adversária da issue #139).
const TELEFONES_DEPOIS_DE_DOIS_ACEITOS: Array<[string, string, string]> = [
  [
    'um link, um período e uma barra',
    'conteudo/dois-link-barra.md',
    `${LINK}${ID_FIXO}\n10/2023-2024/${ID}\n`,
  ],
  [
    'um link, um período e um sublinhado',
    'conteudo/dois-link-sublinhado.md',
    `${LINK}${ID_FIXO}\n10/2023-2024_${ID}\n`,
  ],
  [
    'dois períodos e uma barra',
    'conteudo/dois-periodos-barra.md',
    `10/2023-2024 11/2023-2024/${ID}\n`,
  ],
];

// O fixo, que sem o DDD não acusa, em cada forma que a regra lê depois de um link aceito
// (issue #139). Montado por partes.
const FIXO_EM_METADES = ['3456', '7890'].join('-');
const FIXOS_COLADOS: Array<[string, string, string]> = [
  ['DDNNNNNNNN', 'conteudo/fixo-digitos.md', `${LINK}${ID}\n${ID_FIXO}\n`],
  ['(DD) NNNN-NNNN', 'conteudo/fixo-parenteses.md', `${LINK}${ID}\n(20) ${FIXO_EM_METADES}\n`],
  ['DD NNNN-NNNN', 'conteudo/fixo-espaco.md', `${LINK}${ID}\n20 ${FIXO_EM_METADES}\n`],
  ['DD.NNNN-NNNN', 'conteudo/fixo-ponto.md', `${LINK}${ID}\n20.${FIXO_EM_METADES}\n`],
  [
    'DD.NNNN.NNNN',
    'conteudo/fixo-pontos.md',
    `${LINK}${ID}\n${['20', '3456', '7890'].join('.')}\n`,
  ],
  ['DD/NNNN-NNNN', 'conteudo/fixo-barra.md', `${LINK}${ID}\n20/${FIXO_EM_METADES}\n`],
  ['DD NNNNNNNN', 'conteudo/fixo-junto.md', `${LINK}${ID}\n20 ${ID_FIXO.slice(2)}\n`],
  ['DD/NNNNNNNN', 'conteudo/fixo-barra-junto.md', `${LINK}${ID}\n20/${ID_FIXO.slice(2)}\n`],
];

// [forma, telefone]: as outras formas que o trecho colado da regra lê, na linha seguinte a um
// link aceito (test-engineer do PR #174). Em nenhuma o fim do número acusa sozinho.
const [FIXO_A, FIXO_B] = ['3456', '7890'];
const FORMAS_COLADAS: Array<[string, string]> = [
  ['55DD NNNN NNNN', ['5520', FIXO_A, FIXO_B].join(' ')],
  ['(DD)NNNN-NNNN', `(20)${FIXO_EM_METADES}`],
  ['(DD) NNNN.NNNN', `(20) ${[FIXO_A, FIXO_B].join('.')}`],
  ['(DD).NNNN-NNNN', `(20).${FIXO_EM_METADES}`],
  ['0DD NNNN-NNNN', `020 ${FIXO_EM_METADES}`],
  ['DD9.NNNN-NNNN', `209.${['8765', '4321'].join('-')}`],
  ['DD9 NNNN-NNNN', `209 ${['8765', '4321'].join('-')}`],
  ['DD NNNN – NNNN', `20 ${[FIXO_A, FIXO_B].join(' – ')}`],
  ['55DD.NNNN NNNN', `5520.${[FIXO_A, FIXO_B].join(' ')}`],
  ['0DD.NNNN.NNNN', ['020', FIXO_A, FIXO_B].join('.')],
  ['0DD.NNNN-NNNN', `020.${FIXO_EM_METADES}`],
  ['DD.NNNN – NNNN', `20.${[FIXO_A, FIXO_B].join(' – ')}`],
  ['13.NNNN-NNNN', `13.${FIXO_EM_METADES}`],
  ['5510.NNNN-NNNN, com dois anos', `5510.${['2023', '2024'].join('-')}`],
  ['DD / 9NNNN.NNNN', `20 / ${['98765', '4321'].join('.')}`],
  ['55DD/7NNNNNNN', `5520/${['7654', '3210'].join('')}`],
  ['0DD/7NNNNNNN', `020/${['7654', '3210'].join('')}`],
  ['DD/9NNNN.NNNN', `20/${['98765', '4321'].join('.')}`],
  ['DD / 9NNNNNNNN', `20 / ${['98765', '4321'].join('')}`],
  ['13/NNNN-NNNN', `13/${FIXO_EM_METADES}`],
  ['0DD/NNNN-NNNN', `020/${FIXO_EM_METADES}`],
  ['DD 9NN.NNN.NNN', `20 ${['987', '654', '321'].join('.')}`],
  ['(DD) 9NN.NNN.NNN', `(20) ${['987', '654', '321'].join('.')}`],
  ['0DDNNNNNNNN', ['020', FIXO_A, FIXO_B].join('')],
];
const TELEFONES_NAS_FORMAS = FORMAS_COLADAS.map(
  ([forma, telefone], i): [string, string, string] => [
    forma,
    `conteudo/forma-${i}.md`,
    `${LINK}${ID}\n${telefone}\n`,
  ],
);

// [caso, arquivo, conteúdo]: depois de dois links, a main acusava só pelo segundo link, que
// agora passa; o telefone precisa acusar por si (auditoria do PR #170). Só a forma de um período
// fica de fora: mês de 10 a 12, ponto ou barra, e dois anos.
const DOIS_LINKS = `${LINK}${ID}\n${LINK}${ID_FIXO}\n`;
const TELEFONES_DEPOIS_DE_DOIS_LINKS: Array<[string, string, string]> = [
  ['um ponto antes do número', 'conteudo/links-ponto.md', `${DOIS_LINKS}.${ID}\n`],
  [
    'a barra e a primeira metade como um ano',
    'conteudo/links-barra-ano.md',
    `${DOIS_LINKS}20/${['2011', '3456'].join('-')}\n`,
  ],
  [
    'o ponto e a primeira metade como um ano',
    'conteudo/links-ponto-ano.md',
    `${DOIS_LINKS}20.${['1911', '3456'].join('-')}\n`,
  ],
  [
    'o ponto e as duas metades como anos, com DDD que não é um mês',
    'conteudo/links-ponto-anos.md',
    `${DOIS_LINKS}20.${['2023', '2024'].join('-')}\n`,
  ],
  [
    'o 55 e as duas metades como anos',
    'conteudo/links-55-anos.md',
    `${DOIS_LINKS}55 ${['10', '2023-2024'].join('/')}\n`,
  ],
  [
    'o DDD como um mês, a barra e a segunda metade que não é um ano',
    'conteudo/links-mes-barra.md',
    `${DOIS_LINKS}${['10', ['2011', '3456'].join('-')].join('/')}\n`,
  ],
  [
    'o DDD como um mês, o ponto e a segunda metade que não é um ano',
    'conteudo/links-mes-ponto.md',
    `${DOIS_LINKS}${['10', ['1999', '3456'].join('-')].join('.')}\n`,
  ],
  [
    'o DDD como um mês e os anos de 20xx para 19xx',
    'conteudo/links-mes-volta.md',
    `${DOIS_LINKS}${['10', ['2023', '1999'].join('-')].join('.')}\n`,
  ],
  [
    'o DDD como um mês, a barra e os anos de 20xx para 19xx',
    'conteudo/links-mes-barra-volta.md',
    `${DOIS_LINKS}${['10', ['2023', '1999'].join('-')].join('/')}\n`,
  ],
  [
    'o DDD 12 e a primeira metade fora dos anos',
    'conteudo/links-mes-doze.md',
    `${DOIS_LINKS}${['12', ['1856', '2024'].join('-')].join('.')}\n`,
  ],
  [
    'o DDD como um mês e a primeira metade fora dos anos',
    'conteudo/links-mes-fixo.md',
    `${DOIS_LINKS}${['10', FIXO_EM_METADES].join('/')}\n`,
  ],
];

// Com o DDD como um mês, uma metade logo fora dos anos de um período, de 1950 a 2039: em cada
// ponta, e nos outros milhares.
const METADES_FORA_DOS_ANOS = ['0856', '1856', '1949', '2040', '2156', '3456'];
const TELEFONES_FORA_DOS_ANOS: Array<[string, string, string]> = [
  ...METADES_FORA_DOS_ANOS.map((metade): [string, string, string] => [
    `10.${metade}-NNNN`,
    `conteudo/anos-primeira-${metade}.md`,
    `${DOIS_LINKS}10.${[metade, '2024'].join('-')}\n`,
  ]),
  ...METADES_FORA_DOS_ANOS.map((metade): [string, string, string] => [
    `10.NNNN-${metade}`,
    `conteudo/anos-segunda-${metade}.md`,
    `${DOIS_LINKS}10.${['2023', metade].join('-')}\n`,
  ]),
  ...['2040', '2156', '3456'].map((metade): [string, string, string] => [
    `10/${metade}-NNNN`,
    `conteudo/anos-barra-${metade}.md`,
    `${DOIS_LINKS}10/${[metade, '2024'].join('-')}\n`,
  ]),
];

// [caso, arquivo, conteúdo]: um período logo depois de um achado aceito não é um telefone e
// passa (issue #139).
const PERIODOS_COLADOS: Array<[string, string, string]> = [
  ['um link, com barra', 'conteudo/link-periodo.md', `${LINK}${ID}\n10/2023-2024\n`],
  ['um link, com ponto', 'conteudo/link-periodo-ponto.md', `${LINK}${ID} 11.2023-2024\n`],
  ['um link, de 19xx para 20xx', 'conteudo/link-periodo-19.md', `${LINK}${ID}\n12.1999-2001\n`],
  ['outro período', 'conteudo/periodo-periodo.md', `10/2023-2024 12/2024-2025\n`],
];

// [caso, arquivo, conteúdo]: dígitos demais, ou uma letra colada, logo depois de um achado aceito
// não são um telefone, como sozinhos numa linha.
const PARECIDOS_COLADOS: Array<[string, string, string]> = [
  ['um dígito a mais', 'conteudo/link-digito-a-mais.md', `${LINK}${ID}\n${ID}0\n`],
  ['uma letra depois', 'conteudo/link-letra-depois.md', `${LINK}${ID}\n${ID}a\n`],
  // Limite conhecido, como na main: um ponto sozinho antes do número é uma casa decimal.
  ['só um ponto antes', 'conteudo/periodo-ponto-numero.md', `10/2023-2024.${ID}\n`],
];

// Um período com o fim antes do início, no caminho do link. O gitleaks só confere a forma do
// período e o aceita; quem acusa é o id, porque a barra fica no achado do período, como na main.
const PERIODO_NO_CAMINHO = 'conteudo/periodo-no-caminho.md';
const LINK_COM_PERIODO = `https://certificados.test/${PERIODOS_FORA_DE_ORDEM[1]}/verify/${ID}\n`;
// O sublinhado depois do número separa como a pontuação (um \b não o veria).
const COM_SUBLINHADO = 'conteudo/sublinhado.md';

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
    [
      ...ACEITOS,
      ...ACUSADOS,
      ...TELEFONES_JUNTO_DO_LINK,
      ...LINKS_EM_SEQUENCIA,
      ...SEGUNDO_LINK_ACUSADO,
      ...TELEFONES_COLADOS,
      ...TELEFONES_DEPOIS_DE_PERIODO,
      ...TELEFONES_DEPOIS_DE_DOIS_ACEITOS,
      ...FIXOS_COLADOS,
      ...TELEFONES_NAS_FORMAS,
      ...TELEFONES_DEPOIS_DE_DOIS_LINKS,
      ...TELEFONES_FORA_DOS_ANOS,
      ...PERIODOS_COLADOS,
      ...PARECIDOS_COLADOS,
      ['', PERIODO_NO_CAMINHO, LINK_COM_PERIODO],
      ['', COM_SUBLINHADO, `Fone ${ID}_casa\n`],
    ].map(([, arquivo, conteudo]) => [arquivo, conteudo]),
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

  it.each(LINKS_EM_SEQUENCIA)('aceita links da lista %s (issue #139)', (_caso, arquivo) => {
    expect(resultado.saida).not.toContain(`${arquivo}:`);
  });

  it.each(SEGUNDO_LINK_ACUSADO)('acusa o segundo link %s (issue #139)', (_caso, arquivo) => {
    expect(resultado.saida).toContain(`telefone-br-certificado em ${arquivo}:`);
  });

  it.each(TELEFONES_COLADOS)(
    'acusa o telefone separado do link só por %s (issue #139)',
    (_caso, arquivo) => {
      expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
    },
  );

  it.each(TELEFONES_DEPOIS_DE_PERIODO)(
    'acusa o telefone separado de um período só por %s (issue #139)',
    (_caso, arquivo) => {
      expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
    },
  );

  it.each(TELEFONES_DEPOIS_DE_DOIS_ACEITOS)(
    'acusa o telefone depois de %s, como na main',
    (_caso, arquivo) => {
      expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
    },
  );

  it.each(FIXOS_COLADOS)('acusa o fixo %s na linha seguinte ao link', (_caso, arquivo) => {
    expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
  });

  it.each(TELEFONES_NAS_FORMAS)(
    'acusa o telefone %s na linha seguinte ao link (issue #139)',
    (_forma, arquivo) => {
      expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
    },
  );

  it.each(TELEFONES_DEPOIS_DE_DOIS_LINKS)(
    'acusa o telefone depois de dois links com %s',
    (_caso, arquivo) => {
      expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
    },
  );

  it.each(TELEFONES_FORA_DOS_ANOS)(
    'acusa o telefone %s depois de dois links, porque uma metade não é um ano de período',
    (_caso, arquivo) => {
      expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
    },
  );

  it.each(PARECIDOS_COLADOS)(
    'aceita o número com %s, depois de um achado aceito',
    (_caso, arquivo) => {
      expect(resultado.saida).not.toContain(`${arquivo}:`);
    },
  );

  it.each(PERIODOS_COLADOS)('aceita o período logo depois de %s', (_caso, arquivo) => {
    expect(resultado.saida).not.toContain(`${arquivo}:`);
  });

  it('acusa o link com um período fora de ordem no caminho, como na main', () => {
    expect(resultado.saida).toContain(`telefone-br em ${PERIODO_NO_CAMINHO}:`);
  });

  it('acusa o telefone com um sublinhado depois, como na main', () => {
    expect(resultado.saida).toContain(`telefone-br em ${COM_SUBLINHADO}:`);
  });

  it.each(TELEFONES_JUNTO_DO_LINK)('acusa o telefone %s', (_caso, arquivo) => {
    expect(resultado.codigo, resultado.saida).toBe(1);
    expect(resultado.saida).toContain(`telefone-br em ${arquivo}:`);
  });
});
