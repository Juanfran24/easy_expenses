import { buildDryRunReport } from "./dryRunReport";
import { legacyFixtureDataset } from "./fixtures/legacyFixtures";
import { buildMigrationRunRecord } from "./migrationRun";

const report = buildDryRunReport(legacyFixtureDataset);
const startedAt = new Date("2026-08-13T10:00:00Z");
const finishedAt = new Date("2026-08-13T10:00:05Z");

describe("buildMigrationRunRecord", () => {
  it("construye el registro a partir del informe, en modo dry-run con cero escrituras", () => {
    const run = buildMigrationRunRecord({
      id: "dry-run-1",
      mode: "dry-run",
      targetProjectId: "emulator",
      startedAt,
      finishedAt,
      writesPerformed: 0,
      report,
    });

    expect(run).toEqual({
      id: "dry-run-1",
      mode: "dry-run",
      targetProjectId: "emulator",
      startedAt,
      finishedAt,
      writesPerformed: 0,
      schemaVersion: 2,
      summary: {
        usersCount: 2,
        documentCounts: { transactions: 9, payments: 5, categories: 4 },
        orphans: 3,
        nonIntegerAmounts: 2,
        unresolvedCategories: 2,
        needsReview: 5,
        duplicateIds: 0,
      },
    });
  });

  // Plan §12.1/cierre S-05.1: "cero escrituras" en modo dry-run es un
  // invariante, no una convención — un dry-run que reporte escrituras es un
  // bug, no un caso válido.
  it("rechaza un run dry-run que reporte escrituras", () => {
    expect(() =>
      buildMigrationRunRecord({
        id: "dry-run-2",
        mode: "dry-run",
        targetProjectId: "staging",
        startedAt,
        finishedAt,
        writesPerformed: 3,
        report,
      })
    ).toThrow(/dry-run/);
  });

  it("permite escrituras reportadas cuando el modo es 'apply'", () => {
    const run = buildMigrationRunRecord({
      id: "apply-1",
      mode: "apply",
      targetProjectId: "staging",
      startedAt,
      finishedAt,
      writesPerformed: 42,
      report,
    });

    expect(run.writesPerformed).toBe(42);
    expect(run.mode).toBe("apply");
  });
});
