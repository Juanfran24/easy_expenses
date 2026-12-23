import { requireOptionalNativeModule } from "expo";

type SaveFileNativeModule = {
  createDocument(name: string, mimeType: string): Promise<string | null>;
};

// Null on iOS, web and Jest.
const native = requireOptionalNativeModule<SaveFileNativeModule>("SaveFile");

export const canCreateDocument = native !== null;

/** Address of the new empty document the person placed, or null if they cancelled. */
export const createDocument = async (name: string, mimeType: string): Promise<string | null> =>
  native ? native.createDocument(name, mimeType) : null;
