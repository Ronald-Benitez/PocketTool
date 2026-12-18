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
| `category.icon.preset` | 32×32 | `bg`, `fg` | Badge de categoría con MaterialIcons |
| `category.icon.emoji` | 32×32 | `emoji`, `bg`, `font` | Badge de categoría con emoji |
| `category.icon.image` | 32×32 | `bg`, `fg` | Badge de categoría con imagen propia |
| `category.icon.fallback` | 32×32 | `label`, `bg`, `fg`, `font` | Badge de categoría con la inicial |

`category.icon.*` sigue el contrato de `CategoryIcon` en la app: fondo
`withAlpha(color, 0.15)`, glifo a color pleno y tamaños `sm` 24 · `md` 32 ·
`lg` 44 (la instancia ajusta `w`/`h`; el glifo va de 14 a 24). La imagen no se
tiñe; el fallback usa la primera letra del nombre.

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
