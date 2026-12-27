# Categorías, Plan y formularios v2

**Diseño aprobado:** encabezado de Configuración para Categorías; selector de espacio y menú permanentes en Plan; pestañas Pagos, Presupuestos y Metas únicamente en sus listas; estructura visual compartida en Plan y Movimientos, con el monto centrado de Movimientos como referencia. El cursor vacío se superpone al cero al enfocar; con texto vuelve el cursor nativo.

- [x] Al cambiar de pestaña en `PaymentsGate`, conservar la cabecera global, el regreso a Mi plan y los permisos; preservar las entradas desde Reportes.
- [x] Homologar `CategoryManagement` y `CreateCategory` con `ScreenBackHeader` incluso en carga y error.
- [x] Compartir ancho, fondo, grupos y pie fijo entre `PlanningForm` y `CreateTransactionV2`; compartir el selector segmentado entre Movimientos y las listas de Plan.
- [x] Unificar el monto con `AmountField` y conservar el valor canónico; cubrir foco, escritura, borrado y pérdida de foco.
- [x] Ejecutar TypeScript, ESLint y `git diff --check`.
- [x] Confirmar Jest: 1.397 pruebas en 181 suites.
- [x] Compilar y verificar el APK aislado `EasyExpenses-v2-S23-formularios.apk`.
- [ ] Validar en S23 la navegación por Plan, los anchos y el cursor con el teclado abierto.
