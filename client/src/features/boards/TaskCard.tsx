import { Badge } from '@/components/ui/Badge';
import { formatTaskId } from '@/hooks/useTaskPrefix';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { formatDate } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const PRIORITY_LABELS = { LOW: 'tasks.low', MEDIUM: 'tasks.medium', HIGH: 'tasks.high', CRITICAL: 'tasks.critical' };

export default function TaskCard({ task, onClick, isMyModule, isOverlay = false, overlayColor }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const overlayStyle = isOverlay
    ? { border: '2px solid hsl(var(--primary))', boxShadow: '0 4px 12px hsl(var(--primary) / 0.3)' }
    : undefined;

  const isOverdue = task.due_date && new Date(task.due_date) < new Date();

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? overlayStyle : style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      className={`rounded-md bg-background p-3 shadow-sm border cursor-pointer transition-shadow ${
        isOverlay ? 'shadow-lg rotate-[2deg]' : 'hover:shadow-md'
      } ${isMyModule && !isOverlay ? 'ring-1 ring-primary/30' : ''}`}
      onClick={isOverlay ? undefined : onClick}
    >
      {task.task_number && (
        <span className="text-xs text-muted-foreground font-mono">
          {formatTaskId(task.task_number)}
        </span>
      )}
      <p className="text-sm font-medium mb-2 line-clamp-2">{task.title}</p>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={task.priority} className="text-[10px] px-1.5 py-0">
          {t(PRIORITY_LABELS[task.priority] || task.priority)}
        </Badge>

        {task.application_name && (
          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {task.application_name}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
        {task.assignee_name && (
          <span className="flex items-center gap-1">
            <FontAwesomeIcon icon="user" className="h-3 w-3" />
            {task.assignee_name}
          </span>
        )}
        {task.due_date && (
          <span
            className={`flex items-center gap-1 ${isOverdue ? 'text-destructive font-bold' : ''}`}
          >
            <FontAwesomeIcon icon="calendar" className="h-3 w-3" />
            {formatDate(task.due_date)}
          </span>
        )}
      </div>
    </div>
  );
}
