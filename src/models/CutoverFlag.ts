// Plan §12.3 pasos 6/8 (S-05.8): "activar v2 con feature flag para ese
// usuario" / "cambiar la lectura principal a v2, manteniendo lectura legado
// durante una ventana definida". Un documento por uid en `cutoverFlags/{uid}`
// (raíz, no bajo `spaces/`: el flag es una decisión de cuenta, no de espacio
// — hoy cada usuario tiene un único espacio personal, pero el flag no debe
// depender de esa coincidencia). Solo el Admin SDK de migración lo escribe
// (S-05.8b, scripts/migration/setCutoverFlag.ts); el cliente únicamente lo
// lee para decidir qué pantallas mostrar (`firestore.rules`: `allow write:
// if false`).
export type DataSchemaVersion = 1 | 2;

export interface CutoverFlag {
  uid: string;
  schemaVersion: DataSchemaVersion;
  // Ausente mientras schemaVersion sea 1 (nunca activado). S-05.8b lo fija
  // al escribir schemaVersion: 2, para auditar cuándo se activó el cutover
  // real de cada usuario.
  activatedAt?: Date;
}
