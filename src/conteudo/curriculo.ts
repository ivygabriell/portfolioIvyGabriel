// O currículo em PDF de um idioma (R-12). O endereço vem do arquivo que existe, achado no build
// (scripts/curriculo.mjs), e nunca do conteúdo; o conteúdo só dá o nome do arquivo baixado.
import type { Idioma } from '../idiomas/tipos';

/** O endereço do PDF de cada idioma que tem um. */
export type EnderecosDosCurriculos = Readonly<Partial<Record<Idioma, string>>>;

export interface Curriculo {
  readonly endereco: string;
  /** O nome do arquivo baixado, sem a extensão (ver LinkDoCurriculo.tsx). */
  readonly arquivo: string;
}

const PALAVRA: Readonly<Record<Idioma, string>> = { pt: 'curriculo', en: 'resume' };

/** Só letras sem acento, números e hífen: vale em qualquer sistema. */
function semAcentosNemEspacos(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** O currículo do idioma, ou undefined sem o PDF dele: o botão some só nesse idioma. */
export function curriculoDo(
  idioma: Idioma,
  nome: string,
  enderecos: EnderecosDosCurriculos,
): Curriculo | undefined {
  const endereco = enderecos[idioma];
  if (!endereco) return undefined;
  const partes = [semAcentosNemEspacos(nome), PALAVRA[idioma], idioma];
  return { endereco, arquivo: partes.filter(Boolean).join('-') };
}
