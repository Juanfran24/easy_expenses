import { File } from "expo-file-system";
import { createDocument } from "../../../modules/save-file";
import { saveWorkbook } from "./deliverFile";

const mockWrite = jest.fn();
const mockDelete = jest.fn();
jest.mock("expo-file-system", () => ({ Directory: jest.fn(), Paths: {}, File: jest.fn(() => ({ write: mockWrite, delete: mockDelete })) }));
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn() }));
jest.mock("../../../modules/save-file", () => ({ canCreateDocument: true, createDocument: jest.fn() }));

const bytes = new Uint8Array([1]);
beforeEach(() => jest.clearAllMocks());

it("escribe en el documento que eligió la persona", async () => {
  jest.mocked(createDocument).mockResolvedValue("content://doc/1");
  await expect(saveWorkbook(bytes, "a.xlsx")).resolves.toBe(true);
  expect(File).toHaveBeenCalledWith("content://doc/1");
  expect(mockWrite).toHaveBeenCalledWith(bytes);
  expect(mockDelete).not.toHaveBeenCalled();
});

it("si cancela, no escribe nada", async () => {
  jest.mocked(createDocument).mockResolvedValue(null);
  await expect(saveWorkbook(bytes, "a.xlsx")).resolves.toBe(false);
  expect(mockWrite).not.toHaveBeenCalled();
});

it("si falla la escritura, no deja un archivo vacío", async () => {
  jest.mocked(createDocument).mockResolvedValue("content://doc/1");
  mockWrite.mockImplementationOnce(() => { throw new Error("full"); });
  await expect(saveWorkbook(bytes, "a.xlsx")).rejects.toThrow("full");
  expect(mockDelete).toHaveBeenCalled();
});
