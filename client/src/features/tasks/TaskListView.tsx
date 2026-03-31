import { taskApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Pagination } from '@/components/ui/Pagination';
import { formatTaskId } from '@/hooks/useTaskPrefix';
import { formatDate } from '@/lib/utils';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function TaskListView({ boardId, onTaskClick, filters = {} }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('position');
  const [order, setOrder] = useState('asc');

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks-list', boardId, page, sort, order, filters],
    queryFn: () =>
      taskApi
        .getByBoardPaginated(boardId, { page, limit: 10, sort, order, ...filters })
        .then((r) => r.data),
  });

  const tasks = data?.tasks || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / (data?.limit || 10));

  const handleSort = (field) => {
    if (sort === field) {
      setOrder(order === 'asc' ? 'desc' : 'asc');
    } else {
      setSort(field);
      setOrder('asc');
    }
    setPage(1);
  };

  const SortHeader = ({ field, children }) => (
    <th
      className="text-left p-3 cursor-pointer hover:bg-muted/80 select-none whitespace-nowrap"
      onClick={() => handleSort(field)}
    >
      {children}{' '}
      {sort === field ? (
        <FontAwesomeIcon
          icon={order === 'asc' ? 'arrow-up' : 'arrow-down'}
          className="h-3 w-3 text-primary"
        />
      ) : (
        <FontAwesomeIcon icon="arrow-down" className="h-3 w-3 text-muted-foreground/30" />
      )}
    </th>
  );

  if (isLoading) return <div>{t('common.loading')}</div>;

  return (
    <div className="space-y-4">
      <div className="border rounded-md overflow-x-auto -mx-3 sm:mx-0">
        <table className="w-full text-sm min-w-[700px]">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left p-3 whitespace-nowrap text-muted-foreground">ID</th>
              <SortHeader field="title">{t('tasks.title')}</SortHeader>
              <SortHeader field="priority">{t('tasks.priority')}</SortHeader>
              <SortHeader field="application_name">{t('tasks.application')}</SortHeader>
              <SortHeader field="assignee_name">{t('tasks.assignee')}</SortHeader>
              <SortHeader field="responsible_name">{t('tasks.responsible')}</SortHeader>
              <SortHeader field="due_date">{t('tasks.dueDate')}</SortHeader>
              <SortHeader field="created_at">{t('common.date')}</SortHeader>
              <SortHeader field="column_name">{t('tasks.status')}</SortHeader>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => {
              const isOverdue = task.due_date && new Date(task.due_date) < new Date();
              return (
                <tr
                  key={task.id}
                  className="border-b cursor-pointer hover:bg-muted/30"
                  onClick={() => onTaskClick(task.id)}
                >
                  <td className="p-3 font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {task.task_number ? formatTaskId(task.task_number) : '—'}
                  </td>
                  <td className="p-3 font-medium">{task.title}</td>
                  <td className="p-3">
                    <Badge variant={task.priority}>
                      {t(`tasks.${task.priority.toLowerCase()}`)}
                    </Badge>
                  </td>
                  <td className="p-3 text-muted-foreground">{task.application_name || '—'}</td>
                  <td className="p-3 text-muted-foreground">{task.assignee_name || '—'}</td>
                  <td className="p-3 text-muted-foreground">{task.responsible_name || '—'}</td>
                  <td
                    className={`p-3 ${isOverdue ? 'text-destructive font-bold' : 'text-muted-foreground'}`}
                  >
                    {task.due_date ? formatDate(task.due_date) : '—'}
                  </td>
                  <td className="p-3 text-muted-foreground">{formatDate(task.created_at)}</td>
                  <td className="p-3">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                      style={{ backgroundColor: task.column_color || '#6b7280' }}
                    >
                      {task.column_name}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages || 1} onPageChange={setPage} />
    </div>
  );
}
