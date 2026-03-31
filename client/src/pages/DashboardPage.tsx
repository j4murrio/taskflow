import { adminApi, boardApi } from '@/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { getSocket } from '@/hooks/useSocket';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/lib/utils';
import {
    Bar,
    BarChart,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Sector,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

const PRIORITY_COLORS = { LOW: '#22c55e', MEDIUM: '#eab308', HIGH: '#f97316', CRITICAL: '#ef4444' };

export default function DashboardPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [boardSearch, setBoardSearch] = useState('');
  const [activePieIndex, setActivePieIndex] = useState(-1);

  const { data: boards = [] } = useQuery({
    queryKey: ['boards'],
    queryFn: () => boardApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const filteredBoards = useMemo(() => {
    if (!boardSearch) return boards;
    const q = boardSearch.toLowerCase();
    return boards.filter((b) => b.name.toLowerCase().includes(q));
  }, [boards, boardSearch]);

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard', selectedBoardId],
    queryFn: () => adminApi.getDashboard(selectedBoardId ? { board_id: selectedBoardId } : undefined).then((r) => r.data),
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleRefresh = () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    };

    socket.on('dashboard:refresh', handleRefresh);
    return () => { socket.off('dashboard:refresh', handleRefresh); };
  }, [queryClient]);

  if (!stats && !isLoading) return null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('dashboard.title')}</h1>

        {/* Board selector */}
        <BoardSelector
          boards={filteredBoards}
          allBoards={boards}
          selectedBoardId={selectedBoardId}
          onSelect={setSelectedBoardId}
          search={boardSearch}
          onSearchChange={setBoardSearch}
        />
      </div>

      {isLoading ? (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-3 sm:p-6">
                <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                <div className="h-8 w-12 bg-muted rounded animate-pulse mt-2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : stats && (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard title={t('dashboard.totalUsers')} value={stats.totalUsers} />
          <StatCard title={t('dashboard.totalBoards')} value={stats.totalBoards} />
          <StatCard title={t('dashboard.totalTasks')} value={stats.totalTasks} />
          <StatCard title={t('dashboard.openTasks')} value={stats.openTasks} />
          <StatCard title={t('dashboard.dueSoon')} value={stats.dueSoon} />
        </div>
      )}

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.byPriority')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[280px] flex items-end justify-center gap-4 pb-8 pt-4">
                {[65, 45, 80, 35].map((h, i) => (
                  <div
                    key={i}
                    className="w-12 bg-muted rounded-t animate-pulse"
                    style={{
                      height: `${h}%`,
                      animationDelay: `${i * 150}ms`,
                      animationDuration: '1.5s',
                    }}
                  />
                ))}
              </div>
            ) : stats?.tasksByPriority?.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.tasksByPriority}>
                  <XAxis dataKey="priority" />
                  <YAxis />
                  <Tooltip
                    cursor={false}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0.375rem',
                    }}
                  />
                  <Bar
                    dataKey="count"
                    isAnimationActive={false}
                    activeBar={(props: any) => (
                      <rect
                        x={props.x - 3}
                        y={props.y - 4}
                        width={props.width + 6}
                        height={props.height + 4}
                        fill={props.fill}
                        rx={2}
                        style={{ filter: 'brightness(1.1)' }}
                      />
                    )}
                  >
                    {stats.tasksByPriority.map((entry, i) => (
                      <Cell key={i} fill={PRIORITY_COLORS[entry.priority] || '#6b7280'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">
                {t('common.noResults')}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.byStatus')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[280px] flex items-center justify-center">
                <div className="relative w-[180px] h-[180px]">
                  <div className="absolute inset-0 rounded-full border-[20px] border-muted animate-pulse" />
                  <div
                    className="absolute inset-0 rounded-full border-[20px] border-transparent border-t-muted-foreground/30 animate-spin"
                    style={{ animationDuration: '1.5s' }}
                  />
                </div>
              </div>
            ) : stats?.tasksByStatus?.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={stats.tasksByStatus}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    isAnimationActive={false}
                    label={({ status, count }) => `${status} (${count})`}
                    activeIndex={activePieIndex}
                    activeShape={(props: any) => (
                      <Sector
                        {...props}
                        outerRadius={props.outerRadius + 8}
                        style={{ filter: 'brightness(1.1)' }}
                      />
                    )}
                    onMouseEnter={(_, index) => setActivePieIndex(index)}
                    onMouseLeave={() => setActivePieIndex(-1)}
                  >
                    {stats.tasksByStatus.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={entry.color || '#6b7280'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '0.375rem',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[280px] flex items-center justify-center text-sm text-muted-foreground">
                {t('common.noResults')}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {stats?.recentActivity?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.recentActivity')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.recentActivity.map((activity) => (
                <div key={activity.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm border-b pb-2">
                  <span className="font-medium">{activity.user_name}</span>
                  <span className="text-muted-foreground">—</span>
                  <span className="truncate max-w-[200px] sm:max-w-none">{activity.task_title}</span>
                  <span className="text-xs text-muted-foreground">({activity.board_name})</span>
                  {activity.old_value && (
                    <>
                      <span className="text-muted-foreground line-through">{activity.old_value}</span>
                      <span className="text-muted-foreground">→</span>
                    </>
                  )}
                  {activity.new_value && (
                    <span className="font-medium">{activity.new_value}</span>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground whitespace-nowrap">
                    {formatDateTime(activity.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BoardSelector({ boards, allBoards, selectedBoardId, onSelect, search, onSearchChange }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const selectedBoard = allBoards.find((b) => b.id === selectedBoardId);

  return (
    <div className="relative">
      <button
        className="flex items-center gap-2 px-3 py-2 rounded-md border bg-background text-sm min-w-[200px] sm:min-w-[250px] hover:bg-muted transition-colors"
        onClick={() => setOpen(!open)}
      >
        <FontAwesomeIcon icon="columns" className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="flex-1 text-left truncate">
          {selectedBoard ? selectedBoard.name : t('boards.allBoards')}
        </span>
        <FontAwesomeIcon icon="chevron-down" className="h-3 w-3 text-muted-foreground" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-1 w-72 rounded-md border bg-popover shadow-md">
            <div className="p-2">
              <div className="relative">
                <FontAwesomeIcon icon="magnifying-glass" className="absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-8 h-8 text-sm"
                  placeholder={t('common.search')}
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className="max-h-60 overflow-y-auto p-1">
              <button
                className={`w-full text-left px-3 py-1.5 text-sm rounded hover:bg-muted ${
                  !selectedBoardId ? 'font-medium text-primary' : ''
                }`}
                onClick={() => { onSelect(''); setOpen(false); onSearchChange(''); }}
              >
                {t('boards.allBoards')}
              </button>
              {boards.map((board) => (
                <button
                  key={board.id}
                  className={`w-full text-left px-3 py-1.5 text-sm rounded hover:bg-muted truncate ${
                    selectedBoardId === board.id ? 'font-medium text-primary' : ''
                  }`}
                  onClick={() => { onSelect(board.id); setOpen(false); onSearchChange(''); }}
                >
                  {board.name}
                </button>
              ))}
              {boards.length === 0 && (
                <p className="px-3 py-2 text-sm text-muted-foreground">{t('common.noResults')}</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ title, value, className = '' }) {
  return (
    <Card>
      <CardContent className="p-3 sm:p-6">
        <p className="text-xs sm:text-sm text-muted-foreground">{title}</p>
        <p className={`text-2xl sm:text-3xl font-bold mt-1 ${className}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
