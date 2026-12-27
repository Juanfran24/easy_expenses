import { resolveDataVersion } from "./dataVersion";
import { CutoverFlag } from "../../models/CutoverFlag";

describe("resolveDataVersion", () => {
  it('resuelve "v1" cuando no hay flag (caso normal: usuario sin migrar)', () => {
    expect(resolveDataVersion(null)).toBe("v1");
    expect(resolveDataVersion(undefined)).toBe("v1");
  });

  it('resuelve "v1" cuando el flag existe pero schemaVersion es 1', () => {
    const flag: CutoverFlag = { uid: "u1", schemaVersion: 1 };
    expect(resolveDataVersion(flag)).toBe("v1");
  });

  it('resuelve "v2" solo cuando schemaVersion es 2', () => {
    const flag: CutoverFlag = { uid: "u1", schemaVersion: 2, activatedAt: new Date() };
    expect(resolveDataVersion(flag)).toBe("v2");
  });
});
