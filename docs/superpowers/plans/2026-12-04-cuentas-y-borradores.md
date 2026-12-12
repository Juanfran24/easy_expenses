# Cuentas y confirmación de borradores v2

- [x] Aplicar el boceto aprobado de Cuenta: `ScreenBackHeader`, `FinanceFormScaffold`, saldo inicial centrado y datos agrupados.
- [x] Usar `BodyLarge` para la descripción del diálogo compartido.
- [x] Proteger formularios de pantalla y hojas de edición con el diálogo compartido. Comparar datos editables con su punto de partida; conservar el borrador al cancelar y saltar el aviso tras guardar.
- [x] Mostrar un aviso superior no bloqueante al confirmar guardados, creaciones y envíos de formularios. Debe permanecer al volver a la pantalla anterior y cerrarse solo.
- [x] Verificar navegación y guardado: 1.399 pruebas de Jest en 182 suites, TypeScript, ESLint y `git diff --check`. APK aislado compilado y verificado.
- [x] Revisión física en el S23: el usuario confirmó los ajustes de la revisión previa y la aparición del aviso superior.
- [x] Ajustes de la revisión: deslizar el aviso superior al entrar y salir, añadir el botón «Cerrar aviso», usar el diálogo compartido al cerrar sesión desde Configuración y el menú, y acortar a «Anular» el botón de confirmación del movimiento.
- [x] El usuario confirmó los ajustes de la revisión en el S23 y detectó que «Cerrar sesión» se partía en dos líneas en el botón.
- [ ] Validar en el S23 el botón acortado a «Salir». iOS requiere su propia prueba física.
