# Future fixes — Hallazgos de la Fase 25

**Cuándo leer:** al planificar una fase de correcciones posterior al diseño en
Penpot o al tocar los flujos aquí descritos.
**Resumen:** mejoras reales detectadas al usar la app para el rediseño. No se
implementan en la Fase 25; requieren una fase con plan aprobado.
**Secciones:** Cómo se detectó · Correcciones · Prioridad · Regla.

## Cómo se detectó

Se recorrió la app en el emulador (`Medium_Phone_API_37.0`, español, claro y
oscuro) para el rediseño por bloques: Inicio, Registros, Compromisos, Personas,
Ahorros, Compras, Presupuestos, Vehículo, Cierre, Créditos y Ajustes. Los datos
de ejemplo se cargaron con un respaldo SQL generado desde el esquema real.

## Correcciones

| ID | Área | Hallazgo | Corrección propuesta | Prioridad |
| --- | --- | --- | --- | --- |
| FF-01 | i18n | Los selectores muestran “Select an option” en español (Categoría de registro, Unidad de compra, etc.). | Placeholder por defecto traducido en `SelectField`, con clave en `common` y prueba de idioma. | P1 |
| FF-02 | i18n | Los modales de registro usan “Crear item” y “Editar item”, títulos híbridos y hardcodeados. | Claves `records.createTitle` / `records.editTitle` y uso de `t()`. | P1 |
| FF-03 | i18n/fechas | “Últimos movimientos” muestra `11/29/2026` con la app en español porque usa el locale del dispositivo. | Formatear fechas con el idioma de la app (`useLanguage` + `Intl`), no con el locale del sistema. | P1 |
| FF-04 | Compras | Una unidad inválida o importada (`u`) muestra la clave cruda `shopping.item.units.u`. | Normalizar unidades al leer/importar y caer al valor crudo si no hay traducción. Agregar migración de datos. | P1 |
| FF-05 | Respaldo | Exportar solo abre el menú de compartir (Drive, Gmail, Quick Share); no permite guardar el `.sql` en el dispositivo. El respaldo previo a importar queda en caché. | Acción “Guardar en el dispositivo” con `StorageAccessFramework`/picker y acción “Restaurar respaldo previo”. | P2 |
| FF-06 | Respaldo | Tras importar, el aviso pide reiniciar la app pero no ofrece hacerlo. | Botón “Reiniciar ahora” o recarga automática de stores y navegación. | P2 |
| FF-07 | Financiamientos | El título se parte como “Financiamiento / s” porque compite con el icono de información y el enlace. | Mover el enlace debajo del título o usar título 18 y enlace 14 con ancho flexible. | P2 |
| FF-08 | Registros | La columna de fecha se trunca (“Domin…”, “Novie…”) y deja de ser legible. | Ancho mínimo para día/mes o formato corto numérico localizado. | P2 |
| FF-09 | Registros | El chip “Lista de pagos a crédito pendientes” se corta en el borde de la pantalla. | Confirmar si el scroll horizontal es intencional; si sí, añadir pista visual; si no, acortar la etiqueta. | P3 |
| FF-10 | Ajustes | Importar y exportar son dos iconos sin etiqueta visible en “Respaldo”. | Añadir texto “Exportar”/“Importar” o un `IconButton` con label visible. | P3 |
| FF-11 | Datos semilla | Visa y MasterCard no tienen límite; Créditos muestra “Crédito disponible $0” y utilización 0 % aunque haya consumo. | Añadir límites de ejemplo al seed de métodos de crédito. | P3 |
| FF-12 | UI | La app conserva `Surface variant='glass'` en dashboards y secciones; la Fase 25 define superficies sólidas. | Decidir en una fase visual si se migra la app al sistema sólido del rediseño. | P2 |
| FF-13 | Personas | Las acciones de la tarjeta (“Movimientos”, “Registrar pago”, “Editar”, “Eliminar”) se desalinean: “Eliminar” cae a otra fila en 411 dp. | Reorganizar en dos filas equilibradas o usar un menú de acciones. | P3 |
| FF-14 | Resumen | “Credit expenses” aparece en $0 aunque existe una compra a crédito de $450; el resto de tipos sí suma. | Confirmar si el efecto `=` debe excluirse del resumen o si falta incluir el saldo pendiente de crédito. | P2 |
| FF-15 | Créditos | Con límite 0 y consumo de $1450, “Crédito disponible” y “Utilización” muestran $0 y 0 %. | Mostrar “Sin límite” o “N/A” cuando no hay límite, y evitar la división por cero. | P2 |
| FF-16 | Ahorros | Un `kind` de movimiento desconocido (`contribution`) muestra la clave cruda `savings.movement.kinds.c…`. | Validar el `kind` al leer/importar y mostrar un fallback legible. | P2 |
| FF-17 | Compras | Con un solo artículo, la lista muestra “1 artículos” y “0 de 1 marcados”; el plural es fijo. | Pluralizar `shopping.list.items` y `shopping.list.checked` por cantidad y agregar pruebas de idioma. | P3 |
| FF-18 | Personas | Al registrar un pago aparece “No se pudo completar la acción”, incluso cuando el error real es de base de datos o de validación. | Hacer que `mapDatabaseError` lea el `cause` del ORM y que `SettlementForm` traduzca `dbErrors.*`; limitar notas a 240 y cubrir con prueba. Corregido al preparar la Fase 26. | P1 |
| FF-19 | Personas | Con dos compras de pagadores distintos, la tarjeta suma compras y pagos bajo “Pagado por…” y el saldo puede parecer incorrecto; hace falta distinguir ambos conceptos y reconciliar el detalle. | Separar compras y pagos en la tarjeta, mostrar el cálculo del saldo y verificar el caso $100 del usuario + $50 de la otra persona con y sin pagos. | P1 |

## Prioridad

- **P1:** textos incorrectos o claves sin traducir visibles al usuario.
- **P2:** fricción de uso, pérdida de legibilidad o tareas incompletas.
- **P3:** pulido visual o datos de ejemplo.

## Regla

Todo hallazgo detectado al recorrer la app se registra aquí con un ID
correlativo y su evidencia antes de cerrar el bloque de diseño. Cada corrección
debe entrar como una fase o tarea con su plan, pruebas de i18n/compras/respaldo
según corresponda y actualización de la ayuda si cambia el comportamiento
visible. Este documento no autoriza cambios por sí solo.
