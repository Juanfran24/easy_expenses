// Placeholder de `npm run test:rules` (S-00.1).
//
// Las pruebas reales de Firestore Security Rules con `@firebase/rules-unit-testing`
// llegan en S-03.2, junto con `firestore.rules` y el Firebase Emulator Suite (S-03.1).
// Hasta entonces este script existe para que el comando de la barra de validación y
// el paso condicional de CI (S-00.4) puedan referenciarlo sin romperse.
//
// Sale con código 0 a propósito: hoy no hay reglas versionadas que verificar, así que
// fallar aquí bloquearía sesiones que no tienen nada que ver con seguridad. S-03.2
// reemplaza este archivo por la suite real.

console.log(
  [
    "test:rules — placeholder sin ejecutar.",
    "",
    "Las pruebas de Firestore Security Rules se implementan en S-03.2.",
    "Requieren firestore.rules versionado (S-03.1) y el emulador de Firebase.",
    "Este script se reemplaza en esa sesión; hasta entonces no verifica nada.",
  ].join("\n")
);
