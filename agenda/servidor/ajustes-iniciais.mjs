import { AJUSTES_PADRAO } from "../nucleo/indice.mjs";

const MANHA = Object.freeze([Object.freeze({ inicio: "09:00", fim: "12:00", modalidades: Object.freeze(["online"]) })]);

export const AJUSTES_INICIAIS = Object.freeze({
  ...AJUSTES_PADRAO,
  limite_semana: 12,
  modalidades: Object.freeze(["online"]),
  semana: Object.freeze({ 0: Object.freeze([]), 1: MANHA, 2: MANHA, 3: MANHA, 4: MANHA, 5: MANHA, 6: MANHA }),
});
