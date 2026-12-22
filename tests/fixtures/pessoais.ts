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

// Ids de certificado de 11 dígitos com a forma de um CPF (os dois verificadores calculados),
// sorteados com semente fixa para o teste ser reproduzível. Entre ids sorteados ao acaso,
// cerca de 0,9% têm essa forma (18 de 2.000 na conferência do PR #88, issue #103). Nenhum
// valor fica no arquivo: são gerados na hora do teste.
export function idsComFormaDeCpf(quantidade: number, semente = 103): string[] {
  // mulberry32: um gerador pequeno e conhecido, que dá a mesma sequência para a mesma semente.
  let estado = semente >>> 0;
  const sortear = (): number => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const verificador = (digitos: number[]): number => {
    const soma = digitos.reduce((total, digito, i) => total + digito * (digitos.length + 1 - i), 0);
    return ((soma * 10) % 11) % 10;
  };
  return Array.from({ length: quantidade }, () => {
    const digitos = Array.from({ length: 9 }, () => Math.floor(sortear() * 10));
    digitos.push(verificador(digitos));
    digitos.push(verificador(digitos));
    return digitos.join('');
  });
}

// Os onze dígitos de um id formatados como CPF (NNN.NNN.NNN-NN).
export function formatarComoCpf(id: string): string {
  return `${id.slice(0, 3)}.${id.slice(3, 6)}.${id.slice(6, 9)}-${id.slice(9)}`;
}

// Os dígitos com um espaço entre cada um ("N N N ..."), como um PDF com espaço entre as
// letras ou um texto digitado assim (issue #121).
export function espacarDigitos(digitos: string): string {
  return digitos.split('').join(' ');
}

// Os onze dígitos de um id nos blocos de um CPF (3, 3, 3 e 2), com um separador próprio
// entre cada bloco: separadores misturados, como "NNN.NNN NNN-NN" (issue #121).
export function formatarComSeparadores(id: string, [a, b, c]: [string, string, string]): string {
  return `${id.slice(0, 3)}${a}${id.slice(3, 6)}${b}${id.slice(6, 9)}${c}${id.slice(9)}`;
}

// Os mesmos dígitos com o último verificador trocado: não é mais um CPF.
export function comVerificadorErrado(id: string): string {
  return `${id.slice(0, 10)}${(Number(id[10]) + 1) % 10}`;
}
