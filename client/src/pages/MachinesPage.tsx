import { companyApi, exportApi, folderApi, machineApi } from '@/api';
import { MachineStatus } from '@/constants';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/Dialog';
import { FolderSidebar } from '@/components/ui/FolderSidebar';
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
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

export default function MachinesPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [companyFilter, setCompanyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const { data: machinesData, isLoading } = useQuery({
    queryKey: ['machines', debouncedSearch, companyFilter, statusFilter, selectedFolder, page],
    queryFn: () =>
      machineApi
        .getAll({
          search: debouncedSearch,
          company_id: companyFilter || undefined,
          status: statusFilter || undefined,
          folder_id: selectedFolder || undefined,
          page,
          limit: 20,
        })
        .then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const machines = machinesData?.data || [];
  const totalPages = machinesData ? Math.ceil(machinesData.total / 20) : 1;

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  const { data: folders = [] } = useQuery({
    queryKey: ['folders', 'machine'],
    queryFn: () => folderApi.getAll('machine').then((r) => r.data),
  });

  useEffect(() => { setPage(1); }, [search, companyFilter, statusFilter, selectedFolder]);

  const deleteMutation = useMutation({
    mutationFn: (id) => machineApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['machines'] }),
  });

  const assignMutation = useMutation({
    mutationFn: (data: { entity_type: string; entity_id: string; folder_id: string | null }) =>
      folderApi.assign(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['machines'] }),
  });

  const statusColors = {
    ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 hover:bg-green-100 dark:hover:bg-green-900',
    INACTIVE: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800',
    MAINTENANCE: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 hover:bg-yellow-100 dark:hover:bg-yellow-900',
  };

  if (isLoading && !machinesData) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('machines.title')}</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              const res = await exportApi.exportMachines(companyFilter || undefined, i18n.language);
              const url = window.URL.createObjectURL(new Blob([res.data]));
              const a = document.createElement('a');
              a.href = url;
              a.download = 'machines_export.xlsx';
              a.click();
              window.URL.revokeObjectURL(url);
            }}
          >
            <FontAwesomeIcon icon="download" className="h-4 w-4 mr-1" />
            Excel
          </Button>
          {isAdmin() && (
            <Button onClick={() => setShowCreate(true)}>
              <FontAwesomeIcon icon="plus" className="h-4 w-4 mr-1" />
              {t('machines.createMachine')}
            </Button>
          )}
        </div>
      </div>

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
          <Label className="text-xs text-muted-foreground">{t('machines.company')}</Label>
          <Select
            value={companyFilter || '__all__'}
            onValueChange={(v) => setCompanyFilter(v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[150px] sm:w-[200px]">
              <SelectValue placeholder={t('machines.filterByCompany')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('machines.status')}</Label>
          <Select
            value={statusFilter || '__all__'}
            onValueChange={(v) => setStatusFilter(v === '__all__' ? '' : v)}
          >
            <SelectTrigger className="w-[140px] sm:w-[160px]">
              <SelectValue placeholder={t('machines.status')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              <SelectItem value="ACTIVE">{t('machines.active')}</SelectItem>
              <SelectItem value="INACTIVE">{t('machines.inactive')}</SelectItem>
              <SelectItem value="MAINTENANCE">{t('machines.maintenance')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex gap-6">
        <div className="w-48 shrink-0 hidden md:block">
          <FolderSidebar
            entityType="machine"
            selectedFolderId={selectedFolder}
            onSelectFolder={setSelectedFolder}
          />
        </div>

        <div className="flex-1 min-w-0">
          {/* Mobile folder filter */}
          <div className="md:hidden mb-4">
            <select
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={selectedFolder ?? '__all__'}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedFolder(v === '__all__' ? null : v);
              }}
            >
              <option value="__all__">{t('folders.allItems')}</option>
              <option value="__none__">{t('folders.noFolder')}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          {machines.length === 0 ? (
            <p className="text-muted-foreground">{t('common.noResults')}</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {machines.map((machine) => (
                <Card
                  key={machine.id}
                  className="hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => navigate(`/machines/${machine.id}`)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0">
                        <CardTitle className="text-lg">{machine.name}</CardTitle>
                        {(() => {
                          const folder = folders.find((f) => f.id === machine.folder_id);
                          return folder ? (
                            <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <FontAwesomeIcon icon="folder" className="h-2.5 w-2.5" />
                              {folder.name}
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <div className="flex items-center gap-1">
                        {machine.check_enabled && (
                          <span title={t(`machines.${(machine.check_status || 'unknown').toLowerCase()}`)}>
                            <FontAwesomeIcon
                              icon="circle"
                              className={`h-2.5 w-2.5 ${
                                machine.check_status === 'ONLINE' ? 'text-green-500' :
                                machine.check_status === 'OFFLINE' ? 'text-red-500' :
                                machine.check_status === 'ERROR' ? 'text-yellow-500' :
                                'text-gray-400'
                              }`}
                            />
                          </span>
                        )}
                        <Badge className={statusColors[machine.status]}>
                          {t(`machines.${machine.status.toLowerCase()}`)}
                        </Badge>
                        {isAdmin() && (
                          <FolderAssignButton
                            folders={folders}
                            currentFolderId={machine.folder_id}
                            onAssign={(folderId) =>
                              assignMutation.mutate({ entity_type: 'machine', entity_id: machine.id, folder_id: folderId })
                            }
                          />
                        )}
                        {isAdmin() && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(t('common.confirm'))) {
                                deleteMutation.mutate(machine.id);
                              }
                            }}
                          >
                            <FontAwesomeIcon icon="trash" className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {machine.responsible_company_name && (
                        <div>
                          <span className="text-xs text-muted-foreground">{t('machines.responsibleCompany')}</span>
                          <p className="text-sm">{machine.responsible_company_name}</p>
                        </div>
                      )}
                      {(machine.companies || []).length > 0 && (
                        <div>
                          <span className="text-xs text-muted-foreground">{t('machines.usageCompanies')}</span>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {machine.companies.map((c) => (
                              <Badge key={c.id} variant="outline" className="text-xs">
                                <FontAwesomeIcon icon="building" className="h-3 w-3 mr-1" />
                                {c.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {machine.location && (
                        <div>
                          <span className="text-xs text-muted-foreground">{t('machines.location')}</span>
                          <p className="text-sm">{machine.location}</p>
                        </div>
                      )}
                      {(machine.applications || []).length > 0 && (
                        <div>
                          <span className="text-xs text-muted-foreground">{t('applications.applications')}</span>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {machine.applications.map((app) => (
                              <Badge key={app.id} variant="secondary" className="text-xs">
                                {app.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      </div>

      {showCreate && (
        <MachineCreateDialog companies={companies} onClose={() => setShowCreate(false)} />
      )}
    </div>
  );
}

function FolderAssignButton({ folders, currentFolderId, onAssign }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
      >
        <FontAwesomeIcon icon="folder-open" className="h-3 w-3" />
      </Button>
      {open && (
        <div
          className="absolute right-0 top-full z-50 mt-1 w-44 rounded-md border bg-popover p-1 shadow-md"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-muted"
            onClick={() => { onAssign(null); setOpen(false); }}
          >
            {t('folders.noFolder')}
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              className={`w-full text-left px-2 py-1.5 text-sm rounded hover:bg-muted ${
                currentFolderId === f.id ? 'font-medium text-primary' : ''
              }`}
              onClick={() => { onAssign(f.id); setOpen(false); }}
            >
              <FontAwesomeIcon icon="folder" className="h-3 w-3 mr-1.5" />
              {f.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MachineCreateDialog({ companies, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    name: '',
    responsible_company_id: '',
    company_ids: [],
    description: '',
    location: '',
    status: MachineStatus.ACTIVE,
  });

  const toggleCompany = (id) => {
    setForm((prev) => ({
      ...prev,
      company_ids: prev.company_ids.includes(id)
        ? prev.company_ids.filter((c) => c !== id)
        : [...prev.company_ids, id],
    }));
  };

  const mutation = useMutation({
    mutationFn: (data) => machineApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines'] });
      onClose();
    },
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('machines.createMachine')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('machines.machineName')}</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => mutation.mutate(form)}
            disabled={!form.name || !form.responsible_company_id || mutation.isPending}
          >
            {t('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
