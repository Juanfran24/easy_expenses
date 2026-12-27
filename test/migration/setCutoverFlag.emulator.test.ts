// S-05.8a: prueba de integración de setCutoverFlag contra el Firestore
// Emulator Suite real (Admin SDK, no mocks) — mismo camino que
// scripts/migration/setCutoverFlag.ts usa contra staging/producción. Corre
// con `npm run test:migration`.
//
// Cubre el mecanismo del cutover (plan §12.3 pasos 6/8), no su activación
// real: nada de esto se corre contra un proyecto real en S-05.8a.
import { deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAdminApp } from "../../scripts/migration/adminApp";
import { setCutoverFlag } from "../../scripts/migration/cutoverFlag";

const PROJECT_ID = "easy-expenses-migration-test-cutover-flag";
process.env.GCLOUD_PROJECT = PROJECT_ID;
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";

afterAll(async () => {
  await deleteApp(getAdminApp());
});

const clearFirestore = async (): Promise<void> => {
  const response = await fetch(
    `http://${emulatorHost}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    throw new Error(`No se pudo limpiar el emulador: ${response.status}`);
  }
};

afterEach(async () => {
  await clearFirestore();
});

describe("setCutoverFlag contra el emulador real", () => {
  it("activa v2 con activatedAt fijado", async () => {
    const flag = await setCutoverFlag("alice-uid", 2);

    expect(flag.schemaVersion).toBe(2);
    expect(flag.activatedAt).toBeInstanceOf(Date);

    const doc = await getFirestore(getAdminApp()).collection("cutoverFlags").doc("alice-uid").get();
    expect(doc.exists).toBe(true);
    expect(doc.data()?.schemaVersion).toBe(2);
    expect(doc.data()?.activatedAt).toBeDefined();
  });

  it("revierte a v1 y limpia activatedAt (rollback)", async () => {
    await setCutoverFlag("alice-uid", 2);

    const flag = await setCutoverFlag("alice-uid", 1);

    expect(flag.schemaVersion).toBe(1);
    expect(flag.activatedAt).toBeUndefined();

    const doc = await getFirestore(getAdminApp()).collection("cutoverFlags").doc("alice-uid").get();
    expect(doc.data()?.schemaVersion).toBe(1);
    expect(doc.data()?.activatedAt).toBeNull();
  });

  it("es idempotente: activar dos veces al mismo uid no crea documentos duplicados", async () => {
    await setCutoverFlag("bob-uid", 2);
    await setCutoverFlag("bob-uid", 2);

    const snapshot = await getFirestore(getAdminApp()).collection("cutoverFlags").get();
    expect(snapshot.docs).toHaveLength(1);
  });
});
