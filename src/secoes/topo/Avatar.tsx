// O avatar do topo (design-system.md, "Nome gigante com avatar"): o círculo de sinal com a
// silhueta do marcador "avatar a definir". A foto real entra na T18, no lugar da silhueta, e
// os ombros continuam terminando antes do topo das letras (regra 1 do "Nome sobre a foto
// real"). É enfeite: quem o usa o esconde do leitor de tela.
export function Avatar({ marcador }: { marcador: string }) {
  return (
    <svg className="topo-avatar-desenho" viewBox="0 0 100 100">
      <circle className="topo-avatar-circulo" cx="50" cy="50" r="50" />
      <circle className="topo-avatar-silhueta" cx="50" cy="31" r="21" />
      <path className="topo-avatar-silhueta" d="M12 78C12 63 27 57 50 57S88 63 88 78Z" />
      <text className="topo-avatar-marcador" x="50" y="70">
        {marcador}
      </text>
    </svg>
  );
}
