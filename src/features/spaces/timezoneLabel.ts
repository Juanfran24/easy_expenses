const NAMES: Record<string, string> = {
  "America/Bogota": "Hora de Colombia",
  "America/Mexico_City": "Hora de Ciudad de México",
  "America/New_York": "Hora de Nueva York",
  "Europe/Madrid": "Hora de Madrid",
};

/** Any other zone keeps its code: it is what the person picked from the list. */
export const timezoneLabel = (timezone: string) => NAMES[timezone] ?? timezone;
