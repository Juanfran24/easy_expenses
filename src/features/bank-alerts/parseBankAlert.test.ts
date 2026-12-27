import { parseBankAlert, readBankAlertDraft } from "./parseBankAlert";

describe("readBankAlertDraft", () => {
  it.each([
    ["Transferiste $4,000.00 desde tu cuenta *0123 a la cuenta *9898 el 03/12/26", {
      amountMinor: 4000, civilDate: "2026-12-03", accountHint: { suffix: "0123", role: "source" },
    }],
    ["Bancolombia: Recibiste una transferencia por $4.000,00 en tu cuenta *4567 el 03/12/2026", {
      amountMinor: 4000, civilDate: "2026-12-03", accountHint: { suffix: "4567", role: "destination" },
    }],
    ["Bancolombia: Compraste $48.900 en PASARELA*GIMNASIO24SIETE el 03/12/26 a las 13:12", {
      amountMinor: 48900, civilDate: "2026-12-03", civilTime: "13:12", merchant: "PASARELA*GIMNASIO24SIETE",
    }],
    ["Pagaste COP $4.000 el 03/12/26. Soporte: 601 555 0100", {
      amountMinor: 4000, civilDate: "2026-12-03",
    }],
    ["Pagaste COP $4.000,50 el 03/12/26", {
      amountIssue: "fractionalCOP", civilDate: "2026-12-03",
    }],
    ["Transferiste $4.000 a la cuenta *9898 el 03/12/26", {
      amountMinor: 4000, civilDate: "2026-12-03",
    }],
    ["Transferiste $4.000 desde tu cuenta *0123 a tu cuenta *9898 el 03/12/26", {
      amountMinor: 4000, civilDate: "2026-12-03",
    }],
  ])("extrae únicamente los datos editables de «%s»", (text, expected) => {
    expect(readBankAlertDraft(text)).toEqual(expected);
  });

  it.each([
    "Pagaste $4.000 y $5.000 el 03/12/26",
    "Pagaste $4.000; recibiste $5.000 el 03/12/26",
    "Pagaste $4.000 el 31/11/26",
    "Pagaste $4.000 el 03/12/26 y el 04/12/26",
    "Pagaste USD $4.000 el 03/12/26",
    "Pagaste $4.000 NZD el 03/12/26",
    "Pagaste $4.000 el 03/12/26, operación rechazada",
    "Pagaste $4.000 el 03/12/26, operación reversada",
    "Pagaste $48 900 el 03/12/26",
    "Pagaste $4.000,,00 el 03/12/26",
    "Pagaste $4.000",
    "Pagaste la factura 4000 el 03/12/26",
    "Banco Ficticio: Pagaste $4.000 el 03/12/26",
  ])("omite una alerta ambigua o no admitida: «%s»", (text) => {
    expect(readBankAlertDraft(text)).toBeNull();
  });
});

describe("parseBankAlert", () => {
  it.each(["48.900", "48.900,00"])("lee %s como pesos enteros", (amount) => {
    expect(parseBankAlert(
      `Bancolombia: COMPRASTE $${amount} en Mercado Palma con tu T.Deb**0123 el 04/12/2026 a las 13:12`,
    )).toEqual({
      kind: "purchase",
      amountMinor: 48_900,
      merchant: "Mercado Palma",
      paymentMethod: "debitCard",
      maskedAccountSuffix: "0123",
      civilDate: "2026-12-04",
      civilTime: "13:12",
    });
  });

  it("marca la fracción sin redondear ni prellenar el monto", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900,50 en Mercado Palma")).toEqual({
      kind: "purchase",
      amountIssue: "fractionalCOP",
      merchant: "Mercado Palma",
    });
  });

  it("extrae una compra explícita en COP sin conocer el banco ni asumir una cuenta", () => {
    expect(parseBankAlert("Banco Ficticio:\nCOMPRA APROBADA:\n$48.900 COP · Mercado Palma · 4 de diciembre de 2026."))
      .toEqual({ kind: "purchase", amountMinor: 48_900, merchant: "Mercado Palma", civilDate: "2026-12-04" });
  });

  it("lee el formato de compra aprobada sin encabezado, con tarjeta y fecha", () => {
    expect(parseBankAlert("Compra aprobada por COP $48.900 en Mercado Palma, tarjeta ****1234. 04/12/2026."))
      .toEqual({
        kind: "purchase", amountMinor: 48_900, merchant: "Mercado Palma",
        maskedAccountSuffix: "1234", civilDate: "2026-12-04",
      });
  });

  it.each([
    ["compra rechazada por COP $48.900", "rejected"],
    ["compraste COP $48.900, operación no aprobada", "rejected"],
    ["compraste $48.900, no fue aprobada", "rejected"],
    ["reversión de compra por COP $48.900", "reversed"],
    ["pagaste $48.900", "payment"],
    ["retiraste $48.900", "withdrawal"],
    ["transferiste $48.900 desde tu cuenta *9900 a la llave @d000", "transfer"],
    ["recibiste una transferencia por $48.900", "incomingTransfer"],
  ])("clasifica «%s» sin devolver un borrador", (text, movement) => {
    expect(parseBankAlert(`Bancolombia: ${text}`)).toEqual({ kind: "notPurchase", movement });
  });

  it.each([
    "Bancolombia: compraste $48.900 y compraste $20.000",
    "Bancolombia: compraste $48.900 y transferiste $20.000",
    "Bancolombia: compraste $48.900 en Mercado Palma.\nTransferencia enviada: 20.000 a Ana Ríos",
    "Bancolombia: compraste $48.900 en Mercado Palma el 04/12/2026 por $20.000",
    "Bancolombia: compraste USD $48.900",
    "Bancolombia: compraste $48.900 EUR",
    "Bancolombia: compraste $48.900 COP (USD 11,50)",
    "Bancolombia: compraste COP $48.900, operación pendiente",
    "Bancolombia: compraste $-48.900",
    "Bancolombia: compraste US$48.900",
    "Bancolombia: compraste $48.900 AUD",
    "Bancolombia: compraste $48.900 NZD en Mercado Palma",
    "Bancolombia: compraste $48.900 nzd en Mercado Palma",
    "Banco Ficticio: compraste $48.900",
    "Te damos un descuento en tu próxima compra por COP $48.900",
    "https://banco.example/alerta",
    "",
  ])("no sugiere una compra para «%s»", (text) => {
    expect(parseBankAlert(text)).toEqual({ kind: "unrecognized" });
  });

  it("omite fechas imposibles y horas fuera de rango", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 el 29/02/2026 a las 24:12"))
      .toEqual({ kind: "purchase", amountMinor: 48_900 });
  });

  it("conserva una fecha bisiesta válida y normaliza una hora de un dígito", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 el 29/02/2028 a las 9:05"))
      .toEqual({ kind: "purchase", amountMinor: 48_900, civilDate: "2028-02-29", civilTime: "09:05" });
  });

  it.each([["9:05 p. m.", "21:05"], ["12:05 a.m.", "00:05"]])(
    "interpreta la hora de 12 horas «%s»",
    (time, civilTime) => {
      expect(parseBankAlert(`Bancolombia: compraste $48.900 el 04/12/2026 a las ${time}`))
        .toEqual({ kind: "purchase", amountMinor: 48_900, civilDate: "2026-12-04", civilTime });
    },
  );

  it("omite un monto que supera el rango seguro", () => {
    expect(parseBankAlert("Bancolombia: compraste $9007199254740993 en Mercado Palma"))
      .toEqual({ kind: "purchase", merchant: "Mercado Palma" });
  });

  it.each(["48.90.000", "48 900", "48/900"])("no prellena un fragmento del monto «%s»", (amount) => {
    expect(parseBankAlert(`Bancolombia: compraste $${amount} en Mercado Palma`))
      .toEqual({ kind: "purchase", merchant: "Mercado Palma" });
  });

  it("extrae el comercio cuando el aviso menciona primero la tarjeta de origen", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 con tu T.Deb**0123 en Mercado Palma"))
      .toEqual({
        kind: "purchase", amountMinor: 48_900, paymentMethod: "debitCard",
        maskedAccountSuffix: "0123", merchant: "Mercado Palma",
      });
  });

  it("separa el canal QR, la cuenta de origen y el comercio ausente", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 por código QR desde tu cuenta *9900"))
      .toEqual({ kind: "purchase", amountMinor: 48_900, paymentMethod: "qr", maskedAccountSuffix: "9900" });
  });

  it("reconoce el botón del banco sin usarlo como comercio", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 por Botón Bancolombia con tu cuenta *9900"))
      .toEqual({ kind: "purchase", amountMinor: 48_900, paymentMethod: "bankButton", maskedAccountSuffix: "9900" });
  });

  it("separa el comercio del nombre de un destinatario", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 en Mercado Palma para Ana Ríos"))
      .toEqual({ kind: "purchase", amountMinor: 48_900, merchant: "Mercado Palma" });
  });

  it("conserva el descriptor del comercio con asterisco sin incorporar la cuenta ni el pie del SMS", () => {
    expect(parseBankAlert(
      "Bancolombia: Compraste $58.700,00 en PASARELA*GIMNASIO24SIETE con tu T.Deb *0123, el 05/08/2026 a las 08:31. Si tienes dudas, consulta nuestros canales de atención.",
    )).toEqual({
      kind: "purchase",
      amountMinor: 58_700,
      merchant: "PASARELA*GIMNASIO24SIETE",
      paymentMethod: "debitCard",
      maskedAccountSuffix: "0123",
      civilDate: "2026-08-05",
      civilTime: "08:31",
    });
  });

  it("omite una referencia cuando el texto incluye dos cuentas enmascaradas", () => {
    expect(parseBankAlert("Bancolombia: compraste $48.900 con tu cuenta *9900 y tu cuenta *1234"))
      .toEqual({ kind: "purchase", amountMinor: 48_900 });
  });

  it.each([
    "en la llave @d000",
    "en cuenta 12345678901234",
    "en Mercado Palma a la llave @d000",
    "en https://banco.example/cobros",
    "en TIENDA*0123",
    "en TIENDA*VENTAS 6010001234",
    "desde la cuenta de destino *9900",
    "para la tarjeta ****1234",
    "a la tarjeta ****1234",
  ])("no prellena identificadores ni destinos desde «%s»", (details) => {
    expect(parseBankAlert(`Bancolombia: compraste $48.900 ${details}`))
      .toEqual({ kind: "purchase", amountMinor: 48_900 });
  });
});

describe("readBankAlertDraft con avisos push y fecha de recepción", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };

  it("lee Nequi recepción Bre-B con la fecha de recepción", () => {
    const text = "Te enviaron plata por Bre-B\nTe enviaron $4.000. Entra a tu app y revisa tu saldo.";
    expect(readBankAlertDraft(text, receivedAt)).toEqual({
      amountMinor: 4000, civilDate: "2026-12-20", civilTime: "17:36",
    });
  });

  it("lee Nu envío Bre-B sin usar el destinatario enmascarado", () => {
    const text = "Enviaste $4.000,00\nLe enviaste a ANA*** RIO****** PAZ***** GIL****** en su cuenta de Nequi S.A. CF.";
    const draft = readBankAlertDraft(text, receivedAt);
    expect(draft).toEqual({ amountMinor: 4000, civilDate: "2026-12-20", civilTime: "17:36" });
    expect(draft).not.toHaveProperty("merchant");
    expect(draft).not.toHaveProperty("accountHint");
  });

  it("devuelve null sin fecha en el texto ni fecha de recepción", () => {
    expect(readBankAlertDraft("Enviaste $4.000,00\nLe enviaste a ANA*** RIO****** en su cuenta de Nequi S.A. CF."))
      .toBeNull();
  });

  it("prefiere la fecha del texto sobre la de recepción", () => {
    expect(readBankAlertDraft(
      "Bancolombia: Transferiste $50.000 desde tu cuenta *0123 a la cuenta *4567 el 03/12/2026 a las 13:12.",
      receivedAt,
    )).toMatchObject({ civilDate: "2026-12-03" });
  });

  it.each([
    "Bancolombia: Tu clave dinámica es 123456. No la compartas.",
    "Tu código es 123456",
    "Nu: Aprovecha $50.000 de descuento en tu primera compra",
    "Nequi: Tienes una solicitud de aprobación de pago por $20.000. Ábrela en tu app",
  ])("devuelve null para «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });
});

describe("readBankAlertDraft con receivedAt no sustituye fechas ambiguas ni avisos no transaccionales", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };

  it.each([
    "Pagaste $4.000 el 31/11/26",
    "Pagaste $4.000 el 03/12/26 y el 04/12/26",
  ])("devuelve null si el texto trae una fecha inválida o ambigua: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    "Recibiste $50.000 de regalo en tu próxima compra",
    "Te enviaron $50.000 de descuento",
    "Enviaste $4.000 y gana un cashback del 5%",
    "Pagaste $4.000, operación rechazada",
    "Pagaste $4.000, reversión de la operación",
    "Pagaste USD 40 en tienda",
    "Compraste $50.000 en Tienda QA y gana un bono",
    "Compraste $50.000 en Tienda QA, promoción válida hoy",
    "Compraste $50.000 en Tienda QA con tu T.Deb *0123, aprovecha tu descuento",
    "Recibiste $50.000, has ganado",
  ])("devuelve null para «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each(["PROMOTORA MEDICA", "LA GANADERIA"])("reconoce una compra real en «%s»", (merchant) => {
    const expected = { amountMinor: 48_900, civilDate: "2026-12-05", civilTime: "08:31", merchant };
    expect(readBankAlertDraft(`Bancolombia: Compraste $48.900 en ${merchant} el 05/12/2026 a las 08:31`)).toEqual(expected);
    expect(readBankAlertDraft(
      `Bancolombia: Compraste $48.900,00 en ${merchant} con tu T.Deb *0123, el 05/12/2026 a las 08:31.`,
    )).toEqual({ ...expected, accountHint: { suffix: "0123", role: "source" } });
  });

  it("no toma por publicidad el nombre del comercio cuando la alerta identifica tu tarjeta", () => {
    expect(readBankAlertDraft(
      "Bancolombia: Compraste $48.900 en DROGAS LA REBAJA con tu T.Deb *0123, el 05/12/2026 a las 08:31.",
    )).toMatchObject({ amountMinor: 48_900, merchant: "DROGAS LA REBAJA" });
  });

  it.each([
    "2026-12-05", "2026/12/05", "05-12-2026", "05.12.2026", "5/12/2026", "2026-12-05T10:15",
    "5 dic 2026", "5 de dic. de 2026", "05-dic-2026", "dic 5, 2026", "el 5 de diciembre", "el 05/12",
  ])("no usa la fecha de recepción si el texto trae la fecha no admitida «%s»", (date) => {
    expect(readBankAlertDraft(`Pagaste $4.000 a EPM ${date}`, receivedAt)).toBeNull();
  });

  it.each([
    "Pagaste $4.000 en EXITO 20 DE JULIO",
    "Pagaste $4.000. Soporte: 601 555 0100",
    "Pagaste $4.000. Soporte: 300-12-34-567",
    "Pagaste $4.000 a EPM a las 10:15",
  ])("usa la fecha de recepción si no hay una fecha en «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toMatchObject({ amountMinor: 4_000, civilDate: "2026-12-20" });
  });
});

describe("readBankAlertDraft con formas habituales de otros bancos", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };

  it.each([
    "Compra por $25.000 en TIENDA QA",
    "Realizaste una compra por $25.000 en TIENDA QA",
    "Hiciste una compra de $25.000 en TIENDA QA",
    "Compra aprobada por $25.000 en TIENDA QA",
    "Notificación\nCompra por $25.000 en TIENDA QA",
    "Compra aprobada\nCompra por $25.000 en TIENDA QA",
    "DaviPlata\nCompra por $25.000 en TIENDA QA",
    "Alerta de transacción\nCompraste $25.000 en TIENDA QA",
    "Compra por $25.000 en TIENDA QA. Si no realizaste esta compra, llámanos.",
  ])("lee la compra y su comercio en «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual({ ...movement, merchant: "TIENDA QA" });
  });

  it.each([
    "Retiraste $25.000",
    "Retiro por $25.000 en cajero",
    "Pago exitoso por $25.000",
    "Transferencia recibida por $25.000",
    "Transferencia enviada por $25.000",
    "Transferencia enviada por $25.000 a ANA",
    "Recibiste una transferencia de $25.000",
    "Pasaste $25.000 a ANA",
    "Consignación recibida por $25.000",
    "Movimiento en tu cuenta\nPagaste $25.000",
    "Compra por $25.000 por código QR",
    // The amount may follow the title directly: the title is then the movement.
    "Compra aprobada\n$25.000",
  ])("lee «%s» sin prellenar comercio ni cuenta", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(movement);
  });

  it("reconoce tu cuenta como destino de una transferencia recibida", () => {
    expect(readBankAlertDraft("Transferencia recibida por $25.000 en tu cuenta *0123", receivedAt))
      .toEqual({ ...movement, accountHint: { suffix: "0123", role: "destination" } });
  });

  it.each([
    "Compra rechazada\nCompra por $25.000 en TIENDA QA",
    "Oferta\nCompra por $25.000 en TIENDA QA",
    "Compra por $25.000 y gana un bono",
    "Compra desde $25.000 en TIENDA QA",
    "Compra por $25.000 en TIENDA QA pendiente",
    "Retiro por $25.000 rechazado",
    "Transferencia programada por $25.000",
    "Pago por $25.000 vence mañana",
    "Paga $25.000 antes del 5 de enero",
    "Solicitud de pago por $25.000",
    "Tu código para compra por $25.000 es 123456",
    "Compra por USD 25",
    "Compra por $25.000. Saldo $100.000",
    "Movimiento en tu cuenta por $25.000",
    "Te prestamos $25.000",
    "Realizaste una compra por $25.000\nCompra por $30.000",
  ])("devuelve null para «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    // The title or header signals something other than a movement.
    "Compra rechazada: Compra por COP $25.000 en TIENDA QA",
    "Oferta: Compra por COP $25.000 en TIENDA QA",
    "Solicitud de pago\nPagaste $25.000",
    "Tu código\nCompra por $25.000 en TIENDA QA",
    "Solo por hoy\nCompra por $25.000 en TIENDA QA",
    "Compra no exitosa\nCompra por $25.000 en TIENDA QA",
    // Codes, requests, adverts and movements that have not happened.
    "Compra por $25.000 en TIENDA QA. Clave 123456",
    "Compra por $25.000 en TIENDA QA, tu código es 123456",
    "Compra por $25.000 en TIENDA QA. Autoriza en tu app",
    "Compra por $25.000 en TIENDA QA y llévate otro",
    "Compra por $25.000 o más en TIENDA QA",
    "Compra por $25.000 en TIENDA QA antes del 5 de enero",
    "Compra por $25.000 en TIENDA QA no exitosa",
    "Compra por $25.000 en TIENDA QA falló",
    "Compra por $25.000 en TIENDA QA sin intereses",
    "Compra por $25.000 en TIENDA QA: el banco no la aprobó",
    "Transferencia enviada por $25.000, programada para mañana",
    "Pasaste $25.000 de tu presupuesto",
    "Compra por $25.000 en TIENDA QA. Compra por 30.000 en TIENDA QB",
    // Without «exitoso» or similar it may be a bill or an unknown direction.
    "Pago por $25.000",
    "Transferencia por $25.000",
  ])("ante la duda devuelve null para «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it("no cambia la lectura del texto pegado", () => {
    expect(parseBankAlert("Compra por COP $25.000 en TIENDA QA")).toEqual({ kind: "unrecognized" });
    expect(parseBankAlert("Retiraste $25.000")).toEqual({ kind: "notPurchase", movement: "withdrawal" });
  });
});

describe("rechazos con tilde, encabezado del banco y pie de seguridad", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };
  const purchase = { ...movement, merchant: "TIENDA QA" };

  it.each([
    "Pagaste $4.000, el banco no aprobó la operación",
    "Compraste $4.000 en TIENDA QA, no se aprobó",
  ])("no crea borrador de un rechazo: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    "Bancolombia: compraste $25.000, el banco no aprobó la operación",
    "Bancolombia: compraste $25.000 en TIENDA QA, no se aprobó.",
    "Compra por $25.000: el banco no aprobó la operación",
  ])("clasifica como rechazada «%s»", (text) => {
    expect(parseBankAlert(text)).toEqual({ kind: "notPurchase", movement: "rejected" });
  });

  it.each([
    ["DaviPlata: Compra por $25.000 en TIENDA QA", purchase],
    ["dale!: Compra por $25.000 en TIENDA QA", purchase],
    ["Banco de Bogotá: Pagaste $25.000", movement],
  ])("acepta «$» sin COP con el encabezado de un banco conocido: «%s»", (text, expected) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(expected);
    expect(parseBankAlert(text)).not.toHaveProperty("amountMinor");
  });

  it.each([
    "Oferta: Compra por $25.000",
    "Banco Ficticio: Compra por $25.000",
    "DaviPlata ofertas: Compra por $25.000",
  ])("sigue exigiendo COP con otro encabezado: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    ["Compra por $25.000 en TIENDA QA. Nunca compartas tu clave.", purchase],
    ["Compra por $25.000 en TIENDA QA. No compartas tus claves con nadie.", purchase],
    ["Compra por $25.000 en TIENDA QA el 05/12/2026. No compartas tu contraseña.", { ...purchase, civilDate: "2026-12-05", civilTime: undefined }],
    ["Retiraste $25.000. Nunca compartas tu clave", movement],
  ])("ignora el aviso final de no compartir claves en «%s»", (text, expected) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(expected);
  });

  it.each([
    "Compra por $25.000. Tu clave es 123456",
    "Compra por $25.000. No compartas este código 123456",
    "Compra por $25.000. Tu clave es 123456. No compartas tu clave.",
    // A bare number next to the warning is most likely the code itself.
    "Compra por $25.000 en TIENDA QA: 123456. No compartas tu clave.",
    "Compra por $25.000. 123 456. No compartas tu clave.",
    "Compra por $25.000 en TIENDA QA,123456. No compartas tu clave.",
    "Compra por $25.000. Token 123456. Nunca compartas tu clave.",
    "Compra por $25.000. No compartas tu clave 123456",
    "Compra por $25.000. No compartas tu clave ni tu PIN.",
    "Compra por $25.000. Contraseña 123456",
  ])("no toma por pie de seguridad un aviso con código: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });
});

describe("pie condicional y palabras con tilde", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };

  it.each([
    "Pagaste $25.000. Si usted no aprobó esta operación, llame",
    "Pagaste $25.000. Si Ud. no aprobó esta operación, llame",
    "Pagaste $25.000. Si no aprobó esta operación, llame",
    "Pagaste $25.000. Si tú no aprobaste esta operación, llama",
    "Retiraste $25.000. Si usted no aprobó esta operación, llame",
    "Pago exitoso por $25.000. Si no aprobó esta operación, llame",
  ])("no toma por rechazo el pie condicional de «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(movement);
  });

  it("lee la compra pegada aunque lleve el pie condicional", () => {
    expect(parseBankAlert("Bancolombia: compraste $25.000 en TIENDA QA. Si usted no aprobó esta operación, llame"))
      .toEqual({ kind: "purchase", amountMinor: 25_000, merchant: "TIENDA QA" });
  });

  it.each([
    "Pagaste $25.000, el banco no aprobó la operación",
    "Pagaste $25.000, el banco no aprobó la operación. Si usted no aprobó este pago, llame",
    "Pagaste $25.000. Si usted no aprobó este pago, llame. Operación rechazada",
    "Retiraste $25.000. Si no aprobó este retiro, llame. El banco no aprobó la operación",
    "Retiraste $25.000. Casi no aprobó la operación",
  ])("conserva el rechazo real de «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    "EL PARAÍSO", "PENÍNSULA", "EURÓPOLIS", "CALLE 80 COPÉRNICO",
  ])("no corta ni descarta el comercio «%s» por su tilde", (merchant) => {
    const text = `Bancolombia: Compraste $25.000 en ${merchant}`;
    expect(readBankAlertDraft(text, receivedAt)).toEqual({ ...movement, merchant });
    expect(parseBankAlert(text)).toEqual({ kind: "purchase", amountMinor: 25_000, merchant });
  });

  it("no confunde con una moneda o una fecha el comienzo de una palabra con tilde", () => {
    expect(readBankAlertDraft("Pagaste $25.000 según factura", receivedAt)).toEqual(movement);
    expect(parseBankAlert("Bancolombia: compraste $25.000 según factura")).toEqual({ kind: "purchase", amountMinor: 25_000 });
    expect(readBankAlertDraft("Pagaste $25.000 en EL 5 MARÍAS", receivedAt)).toEqual(movement);
  });

  it.each([
    "PEN 25", "25.000 PEN", "$25.000 PEN", "$25.000 (PEN 25)", "EUR 25", "25 USD", "$25.000 seg", "$25.000 y 30.000 COP",
  ])("sigue sin aceptar «%s»", (amount) => {
    expect(readBankAlertDraft(`Bancolombia: Compraste ${amount} en TIENDA QA`, receivedAt)).toBeNull();
    expect(parseBankAlert(`Bancolombia: Compraste ${amount} en TIENDA QA`)).toEqual({ kind: "unrecognized" });
  });
});

describe("readBankAlertDraft aplica las mismas exclusiones a todas las formas", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };
  const purchase = { ...movement, merchant: "TIENDA QA" };

  it.each([
    "Nequi\nPagaste $25.000. Código 123456",
    "Nequi\nPagaste $25.000. Token 123456",
    "Davivienda\nCompraste $25.000 en TIENDA QA. Clave 123456",
    "Compra aprobada\nCompraste $25.000 en TIENDA QA. OTP 123456",
    "Nequi: Pagaste $25.000. Tu clave es 123456",
    "Nequi\nPagaste $25.000. Autoriza en tu app",
    "Nequi\nPagaste $25.000, falló",
    "Davivienda: Pagaste $25.000. No se pudo completar",
    "Davivienda: Compraste $25.000 en TIENDA QA. Saldo insuficiente",
    "Nequi: Transferiste $25.000, programada para mañana",
    "Movimiento\nPagaste $25.000 antes del 5 de enero",
    "Nequi\nRecibiste $25.000 de tu cupo preaprobado",
    "Recibiste una transferencia de $25.000 programada",
    "Pagaste $25.000. OTP 123456",
    "Compraste $25.000 en TIENDA QA. Tu PIN es 1234",
    "Compra aprobada por $25.000 en TIENDA QA. Token 123456",
    "Pagaste $25.000. El banco no la aprobó",
    "Pagaste $25.000. No lo aprobó el banco",
    "Retiraste $25.000, el banco no autorizó la operación",
    "Pagaste $25.000, el banco reversó la operación",
    "Retiro de $25.000 sin tarjeta, usa 123456",
    "Pasaste $25.000 de más este mes",
    "Retiro de $25.000 sin costo este mes",
    "Retiro de $25.000 listo para cobrar",
    "Compra de $25.000 a 50.000 en TIENDA QA",
    "Compra por $25.000 en TIENDA QA. G-482913",
    "Pagaste $25.000. Escribe 7 3 9 1 para continuar",
    "Compra por $25.000 en Tienda Qa no pasó",
    "Transferencia enviada por $25.000. El destinatario la devolvió",
    "Pago exitoso por $25.000. Luego fue reintegrado",
    "Pagaste $25.000. ANA te pide confirmar",
    "Transferencia enviada por $25.000. Falta tu firma",
    "Recibiste $25.000 en puntos",
    "Pagaste $25.000. Comisión 1.200",
    "Transferiste $25.000 a ANA y 10.000 a LUZ",
    "Compraste $25.000 en TIENDA QA, IVA 19%",
    "Transferiste $25.000 a ANA. Llegará el martes",
    "Compra por $25.000 en 3 pagos",
  ])("devuelve null para «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    // Rejected, failed or reversed.
    " negada", " fue negada", " no ha sido aprobada", ". El banco no autorizó la compra", " rechazó el banco",
    ". La rechazamos por seguridad", " no se efectuó", " sin fondos", ". No tienes saldo suficiente",
    ". Error en la operación", ". Bloqueamos esta operación", " reversó", ". Reversamos el cobro",
    ". Te devolvimos el dinero", ". Anulamos esta compra", " anulación", " cancelación",
    // Requested, asked about or still to come.
    ". Apruébala en la app", ". Autorízala en la app", ". Confírmala en la app", ". Acéptala en la app",
    " esperando aprobación", ". En espera de tu aprobación", ". ¿Fuiste tú?", ". ¿La reconoces?", " se cobrará mañana",
    // A number nothing explains.
    ". 123456", ". Usa 123456", ". Ingresa 123456 para continuar", ". Cod 123456", ". NIP 1234", ". CVV 123",
    ". 123.456. No compartas tu clave", ". 12 34 56. No compartas tu clave", ". A1B2C3. No compartas tu clave",
    ". *123456. No compartas tu clave", " y 30.000 en TIENDA QB", ". Saldo 100.000",
    // Adverts.
    " y participas por un viaje", " y recibes 20% de vuelta", " con 20% de dcto", " y paga en 3 cuotas", " y suma puntos",
    " y acumulas puntos", " y te devolvemos el 10%", ". Aplican términos y condiciones", ". Solo hoy",
  ])("devuelve null si la compra sigue con «%s»", (ending) => {
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA${ending}`, receivedAt)).toBeNull();
    expect(readBankAlertDraft(`Compraste $25.000 en TIENDA QA${ending}`, receivedAt)).toBeNull();
  });

  it.each(["$25 millones", "$25 mill", "$25 M", "$25 mil", "$25.000 pesos mexicanos", "$25 dólar"])(
    "no recorta el importe «%s»",
    (amount) => {
      expect(readBankAlertDraft(`Compra por ${amount} en TIENDA QA`, receivedAt)).toBeNull();
      expect(readBankAlertDraft(`Compraste ${amount} en TIENDA QA`, receivedAt)).toBeNull();
    },
  );

  it.each([
    ["Nequi\nNequi: Pagaste $25.000", movement],
    ["Bancolombia\nBancolombia: Compraste $25.000 en TIENDA QA", purchase],
    ["Notificación\nDavivienda: Compra por $25.000 en TIENDA QA", purchase],
    ["Compra por $25.000 en TIENDA QA\nNunca compartas tu clave.", purchase],
    ["Compra por $25.000 en TIENDA QA exitosa", purchase],
    ["Compra por $25.000 en TIENDA QA fue exitosa", purchase],
    ["Compra por $25.000 en TIENDA QA a ANA", purchase],
    ["Compra por $25.000 en TIENDA QA\nSi no fuiste tú, llama", purchase],
    ["Compra por $25.000 pesos en TIENDA QA", purchase],
    ["Compra por $25.000 en TIENDA QA con tu tarjeta terminada en 1234", purchase],
    ["Pagaste $25.000. Si no fuiste tú, llama al 601 555 0100", movement],
    ["Pagaste $25.000. No respondas este mensaje. Dudas al 018000 555 010", movement],
    ["Compraste $25.000 en TIENDA QA sin contacto", purchase],
  ])("lee «%s»", (text, expected) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(expected);
  });
});

describe("referencias y pie de ayuda del banco", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };
  const purchase = { ...movement, merchant: "TIENDA QA" };

  it.each([
    "Referencia 123456", "Ref. 123456", "Ref: 123456", "Ref. n.º 123456", "Referencia No. 123456", "Referencia #123456",
    "Número de autorización 123456", "Autorización 123456", "Autorización: 123456", "Comprobante 0001",
    "No. de aprobación 123456", "N.º de comprobante: 0001",
  ])("admite el número con etiqueta «%s»", (reference) => {
    expect(readBankAlertDraft(`Pagaste $25.000. ${reference}`, receivedAt)).toEqual(movement);
    expect(readBankAlertDraft(`Compraste $25.000 en TIENDA QA. ${reference}.`, receivedAt)).toEqual(purchase);
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA\n${reference}`, receivedAt)).toEqual(purchase);
  });

  it.each([
    ". Referencia 123456. Saldo 100.000",
    ". Código de autorización 123456",
    ". Cód. de autorización: 123456",
    ". Código 123456",
    ". Clave 123456",
    ". Clave de referencia 123456",
    ". 123456",
    ". Referencia 123456, 7890",
    ". Referencia 100.000",
    ". Ingresa la referencia 123456 para continuar",
    ". Autorización 123456 para completar el pago",
    ". Autorización pendiente",
    " Ref 12",
  ])("no toma por referencia «%s»", (ending) => {
    expect(readBankAlertDraft(`Compraste $25.000 en TIENDA QA${ending}`, receivedAt)).toBeNull();
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA${ending}`, receivedAt)).toBeNull();
  });

  it.each([
    "¿No fuiste tú?",
    "¿No fuiste tú? Llama al 018000 912345",
    "¿No fuiste tú?\nLlámanos al (601) 555 0100.",
    "¿No la reconoces? Comunícate con nosotros.",
    "¿No lo reconoces? Escríbenos",
    "¿No reconoces esta compra? Llama al 018000 912345 para bloquear tu tarjeta.",
    "¿No reconoces este movimiento? Contáctanos",
    "¿Dudas? Llama al 601 555 0100",
    "¿Tienes dudas? Escríbenos",
    "Si no fuiste tú, llama al 018000 912345",
    "Si no reconoces esta transacción, comunícate con nosotros",
    "¿No fuiste tú? Llama al 018000 912345. Nunca compartas tu clave.",
    "Nunca compartas tu clave. ¿No fuiste tú? Llama al 018000 912345",
    "Referencia 123456. ¿No fuiste tú? Llama al 018000 912345",
  ])("ignora el pie de ayuda «%s»", (footer) => {
    expect(readBankAlertDraft(`Pagaste $25.000. ${footer}`, receivedAt)).toEqual(movement);
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA. ${footer}`, receivedAt)).toEqual(purchase);
  });

  it.each([
    "¿Fuiste tú?",
    "¿Fuiste tú? Llama al 018000 912345",
    "¿La reconoces?",
    "¿No fuiste tú? Ingresa el código 123456",
    "¿No fuiste tú? Responde NO",
    "¿No fuiste tú? Escribe NO al 3005550100",
    "¿No fuiste tú? Llama y dicta la clave",
    "¿No fuiste tú? Escríbenos el 123456",
    "¿No fuiste tú? Llama al 018000 912345. Usa 123456",
    "¿No fuiste tú? Llama al 018000 912345. Aprueba la compra",
    "Si no fuiste tú, usa 123456",
    "Compra rechazada. ¿No fuiste tú? Llama al 018000 912345",
    "Token 123456. ¿No fuiste tú? Llama al 018000 912345",
    "123456. ¿No fuiste tú? Llama al 018000 912345",
    "El banco no aprobó la operación. ¿Dudas? Escríbenos",
  ])("sigue en null con «%s»", (footer) => {
    expect(readBankAlertDraft(`Pagaste $25.000. ${footer}`, receivedAt)).toBeNull();
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA. ${footer}`, receivedAt)).toBeNull();
  });
});

describe("comercios, llaves y pies que esconden o explican algo", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };
  const purchase = { ...movement, merchant: "TIENDA QA" };

  it.each(["rechazada", "fue rechazada", "cancelada", "no autorizada", "negada", "sin fondos", "y gana puntos"])(
    "el nombre del comercio no disculpa «%s»",
    (ending) => {
      const upper = ending.toUpperCase();
      for (const text of [
        `Compra por $25.000 en Exito ${ending} con tu tarjeta *0123.`,
        `Compraste $25.000 con tu tarjeta *0123 en Exito ${ending}.`,
        `Compra por $25.000 en Exito ${ending} con tu tarjeta *0123, el 05/12/2026 a las 08:31.`,
        `Bancolombia: Compraste $25.000 en TIENDA QA ${upper} con tu T.Deb *0123`,
        `Bancolombia: Compraste $25.000 con tu T.Deb *0123 en TIENDA QA ${upper}`,
        `Bancolombia: Compraste $25.000 en Tienda Qa ${ending} con tu T.Deb *0123`,
      ]) expect([text, readBankAlertDraft(text, receivedAt)]).toEqual([text, null]);
    },
  );

  it.each([
    "Autorice en su app", "Autorícela", "Apruebe o rechace en la app", "Se deniega la operación", "Anúlala en la app", "Fue revertida",
    "Desaprobada", "Contracargo aplicado",
    "Si no fuiste tú, la compra fue rechazada", "Si no la reconoces, será reversada", "¿No fuiste tú? Llama, la compra fue rechazada",
    "Si no fuiste tú, el banco la rechazó", "Cupo disponible para ti", "123456",
  ])("devuelve null si después dice «%s»", (sentence) => {
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA. ${sentence}`, receivedAt)).toBeNull();
  });

  it.each([
    ["Bancolombia: Compraste $48.900,00 en OXXO 1234 con tu T.Deb *0123, el 05/12/2026 a las 08:31.",
      { amountMinor: 48_900, civilDate: "2026-12-05", civilTime: "08:31", accountHint: { suffix: "0123", role: "source" } }],
    ["Bancolombia: Compraste $48.900,00 en ARA 0456 con tu T.Deb *0123, el 05/12/2026 a las 08:31.",
      { amountMinor: 48_900, civilDate: "2026-12-05", civilTime: "08:31", accountHint: { suffix: "0123", role: "source" } }],
    ["Bancolombia: Pagaste $4.000 a TIENDA 80 desde tu cuenta *0123 el 03/12/2026 a las 13:12.",
      { amountMinor: 4_000, civilDate: "2026-12-03", civilTime: "13:12", accountHint: { suffix: "0123", role: "source" } }],
    ["Bancolombia: Transferiste $50.000 desde tu cuenta *0123 a la llave 52123456 el 03/12/2026 a las 13:12.",
      { amountMinor: 50_000, civilDate: "2026-12-03", civilTime: "13:12", accountHint: { suffix: "0123", role: "source" } }],
    ["Te enviaron plata por Bre-B\nTe enviaron $4.000 a tu llave 3001234567. Entra a tu app y revisa tu saldo.",
      { amountMinor: 4_000, ...receivedAt }],
  ])("explica los números por su posición en «%s»", (text, expected) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(expected);
  });

  it("explica el producto propio y la hora con segundos", () => {
    expect(readBankAlertDraft("Bancolombia: Pagaste $50.000 a EPM desde tu producto *0123 el 03/12/2026 13:12:05.", receivedAt))
      .toMatchObject({ amountMinor: 50_000, civilDate: "2026-12-03" });
  });

  it.each(["@ana01", "ana.01", "ana01@correo.example", "AB12CD"])("acepta la llave «%s» sin leerla como comercio", (key) => {
    expect(readBankAlertDraft(`Transferiste $25.000 a la llave ${key}`, receivedAt)).toEqual(movement);
    expect(readBankAlertDraft(`Recibiste $25.000 de la llave ${key}.`, receivedAt)).toEqual(movement);
    expect(readBankAlertDraft(`Compra por $25.000 en la llave ${key}`, receivedAt) ?? {}).not.toHaveProperty("merchant");
  });

  it.each([
    "Compra por $25.000 en TIENDA QA. Usa 123456 con tu tarjeta *0123",
    "Compra por $25.000 en TIENDA QA y 30.000 en TIENDA QB con tu tarjeta *0123",
    "Compra por $25.000 en 3 pagos con tu tarjeta *0123",
    "Tienes $25.000 disponibles",
    "Te enviaron $25.000. Tu saldo disponible es 100.000",
    "Te enviaron $25.000. Consulta tu saldo disponible: $100.000",
  ])("sigue en null: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each(["Ya está disponible en tu Nequi", "Consulta tu saldo disponible en la app"])("admite la frase de saldo «%s»", (sentence) => {
    expect(readBankAlertDraft(`Te enviaron $25.000. ${sentence}`, receivedAt)).toEqual(movement);
  });

  it.each(["tarjeta que termina en 1234", "tarjeta con terminación 1234", "tarjeta (1234)", "Visa *1234"])(
    "reconoce tu tarjeta escrita como «%s»",
    (card) => {
      expect(readBankAlertDraft(`Compraste $25.000 en TIENDA QA con tu ${card}`, receivedAt)).toMatchObject(purchase);
    },
  );
});

describe("número de la tienda sin tu tarjeta detrás", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };
  const dated = { amountMinor: 25_000, civilDate: "2026-12-05", civilTime: "08:31" };

  it.each([
    ["Compraste $25.000 con tu T.Deb *0123 en OXXO 1234, el 05/12/2026 a las 08:31.", { ...dated, accountHint: { suffix: "0123", role: "source" } }],
    ["Compraste $25.000 en OXXO 1234 el 05/12/2026 a las 08:31", dated],
    ["Compraste $25.000 en OXXO 1234 05/12/2026 a las 08:31", dated],
    ["Compraste $25.000 en OXXO 1234", movement],
    ["Compraste $25.000 en OXXO 1234. Gracias por tu visita", movement],
    ["Compra por $25.000 en ARA 0456", movement],
  ])("lee sin comercio «%s»", (text, expected) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(expected);
  });

  it.each([
    "Compra por $25.000 en TIENDA QA. 1234",
    "Compra por $25.000 en TIENDA QA usa 1234",
    "Compraste $25.000 en TIENDA QA PIN 1234",
    "Compraste $25.000 en OXXO 123456",
    "Compraste $25.000 en OXXO 1234 5678",
    "Compraste $25.000 en OXXO 12 34 56",
    "Compraste $25.000 en OXXO 1234 para continuar",
    "Retiro de $25.000 en CAJERO 1234",
    "Compra mínima de $25.000",
    "Compra por $25.000 en TIENDA QA, monto mínimo",
    "Compra por $25.000 en TIENDA QA. Compras mínimas",
  ])("sigue en null: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it("no toma por publicidad el nombre «MINIMARKET»", () => {
    expect(readBankAlertDraft("Compraste $25.000 en MINIMARKET LA 80", receivedAt)).toEqual({ ...movement, merchant: "MINIMARKET LA 80" });
  });
});

describe("saltos de línea, teléfonos y cuentas de destino", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const accountHint = { suffix: "0123", role: "source" };
  const notice = "Bancolombia: Compraste $58.700,00 en MERCADO PALMA con tu T.Deb *0123, el 05/08/2026 a las 08:31.";
  const purchase = { amountMinor: 58_700, civilDate: "2026-08-05", civilTime: "08:31", merchant: "MERCADO PALMA", accountHint };

  it.each([
    "Compra por $25.000 en TIENDA QA\nIngresa 4821. Nunca compartas tu clave.",
    "Compraste $25.000 en TIENDA QA\nUsa 1234",
    "Compra por $25.000 en TIENDA QA\nUsa 123456 con tu tarjeta *0123",
    "Compraste $25.000 en TIENDA QA. Digita en App 1234",
    "Compraste $25.000 en TIENDA QA digita en App 1234",
    "Compraste $25.000 en TIENDA QA. Digita en App 1234 con tu tarjeta *0123",
    "Compraste $25.000. Ingresa en Nequi 1234",
  ])("no toma por número de tienda el de «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });

  it.each([
    "Si tienes dudas, encuentranos aqui: 6045109095 o 018000931987. Estamos cerca.",
    "Si tienes dudas, llámanos al 6045109095 o 018000931987.",
    "¿Dudas? Llámanos al 018000931987. Estamos cerca.",
    "¿Dudas? 018000931987",
    "¿Dudas? Llámanos al 01 8000 931 987",
    "¿No fuiste tú? Llama al +57 300 555 0100",
  ])("acepta el teléfono de «%s»", (footer) => {
    expect(readBankAlertDraft(`${notice} ${footer}`, receivedAt)).toEqual(purchase);
    expect(readBankAlertDraft(`${notice}\n${footer}`, receivedAt)).toEqual(purchase);
  });

  it.each(["Enviaste $4.000 a 3001234567", "Te enviaron $4.000 desde 3001234567"])("acepta el celular de «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual({ amountMinor: 4_000, ...receivedAt });
  });

  it.each([
    "¿Dudas? Llámanos al 018000931987. Usa 1234",
    "¿Dudas? Llámanos al 018000931987. Aprueba la compra.",
    "¿Dudas? Llámanos al 018000931987. La compra fue rechazada.",
    "¿Dudas? 1234",
    "¿Dudas? Ingresa",
    "Llama al 60451090",
    "018000931987 1234",
    "Código 6045109095",
    "Rechazada. Llama al 6045109095",
  ])("el teléfono no disculpa «%s»", (ending) => {
    expect(readBankAlertDraft(`${notice} ${ending}`, receivedAt)).toBeNull();
  });

  it.each(["*00000000011", "*45678901", "45678901234"])("explica la cuenta de destino «%s»", (destination) => {
    expect(readBankAlertDraft(
      `Bancolombia: Transferiste $50.000 desde tu cuenta *0123 a la cuenta ${destination} el 03/12/2026 a las 13:12.`,
      receivedAt,
    )).toEqual({ amountMinor: 50_000, civilDate: "2026-12-03", civilTime: "13:12", accountHint });
  });
});

describe("aviso de claves en medio del texto y número de tienda tras otras formas", () => {
  const receivedAt = { civilDate: "2026-12-20", civilTime: "17:36" };
  const movement = { amountMinor: 25_000, ...receivedAt };
  const purchase = { ...movement, merchant: "TIENDA QA" };

  it.each([
    "Nunca compartas tu clave. Estamos cerca.",
    "Nunca compartas tu clave. Si tienes dudas, llámanos al 6045109095",
    "No compartas tus contraseñas. Estamos cerca.",
    "Nunca compartas tu clave\nEstamos cerca",
    "Estamos cerca. Nunca compartas tu clave. Gracias por tu visita",
  ])("ignora el aviso de claves aunque el texto siga: «%s»", (ending) => {
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA. ${ending}`, receivedAt)).toEqual(purchase);
  });

  it.each([
    "Nunca compartas tu clave. Usa 1234",
    "Nunca compartas tu clave 1234. Estamos cerca.",
    "Nunca compartas tu clave, usa 1234. Estamos cerca.",
    "Tu clave es 123456. Nunca compartas tu clave",
    "Tu clave es 123456. Nunca compartas tu clave. Estamos cerca.",
    "Nunca compartas tu clave. Tu clave es 123456",
    "Nunca compartas tu clave ni tu PIN. Estamos cerca.",
    "Nunca compartas tu clave. La compra fue rechazada",
    "Nunca compartas tu clave. El banco no aprobó la operación. Estamos cerca.",
    "La compra fue rechazada. Nunca compartas tu clave. Estamos cerca.",
    "Nunca compartas tu clave. Aprueba la compra",
  ])("el aviso de claves no disculpa «%s»", (ending) => {
    expect(readBankAlertDraft(`Compra por $25.000 en TIENDA QA. ${ending}`, receivedAt)).toBeNull();
  });

  it.each([
    ["Compraste $25.000 con tu tarjeta terminada en 0123 en CALLE 80", movement],
    ["Compraste $25.000 con tu tarjeta (*0123) en OXXO 1234", movement],
    ["Compraste $25.000 con tu tarjeta que termina en 0123 en OXXO 1234", movement],
    ["Compraste $25.000 con tu T.Deb terminada en 0123, en OXXO 1234", movement],
    ["Compraste $25.000 el 05/12/2026 en CALLE 80", { amountMinor: 25_000, civilDate: "2026-12-05" }],
  ])("explica el número de la tienda en «%s»", (text, expected) => {
    expect(readBankAlertDraft(text, receivedAt)).toEqual(expected);
  });

  it.each([
    "Compraste $25.000 con tu tarjeta terminada en 0123 usa 1234",
    "Compraste $25.000 con tu tarjeta terminada en 0123. Digita en App 1234",
    "Compraste $25.000 con tu tarjeta (*0123)\nUsa 1234",
    "Compraste $25.000 con tu tarjeta\nIngresa (0123) en App 1234",
    "Compraste $25.000 con tu tarjeta (*0123) en OXXO 123456",
    "Compraste $25.000 con tu tarjeta (*0123) en 3 pagos",
    "Compraste $25.000 con tu clave 123456 en OXXO 1234",
    "Compraste $25.000 el 05/12/2026 usa 1234",
    "Compraste $25.000 el 05/12/2026. Digita en App 1234",
    "Compraste $25.000 el 05/12/2026 en 3 pagos",
    "Compraste $25.000 el 05/12/2026 en CALLE 80 rechazada",
    "Retiro de $25.000 el 05/12/2026 en CAJERO 1234",
  ])("sigue en null: «%s»", (text) => {
    expect(readBankAlertDraft(text, receivedAt)).toBeNull();
  });
});
