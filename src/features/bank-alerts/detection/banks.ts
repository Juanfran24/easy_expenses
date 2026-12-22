export type Bank = { packageName: string; name: string; trial: boolean };

/**
 * The banks the person can choose from, as shown. Must match BankCatalog.kt and
 * the manifest. `trial`: its notices have not been confirmed with real ones yet.
 */
export const BANKS: Bank[] = [
  { packageName: "com.nequi.MobileApp", name: "Nequi", trial: false },
  { packageName: "com.nu.production", name: "Nu", trial: false },
  { packageName: "co.com.bancolombia.personas.superapp", name: "Bancolombia", trial: true },
  { packageName: "com.davivienda.daviviendaapp", name: "Davivienda", trial: true },
  { packageName: "com.davivienda.daviplataapp", name: "DaviPlata", trial: true },
  { packageName: "com.avalsolucionesdigitalessa.dale_app_embedded", name: "dale!", trial: true },
  { packageName: "co.com.bbva.mb", name: "BBVA", trial: true },
  { packageName: "com.bancodebogota.bancamovil", name: "Banco de Bogotá", trial: true },
  { packageName: "co.com.lulobank.production", name: "Lulo bank", trial: true },
  { packageName: "com.bancow.personasmovil.android", name: "Banco W", trial: true },
];
