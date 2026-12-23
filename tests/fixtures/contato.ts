// Dados de contato falsos dos testes (CONSTRAINTS.md, piso: "Os testes usam as
// fixtures falsas de tests/fixtures/").
//
// - Os valores reservados ficam escritos aqui: o prefixo 55 00 (DDD 00 não existe)
//   e os domínios reservados .test e example.com. O .gitleaks.toml só os aceita
//   nesta pasta (o número) ou no domínio reservado (o e-mail).
// - Os exemplos que precisam violar as regras são montados em tempo de execução,
//   para este arquivo não ser um achado: DDD 20, que não existe, e o domínio
//   reservado .invalid, que nunca entrega e-mail.

// Valores reservados, aceitos pelas regras do .gitleaks.toml.
export const NUMERO_RESERVADO = '5500900000001';
export const EMAIL_RESERVADO = 'cliente@exemplo.test';
export const EMAIL_EXEMPLO = 'cliente@example.com';
export const EMAIL_DO_GIT_DE_TESTE = 'teste@exemplo.test';

// Exemplos que violam: DDD 20 e um celular de nove dígitos, montados por partes.
const DDD = '20';
const PRIMEIRA = '98765';
const SEGUNDA = '4321';

export const TELEFONE_FORMATADO = `(${DDD}) ${PRIMEIRA}-${SEGUNDA}`;
export const TELEFONE_SO_DIGITOS = [DDD, PRIMEIRA, SEGUNDA].join('');
export const TELEFONE_E164 = ['+55', DDD, PRIMEIRA, SEGUNDA].join('');
export const LINK_WHATSAPP = `https://wa.me/${['55', DDD, PRIMEIRA, SEGUNDA].join('')}`;

// O mesmo número nas quatro formas que a exceção do currículo aceita (issue #166), e em outras,
// que ela recusa mesmo sendo o mesmo número.
export const TELEFONES_NA_FORMA_ACEITA = [
  TELEFONE_FORMATADO,
  `${DDD} ${PRIMEIRA}-${SEGUNDA}`,
  `+55 (${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `+55 ${DDD} ${PRIMEIRA}-${SEGUNDA}`,
];
export const TELEFONES_EM_FORMA_RECUSADA = [
  TELEFONE_SO_DIGITOS,
  TELEFONE_E164,
  `${DDD} ${PRIMEIRA} ${SEGUNDA}`,
  `(0${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `(${DDD}) - ${PRIMEIRA}-${SEGUNDA}`,
  `(+55 ${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `(${DDD}) 9 ${PRIMEIRA.slice(1)}-${SEGUNDA}`,
  `+55 ${PRIMEIRA}-${SEGUNDA}`,
  `+54 (${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `+54 9 ${DDD} ${PRIMEIRA}-${SEGUNDA}`,
  `(${DDD}) ${PRIMEIRA}-${SEGUNDA}/22`,
  `(${DDD}) ${PRIMEIRA}-${SEGUNDA}-22`,
  `(${DDD}) ${PRIMEIRA}-${SEGUNDA},22`,
  // Um fixo, e um DDD com zero na frente.
  `(${DDD}) 3456-7890`,
  `(05) ${PRIMEIRA}-${SEGUNDA}`,
  // O código de outro país, também longe do número, e um dígito, um "+" ou uma letra antes.
  `0054 (${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `+1 234 567 (${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `+(${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `5(${DDD}) ${PRIMEIRA}-${SEGUNDA}`,
  `5${DDD} ${PRIMEIRA}-${SEGUNDA}`,
  `1.${DDD} ${PRIMEIRA}-${SEGUNDA}`,
  `x${DDD} ${PRIMEIRA}-${SEGUNDA}`,
  `_${DDD} ${PRIMEIRA}-${SEGUNDA}`,
];
export const OUTRO_TELEFONE = `(${DDD}) ${PRIMEIRA}-4322`;
/** De outro país (+1), com onze dígitos que, sem o "+", teriam a forma de um celular daqui. */
export const TELEFONE_DE_OUTRO_PAIS = ['+1', '6', '93456', '7890'].join('');

// Formatos comuns que a regra telefone-br também acusa.
export const TELEFONES_EM_FORMATOS_COMUNS = [
  `${DDD} ${PRIMEIRA}${SEGUNDA}`,
  `(${DDD}) ${PRIMEIRA}${SEGUNDA}`,
  `+55 ${DDD} ${PRIMEIRA}${SEGUNDA}`,
  `55 ${DDD} ${PRIMEIRA}${SEGUNDA}`,
  `${PRIMEIRA}-${SEGUNDA}`,
];

// Mais formatos que acusam: sem DDD com espaço, com o 9 separado, " - " e o
// travessão entre as metades, e o fixo só com dígitos ou com o DDD colado.
const FIXO = ['3456', '7890'];
export const TELEFONES_EM_OUTROS_FORMATOS = [
  `${PRIMEIRA} ${SEGUNDA}`,
  `9 ${PRIMEIRA.slice(1)}-${SEGUNDA}`,
  `(${DDD}) ${PRIMEIRA} - ${SEGUNDA}`,
  `(${DDD}) ${PRIMEIRA}\u2013${SEGUNDA}`,
  [DDD, ...FIXO].join(''),
  `(${DDD})${FIXO.join('')}`,
];

// Telefone só com dígitos depois de vírgula, como em CSV ou numa lista: acusa.
export const TELEFONES_DEPOIS_DE_VIRGULA = [
  `Ivy,55${TELEFONE_SO_DIGITOS}`,
  `nome,${TELEFONE_SO_DIGITOS},outro`,
  `[1,${TELEFONE_SO_DIGITOS}]`,
  `3,${TELEFONE_SO_DIGITOS}`,
];

// Os traços que um editor de texto põe no lugar do hífen: U+2010 a U+2015 e o sinal
// de menos, U+2212. Acusam entre as metades, depois do DDD e sem o DDD.
const TRACOS = ['\u2010', '\u2011', '\u2012', '\u2013', '\u2014', '\u2015', '\u2212'];
export const TELEFONES_COM_TRACO_TIPOGRAFICO = [
  ...TRACOS.map((traco) => `(${DDD}) ${PRIMEIRA}${traco}${SEGUNDA}`),
  ...TRACOS.map((traco) => `${DDD}${traco}${PRIMEIRA}${SEGUNDA}`),
  ...TRACOS.map((traco) => `${PRIMEIRA}${traco}${SEGUNDA}`),
];

// O 9 separado do resto por um hífen, com ou sem o DDD e o +55. Acusam.
const COM_O_9_SEPARADO = [PRIMEIRA.slice(0, 1), PRIMEIRA.slice(1), SEGUNDA];
export const TELEFONES_COM_HIFEN_DEPOIS_DO_9 = [
  ...['-', ...TRACOS].map((traco) => `(${DDD}) ${COM_O_9_SEPARADO.join(traco)}`),
  `+55 (${DDD}) ${COM_O_9_SEPARADO.join('-')}`,
  `${DDD} ${COM_O_9_SEPARADO.join('-')}`,
  `${DDD}${COM_O_9_SEPARADO.join('-')}`,
  COM_O_9_SEPARADO.join('-'),
];

// Os formatos da revisão do PR #76 (issue #55). Acusam.
const FIXO_JUNTO = FIXO.join('');
const TRINCAS = ['987', '654', '321'];
export const TELEFONES_DA_REVISAO = [
  // O DDD separado e oito dígitos juntos.
  `${DDD} ${FIXO_JUNTO}`,
  `${DDD}-${FIXO_JUNTO}`,
  `(${DDD}) ${['8765', SEGUNDA].join('')}`,
  `+55 ${DDD} ${FIXO_JUNTO}`,
  // O DDD com zero na frente.
  `0${DDD} ${PRIMEIRA}-${SEGUNDA}`,
  `(0${DDD}) ${PRIMEIRA}${SEGUNDA}`,
  `0${DDD}${PRIMEIRA}${SEGUNDA}`,
  `0${DDD} ${FIXO.join('-')}`,
  `0${DDD}${FIXO_JUNTO}`,
  // Nove dígitos em três grupos de três, com e sem o DDD.
  TRINCAS.join(' '),
  TRINCAS.join('-'),
  `${DDD} ${TRINCAS.join(' ')}`,
  `(${DDD}) ${TRINCAS.join('.')}`,
  `+55 ${DDD} ${TRINCAS.join('-')}`,
  // A barra entre o DDD e o número.
  `${DDD}/${PRIMEIRA}${SEGUNDA}`,
  `${DDD}/${PRIMEIRA}-${SEGUNDA}`,
  `${DDD} / ${PRIMEIRA} ${SEGUNDA}`,
  `${DDD}/${FIXO.join('-')}`,
  `${DDD}/${FIXO_JUNTO}`,
  // Dois espaços entre os blocos.
  `${DDD}  ${PRIMEIRA}  ${SEGUNDA}`,
  `${DDD}  ${PRIMEIRA}${SEGUNDA}`,
  `+55  (${DDD})  ${PRIMEIRA}  ${SEGUNDA}`,
  `${PRIMEIRA}  ${SEGUNDA}`,
];

// Períodos de mês e anos, como num currículo: têm a forma de um fixo com DDD e não
// acusam. Só com ponto ou barra depois do mês, de 10 a 12, os meses que parecem um DDD.
export const PERIODOS = [
  '10.2023-2024',
  '11.2023\u20132024',
  '12.1999 - 2001',
  '10/2023-2024',
  '12/2023\u20132024',
  '11/1999 - 2001',
  // Doze e catorze anos, com e sem mês: o fim pode vir até 40 anos depois do início.
  '2012 \u2013 2024',
  ['10', '2012-2024'].join('/'),
  '12/2010 \u2013 2024',
];

// Outras datas de currículo, que nenhuma regra confunde com telefone.
export const OUTRAS_DATAS = [
  ...['01', '02', '03', '04', '05', '06', '07', '08', '09'].map((mes) => `${mes}/2023-2024`),
  '10/2022 - 12/2023',
  '15/12/2023 2024',
  '2021 - 2023',
];

// Limite conhecido: um fixo de DDD 10 a 12 cujas metades pareçam anos, o final igual ou
// depois do inicial, é igual a um período e não acusa. Nenhuma expressão os separa.
export const LIMITE_FIXO_IGUAL_A_PERIODO = '11/2023-2024';

// Parecem um período, mas não são: acusam.
export const TELEFONES_PARECIDOS_COM_PERIODO = [
  `${DDD}.2023-2024`,
  `${DDD}.${FIXO.join('-')}`,
  `55 ${DDD}.2023-2024`,
  `${DDD}/2023-2024`,
  // Montados por partes, para este arquivo não ser um achado. DDD 10, que não existe e
  // parece um mês.
  ['55 10', '2023-2024'].join('/'),
  // Do ano 20xx para o 19xx não é um período.
  ['10', '2023-1999'].join('/'),
  ['10', '2023-1999'].join('.'),
  // As metades não são dois anos.
  `10/${FIXO.join('-')}`,
  ['10', ['2023', '3024'].join('-')].join('/'),
  // Anos depois de 2039 (antes de 1950, começam com 1 e não têm a forma de um fixo).
  ['10', ['2040', '2041'].join('-')].join('/'),
];

// Parecem um período, mas o fim vem antes do início ou mais de 40 anos depois: acusam nas
// buscas do piso e nos dados pessoais. O gitleaks só confere a forma e os deixa passar.
export const PERIODOS_FORA_DE_ORDEM = [
  ['10', ['2023', '2020'].join('-')].join('/'),
  ['12', ['1980', '2025'].join('-')].join('.'),
];

// Ids de certificado com a forma de um telefone de DDD que existe, com 11 e com 10 dígitos:
// os únicos fixtures com um DDD que existe, porque é ele que a exceção do /verify/ deixava
// de fora. Montados por partes.
const ID_DE_11_DIGITOS = ['99', PRIMEIRA, SEGUNDA].join('');
const ID_DE_10_DIGITOS = ['99', ...FIXO].join('');

// O número de um certificado no caminho do endereço: não acusa, só no link de um host de
// HOSTS_DE_CERTIFICADO (scripts/link-de-certificado.mjs), depois de /verify/, com 10 ou 11
// dígitos e qualquer DDD.
export const CAMINHOS_COM_NUMERO = [
  `https://certificados.test/pt/c/verify/${TELEFONE_SO_DIGITOS}`,
  `https://certificados.test/verify/${TELEFONE_SO_DIGITOS}`,
  `https://certificados.test/pt/verify/${TELEFONE_SO_DIGITOS}?ref=1`,
  `https://certificados.test/verify/${ID_DE_11_DIGITOS}`,
  `https://certificados.test/verify/${ID_DE_10_DIGITOS}`,
];

// Os mesmos números com um rótulo ou fora do endereço do certificado: acusam. O caminho solto,
// sem https:// e sem host, acusa desde a issue #122, como na regra do CPF.
export const IDS_DE_CERTIFICADO_FORA_DO_ENDERECO = [
  `/verify/${TELEFONE_SO_DIGITOS}`,
  `Telefone ${ID_DE_11_DIGITOS}`,
  `Fone: ${ID_DE_10_DIGITOS}`,
  `https://certificados.test/c/${ID_DE_11_DIGITOS}`,
];

// Telefone depois de qualquer outra barra: acusa.
export const TELEFONES_DEPOIS_DE_BARRA = [
  `fone/${TELEFONE_SO_DIGITOS}`,
  `tel://${TELEFONE_SO_DIGITOS}`,
  `https://contato.test/${TELEFONE_SO_DIGITOS}`,
  `https://contato.test/tel/${TELEFONE_SO_DIGITOS}`,
  `https://contato.test/whatsapp/55${TELEFONE_SO_DIGITOS}`,
  `https://contato.test/WhatsApp/${TELEFONE_SO_DIGITOS}`,
  `/contato/${TELEFONE_SO_DIGITOS}`,
  `/celulares/${TELEFONE_SO_DIGITOS}`,
  `https://certificados.test/pt/c/${TELEFONE_SO_DIGITOS}?ref=1`,
  `/Verify/${TELEFONE_SO_DIGITOS}`,
  `verify/${TELEFONE_SO_DIGITOS}`,
  `/verify/${TELEFONE_FORMATADO}`,
  `/verify/tel/${TELEFONE_SO_DIGITOS}`,
];

// Decimal com ponto e os mesmos dígitos: não acusa.
export const DECIMAL_COM_OS_DIGITOS = `3.${TELEFONE_SO_DIGITOS}`;

export const EMAIL_FORA_DA_LISTA = ['fulana', 'provedor.invalid'].join('@');
export const TOKEN_GITHUB_FALSO = ['ghp', 'aB3dE5fG7hJ9kL2mN4pQ6rS8tU0vW1xY3zC5'].join('_');
