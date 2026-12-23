// Os ícones das categorias de habilidades (design-system.md, 2A), desenhados para o site, sem
// logo oficial. São enfeite: o módulo os esconde do leitor de tela, e o h3 diz a categoria.
import type { Icone as NomeDoIcone } from '../../conteudo/esquemas';

const DESENHOS: Readonly<Record<NomeDoIcone | 'neutro', React.JSX.Element>> = {
  chaves: (
    <path
      className="habilidades-icone-azul-traco"
      d="M12 6c-3 0-3 2-3 4v3c0 2-1 3-3 3 2 0 3 1 3 3v3c0 2 0 4 3 4M20 6c3 0 3 2 3 4v3c0 2 1 3 3 3-2 0-3 1-3 3v3c0 2 0 4-3 4"
    />
  ),
  blocos: (
    <>
      <rect className="habilidades-icone-sinal" x="11" y="4" width="10" height="10" />
      <rect className="habilidades-icone-ouro" x="5" y="14" width="11" height="12" />
      <rect className="habilidades-icone-azul" x="16" y="14" width="11" height="12" />
    </>
  ),
  banco: (
    <>
      <path className="habilidades-icone-papel" d="M6 8v16c0 2 4.5 3 10 3s10-1 10-3V8" />
      <ellipse className="habilidades-icone-papel" cx="16" cy="8" rx="10" ry="3" />
      <path className="habilidades-icone-fino" d="M10 14h12M10 18h12" />
      <path className="habilidades-icone-sinal-traco" d="M10 22h8" />
    </>
  ),
  engrenagem: (
    <>
      <circle className="habilidades-icone-dentes" cx="16" cy="16" r="10" />
      <circle className="habilidades-icone-azul" cx="16" cy="16" r="8" />
      <circle className="habilidades-icone-tinta" cx="16" cy="16" r="3" />
    </>
  ),
  lupa: (
    <>
      <path className="habilidades-icone-cabo" d="M18 18l9 9" />
      <circle className="habilidades-icone-ouro" cx="12" cy="12" r="7" />
      <circle className="habilidades-icone-tinta" cx="12" cy="12" r="2" />
    </>
  ),
  quadro: (
    <>
      <rect className="habilidades-icone-papel" x="3" y="6" width="26" height="20" />
      <rect className="habilidades-icone-sinal" x="7" y="10" width="5" height="4" />
      <rect className="habilidades-icone-ouro" x="14" y="10" width="5" height="4" />
      <rect className="habilidades-icone-verde" x="21" y="10" width="5" height="4" />
      <rect className="habilidades-icone-linha" x="7" y="18" width="5" height="4" />
      <rect className="habilidades-icone-azul" x="14" y="18" width="5" height="4" />
      <rect className="habilidades-icone-linha" x="21" y="18" width="5" height="4" />
    </>
  ),
  idiomas: (
    <>
      <rect className="habilidades-icone-sinal" x="3" y="5" width="15" height="12" rx="2" />
      <rect className="habilidades-icone-papel" x="13" y="14" width="16" height="12" rx="2" />
      <path className="habilidades-icone-fino" d="M7 11h7M17 20h8" />
    </>
  ),
  grafo: (
    <>
      <path className="habilidades-icone-fino" d="M16 6 6 25h20L16 6v12M6 25l10-7 10 7" />
      <circle className="habilidades-icone-verde" cx="16" cy="6" r="3.5" />
      <circle className="habilidades-icone-verde" cx="6" cy="25" r="3.5" />
      <circle className="habilidades-icone-verde" cx="26" cy="25" r="3.5" />
      <circle className="habilidades-icone-sinal" cx="16" cy="18" r="3.5" />
    </>
  ),
  neutro: (
    <>
      <rect className="habilidades-icone-papel" x="6" y="6" width="20" height="20" />
      <rect className="habilidades-icone-sinal" x="12" y="12" width="8" height="8" />
    </>
  ),
};

/** O ícone da categoria, ou o neutro quando o conteúdo não diz qual. */
export function Icone({ nome }: { nome?: NomeDoIcone | undefined }) {
  const desenho = nome ?? 'neutro';
  return (
    <svg className="habilidades-icone-desenho" viewBox="0 0 32 32" data-icone={desenho}>
      {DESENHOS[desenho]}
    </svg>
  );
}
