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

// Decimal com ponto e os mesmos dígitos: não acusa.
export const DECIMAL_COM_OS_DIGITOS = `3.${TELEFONE_SO_DIGITOS}`;

export const EMAIL_FORA_DA_LISTA = ['fulana', 'provedor.invalid'].join('@');
export const TOKEN_GITHUB_FALSO = ['ghp', 'aB3dE5fG7hJ9kL2mN4pQ6rS8tU0vW1xY3zC5'].join('_');
