import { timeTrackingApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Pagination } from '@/components/ui/Pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { useAuth } from '@/hooks/useAuth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function TimeTrackingPage() {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();

  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('timeTracking.title')}</h1>
      <ClockWidget />
      {isAdmin() ? <AdminTabs /> : <MemberTabs />}
    </div>
  );
}

/* ─── Live Timer Helpers ──────────────────────────────────────── */

function formatSecondsToTimer(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatHM(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function fmtTime(date: Date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}


/* ─── Clock Widget with Live Timer ────────────────────────────── */

function ClockWidget() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: status } = useQuery({
    queryKey: ['time-tracking-status'],
    queryFn: () => timeTrackingApi.getStatus().then((r) => r.data),
    refetchInterval: 60_000,
  });

  const clockInMutation = useMutation({
    mutationFn: () => timeTrackingApi.clockIn(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['time-tracking-status'] });
      queryClient.invalidateQueries({ queryKey: ['time-tracking-entries'] });
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: () => timeTrackingApi.clockOut(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['time-tracking-status'] });
      queryClient.invalidateQueries({ queryKey: ['time-tracking-entries'] });
      queryClient.invalidateQueries({ queryKey: ['time-tracking-summary'] });
    },
  });

  const isActive = status?.active;
  const entry = status?.entry;
  const todaySecondsBase = status?.today_seconds ?? 0;

  // Live timer: base completed seconds + elapsed from current active entry
  const [displaySeconds, setDisplaySeconds] = useState(0);

  useEffect(() => {
    if (!status) return;

    function calcSeconds() {
      let total = todaySecondsBase;
      if (isActive && entry) {
        const elapsed = (Date.now() - new Date(entry.clock_in).getTime()) / 1000;
        total += elapsed;
      }
      return total;
    }

    setDisplaySeconds(calcSeconds());
    const interval = setInterval(() => setDisplaySeconds(calcSeconds()), 1000);
    return () => clearInterval(interval);
  }, [status, todaySecondsBase, isActive, entry]);

  return (
    <Card>
      <CardContent className="py-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className={`h-3 w-3 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
            <div>
              <p className="font-medium">
                {isActive ? t('timeTracking.clockedIn') : t('timeTracking.clockedOut')}
              </p>
              {isActive && entry && (
                <p className="text-sm text-muted-foreground">
                  {t('timeTracking.clockedInSince')}: {fmtTime(new Date(entry.clock_in))}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-center">
              <p className="text-xs text-muted-foreground">{t('timeTracking.todayTotal')}</p>
              <p className="text-2xl font-mono font-bold tabular-nums">
                {formatSecondsToTimer(displaySeconds)}
              </p>
            </div>

            {isActive ? (
              <Button
                variant="destructive"
                onClick={() => clockOutMutation.mutate()}
                disabled={clockOutMutation.isPending}
              >
                <FontAwesomeIcon icon="right-from-bracket" className="h-4 w-4 mr-2" />
                {t('timeTracking.clockOut')}
              </Button>
            ) : (
              <Button
                onClick={() => clockInMutation.mutate()}
                disabled={clockInMutation.isPending}
              >
                <FontAwesomeIcon icon="right-to-bracket" className="h-4 w-4 mr-2" />
                {t('timeTracking.clockIn')}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Tabs for non-admin (member) ─────────────────────────────── */

function MemberTabs() {
  const { t } = useTranslation();
  return (
    <Tabs defaultValue="today">
      <TabsList>
        <TabsTrigger value="today">{t('timeTracking.today')}</TabsTrigger>
        <TabsTrigger value="summary">{t('timeTracking.summary')}</TabsTrigger>
      </TabsList>
      <TabsContent value="today">
        <EntriesTable todayOnly />
      </TabsContent>
      <TabsContent value="summary">
        <SummaryTable />
      </TabsContent>
    </Tabs>
  );
}

/* ─── Tabs for admin ──────────────────────────────────────────── */

function AdminTabs() {
  const { t } = useTranslation();
  return (
    <Tabs defaultValue="today">
      <TabsList>
        <TabsTrigger value="today">{t('timeTracking.today')}</TabsTrigger>
        <TabsTrigger value="summary">{t('timeTracking.summary')}</TabsTrigger>
      </TabsList>
      <TabsContent value="today">
        <EntriesTable todayOnly />
      </TabsContent>
      <TabsContent value="summary">
        <SummaryTable />
      </TabsContent>
    </Tabs>
  );
}

/* ─── Entries Table ───────────────────────────────────────────── */

function EntriesTable({ todayOnly = false }: { todayOnly?: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const todayStr = new Date().toISOString().substring(0, 10);
  const effectiveDateFrom = todayOnly ? todayStr : (dateFrom || undefined);
  const effectiveDateTo = todayOnly ? todayStr : (dateTo || undefined);

  const { data, isLoading } = useQuery({
    queryKey: ['time-tracking-entries', page, user?.id, effectiveDateFrom, effectiveDateTo],
    queryFn: () =>
      timeTrackingApi.getEntries({
        page,
        limit: 10,
        user_id: user?.id,
        date_from: effectiveDateFrom,
        date_to: effectiveDateTo,
      }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const entries = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / 10);

  return (
    <div className="space-y-4 mt-4">
      {!todayOnly && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 sm:gap-4 flex-wrap">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">{t('timeTracking.dateFrom')}</Label>
            <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">{t('timeTracking.dateTo')}</Label>
            <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="p-4 text-center text-muted-foreground">{t('common.loading')}</div>
      ) : entries.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground">{t('timeTracking.noEntries')}</div>
      ) : (
        <>
          <div className="border rounded-md overflow-x-auto">
            <table className="w-full text-sm min-w-[500px]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3">{t('timeTracking.clockInTime')}</th>
                  <th className="text-left p-3">{t('timeTracking.clockOutTime')}</th>
                  <th className="text-left p-3">{t('timeTracking.duration')}</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b">
                    <td className="p-3">{new Date(entry.clock_in).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                    <td className="p-3">
                      {entry.clock_out ? (
                        new Date(entry.clock_out).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
                      ) : (
                        <Badge variant="default">{t('timeTracking.clockedIn')}</Badge>
                      )}
                    </td>
                    <td className="p-3 font-mono">
                      {entry.clock_out
                        ? formatHM((new Date(entry.clock_out).getTime() - new Date(entry.clock_in).getTime()) / 1000)
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

/* ─── Summary Table ───────────────────────────────────────────── */

function SummaryTable() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<{ userId: string; userName: string; date: string } | null>(null);
  const perPage = 10;

  const { data: summary = [], isLoading } = useQuery({
    queryKey: ['time-tracking-summary', user?.id, dateFrom, dateTo],
    queryFn: () =>
      timeTrackingApi.getSummary({
        user_id: user?.id,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const totalPages = Math.ceil(summary.length / perPage);
  const paginatedSummary = summary.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="space-y-4 mt-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 sm:gap-4 flex-wrap">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('timeTracking.dateFrom')}</Label>
          <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('timeTracking.dateTo')}</Label>
          <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
        </div>
      </div>

      {isLoading ? (
        <div className="p-4 text-center text-muted-foreground">{t('common.loading')}</div>
      ) : summary.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground">{t('timeTracking.noEntries')}</div>
      ) : (
        <>
          <div className="border rounded-md overflow-x-auto">
            <table className="w-full text-sm min-w-[500px]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3">{t('common.date')}</th>
                  <th className="text-right p-3">{t('timeTracking.totalTime')}</th>
                  <th className="text-right p-3">{t('timeTracking.entryCount')}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedSummary.map((row) => (
                  <tr
                    key={`${row.user_id}-${row.date}`}
                    className="border-b cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => setSelected({ userId: row.user_id, userName: row.user_name, date: row.date })}
                  >
                    <td className="p-3">{new Date(row.date).toLocaleDateString()}</td>
                    <td className="p-3 text-right font-mono">{formatHM(row.total_seconds)}</td>
                    <td className="p-3 text-right">{row.entry_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      <DayEntriesModal
        open={!!selected}
        onClose={() => setSelected(null)}
        userId={selected?.userId || ''}
        userName={selected?.userName || ''}
        date={selected?.date || ''}
      />
    </div>
  );
}

/* ─── Day Entries Modal ───────────────────────────────────────── */

function toTimeInput(dateStr: string) {
  const d = new Date(dateStr);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function combineDateAndTime(date: string, time: string) {
  return `${date}T${time}:00`;
}

function DayEntriesModal({
  open,
  onClose,
  userId,
  userName,
  date,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  date: string;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editClockIn, setEditClockIn] = useState('');
  const [editClockOut, setEditClockOut] = useState('');
  const [adding, setAdding] = useState(false);
  const [newClockIn, setNewClockIn] = useState('');
  const [newClockOut, setNewClockOut] = useState('');

  const queryKey = ['time-tracking-day-entries', userId, date];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () =>
      timeTrackingApi.getEntries({
        user_id: userId,
        date_from: date,
        date_to: date,
        limit: 100,
      }).then((r) => r.data),
    enabled: open && !!userId && !!date,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ['time-tracking-summary'] });
    queryClient.invalidateQueries({ queryKey: ['time-tracking-entries'] });
    queryClient.invalidateQueries({ queryKey: ['time-tracking-status'] });
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, clock_in, clock_out }: { id: string; clock_in: string; clock_out: string | null }) =>
      timeTrackingApi.updateEntry(id, { clock_in, clock_out }),
    onSuccess: () => { invalidate(); setEditingId(null); },
  });

  const createMutation = useMutation({
    mutationFn: (data: { clock_in: string; clock_out: string | null }) =>
      timeTrackingApi.createEntry(data),
    onSuccess: () => { invalidate(); setAdding(false); setNewClockIn(''); setNewClockOut(''); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => timeTrackingApi.deleteEntry(id),
    onSuccess: () => invalidate(),
  });

  const entries = data?.data || [];

  const startEdit = (entry) => {
    setEditingId(entry.id);
    setEditClockIn(toTimeInput(entry.clock_in));
    setEditClockOut(entry.clock_out ? toTimeInput(entry.clock_out) : '');
  };

  const saveEdit = (id: string) => {
    if (editClockOut && editClockOut < editClockIn) return alert(t('timeTracking.invalidClockOut'));
    updateMutation.mutate({
      id,
      clock_in: combineDateAndTime(date, editClockIn),
      clock_out: editClockOut ? combineDateAndTime(date, editClockOut) : null,
    });
  };

  const saveNew = () => {
    if (!newClockIn) return;
    if (newClockOut && newClockOut < newClockIn) return alert(t('timeTracking.invalidClockOut'));
    createMutation.mutate({
      clock_in: combineDateAndTime(date, newClockIn),
      clock_out: newClockOut ? combineDateAndTime(date, newClockOut) : null,
    });
  };

  const handleDelete = (id: string) => {
    if (window.confirm(t('timeTracking.confirmDelete'))) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { onClose(); setEditingId(null); setAdding(false); } }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {userName} — {date ? new Date(date).toLocaleDateString() : ''}
          </DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="p-4 text-center text-muted-foreground">{t('common.loading')}</div>
        ) : (
          <>
            {entries.length === 0 && !adding ? (
              <div className="p-4 text-center text-muted-foreground">{t('timeTracking.noEntries')}</div>
            ) : (
              <div className="border rounded-md overflow-x-auto max-h-[400px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left p-2">{t('timeTracking.clockInTime')}</th>
                      <th className="text-left p-2">{t('timeTracking.clockOutTime')}</th>
                      <th className="text-right p-2">{t('timeTracking.duration')}</th>
                      <th className="p-2 w-20"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) =>
                      editingId === entry.id ? (
                        <tr key={entry.id} className="border-b bg-accent/30">
                          <td className="p-2"><Input type="time" value={editClockIn} onChange={(e) => setEditClockIn(e.target.value)} className="h-8 w-28" /></td>
                          <td className="p-2"><Input type="time" value={editClockOut} onChange={(e) => setEditClockOut(e.target.value)} className="h-8 w-28" /></td>
                          <td className="p-2 text-right">
                            <Button size="sm" variant="ghost" onClick={() => saveEdit(entry.id)} disabled={updateMutation.isPending}>
                              <FontAwesomeIcon icon="check" className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                              <FontAwesomeIcon icon="xmark" className="h-3 w-3" />
                            </Button>
                          </td>
                          <td className="p-2"></td>
                        </tr>
                      ) : (
                        <tr key={entry.id} className="border-b">
                          <td className="p-2">{fmtTime(new Date(entry.clock_in))}</td>
                          <td className="p-2">
                            {entry.clock_out ? (
                              fmtTime(new Date(entry.clock_out))
                            ) : (
                              <Badge variant="default">{t('timeTracking.clockedIn')}</Badge>
                            )}
                          </td>
                          <td className="p-2 text-right font-mono">
                            {entry.clock_out
                              ? formatHM((new Date(entry.clock_out).getTime() - new Date(entry.clock_in).getTime()) / 1000)
                              : '-'}
                          </td>
                          <td className="p-2 text-right">
                            <Button size="sm" variant="ghost" onClick={() => startEdit(entry)} title={t('common.edit')}>
                              <FontAwesomeIcon icon="pen" className="h-3 w-3" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => handleDelete(entry.id)} title={t('common.delete')}>
                              <FontAwesomeIcon icon="trash" className="h-3 w-3 text-destructive" />
                            </Button>
                          </td>
                        </tr>
                      ),
                    )}
                    {adding && (
                      <tr className="border-b bg-accent/30">
                        <td className="p-2"><Input type="time" value={newClockIn} onChange={(e) => setNewClockIn(e.target.value)} className="h-8 w-28" /></td>
                        <td className="p-2"><Input type="time" value={newClockOut} onChange={(e) => setNewClockOut(e.target.value)} className="h-8 w-28" /></td>
                        <td className="p-2 text-right">
                          <Button size="sm" variant="ghost" onClick={saveNew} disabled={createMutation.isPending || !newClockIn}>
                            <FontAwesomeIcon icon="check" className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setNewClockIn(''); setNewClockOut(''); }}>
                            <FontAwesomeIcon icon="xmark" className="h-3 w-3" />
                          </Button>
                        </td>
                        <td className="p-2"></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-between items-center text-sm">
              <Button size="sm" variant="outline" onClick={() => { setAdding(true); setEditingId(null); }} disabled={adding}>
                <FontAwesomeIcon icon="plus" className="h-3 w-3 mr-1" />
                {t('timeTracking.addEntry')}
              </Button>
              {entries.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">{t('timeTracking.totalTime')}:</span>
                  <span className="font-mono font-bold">
                    {formatHM(
                      entries.reduce((acc, e) => acc + (e.clock_out ? (new Date(e.clock_out).getTime() - new Date(e.clock_in).getTime()) / 1000 : 0), 0),
                    )}
                  </span>
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

