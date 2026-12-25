// So existe na previa: troca a rota visual. Sem isto a pagina funciona igual, na rota padrao.
(() => {
  const raiz = document.documentElement;
  const caixa = document.querySelector(".previa .rotas");
  if (!caixa) return;
  const botoes = [...caixa.querySelectorAll("button[data-escolhe]")];
  const aplica = (rota) => {
    if (!botoes.some((b) => b.dataset.escolhe === rota)) return;
    raiz.dataset.rota = rota;
    botoes.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.escolhe === rota)));
    // os enderecos da agenda levam a rota escolhida
    document.querySelectorAll("a[data-agenda]").forEach((a) => {
      a.setAttribute("href", a.getAttribute("href").split("?")[0] + "?rota=" + rota);
    });
  };
  caixa.hidden = false;
  botoes.forEach((b) => b.addEventListener("click", () => {
    aplica(b.dataset.escolhe);
    history.replaceState(null, "", "?rota=" + b.dataset.escolhe + location.hash);
  }));
  aplica(new URLSearchParams(location.search).get("rota"));
})();
