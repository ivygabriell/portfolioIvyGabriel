// Regras comuns às buscas do piso e aos segredos (CONSTRAINTS.md, "Segredos" e piso).
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// - As expressões de contato são as mesmas do .gitleaks.toml; um teste compara o
//   texto das duas, para não divergirem. Elas cobrem o que o gitleaks pula por
//   padrão (.svg, o lockfile, certos .js, node_modules/ aninhado, o próprio
//   .gitleaks.toml) e o histórico desses arquivos.
// - As listas de testes dizem quais arquivos algum comando roda.
// - Os caminhos gerados são os que o [[allowlists]] do .gitleaks.toml deixa de fora;
//   outro teste confere que cada caminho de lá está coberto aqui.

import { matchesGlob } from 'node:path';
import {
  ABRE_O_LINK,
  FIM_DO_CAMINHO,
  HOSTS_DA_LISTA,
  hostDaLista,
  LINK_ATE_O_ID,
  linkDeCertificadoEm,
  SEGMENTO,
} from './link-de-certificado.mjs';

// Telefone brasileiro. Formatado (com o DDD entre parênteses ou não, com um zero na frente
// ou não, o +55 ou 55 antes, separador antes dos últimos quatro dígitos, inclusive " - "),
// com o DDD separado e o número inteiro, com uma barra entre o DDD e o número, em três
// grupos de três dígitos, sem DDD (9NNNN-NNNN, 9NNNN NNNN, 9 NNNN-NNNN) e só com dígitos
// (celular com o 9 ou fixo de 2 a 5). Entre os blocos cabem até três espaços. O hífen vale
// também nas formas tipográficas: U+2010 a U+2015 e o sinal de menos, U+2212.
// Só com dígitos, um "." com dígito antes indica casa decimal e não acusa; a vírgula é
// separador (CSV) e acusa.
// As partes formam o mesmo texto que está no .gitleaks.toml.

// Dentro de uma classe: U+2010 a U+2015, o sinal de menos e o hífen comum, no fim.
const HIFENS = '‐-―−-';
const ESPACOS = String.raw`\s{1,3}`;
const SEPARADOR = String.raw`(?:${ESPACOS}|[.${HIFENS}])`;
const HIFEN_COM_ESPACOS = String.raw`\s*[${HIFENS}]\s*`;
const DDI = String.raw`(?:\+?55${SEPARADOR}?)?`;
const DDD = '0?[1-9][0-9]';
const DDD_ENTRE_PARENTESES = String.raw`\(\s*${DDD}\s*\)`;
const CELULAR = '9[0-9]{8}';
const FIXO = '[2-5][0-9]{7}';
// Com o DDD à parte, oito dígitos de 2 a 9: o fixo e o celular antigo, sem o 9.
const OITO_DIGITOS = '[2-9][0-9]{7}';

// (DD) 9NNNN-NNNN, DD 9 NNNN-NNNN, (DD) 9-NNNN-NNNN, (DD) NNNN-NNNN
const EM_METADES = String.raw`${DDI}(?:${DDD_ENTRE_PARENTESES}|${DDD})${SEPARADOR}?(?:9${SEPARADOR}?)?[0-9]{4}(?:${HIFEN_COM_ESPACOS}|${ESPACOS}|\.)[0-9]{4}`;
// (DD) 9NNNNNNNN, (DD)NNNNNNNN, DD 9NNNNNNNN, DD NNNNNNNN
const COM_DDD_SEPARADO = String.raw`${DDI}(?:${DDD_ENTRE_PARENTESES}(?:${ESPACOS})?|${DDD}${SEPARADOR})(?:${CELULAR}|${OITO_DIGITOS})`;
// DD/9NNNNNNNN, DD / 9NNNN-NNNN, DD/NNNNNNNN, DD/NNNN-NNNN. O fixo só com hífen e sem
// espaços em volta da barra, para não confundir com uma data.
const COM_BARRA = String.raw`${DDI}${DDD}(?:\s?/\s?(?:${CELULAR}|9[0-9]{4}(?:${HIFEN_COM_ESPACOS}|${ESPACOS}|\.)[0-9]{4})|/(?:${OITO_DIGITOS}|[2-5][0-9]{3}${HIFEN_COM_ESPACOS}[0-9]{4}))`;
// (DD) 9NN NNN NNN, DD 9NN.NNN.NNN e, sem DDD, 9NN NNN NNN e 9NN-NNN-NNN. Sem DDD, o ponto
// fica de fora: é o separador de milhar.
const EM_TRINCAS = String.raw`(?:${DDI}(?:${DDD_ENTRE_PARENTESES}|${DDD})${SEPARADOR}?9[0-9]{2}${SEPARADOR}[0-9]{3}${SEPARADOR}[0-9]{3}|9[0-9]{2}(?:${ESPACOS}|[${HIFENS}])[0-9]{3}(?:${ESPACOS}|[${HIFENS}])[0-9]{3})`;
// 9NNNN-NNNN, 9 NNNN-NNNN, 9-NNNN-NNNN
const SEM_DDD = String.raw`9${SEPARADOR}?[0-9]{4}(?:${HIFEN_COM_ESPACOS}|${ESPACOS})[0-9]{4}`;
// DD9NNNNNNNN, DDNNNNNNNN. O "/verify/" entra no achado para o NUMERO_DE_CERTIFICADO o
// liberar; a regra telefone-br-certificado confere o link inteiro.
const SO_DIGITOS = String.raw`(?:/verify/|^\.?|[^0-9A-Za-z.]|[^0-9]\.)(?:55)?${DDD}(?:${CELULAR}|${FIXO})`;

// Outro telefone logo depois do número, com um só separador entre os dois (issue #139). O
// gitleaks não sobrepõe achados: o separador fica no fim do primeiro, e, quando a lista
// permitida aceita o primeiro (um link de certificado, um período), o telefone ficava sem o
// caractere que precisa vir antes dele. Com os dois no mesmo achado, ele deixa de ter a forma
// aceita e acusa. São as formas da regra, menos a de um período (PERIODO, abaixo): o DDD de 10
// a 12, sem o 55 e sem o zero, o ponto ou a barra e dois anos com hífen.
const SEM_PONTO = String.raw`(?:${ESPACOS}|[${HIFENS}])`;
// (DD) NNNN-NNNN, DD NNNN-NNNN e as outras de EM_METADES, menos o ponto depois do DDD.
const COLADO_EM_METADES = String.raw`${DDI}(?:${DDD_ENTRE_PARENTESES}${SEPARADOR}?|${DDD}${SEM_PONTO}?)(?:9${SEPARADOR}?)?[0-9]{4}(?:${HIFEN_COM_ESPACOS}|${ESPACOS}|\.)[0-9]{4}`;
// DD.9NNNN-NNNN, DD.9NNNN.NNNN, DD.NNNN.NNNN
const COLADO_COM_PONTO = String.raw`${DDI}${DDD}\.(?:9${SEPARADOR}?[0-9]{4}(?:${HIFEN_COM_ESPACOS}|${ESPACOS}|\.)|[0-9]{4}(?:${ESPACOS}|\.))[0-9]{4}`;
// DD/9NNNNNNNN, DD / 9NNNN-NNNN, DD/NNNNNNNN
const COLADO_COM_BARRA = String.raw`${DDI}${DDD}(?:\s?/\s?(?:${CELULAR}|9[0-9]{4}(?:${HIFEN_COM_ESPACOS}|${ESPACOS}|\.)[0-9]{4})|/${OITO_DIGITOS})`;
// DD.NNNN-NNNN e DD/NNNN-NNNN: com um DDD que não é um mês de 10 a 12, quaisquer metades; com um
// deles, só as que não são dois anos (ou são, de 20xx para 19xx), como na lista do período.
const DDD_FORA_DO_MES = String.raw`(?:\+?55${SEPARADOR}?${DDD}|0[1-9][0-9]|1[3-9]|[2-9][0-9])`;
const FORA_DOS_ANOS = '(?:[03-9][0-9]{2}|1[0-8][0-9]|19[0-4]|2[1-9][0-9]|20[4-9])[0-9]';
const COLADO_COMO_PERIODO = String.raw`(?:${DDD_FORA_DO_MES}(?:\.[0-9]|/[2-5])[0-9]{3}${HIFEN_COM_ESPACOS}[0-9]{4}|1[0-2](?:\.(?:${FORA_DOS_ANOS}${HIFEN_COM_ESPACOS}[0-9]{4}|[0-9]{4}${HIFEN_COM_ESPACOS}${FORA_DOS_ANOS}|20[0-9]{2}${HIFEN_COM_ESPACOS}19[0-9]{2})|/(?:(?:2[1-9][0-9]|20[4-9]|[3-5][0-9]{2})[0-9]${HIFEN_COM_ESPACOS}[0-9]{4}|[2-5][0-9]{3}${HIFEN_COM_ESPACOS}(?:${FORA_DOS_ANOS}|19[0-9]{2}))))`;
// DD9NNNNNNNN, DDNNNNNNNN, com o separador antes: aqui o ponto sozinho não vale (casa decimal).
const COLADO_SO_DIGITOS = String.raw`[^0-9A-Za-z.]\.?(?:55)?${DDD}(?:${CELULAR}|${FIXO})`;
const FIM = '(?:[^0-9A-Za-z]|$)';
// O telefone colado vem primeiro. Sem ele, o fim é só o caractere depois do número, como
// antes da issue #139: esta regra acusa tudo o que acusava.
const FIM_DO_TELEFONE = `(?:(?:[^0-9A-Za-z](?:${COLADO_EM_METADES}|${COLADO_COM_PONTO}|${COM_DDD_SEPARADO}|${COLADO_COM_BARRA}|${COLADO_COMO_PERIODO}|${EM_TRINCAS}|${SEM_DDD})|${COLADO_SO_DIGITOS})${FIM}|${FIM})`;

const TELEFONE_BR = `(?:(?:^|[^0-9A-Za-z])(?:${EM_METADES}|${COM_DDD_SEPARADO}|${COM_BARRA}|${EM_TRINCAS}|${SEM_DDD})|${SO_DIGITOS})${FIM_DO_TELEFONE}`;

// O telefone como id de um link de certificado (link-de-certificado.mjs, issue #122), numa
// regra própria: telefone-br não confere o link, e o que esta regra põe no achado (o link
// inteiro, com o caminho) não esconde de telefone-br um número no caminho nem logo depois do
// link; cada regra do gitleaks varre o arquivo sozinha. O achado é o link de qualquer host,
// com o que vem antes dele, ou só o /verify/ (o link fora da forma), e o número. O gitleaks lê
// o arquivo inteiro, e não linha a linha: a quebra de linha antes do link vale como o começo do
// texto.
const ABRE_NO_ARQUIVO = String.raw`(?:[\r\n]|${ABRE_O_LINK})`;
// O que entra no achado depois do número, para a lista permitida conferir o fim do caminho:
// uma pontuação com o caractere seguinte (".pdf" não é o fim de uma frase); senão, um caractere
// que não é letra, dígito nem espaço. O espaço e a quebra de linha ficam fora do achado (\b),
// para abrir o link seguinte: links aceitos um por linha passam (issue #139). O CR entra: num
// CRLF, o LF abre o link; sozinho, ele não abre um link nas buscas do piso.
const DEPOIS_DO_ID = String.raw`(?:[.,;:!][\S\r]|[^\s0-9A-Za-z]|\r|\b)`;
const TELEFONE_BR_CERTIFICADO = String.raw`(?:(?:^|${ABRE_NO_ARQUIVO})${LINK_ATE_O_ID}|/verify/)(?:55)?${DDD}(?:${CELULAR}|${FIXO})${DEPOIS_DO_ID}`;

// As exceções espelham as listas permitidas das regras telefone-br e telefone-br-certificado
// no .gitleaks.toml, e um teste compara o texto delas.
// Mês e anos, como "10.2023-2024" ou "10/2023-2024" num currículo: só de 10 a 12, os meses
// que parecem um DDD, e dois anos de 1950 a 2039. Aqui, além da forma, o fim vem no mesmo ano
// ou até 40 anos depois do início (ehPeriodo); o gitleaks só confere a forma.
// Limite conhecido: um fixo de DDD 10 a 12 cujas metades pareçam esses anos também passa.
const PERIODO = new RegExp(
  String.raw`^[^0-9A-Za-z]?1[0-2][./](?:19[5-9][0-9]${HIFEN_COM_ESPACOS}(?:19[5-9]|20[0-3])|20[0-3][0-9]${HIFEN_COM_ESPACOS}20[0-3])[0-9][^0-9A-Za-z]?$`,
);
// Na regra telefone-br, o número de um certificado depois de "/verify/", com qualquer DDD
// (os ids de 10 e 11 dígitos têm a forma de um telefone, e um em cada quatro começaria por um
// DDD que existe). Com um rótulo, ou fora do endereço, o mesmo número acusa. O link inteiro e
// o host são da regra telefone-br-certificado, que acusa o que esta exceção deixa passar.
export const FONTE_DO_NUMERO_DE_CERTIFICADO = '^/verify/[0-9]+[^0-9A-Za-z]?$';
const NUMERO_DE_CERTIFICADO = new RegExp(FONTE_DO_NUMERO_DE_CERTIFICADO);
// Na regra telefone-br-certificado, o link de um host de HOSTS_DE_CERTIFICADO. Com um rótulo
// colado, fora do link ou num host fora da lista, o número acusa. O gitleaks só confere a
// forma do achado; aqui, o link passa também por linkDeCertificadoEm, como no CPF: fora de
// outro endereço, até 2.000 caracteres antes do id e a pontuação do fim seguida de espaço ou
// do fim da linha.
export const FONTE_DO_CERTIFICADO = `^${ABRE_NO_ARQUIVO}?https://${HOSTS_DA_LISTA}(?:/${SEGMENTO})*/verify/[0-9]+${FIM_DO_CAMINHO}$`;
const CERTIFICADO = new RegExp(FONTE_DO_CERTIFICADO);

export const TELEFONE_EM_HOST_FORA_DA_LISTA =
  'telefone-br-certificado (num link de certificado: o host precisa estar em HOSTS_DE_CERTIFICADO, em scripts/link-de-certificado.mjs, e só entra com a aprovação da pessoa; se o número pode ser um telefone, tire o link)';

/** @param {string | undefined} caractere */
function ehDigito(caractere) {
  return caractere !== undefined && caractere >= '0' && caractere <= '9';
}

/**
 * O que fazer com um achado de telefone que pode ser o id de um link de certificado: true,
 * quando o link é de um host da lista; TELEFONE_EM_HOST_FORA_DA_LISTA, quando é um link de
 * certificado de outro host; false, quando não é um link de certificado.
 * @param {string} valor O achado inteiro.
 * @param {string} linha
 * @param {number} indice Onde o achado começa na linha.
 * @returns {boolean | string}
 */
function certificadoPermitido(valor, linha, indice) {
  // O id são os últimos dígitos do achado, procurados do fim, sem regex: o achado tem o
  // tamanho do link, e uma regex sem âncora no começo custaria o quadrado dele.
  let fim = valor.length;
  while (fim > 0 && !ehDigito(valor[fim - 1])) fim -= 1;
  let inicio = fim;
  while (inicio > 0 && ehDigito(valor[inicio - 1])) inicio -= 1;
  if (inicio === fim) return false;
  // linkDeCertificadoEm confere o link antes do id, na linha.
  const link = linkDeCertificadoEm(linha, indice + inicio, fim - inicio, false);
  if (!link) return false;
  if (!hostDaLista(link.host)) return TELEFONE_EM_HOST_FORA_DA_LISTA;
  // A mesma forma que o .gitleaks.toml aceita.
  return CERTIFICADO.test(valor);
}

/**
 * Se dois anos formam um período: de 1950 a 2039, o fim no mesmo ano do início ou até 40
 * anos depois ("2012 – 2024" é um período comum num currículo).
 * @param {string} inicio
 * @param {string} fim
 */
export function ehPeriodo(inicio, fim) {
  const ano = /^(?:19[5-9]|20[0-3])[0-9]$/;
  if (!ano.test(inicio) || !ano.test(fim)) return false;
  const anos = Number(fim) - Number(inicio);
  return anos >= 0 && anos <= 40;
}

/** @param {string} valor O achado inteiro, como "10/2023-2024". */
function periodoPermitido(valor) {
  const [inicio = '', fim = ''] = valor.match(/(?:19|20)[0-9]{2}/g) ?? [];
  return PERIODO.test(valor) && ehPeriodo(inicio, fim);
}

/**
 * Um e-mail da lista permitida: o domínio reservado das fixtures (.test) e o example.com.
 * @param {string} valor
 */
export function emailDaLista(valor) {
  return /@(?:[A-Za-z0-9-]+\.)*test$/.test(valor) || /@example\.com$/.test(valor);
}

const TELEFONE_E164 = String.raw`(\+[1-9][0-9]{7,14})(?:[^0-9]|$)`;

const WHATSAPP = String.raw`(?:wa\.me/|whatsapp\.com/send/?\?phone=)\+?([0-9]{6,})`;

// Quantificadores limitados: sem eles, uma linha longa leva segundos.
const EMAIL = String.raw`([A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24})`;

const NAS_FIXTURES = /^tests\/fixtures\//;

/**
 * id e fonte, como no .gitleaks.toml; permitido(valor, caminho, linha, indice) espelha as
 * [[rules.allowlists]] de cada regra e devolve true (passa), false (acusa com o id) ou o
 * texto com que a regra acusa; marca é um texto sem o qual a regra não casa.
 * @type {Array<{
 *   id: string,
 *   fonte: string,
 *   marca?: string,
 *   permitido: (valor: string, caminho: string, linha: string, indice: number) => boolean | string,
 * }>}
 */
const REGRAS = [
  {
    id: 'telefone-br',
    fonte: TELEFONE_BR,
    permitido: (valor) => periodoPermitido(valor) || NUMERO_DE_CERTIFICADO.test(valor),
  },
  {
    id: 'telefone-br-certificado',
    fonte: TELEFONE_BR_CERTIFICADO,
    marca: '/verify/',
    permitido: (valor, _caminho, linha, indice) => certificadoPermitido(valor, linha, indice),
  },
  {
    id: 'telefone-e164',
    fonte: TELEFONE_E164,
    permitido: (valor, caminho) => NAS_FIXTURES.test(caminho) && /^\+5500[0-9]+$/.test(valor),
  },
  {
    id: 'whatsapp-com-numero',
    fonte: WHATSAPP,
    permitido: (valor, caminho) => NAS_FIXTURES.test(caminho) && /^5500[0-9]+$/.test(valor),
  },
  {
    id: 'email-fora-da-lista',
    fonte: EMAIL,
    marca: '@',
    permitido: (valor) =>
      emailDaLista(valor) || /@[0-9]+(?:\.[0-9]+)?x\.(?:png|jpe?g|webp|avif|gif|svg)$/.test(valor),
  },
];

export const REGRAS_DE_CONTATO = REGRAS.map((regra) => ({
  ...regra,
  padrao: new RegExp(regra.fonte, 'g'),
}));

/**
 * As regras de contato acionadas por uma linha do arquivo `caminho`, sem o valor.
 * @param {string} caminho
 * @param {string} linha
 */
export function contatoNaLinha(caminho, linha) {
  /** @type {string[]} */
  const acionadas = [];
  for (const regra of REGRAS_DE_CONTATO) {
    if (regra.marca && !linha.includes(regra.marca)) continue;
    regra.padrao.lastIndex = 0;
    for (let achado = regra.padrao.exec(linha); achado; achado = regra.padrao.exec(linha)) {
      const veredito = regra.permitido(achado[1] ?? achado[0], caminho, linha, achado.index);
      if (veredito !== true) {
        acionadas.push(typeof veredito === 'string' ? veredito : regra.id);
        break;
      }
      // O separador do fim do achado permitido pode ser o começo do próximo.
      regra.padrao.lastIndex -= 1;
    }
  }
  return acionadas;
}

// As pastas e os arquivos gerados que o .gitleaks.toml deixa de fora.
export const GERADOS = [
  'node_modules/',
  'dist/',
  'dist-ssr/',
  'coverage/',
  'test-results/',
  'playwright-report/',
  '.lighthouseci/',
  '.ferramentas/',
  '.eslintcache',
];

/** @param {string} caminho */
export function ehGerado(caminho) {
  if (/(^|\/)node_modules\//.test(caminho)) return true;
  return GERADOS.some((gerado) =>
    gerado.endsWith('/') ? caminho.startsWith(gerado) : caminho === gerado,
  );
}

/** @param {string} caminho */
function nome(caminho) {
  return caminho.slice(caminho.lastIndexOf('/') + 1);
}

/** @param {string} caminho */
function aninhado(caminho) {
  return caminho.includes('/');
}

// Configurações que mudam uma verificação quando ficam numa subpasta: o ESLint, o
// Prettier (inclusive o .editorconfig) e o TypeScript as procuram a partir do
// arquivo, e o .gitattributes aninhado esconde o diff ("-diff", "binary").
const CONFIGURACAO =
  /^(?:eslint\.config\..+|prettier\.config\..+|\.prettierrc.*|tsconfig.*\.json|\.npmrc|\.gitleaksignore|vite\.config\..+|vitest\.config\..+|\.gitattributes|\.editorconfig)$/;

/** @param {string} caminho */
export function ehConfiguracaoAninhada(caminho) {
  return aninhado(caminho) && CONFIGURACAO.test(nome(caminho));
}

// Os testes que algum comando roda: o Vitest (o include do vite.config.ts), o passo da
// política no CI e o Playwright (o testMatch do playwright.config.ts). Testes comparam as
// listas com as configurações.
export const TESTES_DO_VITEST = ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'];
export const TESTES_DA_POLITICA = ['.github/scripts/*.test.mjs', 'processo/scripts/*.test.mjs'];
export const TESTES_DO_PLAYWRIGHT = ['tests/tela/**/*.spec.ts', 'tests/seguranca/**/*.spec.ts'];
// Pasta só do Playwright: um *.test.* nela o Vitest rodaria como teste de unidade.
const SO_DO_PLAYWRIGHT = 'tests/tela/';

/**
 * Um *.test.* ou *.spec.* de código fora das listas: nunca roda, e ninguém avisa.
 * @param {string} caminho
 */
export function ehTesteQueNaoRoda(caminho) {
  if (!/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(caminho)) return false;
  // No macOS o matchesGlob ignora maiúsculas, e no Linux do CI não: ".Test.ts" não roda lá.
  if (/\.spec\.[a-z]+$/.test(caminho))
    return !TESTES_DO_PLAYWRIGHT.some((padrao) => matchesGlob(caminho, padrao));
  if (!/\.test\.[a-z]+$/.test(caminho)) return true;
  if (caminho.startsWith(SO_DO_PLAYWRIGHT)) return true;
  return ![...TESTES_DO_VITEST, ...TESTES_DA_POLITICA].some((padrao) =>
    matchesGlob(caminho, padrao),
  );
}

/**
 * Caminhos que não podem aparecer nem no histórico do PR.
 * @param {string} caminho
 */
export function motivoNoHistorico(caminho) {
  if (ehGerado(caminho)) return 'pasta ou arquivo gerado, que o gitleaks não varre';
  if (nome(caminho) === '.gitleaksignore') return 'entradas para o gitleaks ignorar';
  if (nome(caminho) === '.gitattributes' && aninhado(caminho))
    return '.gitattributes aninhado, que pode esconder o diff';
  return null;
}
