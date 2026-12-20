// Dados pessoais falsos que violam as regras de scripts/regras-de-dados-pessoais.mjs, além
// dos telefones de contato.ts. São montados por partes, para este arquivo não ser um achado.

// O CPF de exemplo mais usado em testes, com os dígitos verificadores certos.
const CPF = ['123', '456', '789', '09'];
export const CPF_FORMATADO = `${CPF.slice(0, 3).join('.')}-${CPF[3]}`;
export const CPF_SO_DIGITOS = CPF.join('');
export const CPF_COM_ESPACOS = CPF.join(' ');
// Onze dígitos com os verificadores errados: não é um CPF nem um telefone.
export const ONZE_DIGITOS_QUE_NAO_SAO_CPF = ['123', '456', '789', '00'].join('');

// Sem o DDD, ou com ele em outro campo.
export const CELULAR_SEM_DDD = ['98765', '4321'].join('');
export const FIXO_SEM_DDD = ['3456', '7890'].join('-');
