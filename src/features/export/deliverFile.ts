import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { canCreateDocument, createDocument } from "../../../modules/save-file";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const folder = () => new Directory(Paths.cache, "exports");

/** Android can still be reading a shared file when the menu closes, so it goes on the next visit. */
export const clearSharedExports = () => {
  try { if (folder().exists) folder().delete(); } catch { /* The system also empties the cache. */ }
};

export const shareWorkbook = async (bytes: Uint8Array, fileName: string) => {
  clearSharedExports();
  folder().create({ intermediates: true, idempotent: true });
  const file = new File(folder(), fileName);
  file.write(bytes);
  await shareAsync(file.uri, { mimeType: XLSX, UTI: "org.openxmlformats.spreadsheetml.sheet", dialogTitle: "Compartir archivo de Excel" });
};

/** iOS already offers «Guardar en Archivos» in the share menu. */
export const canSaveToDevice = canCreateDocument;

/** False if the person cancelled. */
export const saveWorkbook = async (bytes: Uint8Array, fileName: string): Promise<boolean> => {
  const uri = await createDocument(fileName, XLSX);
  if (!uri) return false;
  const file = new File(uri);
  try {
    file.write(bytes);
  } catch (error) {
    // Android already created it: an empty file would look like a good export.
    try { file.delete(); } catch { /* Some providers do not allow it. */ }
    throw error;
  }
  return true;
};
