import { boardApi, companyApi, taskApi, userApi } from '@/api';
import { BoardStatus } from '@/constants';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MultiSelectSearch } from '@/components/ui/MultiSelectSearch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Pagination } from '@/components/ui/Pagination';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/store/authStore';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate } from '@/lib/utils';

export default function BoardsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);
  const [showCreate, setShowCreate] = useState(false);
  const [closingBoard, setClosingBoard] = useState(null);
  const [deletingBoard, setDeletingBoard] = useState(null);
  const [nameFilter, setNameFilter] = useState('');
  const debouncedNameFilter = useDebouncedValue(nameFilter);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [hideClosed, setHideClosed] = useState(true);
  const [page, setPage] = useState(1);

  // Redirect to default board if set (unless user explicitly came back)
  useEffect(() => {
    if (user?.default_board_id && !location.state?.skipDefault) {
      navigate(`/boards/${user.default_board_id}`, { replace: true });
    }
  }, []);

  const { data: boardsData, isLoading } = useQuery({
    queryKey: ['boards', hideClosed ? 'open' : 'all', debouncedNameFilter, dateFrom, dateTo, page],
    queryFn: () => {
      const params: Record<string, string> = { page: String(page), limit: '20' };
      if (!hideClosed) params.show_all = 'true';
      if (debouncedNameFilter) params.name = debouncedNameFilter;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      return boardApi.getAll(params).then((r) => r.data);
    },
    placeholderData: keepPreviousData,
  });

  const boards = boardsData?.data || [];
  const totalPages = boardsData ? Math.ceil(boardsData.total / 20) : 1;

  const setDefaultMutation = useMutation({
    mutationFn: (boardId) =>
      userApi.updateProfile({ default_board_id: boardId }),
    onSuccess: (res) => {
      setUser({ ...user, default_board_id: res.data.default_board_id });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => boardApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] });
      setDeletingBoard(null);
    },
  });

  useEffect(() => { setPage(1); }, [nameFilter, dateFrom, dateTo, hideClosed]);

  if (isLoading && !boardsData) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('boards.title')}</h1>
        {isAdmin() && (
          <Button onClick={() => setShowCreate(true)}>
            <FontAwesomeIcon icon="plus" className="mr-2 h-4 w-4" />
            {t('boards.createBoard')}
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        <div className="space-y-1 w-full sm:flex-1 sm:max-w-xs">
          <Label className="text-xs text-muted-foreground">{t('common.search')}</Label>
          <div className="relative">
            <FontAwesomeIcon
              icon="magnifying-glass"
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
            />
            <Input
              className="pl-9"
              placeholder={t('boards.filterByName')}
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('documents.dateFrom')}</Label>
          <Input
            type="date"
            className="w-[150px]"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('documents.dateTo')}</Label>
          <Input
            type="date"
            className="w-[150px]"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
        <Button
          variant={hideClosed ? 'default' : 'outline'}
          size="sm"
          onClick={() => setHideClosed(!hideClosed)}
        >
          {hideClosed ? t('boards.hideClosed') + ' ✓' : t('boards.hideClosed')}
        </Button>
        {(dateFrom || dateTo) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setDateFrom(''); setDateTo(''); }}
          >
            <FontAwesomeIcon icon="xmark" className="h-3 w-3 mr-1" />
            {t('common.clearFilters')}
          </Button>
        )}
      </div>

      {boards.length === 0 ? (
        <p className="text-muted-foreground">{t('boards.noBoards')}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => (
            <Card
              key={board.id}
              className={`cursor-pointer hover:shadow-md transition-shadow relative ${
                board.status === BoardStatus.CLOSED ? 'opacity-70' : ''
              }`}
              onClick={() => navigate(`/boards/${board.id}`)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    {board.status === BoardStatus.CLOSED && (
                      <FontAwesomeIcon icon="lock" className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    {board.name}
                  </CardTitle>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {board.status === BoardStatus.OPEN && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        title={
                          user?.default_board_id === board.id
                            ? t('boards.removeDefault')
                            : t('boards.setDefault')
                        }
                        onClick={() =>
                          setDefaultMutation.mutate(
                            user?.default_board_id === board.id ? null : board.id,
                          )
                        }
                      >
                        <FontAwesomeIcon
                          icon="star"
                          className={`h-3.5 w-3.5 ${
                            user?.default_board_id === board.id
                              ? 'text-yellow-500'
                              : 'text-muted-foreground'
                          }`}
                        />
                      </Button>
                    )}
                    {isAdmin() && board.status === BoardStatus.OPEN && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        title={t('boards.closeBoard')}
                        onClick={() => setClosingBoard(board)}
                      >
                        <FontAwesomeIcon icon="lock" className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    )}
                    {isAdmin() && board.status === BoardStatus.CLOSED && (
                      <ReopenButton boardId={board.id} />
                    )}
                    {isAdmin() && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        title={t('common.delete')}
                        onClick={(e) => { e.stopPropagation(); setDeletingBoard(board); }}
                      >
                        <FontAwesomeIcon icon="trash" className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{board.description || ''}</p>
                <div className="flex items-center gap-2 mt-2">
                  {board.status === BoardStatus.CLOSED && (
                    <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded">
                      {t('boards.closed')}
                    </span>
                  )}
                  {board.start_date && board.end_date && (
                    <p className="text-xs text-muted-foreground">
                      <FontAwesomeIcon icon="calendar" className="h-3 w-3 mr-1" />
                      {formatDate(board.start_date)} — {formatDate(board.end_date)}
                    </p>
                  )}
                  {!board.start_date && (
                    <p className="text-xs text-muted-foreground">
                      {formatDate(board.created_at)}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {showCreate && (
        <CreateBoardDialog onClose={() => setShowCreate(false)} />
      )}

      {closingBoard && (
        <CloseBoardDialog
          board={closingBoard}
          onClose={() => setClosingBoard(null)}
        />
      )}

      {deletingBoard && (
        <Dialog open onOpenChange={() => setDeletingBoard(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('boards.deleteBoard')}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {t('boards.deleteBoardConfirm', { name: deletingBoard.name })}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeletingBoard(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate(deletingBoard.id)}
                disabled={deleteMutation.isPending}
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

function ReopenButton({ boardId }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const reopenMutation = useMutation({
    mutationFn: () => boardApi.reopen(boardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] });
    },
  });

  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 w-7 p-0"
      title={t('boards.reopenBoard')}
      onClick={() => reopenMutation.mutate()}
    >
      <FontAwesomeIcon icon="lock-open" className="h-3.5 w-3.5 text-muted-foreground" />
    </Button>
  );
}

export function CloseBoardDialog({ board, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);
  const [action, setAction] = useState('none');
  const [targetBoardId, setTargetBoardId] = useState('');
  const [newBoardName, setNewBoardName] = useState('');

  // Get open boards for the move option (exclude current board)
  const { data: openBoards = [] } = useQuery({
    queryKey: ['boards', 'open'],
    queryFn: () => boardApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const availableBoards = openBoards.filter((b) => b.id !== board.id);

  // Count non-finished tasks
  const { data: nonFinishedCount } = useQuery({
    queryKey: ['board-close-info', board.id],
    queryFn: () =>
      taskApi.getByBoardPaginated(board.id, { page: 1, limit: 1, hideClosed: true }).then((r) => r.data.total),
  });

  const hasNonFinishedTasks = (nonFinishedCount ?? 0) > 0;

  const closeMutation = useMutation({
    mutationFn: () =>
      boardApi.close(board.id, {
        action,
        target_board_id: action === 'move' ? targetBoardId : undefined,
        new_board_name: action === 'create' ? newBoardName : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] });
      queryClient.invalidateQueries({ queryKey: ['board', board.id] });
      // Clear local default if this board was the user's default
      if (user?.default_board_id === board.id) {
        setUser({ ...user, default_board_id: null });
      }
      onClose();
    },
  });

  const canSubmit =
    action === 'none' ||
    (action === 'move' && targetBoardId) ||
    (action === 'create' && newBoardName.trim());

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('boards.closeBoard')}: {board.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t('boards.closeBoardConfirm')}
          </p>

          {hasNonFinishedTasks ? (
            <div className="space-y-3">
              <Label>{t('boards.nonFinishedTasks', { count: nonFinishedCount })}</Label>

              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="close_action"
                    checked={action === 'none'}
                    onChange={() => setAction('none')}
                  />
                  <span className="text-sm">{t('boards.leaveTasksHere')}</span>
                </label>

                {availableBoards.length > 0 && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="close_action"
                      checked={action === 'move'}
                      onChange={() => setAction('move')}
                    />
                    <span className="text-sm">{t('boards.moveTasksTo')}</span>
                  </label>
                )}

                {action === 'move' && (
                  <div className="ml-6">
                    <Select
                      value={targetBoardId}
                      onValueChange={setTargetBoardId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t('boards.selectTargetBoard')} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableBoards.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="close_action"
                    checked={action === 'create'}
                    onChange={() => setAction('create')}
                  />
                  <span className="text-sm">{t('boards.createNewBoard')}</span>
                </label>

                {action === 'create' && (
                  <div className="ml-6">
                    <Input
                      placeholder={t('boards.newBoardName')}
                      value={newBoardName}
                      onChange={(e) => setNewBoardName(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              <FontAwesomeIcon icon="circle-check" className="h-4 w-4 mr-1 text-green-500" />
              {t('boards.allTasksFinished')}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => closeMutation.mutate()}
            disabled={!canSubmit || closeMutation.isPending}
          >
            {t('boards.closeBoard')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateBoardDialog({ onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', description: '', start_date: '', end_date: '', company_ids: [] });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const [columns, setColumns] = useState([
    { name: t('boards.defaultColumns.pending'), color: '#3b82f6', is_closed_state: false, is_initial_state: true },
    { name: t('boards.defaultColumns.inProgress'), color: '#f59e0b', is_closed_state: false, is_initial_state: false },
    { name: t('boards.defaultColumns.inReview'), color: '#8b5cf6', is_closed_state: false, is_initial_state: false },
    { name: t('boards.defaultColumns.done'), color: '#22c55e', is_closed_state: true, is_initial_state: false },
  ]);

  const addColumn = () => {
    setColumns([...columns, { name: '', color: '#6b7280', is_closed_state: false, is_initial_state: false }]);
  };

  const updateColumn = (index, field, value) => {
    setColumns(columns.map((col, i) => {
      if (i === index) {
        const updated = { ...col, [field]: value };
        // Radio behavior: uncheck others when setting unique flags
        if (field === 'is_initial_state' && value) updated.is_closed_state = false;
        if (field === 'is_closed_state' && value) updated.is_initial_state = false;
        return updated;
      }
      // Uncheck same flag on other columns (radio)
      if ((field === 'is_closed_state' || field === 'is_initial_state') && value) {
        return { ...col, [field]: false };
      }
      return col;
    }));
  };

  const removeColumn = (index) => {
    if (columns.length <= 1) return;
    setColumns(columns.filter((_, i) => i !== index));
  };

  const moveColumn = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    [next[index], next[target]] = [next[target], next[index]];
    setColumns(next);
  };

  const createMutation = useMutation({
    mutationFn: (data) => boardApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['boards'] });
      onClose();
    },
  });

  const handleCreate = () => {
    const validColumns = columns.filter((c) => c.name.trim());
    const payload = { ...form };
    if (validColumns.length > 0) payload.columns = validColumns;
    createMutation.mutate(payload);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('boards.createBoard')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('boards.boardName')}</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('boards.description')}</Label>
            <Input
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
            <MultiSelectSearch
              options={companies.map((c) => ({ id: c.id, name: c.name }))}
              selected={form.company_ids}
              onChange={(ids) => setForm({ ...form, company_ids: ids })}
            />
          </div>

          {/* Inline column editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t('boards.columns')}</Label>
              <Button type="button" variant="ghost" size="sm" onClick={addColumn}>
                <FontAwesomeIcon icon="plus" className="h-3 w-3 mr-1" />
                {t('boards.addColumn')}
              </Button>
            </div>
            <div className="space-y-2">
              {columns.map((col, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      className="h-4 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                      disabled={i === 0}
                      onClick={() => moveColumn(i, -1)}
                    >
                      <FontAwesomeIcon icon="arrow-up" className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      className="h-4 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                      disabled={i === columns.length - 1}
                      onClick={() => moveColumn(i, 1)}
                    >
                      <FontAwesomeIcon icon="arrow-down" className="h-2.5 w-2.5" />
                    </button>
                  </div>
                  <input
                    type="color"
                    className="w-8 h-8 rounded border border-input cursor-pointer shrink-0"
                    value={col.color}
                    onChange={(e) => updateColumn(i, 'color', e.target.value)}
                  />
                  <Input
                    className="flex-1 min-w-0"
                    placeholder={t('boards.columnName')}
                    value={col.name}
                    onChange={(e) => updateColumn(i, 'name', e.target.value)}
                  />
                  <label className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap cursor-pointer" title={t('boards.initialState')}>
                    <input
                      type="radio"
                      name="initial_state"
                      checked={col.is_initial_state}
                      onChange={() => updateColumn(i, 'is_initial_state', true)}
                    />
                    {t('boards.initialState')}
                  </label>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap cursor-pointer" title={t('boards.closedState')}>
                    <input
                      type="radio"
                      name="closed_state"
                      checked={col.is_closed_state}
                      onChange={() => updateColumn(i, 'is_closed_state', true)}
                    />
                    {t('boards.closedState')}
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-muted-foreground shrink-0"
                    onClick={() => removeColumn(i)}
                    disabled={columns.length <= 1}
                  >
                    <FontAwesomeIcon icon="xmark" className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!form.name || form.company_ids.length === 0 || createMutation.isPending}
          >
            {t('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
