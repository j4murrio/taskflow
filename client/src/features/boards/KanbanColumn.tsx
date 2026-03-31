import { Button } from '@/components/ui/Button';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import TaskCard from './TaskCard';

export default function KanbanColumn({ column, tasks, onTaskClick, onAddTask, userRole, userId }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col w-64 sm:w-72 flex-shrink-0 rounded-lg bg-muted/50 ${isOver ? 'ring-2 ring-primary' : ''}`}
    >
      <div
        className="flex items-center justify-between px-3 py-2 rounded-t-lg"
        style={{ borderTop: `3px solid ${column.color || '#6b7280'}` }}
      >
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-sm">{column.name}</h3>
          <span className="text-xs text-muted-foreground bg-background rounded-full px-2 py-0.5">
            {tasks.length}
          </span>
        </div>
        {onAddTask && (
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onAddTask}>
            <FontAwesomeIcon icon="plus" className="h-3 w-3" />
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-[100px]">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onClick={() => onTaskClick(task.id)}
              isMyModule={
                userRole === 'MODULE_RESPONSIBLE' && task.module_responsible_id === userId
              }
            />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}
