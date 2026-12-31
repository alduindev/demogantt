# CCL Smart Events

Prototipo funcional para seguir y controlar las actividades de un Gantt, de cualquier feria o evento. Empieza vacío: cada evento se crea con su nombre, sus fechas y una plantilla (`web/src/lib/plans.js`), o se importa desde Excel. Tecnosalud 2027 viene como ejemplo avanzado. Tiene 11 secciones: Inicio, Proyectos, Cronograma Gantt, Mis actividades, Seguimiento diario, Entregables, Calendario, Alertas, Asistente IA, Reportes y Administración.

- **En línea:** https://alduindev.github.io/demogantt/
- **En un solo archivo:** abre `ccl-smart-events.html` con doble clic; funciona sin internet ni instalación.

## Levantar el proyecto

Requiere Node.js 22 o posterior. La aplicación está en `web/`, hecha con React, Tailwind CSS y Vite.

```
cd web
npm install
npm run dev
```

Abre http://localhost:5173. `npm test` ejecuta las pruebas, `npm run build` genera `web/dist` y `npm run build:html` vuelve a crear `ccl-smart-events.html`.

El sistema empieza vacío, con la fecha de hoy. Todo lo de la demostración está solo en el simulador, una ventana flotante aparte: "Simular en vivo" avanza un día por segundo (si no hay eventos, el equipo crea una feria), "Empezar en 0" borra todo y "Cargar ejemplo avanzado" abre Tecnosalud 2027 al 25 de agosto de 2027. La plataforma no menciona la simulación.

## Reglas del plan de trabajo

Los valores salen del plan "Agente de seguimiento Tecnosalud 2027" y se cambian en Administración, Reglas de seguimiento.

- **En riesgo:** avance 20 puntos por debajo de lo esperado, 7 días o menos sin presentar el entregable, o un bloqueo abierto.
- **Vencida:** pasó la fecha fin. Si el entregable ya se presentó, queda "En revisión" hasta que se decida.
- **Sin datos:** falta fecha, responsable o entregable.
- **Avisos:** el día de inicio; 7, 3 y 1 días antes; y el día del vencimiento, también al suplente.
- **Escalamiento:** 1 día de atraso al encargado de la feria y 3 a Gerencia, o 1 si la prioridad es alta.
- **Indicadores:** cumplimiento a tiempo, vencidas, atraso promedio, avance real frente a esperado, evidencia completa y calidad de datos. Se calculan en `kpis()`. El atraso se mide hasta el día en que se presentó el entregable aprobado.

## Organización del código

```
web/src/lib/model.js      Catálogos, perfiles, permisos y datos iniciales
web/src/lib/engine.js     Estado, permisos, estados de actividad, aprobaciones y alertas
web/src/lib/sim.js        Simulación del trabajo diario
web/src/lib/analysis.js   Holgura, actividades críticas, efecto de retrasos y recomendaciones
web/src/lib/assistant.js  Respuestas del asistente
web/src/lib/xlsx.js       Lectura del Gantt y escritura de Excel
web/src/lib/export.js     Reportes en PDF y Excel
web/src/ui/               Componentes comunes, detalle, formularios y gráficos
web/src/pages/            Pantallas
```

## Qué es real y qué está simulado

- **Reales:** las 233 actividades de Tecnosalud, sus fechas y sus responsables, tomados del Excel; la importación, los cálculos, los flujos de aprobación y las descargas.
- **Propuestos, por validar:** dependencias, prioridades, supervisores, formato de los entregables y confidencialidad. El Excel no los trae.
- **Simulados:** los archivos entregables, que se arman al abrirlos y dicen que son de demostración, el avance diario, las incidencias, los correos y el asistente, que responde con reglas y no llama a Claude.
- **Para la segunda etapa:** ingreso con contraseña, base de datos compartida, almacenamiento de archivos, envío de correos y conexión con Claude. Hoy todo se guarda en el navegador de cada persona y los permisos solo ordenan la pantalla: no protegen datos.

Para actualizar las actividades iniciales desde el Excel, ejecuta `scripts/extraer_gantt.py`. También puedes importar un Excel desde Proyectos.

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
