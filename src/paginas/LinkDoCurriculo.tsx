// O link que baixa o currículo (R-12), o mesmo no topo, no menu e no contato.
import type { Curriculo } from '../conteudo/curriculo';

interface Propriedades {
  curriculo: Curriculo;
  texto: string;
  className: string;
  aoEscolher?: () => void;
}

export function LinkDoCurriculo({ curriculo, texto, className, aoEscolher }: Propriedades) {
  // O download vai sem o ".pdf": o navegador põe a extensão pelo tipo do arquivo. Com ela, o
  // scripts/dados-pessoais.mjs leria o nome como um PDF citado na página, que não existe no
  // dist/, e falharia. O tests/tela/contato.spec.ts confere o nome baixado nos três motores.
  return (
    <a
      className={className}
      href={curriculo.endereco}
      download={curriculo.arquivo}
      onClick={aoEscolher}
    >
      {texto}
    </a>
  );
}
