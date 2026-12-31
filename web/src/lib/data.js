import datos from '../../../data/actividades.json' with { type: 'json' }

// La aplicación sigue solo Tecnosalud; el Gantt también trae Expodrinks ('exp').
export default { ...datos, acts: datos.acts.filter(([feria]) => feria === 'tec') }
