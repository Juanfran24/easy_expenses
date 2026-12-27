import { connectFunctionsEmulator, getFunctions, type Functions } from "firebase/functions";
import { collection, doc, getFirestore } from "firebase/firestore";
import { FIREBASE_EMULATOR_HOST, USE_FIREBASE_EMULATOR } from "../../config/config";

let functions: Functions | undefined;

export function newHouseholdRequestId() {
  return doc(collection(getFirestore(), "spaces")).id;
}

export function getHouseholdFunctions() {
  if (!functions) {
    functions = getFunctions();
    if (USE_FIREBASE_EMULATOR) connectFunctionsEmulator(functions, FIREBASE_EMULATOR_HOST, 5001);
  }
  return functions;
}
