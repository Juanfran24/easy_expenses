// Configuración de pruebas de Easy Expenses (S-00.1).
//
// Se separan dos proyectos para que una prueba de dominio no arrastre el runtime
// de React Native y para que un fallo se atribuya al proyecto correcto:
//
//   domain     -> lógica pura (moneda, fechas, selectores, migraciones).
//                 Preset `jest-expo/node`, entorno node, sin renderizado.
//                 Convención: archivos `.test.ts`.
//   components -> componentes y pantallas con `react-test-renderer`.
//                 Preset `jest-expo` (React Native). No se usa `jest-expo/web`
//                 porque la app es nativa; si alguna vez se prueba la salida web,
//                 se añade un tercer proyecto en vez de cambiar este.
//                 Convención: archivos `.test.tsx`.
//
// La extensión decide el proyecto: una prueba de dominio no puede llevar JSX y
// una de componente sí, así que la regla no necesita mantenimiento manual.
//
// Los proyectos no declaran `rootDir`: Jest lo hereda de la ubicación de este
// archivo, y `<rootDir>` ya resuelve a la raíz del repositorio en ambos.

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: { name: "domain", color: "cyan" },
      preset: "jest-expo/node",
      testMatch: ["<rootDir>/src/**/*.test.ts"],
    },
    {
      displayName: { name: "components", color: "magenta" },
      preset: "jest-expo",
      testMatch: ["<rootDir>/src/**/*.test.tsx"],
    },
  ],
};
