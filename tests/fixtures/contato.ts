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

// Períodos de mês e anos, como num currículo: têm a forma de um fixo com DDD e não
// acusam. Só com ponto depois do mês e de 10 a 12, os meses que parecem um DDD.
export const PERIODOS = ['10.2023-2024', '11.2023\u20132024', '12.1999 - 2001'];

// Parecem um período, mas não são: acusam.
export const TELEFONES_PARECIDOS_COM_PERIODO = [
  `${DDD}.2023-2024`,
  `${DDD}.${FIXO.join('-')}`,
  `55 ${DDD}.2023-2024`,
];

// O número de um certificado no caminho do endereço: não acusa, só depois de /verify/.
export const CAMINHOS_COM_NUMERO = [
  `/verify/${TELEFONE_SO_DIGITOS}`,
  `https://certificados.test/verify/${TELEFONE_SO_DIGITOS}`,
  `https://certificados.test/pt/verify/${TELEFONE_SO_DIGITOS}?ref=1`,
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
