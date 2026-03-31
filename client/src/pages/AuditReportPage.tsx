import { adminApi, auditApi, companyApi, machineApi, applicationApi, documentApi, timeTrackingApi, userApi } from '@/api';
import { SingleSelectSearch } from '@/components/ui/SingleSelectSearch';
import { Badge } from '@/components/ui/Badge';
import { MultiSelectSearch } from '@/components/ui/MultiSelectSearch';
import { Pagination } from '@/components/ui/Pagination';
import { Button } from '@/components/ui/Button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { useAuth } from '@/hooks/useAuth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { canPreviewInBrowser, downloadFile, formatDate, formatDateTime, openFilePreview } from '@/lib/utils';

export default function AuditReportPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const [selectedAudit, setSelectedAudit] = useState(
    (location.state as any)?.auditId || null,
  );
  const [tab, setTab] = useState('reports');

  // If navigated with auditId, go to reports tab
  useEffect(() => {
    if ((location.state as any)?.auditId) setTab('reports');
  }, [location.state]);

  if (selectedAudit) {
    return (
      <AuditDetailWrapper
        auditId={selectedAudit}
        onBack={() => setSelectedAudit(null)}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('audits.title')}</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full sm:w-auto flex-wrap">
          <TabsTrigger value="reports" className="flex-1 sm:flex-none">{t('audits.generalAudit')}</TabsTrigger>
          <TabsTrigger value="timeTracking" className="flex-1 sm:flex-none">{t('audits.hoursAudit')}</TabsTrigger>
          <TabsTrigger value="logs" className="flex-1 sm:flex-none">{t('audits.activityLog')}</TabsTrigger>
        </TabsList>
        <TabsContent value="reports">
          <GeneratedAuditsTab onSelectAudit={setSelectedAudit} />
        </TabsContent>
        <TabsContent value="timeTracking">
          <TimeTrackingAuditTab />
        </TabsContent>
        <TabsContent value="logs">
          <ActivityLogTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AuditDetailWrapper({ auditId, onBack }) {
  const queryClient = useQueryClient();
  const deleteMutation = useMutation({
    mutationFn: (id) => auditApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['audits'] });
      onBack();
    },
  });
  return (
    <AuditDetail
      auditId={auditId}
      onBack={onBack}
      onDelete={(id) => deleteMutation.mutate(id)}
    />
  );
}

// ─── Generated Audits Tab ───

function GeneratedAuditsTab({ onSelectAudit }) {
  const { t } = useTranslation();
  const [showCreate, setShowCreate] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [createdBy, setCreatedBy] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => userApi.getAll({ limit: 999 }).then((r) => r.data.users || []),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['audits', page, debouncedSearch, createdBy, dateFrom, dateTo],
    queryFn: () => {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (debouncedSearch) params.search = debouncedSearch;
      if (createdBy) params.created_by = createdBy;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      return auditApi.getAll(params).then((r) => r.data);
    },
    placeholderData: keepPreviousData,
  });

  const audits = data?.audits || [];
  const total = data?.total || 0;
  const hasFilters = search || createdBy || dateFrom || dateTo;

  useEffect(() => { setPage(1); }, [search, createdBy, dateFrom, dateTo]);

  if (isLoading && !data) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 mt-4">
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
          <Label className="text-xs text-muted-foreground">{t('audits.createdBy')}</Label>
          <Select
            value={createdBy || '__all__'}
            onValueChange={(v) => setCreatedBy(v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[150px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setSearch(''); setCreatedBy(''); setDateFrom(''); setDateTo(''); }}
          >
            <FontAwesomeIcon icon="xmark" className="h-3 w-3 mr-1" />
            {t('common.clearFilters')}
          </Button>
        )}
        <div className="sm:ml-auto">
          <Button onClick={() => setShowCreate(true)}>
            <FontAwesomeIcon icon="plus" className="h-4 w-4 mr-2" />
            {t('audits.create')}
          </Button>
        </div>
      </div>

      {audits.length === 0 ? (
        <p className="text-muted-foreground">{t('audits.noAudits')}</p>
      ) : (
        <>
          <div className="border rounded-md overflow-x-auto -mx-3 sm:mx-0">
            <table className="w-full text-sm min-w-[500px]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 whitespace-nowrap">{t('audits.name')}</th>
                  <th className="text-left p-3 whitespace-nowrap">{t('audits.dateRange')}</th>
                  <th className="text-left p-3 whitespace-nowrap">{t('audits.createdBy')}</th>
                  <th className="text-left p-3 whitespace-nowrap">{t('common.date')}</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((audit) => (
                  <tr
                    key={audit.id}
                    className="border-b cursor-pointer hover:bg-muted/30"
                    onClick={() => onSelectAudit(audit.id)}
                  >
                    <td className="p-3 font-medium">{audit.name}</td>
                    <td className="p-3">
                      <Badge variant="outline" className="text-xs">
                        {formatDate(audit.start_date)} - {formatDate(audit.end_date)}
                      </Badge>
                    </td>
                    <td className="p-3 text-muted-foreground whitespace-nowrap">{audit.creator_name}</td>
                    <td className="p-3 text-muted-foreground whitespace-nowrap">{formatDateTime(audit.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={Math.ceil(total / 10)} onPageChange={setPage} />
        </>
      )}

      {showCreate && <CreateAuditDialog onClose={() => setShowCreate(false)} />}
    </div>
  );
}

// ─── Activity Log Tab ───

function ActivityLogTab() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data } = useQuery({
    queryKey: ['audit-logs', page, debouncedSearch, dateFrom, dateTo],
    queryFn: () => adminApi.getAuditLogs({
      page,
      limit: 15,
      search: debouncedSearch || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const logs = data?.logs || [];

  const formatAction = (action: string) => {
    const key = `auditActions.${action}`;
    const translated = t(key);
    return translated !== key ? translated : action;
  };

  const formatEntity = (log) => {
    const entityLabel = t(`auditEntities.${log.entity_type}`, { defaultValue: log.entity_type });
    const details = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
    const name = details?.name || details?.title || details?.filename || '';
    if (name) return `${entityLabel}: ${name}`;
    return entityLabel;
  };

  const hasFilters = search || dateFrom || dateTo;

  useEffect(() => { setPage(1); }, [search, dateFrom, dateTo]);

  return (
    <div className="space-y-4 mt-4">
      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        <div className="space-y-1 w-full sm:flex-1 sm:max-w-xs">
          <Label className="text-xs text-muted-foreground">{t('common.search')}</Label>
          <div className="relative">
            <FontAwesomeIcon icon="magnifying-glass" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setSearch(''); setDateFrom(''); setDateTo(''); }}
          >
            <FontAwesomeIcon icon="xmark" className="h-3 w-3 mr-1" />
            {t('common.clearFilters')}
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            const res = await adminApi.exportAuditLogs({
              search: debouncedSearch || undefined,
              date_from: dateFrom || undefined,
              date_to: dateTo || undefined,
              lang: i18n.language,
            });
            downloadFile(res.data, 'registro_actividad.xlsx');
          }}
        >
          <FontAwesomeIcon icon="file-excel" className="h-4 w-4 mr-2" />
          {t('common.export')}
        </Button>
      </div>

      <div className="border rounded-md overflow-x-auto -mx-3 sm:mx-0">
        <table className="w-full text-sm min-w-[600px]">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left p-3">{t('admin.users')}</th>
              <th className="text-left p-3">{t('common.actions')}</th>
              <th className="text-left p-3">{t('common.entity')}</th>
              <th className="text-left p-3">{t('common.date')}</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b">
                <td className="p-3">{log.user_name || '—'}</td>
                <td className="p-3">
                  <Badge variant="outline">
                    {formatAction(log.action)}
                  </Badge>
                </td>
                <td className="p-3 text-muted-foreground">
                  {formatEntity(log)}
                </td>
                <td className="p-3 text-muted-foreground whitespace-nowrap">
                  {formatDateTime(log.created_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={Math.ceil((data?.total || 0) / 15)} onPageChange={setPage} />
    </div>
  );
}

function AuditDetail({ auditId, onBack, onDelete }) {
  const { t, i18n } = useTranslation();
  const { user, isAdmin } = useAuth();

  const { data: audit, isLoading } = useQuery({
    queryKey: ['audit', auditId],
    queryFn: () => auditApi.getById(auditId).then((r) => r.data),
  });

  if (isLoading) return <div className="p-4">{t('common.loading')}</div>;
  if (!audit) return null;

  const canDelete = isAdmin() || audit.created_by === user?.id;
  const filters = typeof audit.filters === 'string' ? JSON.parse(audit.filters) : audit.filters || {};
  const hasFilters = filters.board_ids?.length || filters.company_ids?.length || filters.machine_ids?.length || filters.application_ids?.length;

  const docTypeIcons = {
    boards: 'columns',
    companies: 'building',
    machines: 'gear',
    applications: 'boxes-stacked',
  };

  const DOC_TYPES = ['boards', 'companies', 'machines', 'applications'] as const;
  const allDocs = audit.documents || [];
  const globalDoc = allDocs.find((d) => d.doc_type === 'global');
  const individualDocs = allDocs.filter((d) => d.doc_type !== 'global');
  const docsByType: Record<string, any> = {};
  for (const doc of individualDocs) {
    docsByType[doc.doc_type] = doc;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <FontAwesomeIcon icon="arrow-left" className="h-4 w-4 mr-1" />
          {t('audits.back')}
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{audit.name}</h1>
        {canDelete && (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive self-start"
            onClick={() => {
              if (window.confirm(t('common.confirm'))) onDelete(audit.id);
            }}
          >
            <FontAwesomeIcon icon="trash" className="h-3 w-3 mr-1" />
            {t('common.delete')}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-3 sm:p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">{t('audits.dateRange')}:</span>
              <p className="font-medium">{formatDate(audit.start_date)} - {formatDate(audit.end_date)}</p>
            </div>
            <div>
              <span className="text-muted-foreground">{t('audits.createdBy')}:</span>
              <p className="font-medium">{audit.creator_name}</p>
            </div>
          </div>
          <div>
            <span className="text-sm text-muted-foreground">{t('audits.appliedFilters')}:</span>
            {hasFilters ? (
              <div className="flex flex-wrap gap-1 mt-1">
                {filters.board_ids?.length > 0 && (
                  <Badge variant="outline" className="text-xs">
                    <FontAwesomeIcon icon="columns" className="h-3 w-3 mr-1" />
                    {filters.board_ids.length} {t('nav.boards').toLowerCase()}
                  </Badge>
                )}
                {filters.company_ids?.length > 0 && (
                  <Badge variant="outline" className="text-xs">
                    <FontAwesomeIcon icon="building" className="h-3 w-3 mr-1" />
                    {filters.company_ids.length} {t('nav.companies').toLowerCase()}
                  </Badge>
                )}
                {filters.machine_ids?.length > 0 && (
                  <Badge variant="outline" className="text-xs">
                    <FontAwesomeIcon icon="gear" className="h-3 w-3 mr-1" />
                    {filters.machine_ids.length} {t('nav.machines').toLowerCase()}
                  </Badge>
                )}
                {filters.application_ids?.length > 0 && (
                  <Badge variant="outline" className="text-xs">
                    <FontAwesomeIcon icon="boxes-stacked" className="h-3 w-3 mr-1" />
                    {filters.application_ids.length} {t('nav.applications').toLowerCase()}
                  </Badge>
                )}
              </div>
            ) : (
              <p className="text-sm">{t('audits.noFilters')}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold">{t('audits.documents')}</h2>
          <div className="flex gap-2">
            {globalDoc ? (
              <Button
                variant="default"
                size="sm"
                onClick={async () => {
                  const res = await documentApi.download(globalDoc.id);
                  downloadFile(res.data, globalDoc.filename);
                }}
              >
                <FontAwesomeIcon icon="file-excel" className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">{t('audits.downloadGlobal')}</span>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <FontAwesomeIcon icon="file-excel" className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">{t('audits.downloadGlobal')}</span>
              </Button>
            )}
            {individualDocs.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="text-primary border-primary hover:bg-primary/10"
                onClick={async () => {
                  const res = await auditApi.downloadAll(audit.id);
                  downloadFile(res.data, `${audit.name.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_')}.zip`);
                }}
              >
                <FontAwesomeIcon icon="file-zipper" className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">{t('audits.downloadAll')}</span>
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {DOC_TYPES.map((type) => {
            const doc = docsByType[type];
            return (
              <Card key={type} className={doc ? 'hover:shadow-md transition-shadow' : 'opacity-50'}>
                <CardContent className="flex items-center gap-3 sm:gap-4 p-3 sm:p-4">
                  <FontAwesomeIcon
                    icon={docTypeIcons[type]}
                    className="h-6 w-6 sm:h-8 sm:w-8 text-muted-foreground flex-shrink-0"
                  />
                  <div
                    className={`flex-1 min-w-0 ${doc && canPreviewInBrowser(doc.mimetype) ? 'cursor-pointer hover:text-primary' : ''}`}
                    onClick={doc && canPreviewInBrowser(doc.mimetype) ? async () => {
                      const res = await documentApi.download(doc.id);
                      openFilePreview(res.data, doc.filename, doc.mimetype);
                    } : undefined}
                  >
                    <p className="font-medium truncate text-sm sm:text-base">
                      {doc ? doc.filename : t(`audits.docTypes.${type}`)}
                    </p>
                    <Badge variant={doc ? 'secondary' : 'outline'} className="text-xs mt-1">
                      {doc ? t(`audits.docTypes.${type}`) : t('audits.noData')}
                    </Badge>
                  </div>
                  <Button
                    variant="default"
                    size="sm"
                    className="flex-shrink-0"
                    disabled={!doc}
                    onClick={doc ? async () => {
                      const res = await documentApi.download(doc.id);
                      downloadFile(res.data, doc.filename);
                    } : undefined}
                  >
                    <FontAwesomeIcon icon="download" className="h-3 w-3 sm:mr-1" />
                    <span className="hidden sm:inline">{t('documents.download')}</span>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CreateAuditDialog({ onClose }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();

  const today = new Date().toISOString().split('T')[0];
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [form, setForm] = useState({
    name: '',
    start_date: thirtyDaysAgo,
    end_date: today,
    board_ids: [],
    company_ids: [],
    machine_ids: [],
    application_ids: [],
  });

  const { data: boardsInRange = [] } = useQuery({
    queryKey: ['boards-in-range', form.start_date, form.end_date],
    queryFn: () => auditApi.getBoardsInRange(form.start_date, form.end_date).then((r) => r.data),
    enabled: !!form.start_date && !!form.end_date,
    staleTime: 60_000,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.getAll({ limit: 999 }).then((r) => r.data.data),
    staleTime: 60_000,
  });

  const { data: machines = [] } = useQuery({
    queryKey: ['machines'],
    queryFn: () => machineApi.getAll({ limit: 999 }).then((r) => r.data.data),
    staleTime: 60_000,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications-all'],
    queryFn: () => applicationApi.getAll({ limit: 999 }).then((r) => r.data.data),
    staleTime: 60_000,
  });

  const createMutation = useMutation({
    mutationFn: (data) => auditApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['audits'] });
      onClose();
    },
  });

  // --- Cascading filter logic ---
  // Board → restricts companies, machines, applications
  // Company → restricts machines, applications
  // Machine → restricts applications

  const availableCompanyIds = useMemo(() => {
    if (form.board_ids.length === 0) return null; // null = all available
    const ids = new Set<string>();
    for (const b of boardsInRange) {
      if (form.board_ids.includes(b.id)) {
        for (const cid of b.company_ids || []) ids.add(cid);
      }
    }
    return ids;
  }, [form.board_ids, boardsInRange]);

  const availableMachineIds = useMemo(() => {
    // Restricted by selected companies (which may already be restricted by boards)
    const activeCompanyIds = form.company_ids.length > 0 ? form.company_ids : null;
    const fromBoards = availableCompanyIds;
    if (!activeCompanyIds && !fromBoards) return null; // all available
    const companySet = new Set<string>();
    if (activeCompanyIds) activeCompanyIds.forEach((id) => companySet.add(id));
    else if (fromBoards) fromBoards.forEach((id) => companySet.add(id));
    if (companySet.size === 0) return new Set<string>();
    const ids = new Set<string>();
    for (const m of machines) {
      const machineCompanyIds = (m.companies || []).map((c) => c.id);
      const matchesUsage = machineCompanyIds.some((cid) => companySet.has(cid));
      const matchesResponsible = m.responsible_company_id && companySet.has(m.responsible_company_id);
      if (matchesUsage || matchesResponsible) ids.add(m.id);
    }
    return ids;
  }, [form.company_ids, availableCompanyIds, machines]);

  const availableAppIds = useMemo(() => {
    const boardFilter = form.board_ids.length > 0 ? new Set(form.board_ids) : null;
    const machineFilter = form.machine_ids.length > 0 ? new Set(form.machine_ids) : availableMachineIds;
    const companyFilter = form.company_ids.length > 0 ? new Set(form.company_ids) : availableCompanyIds;
    if (!boardFilter && !machineFilter && !companyFilter) return null; // all available
    const ids = new Set<string>();
    for (const a of applications) {
      const matchesBoard = !boardFilter || boardFilter.has(a.board_id);
      const matchesMachine = !machineFilter || (a.machine_id && machineFilter.has(a.machine_id));
      const matchesCompany = !companyFilter || (a.company_id && companyFilter.has(a.company_id));
      if (matchesBoard && matchesMachine && matchesCompany) ids.add(a.id);
    }
    return ids;
  }, [form.board_ids, form.company_ids, form.machine_ids, availableCompanyIds, availableMachineIds, applications]);

  // --- Auto-deselect cascading: prune children when parent filter narrows ---
  useEffect(() => {
    if (!availableCompanyIds) return;
    setForm((prev) => {
      const pruned = prev.company_ids.filter((id) => availableCompanyIds.has(id));
      return pruned.length !== prev.company_ids.length ? { ...prev, company_ids: pruned } : prev;
    });
  }, [availableCompanyIds]);

  useEffect(() => {
    if (!availableMachineIds) return;
    setForm((prev) => {
      const pruned = prev.machine_ids.filter((id) => availableMachineIds.has(id));
      return pruned.length !== prev.machine_ids.length ? { ...prev, machine_ids: pruned } : prev;
    });
  }, [availableMachineIds]);

  useEffect(() => {
    if (!availableAppIds) return;
    setForm((prev) => {
      const pruned = prev.application_ids.filter((id) => availableAppIds.has(id));
      return pruned.length !== prev.application_ids.length ? { ...prev, application_ids: pruned } : prev;
    });
  }, [availableAppIds]);

  const isDisabled = (availableSet: Set<string> | null, id: string) => {
    return availableSet !== null && !availableSet.has(id);
  };

  const handleCreate = () => {
    const auditName = form.name || `${t('audits.title')} ${form.start_date} - ${form.end_date}`;
    createMutation.mutate({
      name: auditName,
      start_date: form.start_date,
      end_date: form.end_date,
      filters: {
        board_ids: form.board_ids,
        company_ids: form.company_ids,
        machine_ids: form.machine_ids,
        application_ids: form.application_ids,
      },
      lang: i18n.language,
    });
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('audits.create')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('audits.name')}</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={`${t('audits.title')} ${form.start_date} - ${form.end_date}`}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('audits.startDate')}</Label>
              <Input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('audits.endDate')}</Label>
              <Input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('audits.filterByBoard')}</Label>
            <MultiSelectSearch
              options={boardsInRange.map((b) => ({ id: b.id, name: b.name }))}
              selected={form.board_ids}
              onChange={(ids) => setForm({ ...form, board_ids: ids })}
              placeholder={boardsInRange.length === 0 ? t('audits.noBoardsInRange') : undefined}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('audits.filterByCompany')}</Label>
            <MultiSelectSearch
              options={companies.map((c) => ({
                id: c.id,
                name: c.name,
                disabled: isDisabled(availableCompanyIds, c.id),
              }))}
              selected={form.company_ids}
              onChange={(ids) => setForm({ ...form, company_ids: ids })}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('audits.filterByMachine')}</Label>
            <MultiSelectSearch
              options={machines.map((m) => ({
                id: m.id,
                name: m.name,
                disabled: isDisabled(availableMachineIds, m.id),
              }))}
              selected={form.machine_ids}
              onChange={(ids) => setForm({ ...form, machine_ids: ids })}
            />
          </div>

          <div className="space-y-2">
            <Label>{t('audits.filterByApplication')}</Label>
            <MultiSelectSearch
              options={applications.map((a) => ({
                id: a.id,
                name: a.name,
                disabled: isDisabled(availableAppIds, a.id),
              }))}
              selected={form.application_ids}
              onChange={(ids) => setForm({ ...form, application_ids: ids })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!form.start_date || !form.end_date || createMutation.isPending || (!form.board_ids.length && !form.company_ids.length && !form.machine_ids.length && !form.application_ids.length)}
          >
            {createMutation.isPending ? t('audits.generating') : t('audits.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Time Tracking Audit Tab ───

function fmtTimer(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function TimeTrackingAuditTab() {
  const { t, i18n } = useTranslation();
  const { isAdmin } = useAuth();
  const [userIds, setUserIds] = useState<string[]>([]);
  const [applicationId, setApplicationId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: usersData } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => userApi.getAll({ limit: 200 }).then((r) => r.data),
    enabled: isAdmin(),
  });

  const { data: appsData } = useQuery({
    queryKey: ['applications-list-all'],
    queryFn: () => applicationApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const { data: report, isLoading } = useQuery({
    queryKey: ['time-tracking-report', userIds, applicationId, dateFrom, dateTo],
    queryFn: () =>
      timeTrackingApi.getReport({
        user_ids: userIds.length > 0 ? userIds.join(',') : undefined,
        application_id: applicationId || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const users = (usersData?.users || []).map((u) => ({ id: u.id, name: u.name }));
  const applications = (appsData || []).map((a) => ({ id: a.id, name: a.name }));
  const appRows = report?.applications || [];
  const ttRows = report?.time_tracking || [];

  const totalAppSeconds = appRows.reduce((acc, r) => acc + r.total_seconds, 0);
  const totalTTSeconds = ttRows.reduce((acc, r) => acc + r.total_seconds, 0);

  const handleExport = async () => {
    const res = await timeTrackingApi.exportReport({
      user_ids: userIds.length > 0 ? userIds.join(',') : undefined,
      application_id: applicationId || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      lang: i18n.language,
    });
    downloadFile(res.data, 'auditoria_fichajes.xlsx');
  };

  return (
    <div className="space-y-6 mt-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 sm:gap-4 flex-wrap">
        {isAdmin() && (
          <div className="space-y-1 sm:w-64">
            <Label className="text-xs text-muted-foreground">{t('timeTracking.filterByUser')}</Label>
            <MultiSelectSearch
              options={users}
              selected={userIds}
              onChange={setUserIds}
              placeholder={t('timeTracking.allUsers')}
            />
          </div>
        )}
        <div className="space-y-1 sm:w-64">
          <Label className="text-xs text-muted-foreground">{t('timeTracking.filterByApplication')}</Label>
          <SingleSelectSearch
            options={applications}
            value={applicationId}
            onChange={setApplicationId}
            placeholder={t('timeTracking.allApplications')}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('timeTracking.dateFrom')}</Label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('timeTracking.dateTo')}</Label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <Button variant="outline" size="sm" onClick={handleExport}>
          <FontAwesomeIcon icon="file-excel" className="h-4 w-4 mr-2" />
          {t('common.export')}
        </Button>
      </div>

      {isLoading ? (
        <div className="p-4 text-center text-muted-foreground">{t('common.loading')}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('timeTracking.hoursByApplication')}</CardTitle>
            </CardHeader>
            <CardContent>
              {appRows.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-4">{t('timeTracking.noEntries')}</p>
              ) : (
                <>
                  <div className="border rounded-md overflow-x-auto">
                    <table className="w-full text-sm min-w-[400px]">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left p-3">{t('timeTracking.userName')}</th>
                          <th className="text-left p-3">{t('timeTracking.application')}</th>
                          <th className="text-right p-3">{t('timeTracking.dedicatedHours')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {appRows.map((row) => (
                          <tr key={`${row.user_id}-${row.application_id}`} className="border-b">
                            <td className="p-3">{row.user_name}</td>
                            <td className="p-3">{row.application_name}</td>
                            <td className="p-3 text-right font-mono">{fmtTimer(row.total_seconds)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex justify-between items-center mt-3 px-3 py-2 bg-muted/30 rounded-md font-medium text-sm">
                    <span>{t('timeTracking.totalTime')}</span>
                    <span className="font-mono">{fmtTimer(totalAppSeconds)}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('timeTracking.clockHours')}</CardTitle>
            </CardHeader>
            <CardContent>
              {ttRows.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-4">{t('timeTracking.noEntries')}</p>
              ) : (
                <>
                  <div className="border rounded-md overflow-x-auto">
                    <table className="w-full text-sm min-w-[300px]">
                      <thead>
                        <tr className="border-b bg-muted/50">
                          <th className="text-left p-3">{t('timeTracking.userName')}</th>
                          <th className="text-right p-3">{t('timeTracking.totalTime')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ttRows.map((row) => (
                          <tr key={row.user_id} className="border-b">
                            <td className="p-3">{row.user_name}</td>
                            <td className="p-3 text-right font-mono">{fmtTimer(row.total_seconds)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex justify-between items-center mt-3 px-3 py-2 bg-muted/30 rounded-md font-medium text-sm">
                    <span>{t('timeTracking.totalTime')}</span>
                    <span className="font-mono">{fmtTimer(totalTTSeconds)}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
