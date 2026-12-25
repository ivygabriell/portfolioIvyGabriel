// Quais letras do título caem (R-38). A regra lê o texto do idioma, e não a tela: assim a cor de
// cada letra já sai do build, e é a mesma em toda largura.

/** Os quatro bots, na ordem em que consertam. */
export const BOTS = ['lead', 'designer', 'builder', 'revisao'] as const;
export type NomeDoBot = (typeof BOTS)[number];

// O NFD separa a letra do acento: "ó" vira "o" e "´".
const temAcento = (letra: string) => letra.normalize('NFD').length > 1;

/**
 * A palavra se divide em quatro partes, uma para cada bot, e de cada parte cai a última letra sem
 * acento. Devolve a posição de cada letra na palavra, na ordem dos bots. Numa palavra curta, um bot
 * pode ficar sem letra.
 */
export function letrasQueCaem(palavra: string): (number | undefined)[] {
  const letras = [...palavra];
  const comecoDaParte = (parte: number) => Math.floor((parte * letras.length) / BOTS.length);
  return BOTS.map((_, parte) => {
    const comeco = comecoDaParte(parte);
    const daParte = letras.slice(comeco, comecoDaParte(parte + 1));
    const naParte = daParte.findLastIndex((letra) => !temAcento(letra));
    return naParte < 0 ? undefined : comeco + naParte;
  });
}
