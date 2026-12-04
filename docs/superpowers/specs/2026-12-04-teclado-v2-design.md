# Campos visibles con el teclado

Diseño aprobado: al enfocar un campo, la pantalla o la hoja deja espacio para el teclado y desplaza el formulario solo si hace falta. Cambiar de foco con el teclado abierto y mostrar un error mantienen el campo alcanzable. Al cerrar el teclado se restaura el espacio. Los botones de envío permanecen alcanzables.

Se reutiliza el comportamiento de Registrar movimiento en contenedores compartidos en lugar de corregir Login e invitaciones por separado. Medir solo el solapamiento que no resolvió el redimensionamiento nativo evita duplicar espacio en Android. En iOS se conserva la adaptación nativa de React Native. Se preservan el diseño, las validaciones, las listas virtualizadas y los desplazamientos a errores existentes.
