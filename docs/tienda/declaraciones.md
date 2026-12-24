# Declaraciones de Play Console · Platario

Respuestas para copiar en **Contenido de la aplicación**. Normas consultadas el 24 de diciembre de 2026. No se ha enviado nada ni se han visto los formularios de esta cuenta: si una pregunta cambia, manda el formulario.

La detección de avisos bancarios y el permiso de SMS están en [declaraciones de alertas](../qa/2026-12-21-declaraciones-play-alertas.md). Ese documento usa el nombre anterior de la app; en Play va siempre «Platario».

## Resumen

| Declaración | Respuesta | Estado |
| --- | --- | --- |
| Política de privacidad | `https://<sitio de producción>/privacidad` | Faltan los datos marcados «Pendiente» y publicarla |
| Anuncios | No contiene | Confirmado |
| Acceso a la app | Requiere iniciar sesión | Falta crear la cuenta de prueba |
| Clasificación de contenido | Ver respuestas abajo | Confirmar con el cuestionario |
| Público objetivo | Solo 18 años o más | **Decidir** |
| Seguridad de los datos | Ver tabla | Tres dudas abajo |
| Funciones financieras | «My app doesn't provide any financial features» | **Decidir** |
| ID de publicidad | No se usa | Confirmar con el AAB final |
| Salud, noticias, gobierno | No | Confirmado |

## Seguridad de los datos

«Recopilar» es enviar datos fuera del teléfono. No cuenta como «compartir» lo que recibe un proveedor que trabaja por encargo ni lo que la persona decide enviar ([definiciones][datos]).

### Preguntas generales

| Pregunta | Respuesta | Prueba en el código |
| --- | --- | --- |
| ¿Recopila o comparte datos? | Sí, recopila. No comparte. | `src/data/firebase/repositories/`; no hay SDK de publicidad ni de analítica en `package.json` |
| ¿Se cifran en tránsito? | Sí | Firebase usa HTTPS ([Firebase][firebase]); `functions/accountEmail.js` llama a `https://api.resend.com` |
| ¿Cómo se crea la cuenta? | Correo y contraseña, y cuenta de Google | `src/screens/Authentication/Register/index.tsx`, `src/hooks/useGoogleAuth.tsx` |
| ¿Se puede pedir la eliminación? | Sí, desde la app y desde la web | `src/features/account-deletion/`, `web/account-deletion/index.html` |
| URL para eliminar la cuenta | `https://<sitio de producción>/` | `firebase.json` publica `web/account-deletion` |

### Tipos de datos que se declaran

Para todos: **se recopila, no se comparte, no es efímero, va cifrado en tránsito y se elimina con la cuenta**.

| Tipo en el formulario | Qué es en Platario | Obligatorio | Finalidad | Prueba en el código |
| --- | --- | --- | --- | --- |
| Información personal → Nombre | Nombre de la cuenta; lo ven los integrantes de un espacio compartido | Sí | Funciones de la app, gestión de la cuenta | `src/context/AuthContext/AuthProvider.tsx`, `functions/householdInvites.js` |
| Información personal → Correo electrónico | Acceso, confirmación y cambio de contraseña | Sí | Funciones de la app, gestión de la cuenta, seguridad | `functions/accountEmail.js` |
| Información personal → ID de usuario | Identificador de Firebase; acompaña los registros y las autorizaciones | Sí | Funciones de la app, gestión de la cuenta, seguridad | `firestore.rules`, `functions/privacyConsent.js` |
| Información financiera → Historial de compras | Gastos con comercio, monto y fecha | Sí | Funciones de la app | `src/data/firebase/repositories/transactionsRepository.ts` |
| Información financiera → Otra información financiera | Saldos, ingresos, pagos programados, presupuestos y metas | Sí | Funciones de la app | `src/data/firebase/repositories/` |
| Actividad en la app → Otro contenido generado por usuarios | Notas y nombres de cuentas, categorías, metas y espacios | No | Funciones de la app | `src/models/FinanceTransaction.ts`, `functions/householdCreation.js` |

En los espacios compartidos con otras personas, los registros se conservan sin el identificador de quien eliminó la cuenta (`functions/accountDeletionWorker.js`). Si el formulario deja aclararlo, hacerlo; la política ya lo explica.

### Tipos que no se declaran

| Tipo | Por qué | Prueba en el código |
| --- | --- | --- |
| Información de pago del usuario | No se piden números de tarjeta ni de cuenta | `src/models/Account.ts` |
| SMS y contenido de las notificaciones | La versión no lee SMS; el texto de los avisos no sale del teléfono | `modules/bank-alerts/android/`, `app.config.ts` |
| Apps instaladas | Solo consulta si están las apps bancarias compatibles, y el resultado no sale del teléfono | `modules/bank-alerts/android/src/main/java/expo/modules/bankalerts/BankCatalog.kt` |
| Archivos | El Excel se crea en el teléfono y la persona decide dónde guardarlo | `src/features/export/deliverFile.ts` |
| Ubicación, contactos, calendario, fotos, micrófono | La app no los pide | Permisos, abajo |
| Fallos y rendimiento | No hay servicio de informes de fallos | `package.json` |

### Decidir al ver el formulario

1. **Dirección IP.** Firebase la recibe en cada conexión, y para limitar correos se guarda un código calculado a partir de ella durante una hora, más el tiempo que tarde el borrado (`functions/accountEmail.js`). Google pide declarar la ubicación aproximada si se deduce de la IP; aquí no se deduce. Propuesta: no declararla como ubicación y mirar si «Dispositivo u otros ID», con finalidad de seguridad, encaja.
2. **Perfil de Google.** Al entrar con Google, Firebase puede guardar también el enlace de la foto. La app no la lee ni la muestra. No encaja bien en «Fotos», pero el inventario de diciembre la omitía. Falta confirmar qué declara el SDK de Google Sign-In.
3. **Borrar datos sin eliminar la cuenta.** Es una pregunta opcional. Los movimientos se anulan, no se borran, así que dentro de la app la respuesta es «No». Por correo sí se puede pedir, según la política.

## Funciones financieras

La declaración es obligatoria también para las pruebas cerradas ([funciones financieras][financieras]). La lista incluye banca, préstamos, pagos, transferencias, inversión, asesoría y «Other». No tiene una opción para llevar gastos.

**Propuesta:** «My app doesn't provide any financial features».

- Platario no guarda, presta ni mueve dinero. Una transferencia cambia dos saldos dentro de la app (`src/data/firebase/repositories/transactionsRepository.ts`).
- No recomienda productos ni inversiones. Los avisos de Inicio comparan los gastos con los del mes anterior o con el presupuesto (`src/features/home/buildInsights.ts`).

**Riesgo.** La categoría es Finanzas y Google puede pedir que se marque «Other». Las cuentas que ofrecen productos y servicios financieros deben ser de organización, no personales ([tipos de cuenta][organizacion]). Platario no los ofrece, pero conviene tener lista esta explicación:

> Platario is a manual expense tracker. Users write down their own income, expenses, scheduled payments, budgets and savings goals. The app does not hold, lend or move money, does not connect to bank accounts and does not give financial advice. A "transfer" only updates two balances inside the user's own records.

## Clasificación de contenido

El cuestionario se responde en Play Console ([clasificación][clasificacion]). Respuestas previstas:

| Tema | Respuesta | Prueba en el código |
| --- | --- | --- |
| Violencia, sexo, lenguaje ofensivo, drogas, apuestas | No | Ningún contenido propio de ese tipo |
| ¿Las personas pueden interactuar o compartir contenido? | Sí, solo en espacios a los que se entra con invitación | `functions/householdInvites.js`, `firestore.rules` |
| ¿Comparte la ubicación? | No | Sin permiso de ubicación |
| ¿Compras digitales? | No | Sin biblioteca de pagos en `package.json` |
| ¿Navegador o buscador? | No | |

Marcar «No» en la interacción porque es entre conocidos sería inexacto: los nombres y las notas los ven otras personas.

## Público objetivo

**Propuesta:** solo «18 años o más», igual que la política y los términos. La app no comprueba la edad. Con esa única opción, Play permite además impedir la descarga a quienes Google identifique como menores ([público objetivo][publico]). Recomiendo activarlo.

**Lo decide el responsable:** el borrador anterior no fijaba una edad. Si se baja a 13 o 16 años, hay que cambiar la política, los términos y la ficha, y resolver la autorización de los representantes que pide la Ley 1581.

## Anuncios

**No contiene anuncios.** `package.json` no incluye bibliotecas de publicidad. El manifiesto revisado el 23 de diciembre no tenía el permiso `AD_ID`; repetir la revisión con el AAB final.

## Acceso a la app

**«Se necesita acceso especial».** Todo lo útil está detrás del inicio de sesión. Google pide credenciales reutilizables, válidas siempre y desde cualquier lugar, sin códigos de un solo uso y con instrucciones en inglés ([acceso][acceso]).

Preparar en producción, con autorización:

- [ ] Cuenta sintética con correo y contraseña, y con el **correo ya confirmado** (sin eso la app no deja entrar).
- [ ] Datos inventados en Personal y un espacio compartido con una segunda cuenta sintética.
- [ ] Usuario y contraseña **solo** en Play Console. Nunca en el repositorio.
- [ ] Comprobar el acceso desde otra red antes de cada envío.

```text
1. Open Platario and tap "Iniciar sesión".
2. Enter the email and password provided in this form. No code or second step is needed.
3. The four tabs are: Inicio (overview), Historial (transactions), Plan (scheduled payments, budgets, savings goals) and Reportes (reports).
4. Tap the menu icon at the top, then "Configuración" (settings). Account deletion is there, under "Eliminar cuenta". Please do not confirm it, so the account stays available.
5. Optional feature: Configuración > Detección de movimientos. It reads notifications only from the supported Colombian banking apps that the user selects, after an in-app disclosure. It is off by default. If none of those apps is installed, the feature cannot be turned on. We can provide a video on request.
```

Antes de enviarlas, seguir los cinco pasos en la versión final y corregir cualquier nombre que haya cambiado.

## Eliminación de cuenta

Google pide una ruta dentro de la app y una página web que funcione sin instalarla y muestre el nombre de la app ([eliminación][eliminacion]).

| Requisito | Respuesta | Prueba en el código |
| --- | --- | --- |
| Dentro de la app | Configuración → Eliminar cuenta | `src/screens/Configuration/index.tsx` |
| En la web | `https://<sitio de producción>/` | `web/account-deletion/index.html` |
| Qué se conserva | Espacios con más integrantes, sin sus identificadores; comprobante 90 días; registro para no restaurar 37 días | `functions/accountDeletionWorker.js` |

**Bloqueo:** `web/account-deletion/config.json` apunta hoy al proyecto de pruebas. Antes de dar la URL a Google hay que publicar la página con la configuración de producción.

## Permisos

Lista prevista después de los cambios de `app.config.ts` del 24 de diciembre. **Comprobar el manifiesto del AAB final.**

| Permiso | Para qué |
| --- | --- |
| `INTERNET`, `ACCESS_NETWORK_STATE` | Guardar y leer los datos |
| `POST_NOTIFICATIONS` | Recordatorios y movimientos por revisar; se pide a la persona |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `VIBRATE` | Mantener los recordatorios después de reiniciar y mostrarlos |
| `com.google.android.c2dm.permission.RECEIVE` | Lo añade `expo-notifications`; la app no registra tokens para avisos remotos |
| Acceso a notificaciones | Detección opcional; ver [declaraciones de alertas](../qa/2026-12-21-declaraciones-play-alertas.md) |

No debe aparecer `RECEIVE_SMS`: `app.config.ts` detiene la compilación de producción si se activa. Tampoco `QUERY_ALL_PACKAGES`, almacenamiento ni «mostrar sobre otras apps».

## Contenido generado por usuarios

La política cubre contenido visible para al menos una parte de los usuarios ([contenido de usuarios][ugc]). Los nombres y las notas de un espacio compartido pueden encajar, aunque solo se entre con invitación.

| Lo que pide Google | Hoy |
| --- | --- |
| Aceptar los términos antes de crear contenido | **Falta.** La app no los muestra ni pide aceptarlos |
| Decir qué contenido está prohibido | Está en `terminos.html`, sin publicar |
| Reportar contenido y personas desde la app | **Falta.** Los términos solo ofrecen el correo de soporte |
| Retirar a quien incumple | El propietario puede retirar integrantes (`functions/householdMembers.js`) |

**Decidir antes de pedir el acceso a producción.** Lo mínimo sería enlazar los términos en el registro, con su aceptación, y añadir «Reportar un problema» en la pantalla de integrantes. Es un cambio de interfaz: necesita boceto y aprobación.

## Datos públicos del desarrollador

En una cuenta personal, Google Play muestra el nombre legal, el país y el correo del desarrollador. Si la app cobra, también la dirección completa ([datos públicos][publicos]).

## Antes de publicar la política y los términos

1. Completar cada `data-pendiente` y quitar el atributo. `node --test web/legal.test.mjs` muestra los que quedan.
2. Pedir revisión a un abogado.
3. Quitar el aviso `#borrador` y la etiqueta `noindex` de las dos páginas.
4. Confirmar en producción que las copias de Firestore se borran a los 30 días y que está activo el borrado automático de `accountEmailLimits`, `accountDeletionGooglePreviews`, `accountDeletionReceipts` y `accountDeletions`. Las reglas están en `firestore.indexes.json`; la política depende de que estén desplegadas.
5. Publicar y abrir `/privacidad`, `/terminos` y `/` sin sesión y desde otra red.
6. Poner la URL en Play Console y en `EXPO_PUBLIC_PRIVACY_POLICY_URL`. Google pide que la política también se pueda abrir desde la app ([datos del usuario][usuario]); hoy se llega desde el registro y desde Eliminar cuenta, no desde Configuración.

[datos]: https://support.google.com/googleplay/android-developer/answer/10787469?hl=es
[firebase]: https://firebase.google.com/support/privacy
[financieras]: https://support.google.com/googleplay/android-developer/answer/13849271?hl=es
[organizacion]: https://support.google.com/googleplay/android-developer/answer/13634885?hl=es
[clasificacion]: https://support.google.com/googleplay/android-developer/answer/9859655?hl=es
[publico]: https://support.google.com/googleplay/android-developer/answer/9867159?hl=es
[acceso]: https://support.google.com/googleplay/android-developer/answer/15748846?hl=es
[eliminacion]: https://support.google.com/googleplay/android-developer/answer/13327111?hl=es
[ugc]: https://support.google.com/googleplay/android-developer/answer/9876937?hl=es
[publicos]: https://support.google.com/googleplay/android-developer/answer/13628312?hl=es
[usuario]: https://support.google.com/googleplay/android-developer/answer/10144311?hl=es
