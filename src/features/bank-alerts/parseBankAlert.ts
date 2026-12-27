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
const flexibleMovementStart = /^(?:transferiste\b|pagaste\b|enviaste\b|te enviaron\b|recibiste\b(?:\s+(?:una\s+)?transferencia\b(?:\s+de\b)?)?)\s*:?\s*(?:por\s+)?/i;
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
// Advert and credit words. A merchant may be called that («DROGAS LA REBAJA»).
const advert = "(?:(?:" + [
  // Stems, so that plurals, tenses and clitics do not escape.
  "pr[ée]st(?:am|ar|ad)", "pre-?aprob", "presupuest", "cuotas?", "aprov[ée]ch", "rebaja", "ll[ée]vat", "obt[ée]n",
  "acumul", "particip", "gratis", "gratuit", "disfrut", "ahorra(?:s|r)?(?!\\p{L})", "exclusiv", "oportunidad", "inscr[íi]b", "descubr",
  // A balance may be mentioned, but not offered.
  "(?<!consulta\\s+tu\\s+saldo\\s+)(?<![.!\\n]\\s*ya\\s+est[áa]n?\\s+(?=disponibles?\\s+en\\s+tu\\s))disponib",
].join("|") + ")\\p{L}*|(?:" + [
  // Whole words: as stems they would also match merchants («PROMOTORA», «GANADERIA»).
  "cupos?", "l[íi]mite", "tope", "m[íi]nim[ao]s?", "inter[ée]s(?:es)?", "(?:de|o|y)\\s+m[áa]s", "(?:al|por|cada|este)\\s+(?:mes|año|d[íi]a|semana|persona)",
  "regalo", "regalamos", "descuentos?", "dcto", "dto", "promo(?:s|ci[óo]n(?:es)?|cional(?:es)?)?", "gana(?:s|n|r|ste|dor(?:a|es|as)?)?",
  "has\\s+ganado", "cashback", "bonos?", "ofertas?", "premios?", "sorteos?", "cup[óo]n(?:es)?", "beneficios?", "obsequio",
  "recib(?:e|es|ir|imos)", "sum(?:a|as|e)", "paga", "puntos", "millas", "aplican?", "t[ée]rminos", "condiciones", "s[óo]lo\\s+(?:por\\s+)?hoy",
].join("|") + "))";
const advertising = new RegExp(`(?<!\\p{L})${advert}(?!\\p{L})`, "iu");
// Signs that nothing moved: never excused, not even inside a merchant. One set for
// every wording; a false draft is worse than a missed one.
const notMoved = new RegExp("(?<!\\p{L})(?:(?:" + [
  // Rejected, failed or reversed.
  "rech[áa][zc]", "den(?:eg|ieg)", "declin", "negad", "fallid", "insuficien", "suficien", "bloque(?:ad|am|[óo]|ar)", "suspen", "reten(?:id|ci)",
  "expir", "caduc", "rever[st]", "an[úu]l", "cancel", "reembols", "dev(?:ol|uel)v", "devuelt", "devoluci", "desaprob", "contracargo",
  "intent(?:o|a|ó)", "sospech", "fraud", "reintegr", "inconvenien", "incomplet", "interrump", "abort", "regres", "duplic",
  // Requested, or a code to complete it.
  "solicit", "conf[íi]rm(?!ad)", "autor[íi][zc](?!ad)", "apru[ée]b", "aproba(?:r|ci)", "ac[ée]pt(?!ad)", "respond", "verif[íi](?!cad)",
  "v[áa]l[íi]d(?!ad)", "contraseñ", "secret", "requier", "necesit", "permit",
  // Still to come.
  "pendient", "program", "agend", "venc(?!edor)", "recu[ée]rd", "recordator", "esper(?!anz)", "cobr(?:ar|o)",
].join("|") + ")\\p{L}*|(?:" + [
  // Whatever the text denies or lacks. The known footers are removed first.
  "no", "nunca", "sin(?!\\s+contacto)", "neg[óo]", "negamos", "fall[óoa]", "error(?:es)?", "problemas?", "faltan?", "quieren?",
  "c[óo]digo(?!\\s+QR)", "c[óo]d", "claves?", "token", "OTP", "PIN", "NIP", "CVV", "CVC",
  "en\\s+(?:proceso|revisi[óo]n|curso|estudio|adelante)", "antes\\s+del?", "hasta", "mañana", "pronto", "va[ns]?\\s+a", "list[ao]s?\\s+para",
  // Future tense; «CHIQUINQUIRÁ» and the like are towns.
  "\\p{L}+(?:ar|er|(?<!qu)ir)(?:á[ns]?|emos)",
  // «TIENDA QA y gana puntos» goes on after the merchant.
  "y\\s+" + advert,
].join("|") + "))(?!\\p{L})", "iu");
// A reference is a clause of its own: «Ingresa la referencia 123456» asks for a code.
const referenceLabel = "(?:ref(?:erencia)?|autorizaci[óo]n|comprobante|aprobaci[óo]n)(?!\\p{L})";
const labelInPlace = new RegExp(`\\s${referenceLabel}`, "iu");
const numberSign = "(?:n[úu]mero|n\\.?\\s?[º°o]\\.?|#)";
const reference = new RegExp(
  `(?<=(?:^|[.,;·\\n])\\s*)(?:${numberSign}\\s*(?:de\\s+)?)?${referenceLabel}\\.?\\s*:?\\s*${numberSign}?\\s*:?\\s*\\d{3,20}(?=\\s*(?:$|[;·\\n]|[.,](?!\\d)))`, "giu");
// A phone is known by its shape: toll-free 018000, landline 60 and mobile 3.
const gap = "[ ()-]{0,2}";
const phone = new RegExp(
  `(?<![\\d*•$]|\\d[ .,-])(?:\\+57${gap})?\\(?(?:0${gap}1${gap}8${gap}0${gap}0${gap}0(?:${gap}\\d){5,6}|6${gap}0(?:${gap}\\d){8}|3(?:${gap}\\d){9})(?!${gap}\\d|[.,]\\d)`, "g");
// Fixed closings of real notices. After the opening phrase only a sentence to call or
// write to the bank fits, not a reply or a code. One more short sentence may follow:
// it stays in the text, so everything else is still checked in it.
const unknownMovement = "reconoces\\s+est[ae]\\s+(?:compra|movimiento|transacci[óo]n|operaci[óo]n)";
const closingFooters = [
  /(?<=[.!\n]\s*)no\s+respondas?\s+(?:a\s+)?este\s+(?:mensaje|correo|sms)(?!\p{L})/giu,
  // A whole sentence, wherever it is: with anything else in it, it may carry the code.
  /(?<=[.!\n]\s*)(?:nunca|no)\s+comparta(?:s\s+tus?|\s+sus?)\s+(?:claves?|contraseñas?)(?:\s+con\s+nadie)?(?=\s*(?:[.!\n]|$))/giu,
  new RegExp(
    `(?:¿\\s*(?:no\\s+(?:fuiste\\s+t[úu]|l[ao]\\s+reconoces|${unknownMovement})|(?:tienes\\s+)?dudas)\\s*\\?` +
    `|(?<=[.!\\n]\\s*)si\\s+no\\s+(?:fuiste\\s+t[úu]|${unknownMovement})(?!\\p{L}))[,\\s]*` +
    "(?:(?![^.!?¿\\n]*(?<!\\p{L})(?:c[óo]d|clave|contraseñ|token|OTP|PIN|NIP|CVV|conf[íi]rm|autor|apr[ou]|ac[ée]pt|respond|escrib[ea]\\s+(?:s[íi]|no)(?!\\p{L})))" +
    "(?:ll[áa]m[ae]|escr[íi]b[ea]|cont[áa]ct[ae]|comun[íi](?:cate|quese))(?:nos)?(?!\\p{L})" +
    "[^\\d.!?¿\\n]*)?(?=[.!\\s]*$|\\s*[.!]\\s*[^\\d.!?¿\\n]{1,60}[.!]?\\s*$)", "iu"),
];
// Other ways to say «if it was not you»; their numbers are still checked.
const conditionalFooter = /(?<=[.!\n]\s*)si\s+(?:(?:usted|t[úu]|ud\.?)\s+)?no\s+(?:l[ao]\s+)?(?:fuiste|fue\s+usted|hiciste|hizo|realizaste|realiz[óo]|reconoces?|aprobaste|aprob[óo]|autorizaste|autoriz[óo])(?!\p{L})[^.!\n]*/giu;
// What became of the movement: a footer that tells it is not just a footer.
const settledOutcome = /(?<!\p{L})(?:(?:rechaz|deneg|neg|declin|anul|cancel|revers|bloque|reembols|reintegr|desaprob)(?:ad[ao]|[óo](?!\p{L})|amos|aron)|(?:revert|suspend|reten|fall)id[ao]|devuelt[ao])/iu;
const withoutFooter = (text: string, footer: RegExp) =>
  text.replace(footer, (found) => settledOutcome.test(found) ? found : "");
const ownProduct = "(?:cuenta|tarjeta|producto|visa|master(?:card)?|t\\.?\\s*(?:d[ée]b|cr[ée]d)\\.?)";
const ownCard = new RegExp(
  `(?<!\\p{L})(${ownProduct})(?:\\s+(?!termina)\\p{L}+){0,3}\\s*` +
  "(?:[*•xX]+\\s*|(?:termina(?:d[ao])?\\s+en|terminaci[óo]n)\\s+[*•xX]*|\\([*•xX]*(?=\\d{4}\\)))(\\d{4})(?![\\p{L}\\d])\\)?", "giu");
// Shop numbers count only in the clause of the movement itself: right after the amount,
// your card or the date, and on the same line.
const ownClause = "(?<=^\\s?(?:(?:(?:con|desde) tu [^\\n,]{1,40}?[*•xX]+ ?\\d{4}|el \\d{2}/\\d{2}/(?:\\d{4}|\\d{2})),? )?)";
const nameWord = "[\\p{Lu}\\d](?:[\\p{L}\\d'&*()-]|\\.(?=\\p{L}))*";
// Numbers that say what they are: a time, an account or a transfer key.
const explainedNumbers = [
  /(?<![\d:])(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?![\d:])/g,
  // Whatever stands between «en» or «a» and your own card is a name, even «OXXO 1234».
  // It goes before the card, which it needs to find.
  new RegExp(`${ownClause}(?:en|a) ${nameWord}(?: (?:${nameWord}|del?|el|l[ao]s?|y)){0,9}(?=\\s+(?:con|desde)\\s+tu\\s+(?:cuenta|tarjeta|producto|Visa|VISA|Master|T[.\\s]))`, "gu"),
  ownCard,
  /(?<!\p{L})(?:a|desde|de)\s+(?:la|tu)\s+llave\s+[@\p{L}\d](?:[\p{L}\d@_+-]|\.(?=[\p{L}\d]))*/giu,
  // Someone else's account comes in any length.
  /(?<!\p{L})a\s+la\s+cuenta\s+[*•xX]*\d{4,20}(?!\d|[.,]\d)/giu,
];
// The number of a shop, «OXXO 1234», when it closes the clause of the merchant.
const shopNumber = new RegExp(
  `${ownClause}en (?=\\p{Lu})${nameWord}(?: (?:(?=\\p{Lu})${nameWord}|del?|el|l[ao]s?|y)){0,9} \\d{1,4}` +
  "(?=\\s*(?:$|[,\\n]|\\.(?!\\d))|\\s+(?:el\\s+)?\\d{1,2}(?:/|\\s+de\\s))", "u");
// After the amount, any other word may change it («millones», «pesos mexicanos»)
// or say more than a movement («negada», «y gana»). The same holds for a
// lowercase word after a merchant in capitals.
const connectors = new Set([
  "a", "al", "con", "de", "del", "desde", "el", "en", "hacia", "hoy", "la", "las", "le", "los", "mediante", "para", "por", "según", "una", "via", "vía",
  "exitosa", "exitoso", "exitosamente",
]);
const wordAfterCapitals = /^(?=\P{Ll}*\p{Lu})\P{Ll}*\s(\p{Ll}+)/u;
const placeEnd = /\n|\s+sin\s+contacto(?!\p{L})|\sa\s+(?=\p{L})|\s+(?:fue\s+|ha\s+sido\s+)?(?:exitos|aprobad|realizad|autorizad|confirmad)[ao](?!\p{L})/u;
const alertHeader = /^([\p{L}][\p{L}\d .-]{0,47}):\s*/u;
// «Si usted no aprobó esta operación, llame» is a footer, not a rejection.
const notConditional = String.raw`(?<!(?<![\p{L}\d_])si\s+(?:(?:usted|t[úu]|ud\.?)\s+)?)`;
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

const startsMovement = (text: string) =>
  [purchaseStart, commonMovementStart, flexibleMovementStart].some((pattern) => pattern.test(text));

/** Drops a neutral first line only when a movement starts right after it. */
function withoutNeutralTitle(text: string): string {
  const [title, ...rest] = text.split("\n");
  const body = rest.join("\n");
  return neutralTitle.test(title) && startsMovement(body.replace(bankHeader, "")) ? body : text;
}

/** A code, a second amount, a percentage or instalments: a number nothing explains. */
function hasUnexplainedNumber(details: string, isPurchase: boolean, place?: string): boolean {
  // Merchant names carry short numbers («CALLE 80»), not amounts, codes or «3 cuotas».
  const isName = place && /^[\d\s]*\p{Lu}/u.test(place) && !/\d(?:\p{L}+|[.,])\d/u.test(place);
  // Before the dates, which may close the clause.
  const dates = new RegExp(draftCivilDates.source.replace(/ /g, "\\s"), "gi");
  const known = [...(isPurchase ? [shopNumber] : []), dates, ...explainedNumbers];
  // Every way to write your card becomes the one the clause of the shop looks for.
  const text = (isName ? details.replace(place, " ") : details).replace(ownCard, (card, product, digits) =>
    card.includes("\n") ? card : `${product} *${digits}`);
  return /\d/.test(known.reduce((rest, pattern) => rest.replace(pattern, " "), text));
}

export function readBankAlertDraft(
  text: string,
  receivedAt?: { civilDate: string; civilTime: string },
): BankAlertDraft | null {
  if (!text.trim() || text.length > 2_000) return null;
  // Line breaks end a merchant or a footer; everywhere else they are just spaces.
  // One character replaces the other, so positions in `lines` and `alert` match.
  const spaced = text.normalize("NFC").trim().replace(/\s+/g, (space) => space.includes("\n") ? "\n" : " ");
  const lines = withoutNeutralTitle(spaced).replace(pushTitle, "");
  const alert = lines.replace(/\n/g, " ");
  const knownHeader = startsMovement(alert) ? null : bankHeader.exec(alert);
  const header = startsMovement(alert) ? null : knownHeader ?? alertHeader.exec(alert);
  const body = header ? alert.slice(header[0].length) : alert;
  const movement = purchaseStart.exec(body) ?? flexibleMovementStart.exec(body) ?? commonMovementStart.exec(body);
  if (!movement || foreignCurrency.test(alert)) return null;

  const tail = body.slice(movement[0].length);
  if (ambiguousMovement.test(tail)) return null;
  const amount = draftAmountStart.exec(tail);
  if (!amount || !(amount[1] || amount[4] || (amount[2] && (!header || knownHeader)))) return null;

  const afterAmount = tail.slice(amount[0].length).replace(/^ pesos(?: colombianos)?(?!\p{L})/iu, "");
  const linesAfterAmount = lines.slice(lines.length - afterAmount.length);
  const nextWord = /^ ?(\p{L}+)/u.exec(linesAfterAmount)?.[1].toLowerCase();
  if (nextWord && !connectors.has(nextWord)) return null;
  const details = afterAmount.trim();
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
  // Twice, because the closings come in any order.
  const stated = [...closingFooters, ...closingFooters]
    .reduce(withoutFooter, linesAfterAmount.replace(reference, "").replace(phone, ""));
  if (/[¿?]/.test(stated)) return null;

  const placeText = stated.trim().slice(account?.index === 0 ? account[0].length : 0).trim();
  const place = readMerchant(placeText.split(placeEnd, 1)[0]);
  const wordAfterPlace = place && wordAfterCapitals.exec(place)?.[1];
  if (wordAfterPlace && !connectors.has(wordAfterPlace)) return null;
  if (place && labelInPlace.test(place)) return null;
  const isPurchase = /\bcompra(?:ste)?\b/i.test(movement[0]);
  if (/\d/.test(header?.[1] ?? "") || hasUnexplainedNumber(stated, isPurchase, place)) return null;

  // Only a purchase names a merchant: elsewhere the name may be a person's.
  const merchant = isPurchase ? place : undefined;
  const claims = `${header?.[1] ?? ""} ${withoutFooter(stated, conditionalFooter)}`;
  if (notMoved.test(claims)) return null;
  // A purchase that names your own card is a real one: its merchant may be called
  // «LA REBAJA». The rest of the text is still checked.
  if (advertising.test(merchant && account ? claims.replace(merchant, "") : claims)) return null;

  return {
    civilDate,
    ...parsedAmount,
    ...(civilTime && { civilTime }),
    ...(merchant && { merchant }),
    ...(accountHint && { accountHint }),
  };
}
