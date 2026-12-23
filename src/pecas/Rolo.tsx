// O rolo de papel da peça Logs (design-system.md, "Peças do sistema"), só o desenho: a impressora da
// experiência usa agora, e o fluxo dos projetos (R-37) usa dentro da moldura das peças. O desenho não
// tem nome: quem o usa o esconde do leitor de tela ou o nomeia.

/** `className` é o lugar do rolo em quem o usa, como `experiencia-rolo-de-logs`. */
export function Rolo({ className }: { className: string }) {
  return (
    <svg className={`${className} rolo`} viewBox="0 0 76 64">
      <path className="rolo-papel" d="M6 13V55l8 7 8-7 8 7 8-7 8 7 8-7 8 7 8-7V13Z" />
      <circle className="rolo-ok" cx="18" cy="26" r="4" />
      <path className="rolo-atencao" d="M18 33l5 5-5 5-5-5Z" />
      <path className="rolo-erro" d="M14 46h8v8h-8Z" />
      <path className="rolo-linha" d="M28 26H61M28 38H53M28 50H58" />
      <rect className="rolo-eixo" x="1.5" y="1.5" width="73" height="13" rx="6.5" />
    </svg>
  );
}
