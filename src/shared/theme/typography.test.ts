import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { fonts, fontScale, typography } from "./typography";

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
const files = sources(join(__dirname, "../..")).map((path) => ({ path, text: readFileSync(path, "utf8") }));
const offenders = (find: (text: string) => boolean) => files.filter(({ text }) => find(text)).map(({ path }) => path);

describe("typography", () => {
  it.each(Object.entries(typography))("%s usa una familia propia, un tamaño de la escala y ningún fontWeight", (_name, style) => {
    expect(Object.values(fonts)).toContain(style.fontFamily);
    expect(fontScale).toContain(style.fontSize);
    // On Android a weight of 700 or more falls back to Roboto.
    expect(style).not.toHaveProperty("fontWeight");
  });

  it("ninguna pantalla usa fontWeight ni familias ajenas", () => {
    expect(offenders((text) => /fontWeight:/.test(text))).toEqual([]);
    expect(offenders((text) => [...text.matchAll(/fontFamily: ?"([^"]+)"/g)].some(([, family]) => !Object.values<string>(fonts).includes(family)))).toEqual([]);
  });

  it("ninguna pantalla usa un tamaño fuera de la escala", () => {
    expect(offenders((text) => [...text.matchAll(/fontSize: ?(\d+)/g)].some(([, size]) => !(fontScale as readonly number[]).includes(Number(size))))).toEqual([]);
  });
});
