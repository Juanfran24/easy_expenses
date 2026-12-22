import { isSafeAmountMinor } from "../../domain/money/amount";
import { getCurrencyExponent } from "../../domain/money/currency";

const movementPatterns = [
  ["incomingTransfer", /^recibiste\s+(?:una\s+)?transferencia\b/i],
  ["transfer", /^transferiste\b/i],
  ["payment", /^pagaste\b/i],
  ["withdrawal", /^retiraste\b/i],
] as const;

type PaymentMethod = "qr" | "bankButton" | "debitCard" | "creditCard";

type PurchaseAmount = {
  amountMinor?: number;
  amountIssue?: "fractionalCOP";
};

export type BankAlertDraft = {
  civilDate: string;
  civilTime?: string;
  merchant?: string;
  accountHint?: { suffix: string; role: "source" | "destination" };
} & PurchaseAmount;

export type BankAlertResult =
  | ({
      kind: "purchase";
      merchant?: string;
      paymentMethod?: PaymentMethod;
      maskedAccountSuffix?: string;
      civilDate?: string;
      civilTime?: string;
    } & PurchaseAmount)
  | {
      kind: "notPurchase";
      movement: (typeof movementPatterns)[number][0] | "rejected" | "reversed";
    }
  | { kind: "unrecognized" };

const purchaseStart = /^(?:compraste\b|compra aprobada\b)\s*:?\s*(?:por\s+)?/i;
// Push titles such as "Te enviaron plata por Bre-B" precede the real body.
const pushTitle = /^te enviaron plata por bre-?b\s+/i;
// Marketing wording: a promo that merely contains an amount is not a movement.
// Whole words only: open prefixes also matched merchants («PROMOTORA», «GANADERIA»).
const promotional = /\b(?:regalo|regalamos|descuentos?|promo(?:s|ci[óo]n(?:es)?|cional(?:es)?)?|aprovecha\w*|gana(?:s|n|r|ste|dor(?:a|es|as)?)?|has ganado|cashback|bonos?|ofertas?|premios?|sorteos?|cupon(?:es)?|cup[óo]n(?:es)?|beneficios?|obsequio|rebaja\w*)\b/i;
const flexibleMovementStart = /^(?:transferiste\b|pagaste\b|enviaste\b|te enviaron\b|recibiste\b(?:\s+(?:una\s+)?transferencia\b(?:\s+de\b)?)?)\s*:?\s*(?:por\s+)?/i;
// «Si usted no aprobó esta operación, llame» is a footer, not a rejection.
const notConditional = String.raw`(?<!(?<![\p{L}\d_])si\s+(?:(?:usted|t[úu]|ud\.?)\s+)?)`;
// Wordings shared by several banks. A bare «Pago por» may be a bill and a bare
// «Transferencia por» has no direction, so those need a verb or «exitoso» and the like.
const outcome = "(?:exitos|aprobad|realizad|recibid|enviad)[ao]s?";
const commonMovementStart = new RegExp(
  "^(?:(?:retiraste|pasaste)|(?:" +
  "(?:realizaste|hiciste)\\s+una?\\s+(?:compra|retiro|pago|transferencia|consignaci[óo]n)" +
  `|(?:compra|retiro)(?:\\s+${outcome})?` +
  `|(?:pago|transferencia|consignaci[óo]n)\\s+${outcome}` +
  ")\\s+(?:por|de))\\s+", "i");
// Only titles known to say nothing against the movement: any other wording may be
// an advert, a rejection or a request that no list of exclusions foresaw.
const movementNoun = "(?:movimiento|transacci[óo]n|operaci[óo]n|compra|retiro|pago|transferencia|consignaci[óo]n)(?:e?s)?";
const bankNames = "nequi|nu|bancolombia|davivienda|daviplata|dale!?|bbva|banco de bogot[áa]|lulo(?: bank)?|banco w";
const bankHeader = new RegExp(`^(${bankNames})\\s*:\\s*`, "i");
const neutralTitle = new RegExp(
  `^¡?(?:(?:nuev[ao]s?\\s+)?(?:(?:notificaci[óo]n(?:es)?|avisos?|alertas?)(?:\\s+de\\s+${movementNoun})?|${movementNoun})` +
  `(?:\\s+${outcome})?(?:\\s+(?:en|de|desde|con)\\s+tu\\s+(?:cuenta|tarjeta))?` +
  `|${bankNames})[!.:]?$`, "i");
// The common wordings also appear in codes, requests, adverts and movements that
// have not happened, so they are dropped at any of these signs.
const doubtful = new RegExp("(?<!\\p{L})(?:" + [
  "c[óo]digo(?!\\s+QR)", "claves?", "contraseñas?", "token", "OTP", "PIN",
  "solicit\\p{L}*", "confirm(?:a|ar|e)", "autori(?:za|zar|ce)", "aprueb[ae]", "aprobar", "responde", "verifica(?:r|ci[óo]n)?",
  "pendientes?", "en\\s+(?:proceso|revisi[óo]n|validaci[óo]n)", "programad[ao]s?", "agendad[ao]s?", "ser[áa]", "intento",
  "vence", "vencid[ao]", "vencimiento", "recuerda", "recordatorio", "antes\\s+del?", "hasta",
  `${notConditional}no\\s+aprob[óo]`, "no\\s+(?:se|la|lo|fue)\\s+aprob[óo]",
  "no\\s+(?:(?:se|la|lo|fue)\\s+)?(?:pud\\p{L}*|exitos[ao]|(?:realiz|proces|complet)(?:ad[ao]|[óo]))", "insuficientes?",
  "fall[óo]", "(?:bloquead|retenid|devuelt|suspendid|expirad)[ao]",
  "pr[ée]stamos?", "preaprobad[ao]", "cupo", "disponible", "l[íi]mite", "tope", "presupuesto",
  "recibe", "ll[ée]vate", "obt[ée]n", "acumula", "participa", "gratis", "sin\\s+intereses", "o\\s+m[áa]s", "m[íi]nim[ao]",
  // A second movement whose amount carries no currency sign.
  "(?:compra|retiro|pago|transferencia|consignaci[óo]n)\\s+(?:por|de)\\s+\\d",
].join("|") + ")(?!\\p{L})", "iu");
// Banks close real notices with this warning. Only its plain form at the very end
// is ignored, and never next to a bare number, which is most likely a code.
const passwordWarning = /[.!]\s*(?:nunca|no)\s+comparta(?:s\s+tus?|\s+sus?)\s+(?:claves?|contraseñas?)(?:\s+con\s+nadie)?[.!]?$/iu;
const bareCode = /(?<![\d*•xX/$]|\d[.,-])(?!(?<=\bde )20\d{2}\b)(?:\d{3}[ -]\d{3}|\d{4,8})(?![\d/])/;
const alertHeader = /^([\p{L}][\p{L}\d .-]{0,47}):\s*/u;
// `\b` only knows ASCII letters: it fails after «aprobó» and cuts «PARAÍSO» at «PARA».
// Where that changes a result, `(?![\p{L}\d_])` closes the word instead.
const rejected = new RegExp(String.raw`\b(?:rechazad[ao]s?|denegad[ao]s?|declinad[ao]s?|fallid[ao]s?|${notConditional}no\s+aprob[óo]|no\s+(?:se aprob[óo]|(?:fue\s+)?(?:aprobad[ao]s?|autorizad[ao]s?)))(?![\p{L}\d_])`, "iu");
const reversed = /\b(?:reversi[óo]n|reverso|reversad[ao]s?|anulad[ao]s?|cancelad[ao]s?|reembolso|reembolsad[ao]s?|devoluci[óo]n)\b/i;
const ambiguousMovement = /\b(?:compraste|compra aprobada|transferiste|recibiste|pagaste|retiraste|pendiente|en proceso)\b|\b(?:transferencia|retiro|pago)\s*(?::|(?:enviad[ao]|recibid[ao]|exitos[ao]|aprobad[ao]|realizad[ao])\b)/i;
const foreignCurrency = /[€£¥]|\b(?:USD|EUR|MXN|CLP|ARS|BRL|PEN|GBP|CAD|JPY|AUD|CHF|CNY|d[óo]lares|euros)(?![\p{L}\d_])|\b(?:US|MX|R)\s*\$/iu;
const amountStart = /^(COP\s*)?(\$\s*)?(\d+(?:(?:[.,/]+| (?!\d{2}\/\d{2}\/\d{4}\b))\d+)*)(?:\s*(COP)\b)?(?![\p{L}\d]|[.,/]+\d)/iu;
const formattedAmount = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{2}))?$/;
const draftAmountStart = /^(COP\s*)?(\$\s*)?(\d+(?:(?:[.,/]+| (?!\d{2}\/\d{2}\/\d{2,4}\b))\d+)*)(?:\s*(COP)\b)?(?![\p{L}\d]|[.,/]+\d)/iu;
const englishAmount = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{2}))?$/;
const otherAmount = /\$\s*\d|\bCOP\s*\d|\d\s*COP(?![\p{L}\d_])/iu;
const currencyLike = /^[a-z]{3}(?![\p{L}\d_])/iu;
const amountConnectors = new Set(["con", "del", "las", "los", "por", "sin", "una", "via"]);

const cardOrAccount = /(?:^|[,·]\s*|\b(?:con|desde|y)\s+)(?:tu\s+(?:cuenta|t\.?\s*(?:d[ée]b|cr[ée]d)\.?)|(?:tu\s+)?tarjeta(?:\s+de\s+(?:d[ée]bito|cr[ée]dito))?)\s*[*•xX]+\s*(\d{4})(?![\p{L}\d*•-]|\s+\d)/giu;
const ownAccount = /(?:^|\b(?:desde|con|en|a)\s+)tu\s+(?:cuenta|t\.?\s*(?:d[ée]b|cr[ée]d)\.?|tarjeta(?:\s+de\s+(?:d[ée]bito|cr[ée]dito))?)\s*[*•xX]+\s*(\d{4})(?![\p{L}\d*•-]|\s+\d)/giu;
const merchantStart = /^(?:en\s+|·\s*)/i;
const merchantEnd = /[,·]|\.\s|\s+(?:el\s+\d|(?:para|a nombre de|(?:con|desde)\s+tu)(?![\p{L}\d_])|(?:por|mediante)\s+(?:c[óo]digo QR|bot[óo]n Bancolombia))/iu;
const nonMerchant = /\b(?:cuenta|tarjeta|llave|destinatario|beneficiario|referencia|c[óo]digo|QR|bot[óo]n bancolombia)\b/i;
const merchantName = /^[\p{L}\d '&().-]+(?:\*\p{L}[\p{L}\d '&().-]*)?$/u;

const months = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const civilDates = /\b(?:(\d{2})\/(\d{2})\/(\d{4})|(\d{1,2}) de ([a-z]+) de (\d{4}))\b/gi;
const draftCivilDates = /\b(?:(\d{2})\/(\d{2})\/(\d{4}|\d{2})|(\d{1,2}) de ([a-z]+) de (\d{4}))\b/gi;
const monthPattern = "(?:ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|mayo?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)(?![\\p{L}\\d_])\\.?";
// Anything written like a date, in any order. Without a year it needs a leading
// «el», because merchants use such names too («EXITO 20 DE JULIO»).
const dateLike = new RegExp([
  "(?<!\\d|\\d[-/.])(?:\\d{4}([-/.])\\d{1,2}\\1\\d{1,2}|\\d{1,2}([-/.])\\d{1,2}\\2(?:\\d{4}|\\d{2}))(?![-/.]?\\d)",
  `\\b\\d{1,2}[ /-](?:de )?${monthPattern}[ /-](?:del? )?(?:\\d{4}|\\d{2})\\b`,
  `\\b${monthPattern} \\d{1,2},? (?:del? )?\\d{4}\\b`,
  `\\bel \\d{1,2}(?:[/-]\\d{1,2}\\b| (?:de )?${monthPattern})`,
].join("|"), "iu");

function readCopAmount(value: string): PurchaseAmount {
  const match = formattedAmount.exec(value);
  if (!match) return {};

  const [, integer, fraction = ""] = match;
  const exponent = getCurrencyExponent("COP");
  if (/[1-9]/.test(fraction.slice(exponent))) return { amountIssue: "fractionalCOP" };

  const amountMinor = Number(integer.replace(/\./g, "") + fraction.padEnd(exponent, "0").slice(0, exponent));
  return isSafeAmountMinor(amountMinor) ? { amountMinor } : {};
}

function readCivilDateTime(text: string, datePattern = civilDates): { civilDate?: string; civilTime?: string } {
  const dates = [...text.matchAll(datePattern)];
  if (dates.length !== 1) return {};

  const match = dates[0];
  const [date, numericDay, numericMonth, numericYear, writtenDay, monthName, writtenYear] = match;
  const day = Number(numericDay ?? writtenDay);
  const month = numericMonth ? Number(numericMonth) : months.indexOf(monthName.toLowerCase()) + 1;
  const year = numericYear?.length === 2 ? 2000 + Number(numericYear) : Number(numericYear ?? writtenYear);
  // La fecha civil de la alerta no depende de la zona horaria del teléfono.
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() + 1 !== month ||
      calendarDate.getUTCDate() !== day) return {};

  const civilDate = calendarDate.toISOString().slice(0, 10);
  const time = /^\s+a las (\d{1,2}):(\d{2})(?![\d:])(?:\s*([ap])\.?\s*m\b\.?)?/i
    .exec(text.slice(match.index + date.length));
  if (!time || Number(time[1]) > 23 || Number(time[2]) > 59) return { civilDate };

  const [, hourText, minutes, meridiem] = time;
  let hour = Number(hourText);
  if (meridiem) {
    if (hour < 1 || hour > 12) return { civilDate };
    hour = hour % 12 + (meridiem.toLowerCase() === "p" ? 12 : 0);
  }
  return { civilDate, civilTime: `${String(hour).padStart(2, "0")}:${minutes}` };
}

function readMerchant(details: string): string | undefined {
  const start = merchantStart.exec(details);
  if (!start) return undefined;

  const [name] = details.slice(start[0].length).split(merchantEnd, 1);
  const merchant = name.replace(/\.$/, "").trim();
  // Dejar el campo vacío es preferible a copiar referencias o destinatarios.
  if (merchant.length > 80 || nonMerchant.test(merchant) || /\d(?:[ .-]*\d){3}/.test(merchant) ||
      !merchantName.test(merchant) || !/\p{L}/u.test(merchant)) return undefined;
  return merchant;
}

function readPaymentMethod(details: string, account?: RegExpMatchArray): PaymentMethod | undefined {
  if (/\b(?:por|mediante|con)\s+c[óo]digo QR\b/i.test(details)) return "qr";
  if (/\b(?:por|mediante|con)\s+bot[óo]n Bancolombia\b/i.test(details)) return "bankButton";
  if (account && /\b(?:d[ée]b(?:ito)?)\b/i.test(account[0])) return "debitCard";
  if (account && /\b(?:cr[ée]d(?:ito)?)\b/i.test(account[0])) return "creditCard";
  return undefined;
}

export function parseBankAlert(text: string): BankAlertResult {
  // Es una sola alerta, no un hilo, extracto ni adjunto.
  if (!text.trim() || text.length > 2_000) return { kind: "unrecognized" };
  const alert = text.normalize("NFC").replace(/\s+/g, " ").trim();
  if (purchaseStart.test(alert)) return parsePurchase(alert, false);
  const header = alertHeader.exec(alert);
  const body = header ? alert.slice(header[0].length) : alert;
  if (purchaseStart.test(body)) {
    return parsePurchase(body, header?.[1].trim().toLowerCase() === "bancolombia");
  }
  if (/^(?:reversi[óo]n|reverso)\s+de\s+compra\b/i.test(body)) {
    return { kind: "notPurchase", movement: "reversed" };
  }
  if (/^compra\b/i.test(body) && rejected.test(body)) {
    return { kind: "notPurchase", movement: "rejected" };
  }
  const movement = movementPatterns.find(([, pattern]) => pattern.test(body))?.[0];
  return movement ? { kind: "notPurchase", movement } : { kind: "unrecognized" };
}

function parsePurchase(body: string, isBancolombia: boolean): BankAlertResult {
  if (rejected.test(body)) return { kind: "notPurchase", movement: "rejected" };
  if (reversed.test(body)) return { kind: "notPurchase", movement: "reversed" };

  const detailsStart = body.replace(purchaseStart, "");
  if (ambiguousMovement.test(detailsStart) || foreignCurrency.test(detailsStart)) return { kind: "unrecognized" };

  const amount = amountStart.exec(detailsStart);
  if (!amount || !(amount[1] || amount[4] || (isBancolombia && amount[2]))) {
    return { kind: "unrecognized" };
  }
  const details = detailsStart.slice(amount[0].length).trim();
  // Una sigla de tres letras justo después del importe puede cambiar su moneda.
  const currencyLikeSuffix = currencyLike.exec(details)?.[0].toLowerCase();
  if (currencyLikeSuffix && !amountConnectors.has(currencyLikeSuffix)) return { kind: "unrecognized" };
  if (otherAmount.test(details)) return { kind: "unrecognized" };

  const accounts = [...details.matchAll(cardOrAccount)];
  const account = accounts.length === 1 ? accounts[0] : undefined;
  const merchantText = account?.index === 0 ? details.slice(account[0].length).trim() : details;
  const merchant = readMerchant(merchantText);
  const paymentMethod = readPaymentMethod(details, account);
  return {
    kind: "purchase",
    ...readCopAmount(amount[3]),
    ...readCivilDateTime(details),
    ...(merchant && { merchant }),
    ...(paymentMethod && { paymentMethod }),
    ...(account && { maskedAccountSuffix: account[1] }),
  };
}

function readDraftAmount(value: string): PurchaseAmount {
  if (formattedAmount.test(value)) return readCopAmount(value);
  const match = englishAmount.exec(value);
  if (!match) return {};
  const [, integer, fraction] = match;
  const normalized = integer.replace(/,/g, "") + (fraction ? `,${fraction}` : "");
  return readCopAmount(normalized);
}

/** Drops a neutral first line only when a movement starts right after it. */
function withoutNeutralTitle(text: string): string {
  const [, title, body] = /^([^\n]*)\n([^]*)$/.exec(text.trim()) ?? [];
  if (!body || !neutralTitle.test(title.replace(/\s+/g, " ").trim())) return text;
  const start = body.replace(/\s+/g, " ").trim();
  return [purchaseStart, commonMovementStart, flexibleMovementStart].some((pattern) => pattern.test(start)) ? start : text;
}

export function readBankAlertDraft(
  text: string,
  receivedAt?: { civilDate: string; civilTime: string },
): BankAlertDraft | null {
  if (!text.trim() || text.length > 2_000) return null;
  const alert = withoutNeutralTitle(text.normalize("NFC")).replace(/\s+/g, " ").trim().replace(pushTitle, "");
  const hasDirectMovement = [purchaseStart, commonMovementStart, flexibleMovementStart].some((pattern) => pattern.test(alert));
  const knownHeader = hasDirectMovement ? null : bankHeader.exec(alert);
  const header = hasDirectMovement ? null : knownHeader ?? alertHeader.exec(alert);
  const body = header ? alert.slice(header[0].length) : alert;
  const knownMovement = purchaseStart.exec(body) ?? flexibleMovementStart.exec(body);
  const movement = knownMovement ?? commonMovementStart.exec(body);
  // The header is checked too: «Compra rechazada: Compra por…» is not a movement.
  if (!movement || rejected.test(alert) || reversed.test(alert) || foreignCurrency.test(alert)) return null;

  const tail = body.slice(movement[0].length);
  if (ambiguousMovement.test(tail)) return null;
  const amount = draftAmountStart.exec(tail);
  if (!amount || !(amount[1] || amount[4] || (amount[2] && (!header || knownHeader)))) return null;

  let details = tail.slice(amount[0].length).trim();
  if (!knownMovement) {
    const withoutWarning = details.replace(passwordWarning, "");
    if (!bareCode.test(withoutWarning)) details = withoutWarning;
    if (doubtful.test(details) || (header && doubtful.test(header[1]))) return null;
  }
  const currencyLikeSuffix = currencyLike.exec(details)?.[0].toLowerCase();
  if (currencyLikeSuffix && !amountConnectors.has(currencyLikeSuffix)) return null;
  if (otherAmount.test(details)) return null;

  const parsedAmount = readDraftAmount(amount[3]);
  const textDate = readCivilDateTime(details, draftCivilDates);
  // A date present but invalid, ambiguous or in an unsupported format must never
  // fall back to the reception date.
  if (!textDate.civilDate && (dateLike.test(details) || new RegExp(draftCivilDates.source, "i").test(details))) return null;
  // The date in the text wins; the reception time is only a fallback for dateless pushes.
  const { civilDate, civilTime } = textDate.civilDate ? textDate : (receivedAt ?? {});
  if ((!parsedAmount.amountMinor && !parsedAmount.amountIssue) || !civilDate) return null;

  const accounts = [...details.matchAll(ownAccount)];
  const account = accounts.length === 1 ? accounts[0] : undefined;
  const receiving = /\brecib(?:iste|id[ao])\b/i.test(movement[0]);
  const role = receiving ? "destination" : "source";
  const compatibleAccount = receiving
    ? /^(?:en|a)\s+tu\b/i
    : /^(?:desde|con)\s+tu\b/i;
  const accountHint = account && compatibleAccount.test(account[0])
    ? { suffix: account[1], role } as const
    : undefined;
  const merchantText = account?.index === 0 ? details.slice(account[0].length).trim() : details;
  // Only a purchase names a merchant: elsewhere the name may be a person's.
  const merchant = /\bcompra(?:ste)?\b/i.test(movement[0]) ? readMerchant(merchantText) : undefined;
  // A purchase that names your own card is a real one: its merchant may be called
  // «LA REBAJA». The rest of the text is still checked.
  if (promotional.test(merchant && account ? alert.replace(merchant, "") : alert)) return null;

  return {
    civilDate,
    ...parsedAmount,
    ...(civilTime && { civilTime }),
    ...(merchant && { merchant }),
    ...(accountHint && { accountHint }),
  };
}
