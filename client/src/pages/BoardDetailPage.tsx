import { applicationApi, boardApi, columnApi, companyApi, exportApi, taskApi, userApi } from '@/api';
import { ALL_PRIORITIES, BoardStatus } from '@/constants';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/Select';
import KanbanColumn from '@/features/boards/KanbanColumn';
import CloseTaskDialog from '@/features/tasks/CloseTaskDialog';
import CreateTaskDialog from '@/features/tasks/CreateTaskDialog';
import TaskDialog from '@/features/tasks/TaskDialog';
import TaskListView from '@/features/tasks/TaskListView';
import { CloseBoardDialog } from '@/pages/BoardsPage';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import { useAuthStore } from '@/store/authStore';
import { useBoardStore } from '@/store/boardStore';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  MeasuringStrategy,
  pointerWithin,
  PointerSensor,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import TaskCard from '@/features/boards/TaskCard';

export default function BoardDetailPage() {
  const { id: boardId } = useParams();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuth();
  const { joinBoard, leaveBoard, socket } = useSocket();
  const { filters, setFilter, clearFilters } = useBoardStore();
  const setUser = useAuthStore((s: any) => s.setUser);
  const [viewMode, setViewMode] = useState('kanban');
  const [selectedTask, setSelectedTask] = useState(null);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [createInColumn, setCreateInColumn] = useState(null);
  const [showEditBoard, setShowEditBoard] = useState(false);
  const [showCloseBoard, setShowCloseBoard] = useState(false);
  const [showDeleteBoard, setShowDeleteBoard] = useState(false);
  const [pendingClose, setPendingClose] = useState<any>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const [activeId, setActiveId] = useState(null);
  const [localTasksByColumn, setLocalTasksByColumn] = useState({});
  const localTasksRef = useRef(localTasksByColumn);
  const lastOverId = useRef(null);
  const columnIdsRef = useRef(new Set());
  const startColumnRef = useRef(null);
  const prevActiveIdRef = useRef(null);

  // Helper: update local state AND keep ref in sync
  const updateLocalTasks = useCallback((updater) => {
    setLocalTasksByColumn((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      localTasksRef.current = next;
      return next;
    });
  }, []);

  const { data: board } = useQuery({
    queryKey: ['board', boardId],
    queryFn: () => boardApi.getById(boardId).then((r) => r.data),
  });

  const { data: columns = [] } = useQuery({
    queryKey: ['columns', boardId],
    queryFn: () => columnApi.getByBoard(boardId).then((r) => r.data),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', boardId, filters],
    queryFn: () => taskApi.getByBoard(boardId, filters).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications', boardId],
    queryFn: () => applicationApi.getByBoard(boardId).then((r) => r.data),
  });

  const moveMutation = useMutation({
    mutationFn: ({ taskId, column_id, position }) => taskApi.move(taskId, { column_id, position }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['tasks', boardId] }),
  });

  const deleteBoardMutation = useMutation({
    mutationFn: () => boardApi.remove(boardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] });
      navigate('/boards', { state: { skipDefault: true } });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: string | null) =>
      userApi.updateProfile({ default_board_id: id }),
    onSuccess: (res) => {
      setUser({ ...user, default_board_id: res.data.default_board_id });
    },
  });

  const isDefaultBoard = user?.default_board_id === boardId;

  useEffect(() => {
    if (boardId) joinBoard(boardId);
    return () => {
      if (boardId) leaveBoard(boardId);
    };
  }, [boardId, joinBoard, leaveBoard]);

  // Listen for real-time updates
  useEffect(() => {
    if (!socket) return;

    const handleTaskCreated = () => queryClient.invalidateQueries({ queryKey: ['tasks', boardId] });
    const handleTaskUpdated = () => queryClient.invalidateQueries({ queryKey: ['tasks', boardId] });
    const handleTaskMoved = () => queryClient.invalidateQueries({ queryKey: ['tasks', boardId] });
    const handleTaskDeleted = () => queryClient.invalidateQueries({ queryKey: ['tasks', boardId] });

    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:moved', handleTaskMoved);
    socket.on('task:deleted', handleTaskDeleted);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:moved', handleTaskMoved);
      socket.off('task:deleted', handleTaskDeleted);
    };
  }, [socket, boardId, queryClient]);

  // Memoize serverTasksByColumn so it's stable across renders
  const serverTasksByColumn = useMemo(() => {
    const result = {};
    columns.forEach((col) => {
      result[col.id] = tasks
        .filter((t) => t.column_id === col.id)
        .sort((a, b) => a.position - b.position);
    });
    return result;
  }, [tasks, columns]);

  // Keep columnIds ref in sync
  useEffect(() => {
    columnIdsRef.current = new Set(columns.map((c) => c.id));
  }, [columns]);

  // Sync local state from server — skip the render right after drag ends
  // so the optimistic position is preserved until the server confirms
  useEffect(() => {
    if (activeId) return;
    const wasDragging = prevActiveIdRef.current !== null;
    prevActiveIdRef.current = activeId;
    if (wasDragging) return;
    updateLocalTasks(serverTasksByColumn);
  }, [serverTasksByColumn, activeId, updateLocalTasks]);

  const tasksByColumn = localTasksByColumn;

  // Find which column contains an id — reads from ref for always-latest data
  const findColumn = useCallback(
    (id) => {
      if (columnIdsRef.current.has(id)) return id;
      const data = localTasksRef.current;
      for (const colId of Object.keys(data)) {
        if (data[colId]?.some((t) => t.id === id)) return colId;
      }
      return null;
    },
    [],
  );

  // Collision detection: pointerWithin → rectIntersection → lastOverId fallback
  // Filter out the active dragging item to avoid self-collision
  const collisionDetection = useCallback(
    (args) => {
      const filterSelf = (collisions) =>
        collisions.filter((c) => c.id !== args.active.id);

      const pointer = filterSelf(pointerWithin(args));
      if (pointer.length > 0) {
        lastOverId.current = pointer[0].id;
        return pointer;
      }

      const rect = filterSelf(rectIntersection(args));
      if (rect.length > 0) {
        lastOverId.current = rect[0].id;
        return rect;
      }

      if (lastOverId.current) {
        return [{ id: lastOverId.current }];
      }
      return [];
    },
    [],
  );

  const handleDragStart = useCallback(
    (event) => {
      startColumnRef.current = findColumn(event.active.id);
      setActiveId(event.active.id);
      updateLocalTasks({ ...serverTasksByColumn });
    },
    [serverTasksByColumn, updateLocalTasks, findColumn],
  );

  const handleDragOver = useCallback(
    (event) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const activeColumn = findColumn(active.id);
      const overColumn = findColumn(over.id);

      if (!activeColumn || !overColumn || activeColumn === overColumn) return;

      updateLocalTasks((prev) => {
        const activeItems = [...(prev[activeColumn] || [])];
        const overItems = [...(prev[overColumn] || [])];

        const activeIndex = activeItems.findIndex((t) => t.id === active.id);
        if (activeIndex === -1) return prev;

        const [movedTask] = activeItems.splice(activeIndex, 1);

        // Insert at the position of the hovered task, or at end if hovering over column
        const overIndex = overItems.findIndex((t) => t.id === over.id);
        const insertIndex = overIndex >= 0 ? overIndex : overItems.length;

        overItems.splice(insertIndex, 0, movedTask);

        return {
          ...prev,
          [activeColumn]: activeItems,
          [overColumn]: overItems,
        };
      });
    },
    [findColumn, updateLocalTasks],
  );

  // Helper: execute move or show close dialog if target is a closed column
  const executeMove = useCallback(
    (taskId, columnId, position) => {
      const targetCol = columns.find((c) => c.id === columnId);
      const task = tasks.find((t) => t.id === taskId);
      if (targetCol?.is_closed_state && task && startColumnRef.current !== columnId) {
        setPendingClose({ taskId, columnId, position, task });
      } else {
        moveMutation.mutate({ taskId, column_id: columnId, position });
      }
    },
    [columns, tasks, moveMutation],
  );

  const handleDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      setActiveId(null);
      lastOverId.current = null;

      if (!over) return;

      const current = localTasksRef.current;
      const isCol = (id) => columnIdsRef.current.has(id);

      const findCol = (id) => {
        if (isCol(id)) return id;
        for (const colId of Object.keys(current)) {
          if (current[colId]?.some((t) => t.id === id)) return colId;
        }
        return null;
      };

      const activeColumn = findCol(active.id);
      const overColumn = isCol(over.id) ? over.id : findCol(over.id);

      if (!activeColumn || !overColumn) return;

      if (activeColumn === overColumn) {
        const items = current[activeColumn] || [];
        const oldIndex = items.findIndex((t) => t.id === active.id);

        if (isCol(over.id)) {
          // Dropped on column container (not on a specific task)
          const movedCrossColumn = startColumnRef.current && startColumnRef.current !== activeColumn;
          if (movedCrossColumn && oldIndex >= 0) {
            executeMove(active.id, overColumn, oldIndex);
          }
          return;
        }

        // Dropped on a task — reorder within column
        const newIndex = items.findIndex((t) => t.id === over.id);
        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          const newItems = arrayMove(items, oldIndex, newIndex);
          updateLocalTasks((prev) => ({ ...prev, [activeColumn]: newItems }));
          executeMove(active.id, activeColumn, newIndex);
        } else if (startColumnRef.current && startColumnRef.current !== activeColumn && oldIndex >= 0) {
          // Cross-column move but dropped on itself (same index) — still persist the column change
          executeMove(active.id, activeColumn, oldIndex);
        }
      } else {
        // Cross-column: handleDragOver already moved the task, persist its position
        const overItems = current[overColumn] || [];
        const position = overItems.findIndex((t) => t.id === active.id);
        executeMove(active.id, overColumn, position >= 0 ? position : overItems.length);
      }
    },
    [executeMove, updateLocalTasks],
  );

  const handleDragCancel = useCallback(() => {
    setActiveId(null);
    lastOverId.current = null;
  }, []);

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) : null;
  const activeColumnId = activeId ? findColumn(activeId) : null;
  const activeColumnColor = activeColumnId ? columns.find((c) => c.id === activeColumnId)?.color || '#6b7280' : undefined;

  const isClosed = board?.status === BoardStatus.CLOSED;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Back to boards link */}
      <button
        className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
        onClick={() => navigate('/boards', { state: { skipDefault: true } })}
      >
        <FontAwesomeIcon icon="arrow-left" className="h-3 w-3" />
        {t('boards.backToBoards')}
      </button>

      {/* Read-only banner */}
      {isClosed && (
        <div className="bg-muted border rounded-md px-4 py-2 flex items-center gap-2 text-sm text-muted-foreground">
          <FontAwesomeIcon icon="lock" className="h-4 w-4" />
          <span>{t('boards.closed')} — {t('boards.readOnly')}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-bold truncate">{board?.name || ''}</h1>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 flex-shrink-0"
            title={isDefaultBoard ? t('boards.removeDefault') : t('boards.setDefault')}
            onClick={() => setDefaultMutation.mutate(isDefaultBoard ? null : boardId!)}
          >
            <FontAwesomeIcon
              icon="star"
              className={`h-4 w-4 ${isDefaultBoard ? 'text-yellow-500' : 'text-muted-foreground'}`}
            />
          </Button>
          {isAdmin() && !isClosed && (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0" onClick={() => setShowEditBoard(true)}>
                <FontAwesomeIcon icon="pen" className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 flex-shrink-0"
                title={t('boards.closeBoard')}
                onClick={() => setShowCloseBoard(true)}
              >
                <FontAwesomeIcon icon="lock" className="h-4 w-4 text-muted-foreground" />
              </Button>
            </>
          )}
          {isAdmin() && isClosed && (
            <ReopenBoardButton boardId={boardId} />
          )}
          {isAdmin() && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 flex-shrink-0"
              title={t('boards.deleteBoard')}
              onClick={() => setShowDeleteBoard(true)}
            >
              <FontAwesomeIcon icon="trash" className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {!isClosed && (
            <Button
              size="sm"
              onClick={() => {
                setCreateInColumn(null);
                setShowCreateTask(true);
              }}
            >
              <FontAwesomeIcon icon="plus" className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">{t('tasks.createTask')}</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              const res = await exportApi.exportBoard(boardId, i18n.language);
              const url = window.URL.createObjectURL(new Blob([res.data]));
              const a = document.createElement('a');
              a.href = url;
              a.download = `${board?.name || 'board'}_tasks.xlsx`;
              a.click();
              window.URL.revokeObjectURL(url);
            }}
          >
            <FontAwesomeIcon icon="download" className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">Excel</span>
          </Button>
        </div>
      </div>

      {/* View mode toggle */}
      <div className="flex items-center gap-1 bg-muted rounded-lg p-1 w-fit">
        <button
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            viewMode === 'kanban'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setViewMode('kanban')}
        >
          <FontAwesomeIcon icon="columns" className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('tasks.kanbanView')}</span>
        </button>
        <button
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            viewMode === 'list'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setViewMode('list')}
        >
          <FontAwesomeIcon icon="list" className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('tasks.listView')}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        <div className="space-y-1 w-full sm:flex-1 sm:max-w-xs">
          <Label className="text-xs text-muted-foreground">{t('common.search')}</Label>
          <div className="relative">
            <FontAwesomeIcon icon="magnifying-glass" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder={t('common.search')}
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('tasks.application')}</Label>
          <Select
            value={filters.application_id || '__all__'}
            onValueChange={(v) => setFilter('application_id', v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[140px] sm:w-[180px]">
              <SelectValue placeholder={t('tasks.filterByApplication')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              {applications.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('tasks.priority')}</Label>
          <Select
            value={filters.priority || '__all__'}
            onValueChange={(v) => setFilter('priority', v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[120px] sm:w-[150px]">
              <SelectValue placeholder={t('tasks.filterByPriority')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              {ALL_PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>{t(`tasks.${p.toLowerCase()}`)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant={filters.assignee_id ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilter('assignee_id', filters.assignee_id ? '' : user?.id)}
        >
          {filters.assignee_id ? t('tasks.filterByMe') + ' ✓' : t('tasks.filterByMe')}
        </Button>
        <Button
          variant={filters.hideClosed ? 'default' : 'outline'}
          size="sm"
          onClick={() => setFilter('hideClosed', !filters.hideClosed)}
        >
          {filters.hideClosed ? t('tasks.hideClosed') + ' ✓' : t('tasks.hideClosed')}
        </Button>
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          {t('common.clearFilters')}
        </Button>
      </div>

      {/* Board content */}
      {viewMode === 'kanban' ? (
        <DndContext
          sensors={isClosed ? [] : sensors}
          collisionDetection={collisionDetection}
          onDragStart={isClosed ? undefined : handleDragStart}
          onDragOver={isClosed ? undefined : handleDragOver}
          onDragEnd={isClosed ? undefined : handleDragEnd}
          onDragCancel={handleDragCancel}
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        >
          <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-4 -mx-3 px-3 sm:-mx-0 sm:px-0" style={{ minHeight: '50vh' }}>
            {columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                tasks={tasksByColumn[column.id] || []}
                onTaskClick={setSelectedTask}
                onAddTask={isClosed ? undefined : () => {
                  setCreateInColumn(column.id);
                  setShowCreateTask(true);
                }}
                userRole={user?.role}
                userId={user?.id}
              />
            ))}
          </div>
          <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
            {activeTask ? (
              <TaskCard task={activeTask} onClick={() => {}} isOverlay overlayColor={activeColumnColor} />
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <TaskListView boardId={boardId} onTaskClick={setSelectedTask} filters={filters} />
      )}

      {selectedTask && (
        <TaskDialog taskId={selectedTask} boardId={boardId} readOnly={isClosed} onClose={() => setSelectedTask(null)} />
      )}

      {showCreateTask && !isClosed && (
        <CreateTaskDialog
          boardId={boardId}
          columnId={createInColumn}
          columns={columns}
          modules={applications}
          onClose={() => {
            setShowCreateTask(false);
            setCreateInColumn(null);
          }}
        />
      )}

      {showEditBoard && board && (
        <EditBoardDialog board={board} onClose={() => setShowEditBoard(false)} />
      )}

      {showCloseBoard && board && (
        <CloseBoardDialog board={board} onClose={() => setShowCloseBoard(false)} />
      )}

      {pendingClose && (
        <CloseTaskDialog
          taskTitle={pendingClose.task.title}
          estimatedHours={pendingClose.task.estimated_hours || 0}
          currentDedicatedHours={pendingClose.task.dedicated_hours || 0}
          onConfirm={async (hours) => {
            await taskApi.update(pendingClose.taskId, { dedicated_hours: hours });
            moveMutation.mutate({
              taskId: pendingClose.taskId,
              column_id: pendingClose.columnId,
              position: pendingClose.position,
            });
            setPendingClose(null);
          }}
          onCancel={() => {
            // Revert optimistic local state
            updateLocalTasks(serverTasksByColumn);
            setPendingClose(null);
          }}
        />
      )}

      {showDeleteBoard && board && (
        <Dialog open onOpenChange={() => setShowDeleteBoard(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('boards.deleteBoard')}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {t('boards.deleteBoardConfirm', { name: board.name })}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDeleteBoard(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => deleteBoardMutation.mutate()}
                disabled={deleteBoardMutation.isPending}
              >
                {t('common.delete')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function EditBoardDialog({ board, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: board.name || '',
    description: board.description || '',
    start_date: board.start_date ? board.start_date.split('T')[0] : '',
    end_date: board.end_date ? board.end_date.split('T')[0] : '',
    company_ids: (board.companies || []).map((c) => c.id),
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const toggleCompany = (id) => {
    setForm((prev) => ({
      ...prev,
      company_ids: prev.company_ids.includes(id)
        ? prev.company_ids.filter((c) => c !== id)
        : [...prev.company_ids, id],
    }));
  };

  const { data: serverColumns = [] } = useQuery({
    queryKey: ['columns', board.id],
    queryFn: () => columnApi.getByBoard(board.id).then((r) => r.data),
  });

  // Unified local column list: existing (with _id) + new (with _tempId)
  const [localColumns, setLocalColumns] = useState(null);
  const [deletedIds, setDeletedIds] = useState([]);

  // Sync from server on first load
  if (localColumns === null && serverColumns.length > 0) {
    setLocalColumns(serverColumns.map((c) => ({
      _id: c.id,
      name: c.name,
      color: c.color,
      is_closed_state: c.is_closed_state,
      is_initial_state: c.is_initial_state || false,
    })));
  }

  const cols = localColumns || [];

  const updateCol = (index, field, value) => {
    setLocalColumns(cols.map((col, i) => {
      if (i === index) {
        const updated = { ...col, [field]: value };
        if (field === 'is_initial_state' && value) updated.is_closed_state = false;
        if (field === 'is_closed_state' && value) updated.is_initial_state = false;
        return updated;
      }
      if ((field === 'is_closed_state' || field === 'is_initial_state') && value) {
        return { ...col, [field]: false };
      }
      return col;
    }));
  };

  const addCol = () => {
    setLocalColumns([...cols, {
      _tempId: Date.now(),
      name: '',
      color: '#6b7280',
      is_closed_state: false,
      is_initial_state: false,
    }]);
  };

  const removeCol = (index) => {
    const col = cols[index];
    if (col._id) setDeletedIds([...deletedIds, col._id]);
    setLocalColumns(cols.filter((_, i) => i !== index));
  };

  const moveCol = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= cols.length) return;
    const next = [...cols];
    [next[index], next[target]] = [next[target], next[index]];
    setLocalColumns(next);
  };

  const updateBoardMutation = useMutation({
    mutationFn: (data) => boardApi.update(board.id, data),
  });

  const updateColumnMutation = useMutation({
    mutationFn: ({ id, data }) => columnApi.update(id, data),
  });

  const createColumnMutation = useMutation({
    mutationFn: (data) => columnApi.create(board.id, data),
  });

  const deleteColumnMutation = useMutation({
    mutationFn: (id) => columnApi.remove(id),
  });

  const reorderMutation = useMutation({
    mutationFn: (orderedIds) => columnApi.reorder(board.id, orderedIds),
  });

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Update board info (include company_ids)
      await updateBoardMutation.mutateAsync({
        name: form.name,
        description: form.description,
        start_date: form.start_date,
        end_date: form.end_date,
        company_ids: form.company_ids,
      });

      // Delete removed columns
      for (const id of deletedIds) {
        try { await deleteColumnMutation.mutateAsync(id); } catch { /* has tasks */ }
      }

      // Update existing columns and create new ones
      const finalIds = [];
      for (const col of cols) {
        if (col._id) {
          // Existing: find original to compute diff
          const orig = serverColumns.find((c) => c.id === col._id);
          const updates = {};
          if (col.name !== orig?.name) updates.name = col.name;
          if (col.color !== orig?.color) updates.color = col.color;
          if (col.is_closed_state !== orig?.is_closed_state) updates.is_closed_state = col.is_closed_state;
          if (col.is_initial_state !== (orig?.is_initial_state || false)) updates.is_initial_state = col.is_initial_state;
          if (Object.keys(updates).length > 0) {
            await updateColumnMutation.mutateAsync({ id: col._id, data: updates });
          }
          finalIds.push(col._id);
        } else if (col.name.trim()) {
          // New column
          const created = await createColumnMutation.mutateAsync({
            name: col.name,
            color: col.color,
            is_closed_state: col.is_closed_state,
            is_initial_state: col.is_initial_state,
          });
          finalIds.push(created.data?.id || created.id);
        }
      }

      // Reorder
      if (finalIds.length > 0) {
        await reorderMutation.mutateAsync(finalIds);
      }

      queryClient.invalidateQueries({ queryKey: ['board', board.id] });
      queryClient.invalidateQueries({ queryKey: ['boards'] });
      queryClient.invalidateQueries({ queryKey: ['columns', board.id] });
      queryClient.invalidateQueries({ queryKey: ['applications', board.id] });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('boards.editBoard')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('boards.boardName')}</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>{t('boards.description')}</Label>
            <textarea
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[60px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('boards.startDate')}</Label>
              <Input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('boards.endDate')}</Label>
              <Input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </div>
          </div>

          {/* Company selector */}
          <div className="space-y-2">
            <Label>{t('boards.companies')}</Label>
            <div className="flex flex-wrap gap-2 p-2 border rounded-md min-h-[40px]">
              {companies.map((c) => (
                <Badge
                  key={c.id}
                  variant={form.company_ids.includes(c.id) ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => toggleCompany(c.id)}
                >
                  {c.name}
                </Badge>
              ))}
            </div>
          </div>

          {/* Column management */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t('boards.columns')}</Label>
              <Button type="button" variant="ghost" size="sm" onClick={addCol}>
                <FontAwesomeIcon icon="plus" className="h-3 w-3 mr-1" />
                {t('boards.addColumn')}
              </Button>
            </div>
            <div className="space-y-2">
              {cols.map((col, i) => (
                <div key={col._id || col._tempId} className="flex items-center gap-1.5">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      className="h-4 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                      disabled={i === 0}
                      onClick={() => moveCol(i, -1)}
                    >
                      <FontAwesomeIcon icon="arrow-up" className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      className="h-4 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                      disabled={i === cols.length - 1}
                      onClick={() => moveCol(i, 1)}
                    >
                      <FontAwesomeIcon icon="arrow-down" className="h-2.5 w-2.5" />
                    </button>
                  </div>
                  <input
                    type="color"
                    className="w-8 h-8 rounded border border-input cursor-pointer shrink-0"
                    value={col.color}
                    onChange={(e) => updateCol(i, 'color', e.target.value)}
                  />
                  <Input
                    className="flex-1 min-w-0"
                    placeholder={t('boards.columnName')}
                    value={col.name}
                    onChange={(e) => updateCol(i, 'name', e.target.value)}
                  />
                  <label className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap cursor-pointer" title={t('boards.initialState')}>
                    <input
                      type="radio"
                      name="edit_initial_state"
                      checked={col.is_initial_state}
                      onChange={() => updateCol(i, 'is_initial_state', true)}
                    />
                    {t('boards.initialState')}
                  </label>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap cursor-pointer" title={t('boards.closedState')}>
                    <input
                      type="radio"
                      name="edit_closed_state"
                      checked={col.is_closed_state}
                      onChange={() => updateCol(i, 'is_closed_state', true)}
                    />
                    {t('boards.closedState')}
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-destructive shrink-0"
                    onClick={() => {
                      if (col._id) {
                        if (window.confirm(t('common.confirmDelete'))) removeCol(i);
                      } else {
                        removeCol(i);
                      }
                    }}
                  >
                    <FontAwesomeIcon icon={col._id ? 'trash' : 'xmark'} className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button onClick={handleSave} disabled={!form.name || form.company_ids.length === 0 || saving}>
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
