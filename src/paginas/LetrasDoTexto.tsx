// Pede as letras do texto já no HTML, junto com o CSS que as usa. Sem isso, elas chegavam depois do
// primeiro desenho, e onde a letra de reserva é larga (o Linux) um link do cabeçalho saltava de uma
// linha para a outra (#149). Trocar a letra do texto pede trocar esta lista.
// https://developer.mozilla.org/docs/Web/HTML/Reference/Attributes/rel/preload
const LETRAS = [
  '/fontes/atkinson-hyperlegible-next/400.woff2',
  '/fontes/atkinson-hyperlegible-next/700.woff2',
];

export function LetrasDoTexto() {
  return LETRAS.map((letra) => (
    <link
      key={letra}
      rel="preload"
      href={letra}
      as="font"
      type="font/woff2"
      crossOrigin="anonymous"
    />
  ));
}
