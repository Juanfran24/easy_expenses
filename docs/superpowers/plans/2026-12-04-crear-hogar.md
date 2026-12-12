# Crear Hogar — plan de implementación

**Objetivo:** desde Configuración → Espacios, una cuenta autenticada puede crear un Hogar y quedar como Propietario sin cambiar el espacio activo.

**Diseño aprobado:** nombre, moneda y zona horaria. Los dos últimos heredan Personal como valor inicial y quedan fijos al guardar. Monedas: COP (0 decimales), USD y EUR (2 decimales). Cada espacio conserva su propia moneda y sus reportes; sin conversiones.

- [x] Añadir `createHousehold` al callable actual. Validar configuración en servidor y usar una clave de solicitud estable para que un reintento en el formulario no cree otro Hogar. Crear espacio, membresía, índice y cuenta «Sin asignar» en una transacción.
- [x] Proteger el prefijo de IDs nuevo de escrituras directas, conservando el comportamiento previo de IDs existentes y de Personal. Verificar autenticación, concurrencia, errores de validación e inmutabilidad.
- [x] Añadir la ruta y el formulario con componentes compartidos. Verificar visibilidad para invitados, valores iniciales desde Personal, reintento y regreso sin cambiar el espacio activo.
- [x] Verificar 1.403 pruebas de app, 20 de Functions, 211 de reglas, TypeScript y ESLint. Confirmar en QA una creación autenticada y lectura de un Hogar EUR.
- [ ] Validar en dispositivos la creación, la captura y los reportes por moneda.
