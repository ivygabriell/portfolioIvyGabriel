// Dados pessoais falsos que violam as regras de scripts/regras-de-dados-pessoais.mjs, além
// dos telefones de contato.ts. São montados por partes, para este arquivo não ser um achado.

// O CPF de exemplo mais usado em testes, com os dígitos verificadores certos. É fictício:
// os geradores de CPF de teste o usam por ser o primeiro com verificadores válidos.
const CPF = ['123', '456', '789', '09'];
export const CPF_FORMATADO = `${CPF.slice(0, 3).join('.')}-${CPF[3]}`;
export const CPF_SO_DIGITOS = CPF.join('');
export const CPF_COM_ESPACOS = CPF.join(' ');
// Com hífens entre os blocos.
export const CPF_COM_HIFENS = CPF.join('-');
// Onze dígitos com os verificadores errados: não é um CPF nem um telefone.
export const ONZE_DIGITOS_QUE_NAO_SAO_CPF = ['123', '456', '789', '00'].join('');
// Os mesmos dígitos formatados como CPF: acusa, porque o CPF formatado acusa sempre.
export const CPF_FORMATADO_COM_VERIFICADORES_ERRADOS = `${['123', '456', '789'].join('.')}-00`;
// Um decimal com os dígitos de um celular depois do ponto: não acusa.
export const DECIMAL_COM_CELULAR = ['3', ['98765', '4321'].join('')].join('.');

// Sem o DDD, ou com ele em outro campo.
export const CELULAR_SEM_DDD = ['98765', '4321'].join('');
export const CELULAR_SEM_DDD_COM_PONTO = ['98765', '4321'].join('.');
export const FIXO_SEM_DDD = ['3456', '7890'].join('-');
export const FIXO_SEM_DDD_COM_ESPACO = ['3456', '7890'].join(' ');
export const FIXO_SEM_DDD_COM_PONTO = ['3456', '7890'].join('.');
// Faixas numéricas num currículo: não são um fixo sem DDD.
export const FAIXAS_NUMERICAS = [
  `${['4000', '5000'].join('-')} chamados`,
  `${['2000', '2500'].join('-')} tickets`,
  `Portas ${['3000', '3010'].join('-')}`,
];
