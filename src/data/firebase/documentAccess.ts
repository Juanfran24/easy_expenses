import {
  CollectionReference,
  doc,
  DocumentData,
  getDocsFromServer,
  Query,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import { ZodError } from "zod";

type Converter<T> = (snapshot: QueryDocumentSnapshot<DocumentData>) => T;

// Solo la ruta y los campos que fallan: los valores son datos financieros.
const describeProblem = (error: unknown): string =>
  error instanceof ZodError
    ? error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ")
    : error instanceof Error ? error.message : "motivo desconocido";

export const logSkippedDocument = (path: string, error: unknown): void =>
  console.error(`Documento omitido: ${path}. ${describeProblem(error)}`);

// Un documento ilegible no debe ocultar los demás, pero sí quedar localizable:
// si es una cuenta o un movimiento, el total mostrado no lo incluye.
export const convertDocuments = <T>(
  docs: QueryDocumentSnapshot<DocumentData>[],
  convert: Converter<T>
): T[] =>
  docs.flatMap((snapshot) => {
    try {
      return [convert(snapshot)];
    } catch (error) {
      logSkippedDocument(snapshot.ref.path, error);
      return [];
    }
  });

// `getDocs` sin conexión resuelve con lo que haya en memoria, casi siempre
// nada: la app diría «Aún no tienes cuentas». Del servidor, falla con `unavailable`.
export const listFromServer = async <T>(
  source: Query<DocumentData>,
  convert: Converter<T>
): Promise<T[]> => convertDocuments((await getDocsFromServer(source)).docs, convert);

// Un intento de crear desde un formulario: se crea vacío y lo rellena la primera
// escritura. Repetirla con el mismo intento apunta al mismo documento.
export interface WriteAttempt {
  id?: string;
  createdAt?: Date;
}

export const newDocument = (parent: CollectionReference<DocumentData>, attempt: WriteAttempt = {}) => {
  attempt.id ??= doc(parent).id;
  // Las reglas no dejan cambiar `createdAt`: si el primer envío llegó, otra fecha haría fallar el segundo.
  attempt.createdAt ??= new Date();
  return { ref: doc(parent, attempt.id), createdAt: attempt.createdAt };
};

const WRITE_LIMIT_MS = 15_000;

// La escritura sigue en cola y puede llegar después: no se sabe si se guardó.
export class UnconfirmedWriteError extends Error {
  constructor(
    readonly settled: Promise<void>,
    message = "No pudimos confirmar el cambio. Puede que se guarde solo cuando vuelva la conexión. Si lo intentas de nuevo desde aquí, no se duplicará."
  ) {
    super(message);
    this.name = "UnconfirmedWriteError";
  }
}

// Las escrituras de Firestore no terminan mientras no haya conexión.
export const confirmWrite = async <T>(write: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const settled = write.then(() => undefined, () => undefined);
      reject(new UnconfirmedWriteError(settled));
    }, WRITE_LIMIT_MS);
  });
  try {
    return await Promise.race([write, limit]);
  } finally {
    clearTimeout(timer);
  }
};

// Con estos códigos el servidor no explicó nada: pudo guardar el cambio y perderse la respuesta.
const UNANSWERED_CODES = ["functions/internal", "functions/unavailable", "functions/deadline-exceeded", "functions/unknown"];

// Como `confirmWrite`, para lo que guarda una función del servidor: eso no queda en cola en el teléfono.
export const confirmCommand = async <T>(command: Promise<T>): Promise<T> => {
  try {
    return await confirmWrite(command);
  } catch (error) {
    const unanswered = error instanceof Error && "code" in error && UNANSWERED_CODES.includes(String(error.code));
    if (!unanswered && !(error instanceof UnconfirmedWriteError)) throw error;
    throw new UnconfirmedWriteError(
      error instanceof UnconfirmedWriteError ? error.settled : Promise.resolve(),
      "No pudimos confirmar el cambio. Mira si quedó hecho cuando tengas conexión. Si lo intentas de nuevo desde aquí, no se duplicará."
    );
  }
};

// Para `onError` de una mutación: ejecuta `refresh` cuando el servidor responda por fin.
export const onLateWrite = (error: unknown, refresh: () => void): void => {
  if (error instanceof UnconfirmedWriteError) void error.settled.then(refresh);
};
