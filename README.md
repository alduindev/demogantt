# CCL Smart Events

Demo interactiva de una plataforma de gestión de ferias 2027 (Tecnosalud y Expodrinks). Incluye ingreso por perfiles, dashboard, cronograma Gantt, flujo de entregables con revisión y aprobación, nueve agentes, indicadores, reportes, alertas simuladas por correo y chat, y un simulador de días.

La aplicación está en `web/`, hecha con React, Tailwind CSS y Vite. Sigue solo Tecnosalud: `web/src/lib/data.js` deja fuera las actividades de Expodrinks.

## Levantar el proyecto

Requiere Node.js 22 o posterior.

```
cd web
npm install
npm run dev
```

Abre http://localhost:5173. La demostración abre el 2 de agosto de 2027; "Simular en vivo" avanza un día cada 2,5 segundos. `npm test` ejecuta las pruebas y `npm run build` genera `web/dist`.

```
web/src/lib/      Catálogos, estado, reglas de seguimiento y simulación
web/src/ui/       Componentes comunes, detalle de actividad y carga anual
web/src/pages/    Pantallas
```

Para actualizar las actividades desde el Excel, ejecuta `scripts/extraer_gantt.py`; la aplicación lee `data/actividades.json`.

# Versión anterior (HTML)

Una sola página HTML con JavaScript propio, sin frameworks ni servidor. Se conserva como referencia.

## Estructura

```
src/app.html               Código de la aplicación (HTML, CSS y JS) con el marcador __DATA__
data/actividades.json      Actividades extraídas del Gantt en Excel
scripts/extraer_gantt.py   Excel → data/actividades.json
scripts/build.py           src/app.html + datos → dist/index.html
dist/index.html            Versión final, lista para abrir o publicar
```

## Uso

Abrir `dist/index.html` en el navegador.

Para regenerarla después de cambiar el código o el Excel:

```
pip install openpyxl
python scripts/extraer_gantt.py "GANTT DE ACTIVIDADES DE FERIAS 2027.xlsx"
python scripts/build.py
```

## Organización del código (src/app.html)

- **Datos y catálogos:** ferias, áreas, estados, matriz por actividad (herramienta, agente, aprobador) y reglas de dependencias (`DEPR`).
- **Estado y simulación:** `init()` crea el estado y simula del 1 dic 2026 al 1 mar 2027. `step()` avanza un día: progreso, revisión de requisitos (`validate`), aprobación (`approve` / `reject`), alertas, escalamientos, métricas y reportes.
- **Métricas:** `kp()` calcula los conteos por estado y el cumplimiento del plan; `eff()` calcula las 9 métricas de efectividad.
- **Perfiles:** `ROLES`, `USERS`, `canEdit()` y `canApprove()`, además del registro de auditoría.
- **Vistas:** objeto `V`, una función por módulo; la navegación usa el hash de la URL (`#dashboard`, `#cronograma`…).

El estado se guarda en `localStorage` (clave `ccl-se-v3`), solo en el navegador de cada usuario.

## Datos ilustrativos

Los stands, visitantes y presupuestos son cifras de ejemplo; el Gantt no tiene esos datos. Las dependencias y los aprobadores son una propuesta y deben validarse.
