import { companyApi, machineApi } from '@/api';
import { MachineStatus } from '@/constants';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { canPreviewInBrowser, downloadFile, formatDate, openFilePreview } from '@/lib/utils';
import { getSocket } from '@/hooks/useSocket';

export default function MachineDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const fileInputRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [docPage, setDocPage] = useState(1);
  const [docSearch, setDocSearch] = useState('');
  const debouncedDocSearch = useDebouncedValue(docSearch);
  const [docSortBy, setDocSortBy] = useState('created_at');
  const [docSortOrder, setDocSortOrder] = useState('desc');
  const [showMonitoring, setShowMonitoring] = useState(false);
  const [monitorForm, setMonitorForm] = useState({
    check_command: '',
    check_interval: 60,
    check_enabled: false,
  });
  const [showCommandHelp, setShowCommandHelp] = useState(false);
  const [liveStatus, setLiveStatus] = useState<{ status: string; output: string; checkedAt: string } | null>(null);

  const { data: machine, isLoading } = useQuery({
    queryKey: ['machine', id],
    queryFn: () => machineApi.getById(id).then((r) => r.data),
  });

  const { data: docData } = useQuery({
    queryKey: ['machine-documents', id, docPage, debouncedDocSearch, docSortBy, docSortOrder],
    queryFn: () => machineApi.getDocuments(id, { page: docPage, limit: 10, search: debouncedDocSearch || undefined, sort_by: docSortBy, sort_order: docSortOrder }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const documents = docData?.data || [];
  const docTotal = docData?.total || 0;
  const docTotalPages = Math.ceil(docTotal / 10);

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.getAll({ limit: 999 }).then((r) => r.data.data),
    enabled: editing,
  });

  const updateMutation = useMutation({
    mutationFn: (data) => machineApi.update(id, data),
    onSuccess: () => {
      setEditing(false);
      setForm(null);
      queryClient.invalidateQueries({ queryKey: ['machine', id] });
      queryClient.invalidateQueries({ queryKey: ['machines'] });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (formData) => machineApi.uploadDocument(id, formData),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['machine-documents', id] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (docId) => machineApi.deleteDocument(id, docId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['machine-documents', id] }),
  });

  const { data: allowedCommands = [] } = useQuery({
    queryKey: ['allowed-commands'],
    queryFn: () => machineApi.getAllowedCommands().then((r) => r.data.commands),
    enabled: showMonitoring,
  });

  const monitoringMutation = useMutation({
    mutationFn: (data) => machineApi.updateMonitoring(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machine', id] });
    },
  });

  const checkNowMutation = useMutation({
    mutationFn: () => machineApi.runCheck(id),
    onSuccess: (res) => {
      setLiveStatus({ status: res.data.status, output: res.data.output, checkedAt: new Date().toISOString() });
      queryClient.invalidateQueries({ queryKey: ['machine', id] });
    },
  });

  // Socket.io listener for real-time monitoring updates
  useEffect(() => {
    if (!machine?.check_enabled) return;
    const socket = getSocket();
    if (!socket) return;

    const handler = (data: { machineId: string; status: string; output: string; checkedAt: string }) => {
      if (data.machineId === id) {
        setLiveStatus(data);
      }
    };

    socket.on('machine:status', handler);
    return () => { socket.off('machine:status', handler); };
  }, [id, machine?.check_enabled]);

  // Initialize monitoring form when machine data loads
  useEffect(() => {
    if (machine) {
      setMonitorForm({
        check_command: machine.check_command || '',
        check_interval: machine.check_interval || 60,
        check_enabled: machine.check_enabled || false,
      });
      if (machine.check_enabled) {
        setShowMonitoring(true);
      }
    }
  }, [machine]);

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('document', file);
    uploadMutation.mutate(formData);
    e.target.value = '';
  };

  const startEditing = () => {
    setForm({
      name: machine.name || '',
      description: machine.description || '',
      location: machine.location || '',
      status: machine.status || MachineStatus.ACTIVE,
      responsible_company_id: machine.responsible_company_id || '',
      company_ids: (machine.companies || []).map((c) => c.id),
    });
    setEditing(true);
  };

  const toggleCompany = (companyId) => {
    setForm((prev) => ({
      ...prev,
      company_ids: prev.company_ids.includes(companyId)
        ? prev.company_ids.filter((c) => c !== companyId)
        : [...prev.company_ids, companyId],
    }));
  };

  const statusColors = {
    ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 hover:bg-green-100 dark:hover:bg-green-900',
    INACTIVE: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800',
    MAINTENANCE: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 hover:bg-yellow-100 dark:hover:bg-yellow-900',
  };

  if (isLoading) return <div className="p-4">{t('common.loading')}</div>;
  if (!machine) return <div className="p-4">{t('common.noResults')}</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Link to="/machines">
          <Button variant="ghost" size="sm">
            <FontAwesomeIcon icon="arrow-left" className="h-4 w-4 mr-1" />
            {t('common.back')}
          </Button>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold">{machine.name}</h1>
        <Badge className={statusColors[machine.status]}>{machine.status}</Badge>
        {isAdmin() && !editing && (
          <Button variant="outline" size="sm" onClick={startEditing}>
            <FontAwesomeIcon icon="pen" className="h-3 w-3 mr-1" />
            {t('common.edit')}
          </Button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('machines.details')}</CardTitle>
          </CardHeader>
          <CardContent>
            {editing ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>{t('machines.machineName')}</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t('machines.description')}</Label>
                  <textarea
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[60px]"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t('machines.location')}</Label>
                  <Input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t('machines.status')}</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">{t('machines.active')}</SelectItem>
                      <SelectItem value="INACTIVE">{t('machines.inactive')}</SelectItem>
                      <SelectItem value="MAINTENANCE">{t('machines.maintenance')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t('machines.responsibleCompany')}</Label>
                  <Select
                    value={form.responsible_company_id}
                    onValueChange={(v) => setForm({ ...form, responsible_company_id: v })}
                  >
                    <SelectTrigger><SelectValue placeholder={t('common.select')} /></SelectTrigger>
                    <SelectContent>
                      {companies.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t('machines.usageCompanies')}</Label>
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
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => { setEditing(false); setForm(null); }}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    onClick={() => updateMutation.mutate(form)}
                    disabled={!form.name || !form.responsible_company_id || updateMutation.isPending}
                  >
                    {t('common.save')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                {machine.responsible_company_name && (
                  <div>
                    <span className="font-medium text-muted-foreground">{t('machines.responsibleCompany')}:</span>{' '}
                    {machine.responsible_company_name}
                  </div>
                )}
                {(machine.companies || []).length > 0 && (
                  <div>
                    <span className="font-medium text-muted-foreground">{t('machines.usageCompanies')}:</span>{' '}
                    {machine.companies.map((c) => c.name).join(', ')}
                  </div>
                )}
                {machine.location && (
                  <p>
                    <span className="font-medium text-muted-foreground">{t('machines.location')}:</span>{' '}
                    {machine.location}
                  </p>
                )}
                {machine.description && (
                  <p>
                    <span className="font-medium text-muted-foreground">{t('machines.description')}:</span>{' '}
                    {machine.description}
                  </p>
                )}
                {(machine.applications || []).length > 0 && (
                  <div>
                    <span className="font-medium text-muted-foreground">{t('nav.applications')}:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {machine.applications.map((app) => (
                        <Badge key={app.id} variant="secondary" className="text-xs">
                          {app.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('machines.documents')}</CardTitle>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleUpload}
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.gif,.webp"
                />
                <Button size="sm" onClick={() => fileInputRef.current?.click()}>
                  <FontAwesomeIcon icon="upload" className="h-4 w-4 mr-1" />
                  {t('machines.uploadDocument')}
                </Button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-end gap-2 mt-2">
              <div className="space-y-1 flex-1">
                <Label className="text-xs text-muted-foreground">{t('common.search')}</Label>
                <div className="relative">
                  <FontAwesomeIcon icon="magnifying-glass" className="absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-8 h-8 text-sm"
                    placeholder={t('common.search')}
                    value={docSearch}
                    onChange={(e) => { setDocSearch(e.target.value); setDocPage(1); }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">{t('common.sortBy')}</Label>
                <div className="flex gap-1">
                <Button
                  variant={docSortBy === 'created_at' ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => { setDocSortBy('created_at'); setDocSortOrder(docSortBy === 'created_at' && docSortOrder === 'desc' ? 'asc' : 'desc'); setDocPage(1); }}
                >
                  {t('machines.sortByDate')} {docSortBy === 'created_at' && (docSortOrder === 'desc' ? '↓' : '↑')}
                </Button>
                <Button
                  variant={docSortBy === 'filename' ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => { setDocSortBy('filename'); setDocSortOrder(docSortBy === 'filename' && docSortOrder === 'asc' ? 'desc' : 'asc'); setDocPage(1); }}
                >
                  {t('machines.sortByName')} {docSortBy === 'filename' && (docSortOrder === 'asc' ? '↑' : '↓')}
                </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('machines.noDocuments')}</p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-md border px-3 py-2"
                  >
                    <div
                      className={`flex-1 min-w-0 ${canPreviewInBrowser(doc.mimetype) ? 'cursor-pointer hover:text-primary' : ''}`}
                      onClick={canPreviewInBrowser(doc.mimetype) ? async () => {
                        const res = await machineApi.downloadDocument(id, doc.id);
                        openFilePreview(res.data, doc.filename, doc.mimetype);
                      } : undefined}
                    >
                      <p className="text-sm font-medium truncate">{doc.filename}</p>
                      <p className="text-xs text-muted-foreground">
                        {doc.uploader_name} · {formatDate(doc.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          const res = await machineApi.downloadDocument(id, doc.id);
                          downloadFile(res.data, doc.filename);
                        }}
                      >
                        <FontAwesomeIcon icon="download" className="h-3 w-3" />
                      </Button>
                      {isAdmin() && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() => deleteMutation.mutate(doc.id)}
                        >
                          <FontAwesomeIcon icon="trash" className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {docTotalPages > 1 && (
              <div className="flex gap-2 justify-center mt-3">
                <Button variant="outline" size="sm" onClick={() => setDocPage((p) => Math.max(1, p - 1))} disabled={docPage === 1}>
                  {t('common.prev')}
                </Button>
                <span className="flex items-center text-sm text-muted-foreground">
                  {docPage} / {docTotalPages}
                </span>
                <Button variant="outline" size="sm" onClick={() => setDocPage((p) => p + 1)} disabled={docPage >= docTotalPages}>
                  {t('common.next')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monitoring Section */}
      {isAdmin() && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FontAwesomeIcon icon="terminal" className="h-4 w-4 text-muted-foreground" />
                <CardTitle>{t('machines.monitoring')}</CardTitle>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-input"
                  checked={showMonitoring}
                  onChange={(e) => {
                    setShowMonitoring(e.target.checked);
                    if (!e.target.checked && monitorForm.check_enabled) {
                      monitoringMutation.mutate({ ...monitorForm, check_enabled: false });
                    }
                  }}
                />
                <span className="text-sm">{t('machines.enableMonitoring')}</span>
              </label>
            </div>
            <p className="text-sm text-muted-foreground mt-1">{t('machines.monitoringDesc')}</p>
          </CardHeader>
          {showMonitoring && (
            <CardContent>
              <div className="space-y-4">
                {/* Current status indicator */}
                {(machine.check_enabled || liveStatus) && (
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <MonitoringStatusIcon status={liveStatus?.status || machine.check_status || 'UNKNOWN'} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">
                        {t('machines.checkStatus')}: {t(`machines.${(liveStatus?.status || machine.check_status || 'UNKNOWN').toLowerCase()}`)}
                      </p>
                      {(liveStatus?.checkedAt || machine.last_check_at) && (
                        <p className="text-xs text-muted-foreground">
                          {t('machines.lastCheck')}: {formatDate(liveStatus?.checkedAt || machine.last_check_at)}
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => checkNowMutation.mutate()}
                      disabled={checkNowMutation.isPending || !monitorForm.check_command}
                    >
                      <FontAwesomeIcon icon="play" className="h-3 w-3 mr-1" />
                      {checkNowMutation.isPending ? t('machines.checking') : t('machines.checkNow')}
                    </Button>
                  </div>
                )}

                {/* Last output */}
                {(liveStatus?.output || machine.last_check_output) && (
                  <div className="space-y-1">
                    <Label className="text-xs">{t('machines.lastOutput')}</Label>
                    <pre className="text-xs bg-gray-900 text-green-400 dark:bg-gray-950 p-3 rounded-md overflow-x-auto max-h-40 whitespace-pre-wrap font-mono">
                      {liveStatus?.output || machine.last_check_output}
                    </pre>
                  </div>
                )}

                {/* Command input */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label>{t('machines.checkCommand')}</Label>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground"
                      onClick={() => setShowCommandHelp(!showCommandHelp)}
                      title={t('machines.commandExamples')}
                    >
                      <FontAwesomeIcon icon="circle-info" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Input
                    value={monitorForm.check_command}
                    onChange={(e) => setMonitorForm({ ...monitorForm, check_command: e.target.value })}
                    placeholder={t('machines.checkCommandPlaceholder')}
                    className="font-mono text-sm"
                  />
                </div>

                {/* Command help tooltip */}
                {showCommandHelp && (
                  <div className="border rounded-lg p-3 bg-muted/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">{t('machines.allowedCommands')}</h4>
                      <Button variant="ghost" size="sm" onClick={() => setShowCommandHelp(false)}>
                        <FontAwesomeIcon icon="xmark" className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {allowedCommands.map((cmd: string) => (
                        <div key={cmd} className="text-xs space-y-0.5">
                          <code className="font-mono font-bold text-primary">{cmd}</code>
                          <p className="text-muted-foreground">{t(`machines.commandHelp.${cmd}`, '')}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interval */}
                <div className="space-y-2">
                  <Label>{t('machines.checkInterval')}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={30}
                      max={86400}
                      value={monitorForm.check_interval}
                      onChange={(e) => setMonitorForm({ ...monitorForm, check_interval: parseInt(e.target.value) || 60 })}
                      className="w-32"
                    />
                    <span className="text-sm text-muted-foreground">
                      ({Math.floor(monitorForm.check_interval / 60)}m {monitorForm.check_interval % 60}s)
                    </span>
                  </div>
                </div>

                {/* Enable/disable toggle */}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-input"
                    checked={monitorForm.check_enabled}
                    onChange={(e) => setMonitorForm({ ...monitorForm, check_enabled: e.target.checked })}
                  />
                  <span className="text-sm font-medium">{t('machines.enableMonitoring')}</span>
                </label>

                {/* Save button */}
                <div className="flex justify-end">
                  <Button
                    onClick={() => monitoringMutation.mutate(monitorForm)}
                    disabled={monitoringMutation.isPending || !monitorForm.check_command}
                  >
                    <FontAwesomeIcon icon="check" className="h-3 w-3 mr-1" />
                    {monitoringMutation.isPending ? t('machines.savingMonitoring') : t('common.save')}
                  </Button>
                </div>
              </div>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}

function MonitoringStatusIcon({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    ONLINE: 'text-green-500',
    OFFLINE: 'text-red-500',
    ERROR: 'text-yellow-500',
    UNKNOWN: 'text-gray-400',
  };
  return (
    <FontAwesomeIcon
      icon="circle"
      className={`h-3 w-3 ${colorMap[status] || colorMap.UNKNOWN}`}
    />
  );
}
