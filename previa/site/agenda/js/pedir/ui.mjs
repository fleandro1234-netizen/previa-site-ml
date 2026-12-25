// Montagem de DOM sem innerHTML: todo texto entra como texto.
export function el(nome, atributos = {}, ...filhos) {
  const no = document.createElement(nome);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (chave.startsWith("on")) no.addEventListener(chave.slice(2), valor);
    else no.setAttribute(chave, valor === true ? "" : valor);
  }
  no.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false));
  return no;
}

export function anuncia(texto) {
  const regiao = document.getElementById("anuncio");
  regiao.textContent = "";
  setTimeout(() => { regiao.textContent = texto; }, 60);
}

export const titulo = (texto) => el("h1", { tabindex: "-1" }, texto);
// Um toque = um envio: enquanto a ação devolvida não termina, novos toques são ignorados.
export function botao(texto, aoTocar, classe = "") {
  let ocupado = false;
  return el("button", { type: "button", class: `botao ${classe}`.trim(), onclick: async (e) => {
    if (ocupado) return;
    ocupado = true;
    try { await aoTocar(e); } finally { ocupado = false; }
  } }, texto);
}
export const ligacao = (texto, aoTocar, atributos = {}) => el("button", { type: "button", class: "ligacao", onclick: aoTocar, ...atributos }, texto);
export const voltar = (aoTocar, texto = "Voltar") => el("button", { type: "button", class: "voltar", onclick: aoTocar }, `← ${texto}`);
export const erro = (texto) => el("div", { class: "aviso erro", role: "alert" }, el("strong", {}, texto));
