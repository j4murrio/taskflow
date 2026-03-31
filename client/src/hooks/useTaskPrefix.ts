// Prefijo único de la aplicación para los IDs de tarea.
// Cambiar aquí si se necesita otro prefijo (ej: 'PRJ', 'TK', etc.)
export const TASK_PREFIX = 'TF';

export function formatTaskId(taskNumber: number) {
  return `${TASK_PREFIX}-${taskNumber}`;
}
