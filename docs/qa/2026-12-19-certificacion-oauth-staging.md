# Certificación de Google OAuth real en staging (sesión 10)

Objetivo: probar la eliminación web con Google en un origen HTTPS y un Firebase de pruebas, sin producción. Proyecto: `easy-expenses-staging` (alias `staging` en `.firebaserc`). Origen: `https://easy-expenses-staging.web.app`.

Estado al 19 de diciembre de 2026: **desplegado y certificado en staging** (Blaze con la prueba gratuita). Los resultados están en [road-to-prod-android](2026-12-12-road-to-prod-android.md), sección 10. En los dominios autorizados, `localhost` permite la página auxiliar de alta con Google para QA. El primer despliegue de las funciones con disparador de Firestore puede fallar mientras se propaga el agente de Eventarc; basta reintentar.

## Costo

- **Hosting** funciona en Spark sin costo.
- **Cloud Functions** exige el plan Blaze. La cuota mensual sin costo cubre 2.000.000 de invocaciones, 400.000 GB-s, 200.000 CPU-s y 5 GB de salida. Cada despliegue guarda la imagen del contenedor en Artifact Registry; por encima de 0,5 GB se cobra un importe pequeño. Secret Manager incluye 6 versiones activas sin costo.
- Antes de pasar a Blaze, crear en Google Cloud Billing un **presupuesto con alerta (por ejemplo 1 USD)** para el proyecto. Un presupuesto avisa, no corta el gasto. `DELETION_MAX_INSTANCES` limita el escalado de los callables públicos.

**Decisión del 19 de diciembre de 2026:** la app v2 también necesita Functions en producción. Siete funciones cubren el consentimiento, el Hogar, los pagos y la eliminación. Por eso no hay publicación posible en Spark.

- **Ahora:** certificar staging con una cuenta de facturación de [prueba gratuita de Google Cloud](https://docs.cloud.google.com/free) (300 USD durante 90 días, sin cobros; al agotarse se detienen los recursos). Requisito: no haber sido nunca cliente de pago de Google Cloud, Firebase ni Maps.
- **Al publicar:** convertir esa cuenta en cuenta de pago, con un presupuesto de 1 USD y un interruptor que desvincula la facturación al superarlo.
- **Descartado:** migrar el backend a Vercel o Azure. Los créditos de Azure del GitHub Student Pack solo servirían para esa opción, y el esfuerzo y el riesgo no compensan.

## Preparación (persona responsable, en consola)

1. Activar la prueba gratuita de Google Cloud y vincular su cuenta de facturación a `easy-expenses-staging`; Firebase lo pasa a Blaze. Crear la alerta de presupuesto de todos modos.
2. Firestore en modo nativo, si aún no existe. Authentication: habilitar **Correo/contraseña** y **Google**; comprobar que `easy-expenses-staging.web.app` figura en los dominios autorizados.
3. Google Cloud → APIs y servicios → Credenciales → **ID de cliente OAuth de tipo Aplicación web**. Orígenes JavaScript autorizados: `https://easy-expenses-staging.web.app` y `https://easy-expenses-staging.firebaseapp.com`. GIS con `callback` no necesita URI de redirección.
4. Opcional: App Check con reCAPTCHA v3 para la app web de staging. Sin clave, `DELETION_ENFORCE_APP_CHECK` debe quedar en `false`.

## Configuración local (no se versiona)

`web/account-deletion/config.json` (ignorado por Git), con la configuración web pública de la app de staging:

```json
{
  "firebase": { "apiKey": "…", "authDomain": "easy-expenses-staging.firebaseapp.com", "projectId": "easy-expenses-staging", "appId": "…" },
  "googleClientId": "<ID de cliente web>.apps.googleusercontent.com",
  "appCheckSiteKey": "",
  "privacyPolicyUrl": "./privacidad.html",
  "supportEmail": "easyexpenses.soporte@gmail.com"
}
```

`privacidad.html` es la página de demostración con `noindex`; solo vale para staging. En producción `privacyPolicyUrl` apunta a la política pública aprobada.

Parámetros de Functions: el CLI los pide al desplegar. Para dejarlos fijos, crear `functions/.env.easy-expenses-staging` (no versionar):

```
DELETION_GOOGLE_CLIENT_ID=<mismo ID de cliente web>
DELETION_MAX_INSTANCES=3
DELETION_ENFORCE_APP_CHECK=false
```

Secreto (32 bytes aleatorios como mínimo; no copiarlo a Git ni al sitio):

```powershell
npx firebase functions:secrets:set DELETION_GOOGLE_NONCE_SECRET --project easy-expenses-staging
```

## Despliegue (requiere autorización expresa, en este orden)

```powershell
npx firebase deploy --only firestore:rules --project easy-expenses-staging
npx firebase deploy --only functions --project easy-expenses-staging
npx firebase deploy --only hosting --project easy-expenses-staging
```

Después configurar las políticas TTL de Firestore sobre `expiresAt` en `accountDeletions`, `accountDeletionReceipts` y `accountDeletionGooglePreviews`:

```powershell
gcloud firestore fields ttls update expiresAt --collection-group=accountDeletionReceipts --enable-ttl --project easy-expenses-staging
```

Repetir con los otros dos grupos. Las alertas de uso se definen en Cloud Monitoring sobre las invocaciones de `manageAccountDeletion` y `manageGoogleAccountDeletion`. Como punto de partida: más de 500 invocaciones por hora, o una tasa de errores `permission-denied` o `unauthenticated` superior al 20 % durante 15 minutos.

## Matriz de certificación (cuentas sintéticas)

Antes de empezar, anotar el número de usuarios de Auth de staging.

| Caso | Esperado |
| --- | --- |
| Cuenta Google vinculada, con datos | Vista previa con inventario; confirmar con la misma cuenta; se muestra el comprobante y la consulta anónima pasa de `pending` a `completed`. La cuenta desaparece de Auth. |
| Cuenta Google nunca registrada | Mensaje no revelador; **el número de usuarios de Auth no cambia**. |
| Confirmar con otra cuenta de Google | Rechazo; no se crea trabajo de borrado. |
| Cancelar en la vista previa y repetir | Sin efectos; se puede repetir el recorrido. |
| Recargar y consultar el comprobante sin sesión | Devuelve el estado. |
| Correo y contraseña | Recorrido completo sin Google. |
| Esperar más de 5 minutos entre el desafío y la credencial | Pide verificar de nuevo. |

Registrar resultados, fecha y navegador en [road-to-prod-android](2026-12-12-road-to-prod-android.md), sección 10. No guardar credenciales, tokens ni correos reales en Git.

## Retirada

Quitar el sitio con `npx firebase hosting:disable --project easy-expenses-staging` y eliminar las funciones con `npx firebase functions:delete <nombre> --project easy-expenses-staging`. Para evitar costos de almacenamiento, borrar las imágenes antiguas en Artifact Registry.
