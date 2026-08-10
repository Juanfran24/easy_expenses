// Smoke de configuración (S-00.1), no de dominio.
//
// Verifica que el proyecto `domain` puede importar y ejecutar código de la app en
// entorno node, sin renderizado. Las pruebas reales de estas utilidades llegan en
// S-00.3; aquí solo se comprueba que el cableado de Jest funciona.

import { transformToCurrency } from "../utils";

describe("proyecto de pruebas de dominio", () => {
  it("ejecuta lógica pura importada desde src/", () => {
    expect(transformToCurrency("1000")).toContain("1.000");
  });

  it("corre en entorno node, sin document", () => {
    expect(typeof document).toBe("undefined");
  });
});
