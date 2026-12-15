# Kit de componentes · PocketTool

Plantillas reutilizables de BoardLab derivadas de los tokens y medidas reales
del sistema de diseño (`01`–`10`). Se registran en `index.json` y se usan como
instancias `type: "component"` con `props` y `overrides` explícitos.

| Componente | Tamaño base | Props | Uso |
| --- | --- | --- | --- |
| `button.primary` | 160×48 | `label`, `tone`, `labelColor` | Acción principal |
| `button.secondary` | 160×48 | `label`, `tone`, `labelColor`, `border` | Acción secundaria/suave |
| `button.link` | 140×28 | `label`, `tone` | Enlace o acción rápida |
| `field.input` | 342×70 | `label`, `placeholder`, `border`, `placeholderColor` | Campo de texto con etiqueta |
| `card.summary` | 379×120 | `title`, `value`, `caption`, `valueColor` | Tarjeta de resumen |
| `badge.status` | 100×24 | `label`, `bg`, `fg` | Badge/estado tipo pill |
| `list.row` | 347×72 | `title`, `subtitle`, `value`, `valueColor` | Fila de lista con valor |

Ejemplo de instancia:

```json
{
  "id": "save",
  "type": "component",
  "component": "button.primary",
  "x": 24,
  "y": 700,
  "w": 342,
  "h": 48,
  "props": { "label": "Guardar" }
}
```

Los colores usan tokens existentes; no hay valores hex hardcodeados en las
plantillas. Los overrides de texto apuntan a los ids internos (`label`, `title`,
`value`, etc.).
