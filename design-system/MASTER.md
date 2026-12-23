# FormMorph — sistema de diseño

Fuente de verdad visual. Aprobada por el usuario el 2026-12-22.

## Idea
**«El formulario cambia, los datos permanecen».** La interfaz se transforma con fluidez y nunca hace perder el lugar.
Debe sentirse cercana y con color, pero ordenada: la usan una clínica con pacientes, RR. HH. con su personal y una
agencia con sus clientes.

- **Para quien responde:** calma, una cosa a la vez y letra grande.
- **Para el equipo:** claridad y rapidez, con color para orientarse.
- **Para el superadmin:** más densidad, decisiones a la vista. Cabecera índigo para distinguirla del panel de organización.

**Evitar:** gradientes morados genéricos, vidrio esmerilado detrás de texto, tarjetas todas iguales, emojis como iconos y
pantallas blancas sin jerarquía.

## Color
Contraste calculado con la fórmula de WCAG: los pares de texto superan 4.5:1; los bordes de control y las gráficas, 3:1.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `background` | `#F4FAF7` | `#0B1A18` | Fondo general |
| `card` | `#FFFFFF` | `#122623` | Tarjetas y paneles |
| `muted` | `#E4F1EC` | `#1A3430` | Zonas secundarias |
| `foreground` | `#12312D` | `#E6F4EF` | Texto |
| `muted-foreground` | `#4B635E` | `#9DB8B1` | Texto secundario |
| `primary` (jade) | `#0B7A6B` | `#3CCFB4` | Acción principal, foco, selección |
| `on-primary` | `#FFFFFF` | `#04201B` | Texto sobre jade |
| `primary-hover` | `#096357` | `#66DCC6` | Hover y presionado |
| `accent` (coral) | `#FF7A59` | `#FF8F73` | Publicar, enviar, llamadas destacadas |
| `on-accent` | `#3B0F06` | `#3B0F06` | Texto sobre coral |
| `data` (índigo) | `#4F46E5` | `#A5A0FF` | Datos y plataforma |
| `on-data` | `#FFFFFF` | `#0F0D33` | Texto sobre índigo |
| `warning` (ámbar) | `#F5B02E` | `#F5B02E` | Avisos, siempre con texto `#3A2503` |
| `destructive` | `#C62839` | `#FF8A94` | Errores y borrados |
| `on-destructive` | `#FFFFFF` | `#3A060C` | Texto sobre error |
| `control-border` | `#78938C` | `#66857D` | Borde de campos |

- El coral es escaso: **una** acción por pantalla. Nunca como texto sobre blanco.
- Jade sirve también para éxito. El estado nunca depende solo del color: lleva icono y texto.
- Bordes decorativos de tarjeta: `foreground` al 10 %.

**Gráficas en claro:** jade `#0B7A6B`, índigo `#4F46E5`, coral `#E4572E`, ámbar `#B7791F`. **En oscuro:** `#3CCFB4`,
`#A5A0FF`, `#FF8F73`, `#F5B02E`. Máximo cuatro series, con etiqueta directa además del color. NPS: detractores coral,
pasivos ámbar, promotores jade. Comprobar la diferencia entre tonos para daltonismo en la tarea 5.1.

## Tipografía
- **Títulos:** Bricolage Grotesque, 600 y 700. **Texto:** Plus Jakarta Sans, 400 a 700. Ambas servidas desde el proyecto.
- Escala: 12 · 14 · 16 · 18 · 22 · 28 · 36 · 48. Texto base de 16; 12 solo para metadatos.
- Interlineado: 1.5 en texto y 1.15 en títulos. Cifras tabulares en tablas y métricas.
- Pregunta en el formulario público: 28 en móvil y 36 en escritorio.

## Espacio, forma y profundidad
- Espaciado en múltiplos de 4: 4, 8, 12, 16, 24, 32, 48, 64.
- Radios: 10 en controles, 16 en tarjetas, 24 en bloques destacados y diálogos.
- Sombras teñidas de jade en tres niveles: reposo, elevado y flotante. En oscuro, superficie más clara en vez de sombra:
  elevada `#152B27` y flotante `#172F2B`.
- Tarjetas bento de tamaños distintos según la importancia del dato, no por decoración: 4 → 2 → 1 columnas.

## Movimiento
| Uso | Duración | Curva |
|---|---|---|
| Hover, foco y presionado | 150 ms | salida suave |
| Menús, avisos y pestañas | 200 ms | salida suave; cierre más rápido, 140 ms |
| Diálogos y paneles | 260 ms | resorte sin rebote |
| «Morph» y reordenar | 300 ms | resorte leve |
| Cambio de pregunta | 280 ms | desplazamiento según avance o retroceso |

- **«Morph», la firma:** al cambiar el tipo de una pregunta, su tarjeta se transforma en lugar de reemplazarse; una tarjeta
  de formulario se expande hasta su pantalla.
- **Hover:** la tarjeta sube 2 px y gana sombra; el botón cambia de tono; el icono se mueve hasta 2 px.
- **Presionado:** escala 0.98. **Listas:** entrada escalonada de 40 ms, solo en los primeros 8 elementos y la primera vez.
- **Publicar y enviar:** el botón pasa a carga y luego a un check dibujado.
- Solo se animan `transform` y `opacity`. Toda animación se puede interrumpir y no bloquea la entrada.
- Nada depende del hover: en táctil, las acciones están siempre visibles.
- **`prefers-reduced-motion`:** sin desplazamientos, morph ni conteos; solo un fundido de 100 ms.

## Componentes clave
- **Botón:** principal (jade), destacado (coral), secundario (borde), discreto y destructivo. Mínimo 44 px de alto en táctil.
- **Campo:** etiqueta siempre visible, ayuda debajo y error junto al campo. Valida al salir si hay contenido.
- **Formulario con errores:** resumen enlazado a cada campo, además del error en línea.
- **Tarjeta de pregunta:** franja de color por familia: texto jade, opciones índigo, escalas coral y contacto ámbar;
  siempre con icono y nombre del tipo.
- **Dato sensible:** candado, texto oculto y botón «Revelar» con aviso de registro.
- **Carga:** skeleton con la forma del contenido. **Vacío:** qué es, por qué está vacío y una acción.
- **Acción irreversible:** diálogo que nombra lo que se pierde; el botón dice la acción, nunca «Aceptar».

## Composición por pantalla
- **Editor (1024 px o más):** tipos de pregunta, lienzo y propiedades. En móvil: lienzo con las otras dos en panel inferior.
- **Formulario público:** una pregunta centrada, progreso arriba y botón al alcance del pulgar.
- **Análisis:** total y tendencia destacados; debajo, una tarjeta por pregunta según su tipo.
- **Aprobaciones:** lista a la izquierda y detalle a la derecha, para decidir sin cambiar de pantalla.

## Revisión antes de entregar
- [ ] Claro y oscuro con contraste AA.
- [ ] 375, 768, 1024 y 1440 px sin scroll horizontal.
- [ ] Todo se puede hacer con teclado y el foco se ve siempre.
- [ ] Carga, vacío, error y contenido resueltos.
- [ ] Movimiento reducido comprobado.
- [ ] Una sola acción coral por pantalla.
- [ ] Ningún color, sombra o duración fuera de los tokens.
