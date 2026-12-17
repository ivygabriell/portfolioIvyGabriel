// Ponto de entrada do navegador: hidrata só as ilhas, e não a página inteira.
// https://react.dev/reference/react-dom/client/hydrateRoot
import { hydrateRoot } from 'react-dom/client';
import { IlhaDeProva } from './IlhaDeProva';

for (const lugar of document.querySelectorAll('[data-ilha="prova"]'))
  hydrateRoot(lugar, <IlhaDeProva />);
