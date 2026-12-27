package expo.modules.bankalerts

/**
 * Closed list of the bank apps the person can choose from. The manifest must
 * declare the same packages in <queries>.
 */
internal val BANK_PACKAGES: Set<String> = setOf(
  "com.nequi.MobileApp",
  "com.nu.production",
  "co.com.bancolombia.personas.superapp",
  "com.davivienda.daviviendaapp",
  "com.davivienda.daviplataapp",
  "com.avalsolucionesdigitalessa.dale_app_embedded",
  "co.com.bbva.mb",
  "com.bancodebogota.bancamovil",
  "co.com.lulobank.production",
  "com.bancow.personasmovil.android"
)
