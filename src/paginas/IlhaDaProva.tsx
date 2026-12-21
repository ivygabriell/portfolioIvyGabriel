// O lugar da ilha de prova, que continua em todas as páginas até a T09 (os testes de tela e
// de rastro a usam).
import { IlhaDeProva } from '../ilhas/IlhaDeProva';

export function LugarDaIlhaDeProva() {
  return (
    <div data-ilha="prova">
      <IlhaDeProva />
    </div>
  );
}
