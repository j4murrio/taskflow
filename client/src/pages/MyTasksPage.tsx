import { boardApi, taskApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Pagination } from '@/components/ui/Pagination';
import TaskDialog from '@/features/tasks/TaskDialog';
import { Label } from '@/components/ui/Label';
import { formatTaskId } from '@/hooks/useTaskPrefix';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/lib/utils';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

type ViewMode = 'list' | 'calendar';

export default function MyTasksPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [boardFilter, setBoardFilter] = useState('');

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedTask, setSelectedTask] = useState<{ id: string; boardId: string } | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewMode>('list');
  const [sort, setSort] = useState('due_date');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');

  const limit = view === 'calendar' ? 999 : 10;

  const { data: boards = [] } = useQuery({
    queryKey: ['boards'],
    queryFn: () => boardApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const { data: tasksData, isLoading } = useQuery({
    queryKey: ['my-tasks', debouncedSearch, boardFilter, dateFrom, dateTo, page, limit],
    queryFn: () =>
      taskApi
        .getMyTasks({
          search: debouncedSearch || undefined,
          board_id: boardFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          page: view === 'calendar' ? 1 : page,
          limit,
        })
        .then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const tasks = tasksData?.data || [];
  const totalPages = tasksData ? Math.ceil(tasksData.total / limit) : 1;

  useEffect(() => { setPage(1); }, [search, boardFilter, dateFrom, dateTo, view]);

  const handleSort = (field: string) => {
    if (sort === field) {
      setOrder(order === 'asc' ? 'desc' : 'asc');
    } else {
      setSort(field);
      setOrder('asc');
    }
    setPage(1);
  };

  const sortedTasks = useMemo(() => {
    if (view !== 'list') return tasks;
    const sorted = [...tasks];
    sorted.sort((a, b) => {
      let aVal = a[sort] ?? '';
      let bVal = b[sort] ?? '';
      if (sort === 'due_date' || sort === 'created_at') {
        aVal = aVal ? new Date(aVal).getTime() : (order === 'asc' ? Infinity : -Infinity);
        bVal = bVal ? new Date(bVal).getTime() : (order === 'asc' ? Infinity : -Infinity);
      } else if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = (bVal as string).toLowerCase();
      }
      if (aVal < bVal) return order === 'asc' ? -1 : 1;
      if (aVal > bVal) return order === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [tasks, sort, order, view]);

  if (isLoading && !tasksData) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('nav.myTasks')}</h1>

      {/* View mode toggle */}
      <div className="flex items-center gap-1 bg-muted rounded-lg p-1 w-fit">
        <button
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            view === 'list'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setView('list')}
        >
          <FontAwesomeIcon icon="list" className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('tasks.listView')}</span>
        </button>
        <button
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            view === 'calendar'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setView('calendar')}
        >
          <FontAwesomeIcon icon="calendar-days" className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('tasks.calendarView')}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        <div className="space-y-1 w-full sm:flex-1 sm:max-w-xs">
          <Label className="text-xs text-muted-foreground">{t('common.search')}</Label>
          <div className="relative">
            <FontAwesomeIcon
              icon="magnifying-glass"
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              className="pl-9"
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('boards.title')}</Label>
          <Select
            value={boardFilter || '__all__'}
            onValueChange={(v) => setBoardFilter(v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[150px] sm:w-[200px]">
              <SelectValue placeholder={t('boards.title')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              {boards.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {view !== 'calendar' && (
          <>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('documents.dateFrom')}</Label>
              <Input
                type="date"
                className="w-[140px] sm:w-[160px]"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('documents.dateTo')}</Label>
              <Input
                type="date"
                className="w-[140px] sm:w-[160px]"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      {view === 'list' && (
        <ListView
          tasks={sortedTasks}
          sort={sort}
          order={order}
          onSort={handleSort}
          onTaskClick={setSelectedTask}
        />
      )}
      {view === 'calendar' && (
        <CalendarView tasks={tasks} onTaskClick={setSelectedTask} />
      )}

      {view !== 'calendar' && (
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {selectedTask && (
        <TaskDialog
          taskId={selectedTask.id}
          boardId={selectedTask.boardId}
          onClose={() => setSelectedTask(null)}
        />
      )}
    </div>
  );
}

// ─── List / Table View ───

function ListView({ tasks, sort, order, onSort, onTaskClick }) {
  const { t } = useTranslation();

  const SortHeader = ({ field, children }) => (
    <th
      className="text-left p-3 cursor-pointer hover:bg-muted/80 select-none whitespace-nowrap"
      onClick={() => onSort(field)}
    >
      {children}{' '}
      {sort === field ? (
        <FontAwesomeIcon icon={order === 'asc' ? 'arrow-up' : 'arrow-down'} className="h-3 w-3 text-primary" />
      ) : (
        <FontAwesomeIcon icon="arrow-down" className="h-3 w-3 text-muted-foreground/30" />
      )}
    </th>
  );

  if (tasks.length === 0) return <p className="text-muted-foreground">{t('tasks.noTasks')}</p>;

  return (
    <div className="border rounded-md overflow-x-auto -mx-3 sm:mx-0">
      <table className="w-full text-sm min-w-[800px]">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="text-left p-3 whitespace-nowrap text-muted-foreground">ID</th>
            <SortHeader field="title">{t('tasks.title')}</SortHeader>
            <SortHeader field="priority">{t('tasks.priority')}</SortHeader>
            <SortHeader field="board_name">{t('boards.title')}</SortHeader>
            <SortHeader field="application_name">{t('tasks.application')}</SortHeader>
            <SortHeader field="column_name">{t('tasks.status')}</SortHeader>
            <SortHeader field="due_date">{t('tasks.dueDate')}</SortHeader>
            <SortHeader field="created_at">{t('common.date')}</SortHeader>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const isOverdue = task.due_date && new Date(task.due_date) < new Date();
            return (
              <tr
                key={task.id}
                className="border-b cursor-pointer hover:bg-muted/30"
                onClick={() => onTaskClick({ id: task.id, boardId: task.board_id })}
              >
                <td className="p-3 font-mono text-sm text-muted-foreground whitespace-nowrap">
                  {task.task_number ? formatTaskId(task.task_number) : '—'}
                </td>
                <td className="p-3 font-medium">{task.title}</td>
                <td className="p-3">
                  <Badge variant={task.priority}>{t(`tasks.${task.priority.toLowerCase()}`)}</Badge>
                </td>
                <td className="p-3 text-muted-foreground">{task.board_name || '—'}</td>
                <td className="p-3 text-muted-foreground">{task.application_name || '—'}</td>
                <td className="p-3">
                  <span className="text-xs text-muted-foreground">{task.column_name || '—'}</span>
                </td>
                <td className={`p-3 ${isOverdue ? 'text-destructive font-bold' : 'text-muted-foreground'}`}>
                  {task.due_date ? formatDate(task.due_date) : '—'}
                </td>
                <td className="p-3 text-muted-foreground">{formatDate(task.created_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Calendar View ───

function CalendarView({ tasks, onTaskClick }) {
  const { t, i18n } = useTranslation();
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday-based week

  const daysInMonth = lastDay.getDate();
  const totalCells = startOffset + daysInMonth;
  const rows = Math.ceil(totalCells / 7);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Group tasks by due_date
  const tasksByDate = useMemo(() => {
    const map: Record<string, typeof tasks> = {};
    for (const task of tasks) {
      if (!task.due_date) continue;
      const d = new Date(task.due_date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!map[key]) map[key] = [];
      map[key].push(task);
    }
    return map;
  }, [tasks]);

  // Tasks without due date
  const noDueDateTasks = useMemo(() => tasks.filter((t) => !t.due_date), [tasks]);

  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'es-ES';
  const monthName = firstDay.toLocaleString(locale, { month: 'long', year: 'numeric' });

  const dayNames = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2024, 0, i + 1); // 2024-01-01 is Monday
    return d.toLocaleString(locale, { weekday: 'short' });
  });

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToday = () => setCurrentDate(new Date());

  const priorityBg = {
    CRITICAL: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-900 dark:text-red-200 dark:border-red-700',
    HIGH: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900 dark:text-orange-200 dark:border-orange-700',
    MEDIUM: 'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-900 dark:text-yellow-200 dark:border-yellow-700',
    LOW: 'bg-green-100 text-green-800 border-green-300 dark:bg-green-900 dark:text-green-200 dark:border-green-700',
  };

  return (
    <div className="space-y-4">
      {/* Calendar header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={prevMonth}>
            <FontAwesomeIcon icon="chevron-left" className="h-3 w-3" />
          </Button>
          <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={nextMonth}>
            <FontAwesomeIcon icon="chevron-right" className="h-3 w-3" />
          </Button>
          <h2 className="text-lg font-semibold capitalize">{monthName}</h2>
        </div>
        <Button variant="outline" size="sm" onClick={goToday}>
          {t('tasks.today')}
        </Button>
      </div>

      {/* Calendar grid */}
      <div className="border rounded-md overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 bg-muted/50 border-b">
          {dayNames.map((name) => (
            <div key={name} className="p-2 text-center text-xs font-medium text-muted-foreground capitalize">
              {name}
            </div>
          ))}
        </div>

        {/* Day cells */}
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid grid-cols-7 border-b last:border-b-0">
            {Array.from({ length: 7 }, (_, col) => {
              const cellIndex = row * 7 + col;
              const dayNum = cellIndex - startOffset + 1;
              const isInMonth = dayNum >= 1 && dayNum <= daysInMonth;
              const dateKey = isInMonth
                ? `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
                : '';
              const isToday = dateKey === todayStr;
              const dayTasks = isInMonth ? (tasksByDate[dateKey] || []) : [];
              const isOverdue = isInMonth && new Date(year, month, dayNum) < new Date(today.getFullYear(), today.getMonth(), today.getDate());

              return (
                <div
                  key={col}
                  className={`min-h-[60px] sm:min-h-[80px] p-1 border-r last:border-r-0 ${
                    !isInMonth ? 'bg-muted/20' : ''
                  } ${isToday ? 'bg-primary/5 ring-1 ring-inset ring-primary/20' : ''}`}
                >
                  {isInMonth && (
                    <>
                      <div className={`text-xs font-medium mb-0.5 ${
                        isToday ? 'text-primary font-bold' : isOverdue ? 'text-muted-foreground' : ''
                      }`}>
                        {dayNum}
                      </div>
                      <div className="space-y-0.5">
                        {dayTasks.slice(0, 3).map((task) => (
                          <div
                            key={task.id}
                            className={`text-[11px] leading-tight px-1 py-0.5 rounded border cursor-pointer truncate hover:opacity-80 transition-opacity ${priorityBg[task.priority] || 'bg-muted text-foreground border-border'}`}
                            title={task.title}
                            onClick={() => onTaskClick({ id: task.id, boardId: task.board_id })}
                          >
                            {task.title}
                          </div>
                        ))}
                        {dayTasks.length > 3 && (
                          <div className="text-[10px] text-muted-foreground px-1">
                            +{dayTasks.length - 3}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Tasks without due date */}
      {noDueDateTasks.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            {t('tasks.dueDate')}: —  ({noDueDateTasks.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {noDueDateTasks.map((task) => (
              <span
                key={task.id}
                className={`inline-flex items-center text-xs px-2 py-0.5 rounded border cursor-pointer hover:opacity-80 transition-opacity ${priorityBg[task.priority] || 'bg-muted text-foreground border-border'}`}
                onClick={() => onTaskClick({ id: task.id, boardId: task.board_id })}
              >
                {task.task_number ? `${formatTaskId(task.task_number)} ` : ''}{task.title}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
