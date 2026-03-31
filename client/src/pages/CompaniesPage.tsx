import { companyApi, exportApi, folderApi, machineApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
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
import { useAuth } from '@/hooks/useAuth';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Pagination } from '@/components/ui/Pagination';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

export default function CompaniesPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [page, setPage] = useState(1);

  const { data: companiesData, isLoading } = useQuery({
    queryKey: ['companies', page, debouncedSearch, selectedFolder],
    queryFn: () => companyApi.getAll({ page, limit: 20, search: debouncedSearch || undefined, folder_id: selectedFolder || undefined }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const companies = companiesData?.data || [];
  const totalPages = companiesData ? Math.ceil(companiesData.total / 20) : 1;

  const { data: allMachines = [] } = useQuery({
    queryKey: ['machines'],
    queryFn: () => machineApi.getAll({ limit: 999 }).then((r) => r.data.data),
  });

  // Build a map: companyId -> machines[]
  const machinesByCompany = {};
  for (const machine of allMachines) {
    for (const c of machine.companies || []) {
      if (!machinesByCompany[c.id]) machinesByCompany[c.id] = [];
      machinesByCompany[c.id].push({ id: machine.id, name: machine.name, status: machine.status });
    }
  }

  useEffect(() => { setPage(1); }, [selectedFolder, search]);

  const deleteMutation = useMutation({
    mutationFn: (id) => companyApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['companies'] }),
  });

  const assignMutation = useMutation({
    mutationFn: (data: { entity_type: string; entity_id: string; folder_id: string | null }) =>
      folderApi.assign(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['companies'] }),
  });

  const { data: folders = [] } = useQuery({
    queryKey: ['folders', 'company'],
    queryFn: () => folderApi.getAll('company').then((r) => r.data),
  });

  if (isLoading && !companiesData) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('companies.title')}</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              const res = await exportApi.exportCompanies(i18n.language);
              const url = window.URL.createObjectURL(new Blob([res.data]));
              const a = document.createElement('a');
              a.href = url;
              a.download = 'companies_export.xlsx';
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
              {t('companies.createCompany')}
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
      </div>

      <div className="flex gap-6">
        <div className="w-48 shrink-0 hidden md:block">
          <FolderSidebar
            entityType="company"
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

          {companies.length === 0 ? (
            <p className="text-muted-foreground">{t('common.noResults')}</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {companies.map((company) => (
                <CompanyCard
                  key={company.id}
                  company={company}
                  machines={machinesByCompany[company.id] || []}
                  folders={folders}
                  onDelete={deleteMutation}
                  onAssignFolder={(folderId) =>
                    assignMutation.mutate({ entity_type: 'company', entity_id: company.id, folder_id: folderId })
                  }
                />
              ))}
            </div>
          )}

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      </div>

      {showCreate && <CompanyCreateDialog onClose={() => setShowCreate(false)} />}
    </div>
  );
}

function CompanyCard({ company, machines, folders, onDelete, onAssignFolder }) {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [showFolderMenu, setShowFolderMenu] = useState(false);

  const { data: stats } = useQuery({
    queryKey: ['company-stats', company.id],
    queryFn: () => companyApi.getStats(company.id).then((r) => r.data),
  });

  const currentFolder = folders.find((f) => f.id === company.folder_id);

  return (
    <Card
      className="hover:shadow-md transition-shadow cursor-pointer relative"
      onClick={() => navigate(`/companies/${company.id}`)}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <CardTitle className="text-lg">{company.name}</CardTitle>
            {currentFolder && (
              <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <FontAwesomeIcon icon="folder" className="h-2.5 w-2.5" />
                {currentFolder.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {isAdmin() && (
              <div className="relative">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => { e.stopPropagation(); setShowFolderMenu(!showFolderMenu); }}
                >
                  <FontAwesomeIcon icon="folder-open" className="h-3 w-3" />
                </Button>
                {showFolderMenu && (
                  <div
                    className="absolute right-0 top-full z-50 mt-1 w-44 rounded-md border bg-popover p-1 shadow-md"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-muted"
                      onClick={() => { onAssignFolder(null); setShowFolderMenu(false); }}
                    >
                      {t('folders.noFolder')}
                    </button>
                    {folders.map((f) => (
                      <button
                        key={f.id}
                        className={`w-full text-left px-2 py-1.5 text-sm rounded hover:bg-muted ${
                          company.folder_id === f.id ? 'font-medium text-primary' : ''
                        }`}
                        onClick={() => { onAssignFolder(f.id); setShowFolderMenu(false); }}
                      >
                        <FontAwesomeIcon icon="folder" className="h-3 w-3 mr-1.5" />
                        {f.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {isAdmin() && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(t('common.confirm'))) {
                    onDelete.mutate(company.id);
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
          {company.description && (
            <div>
              <span className="text-xs text-muted-foreground">{t('companies.description')}</span>
              <p className="text-sm">{company.description}</p>
            </div>
          )}
          {machines.length > 0 && (
            <div>
              <span className="text-xs text-muted-foreground">{t('machines.title')}</span>
              <div className="flex flex-wrap gap-1 mt-0.5">
                {machines.map((m) => (
                  <Badge key={m.id} variant="secondary" className="text-xs">
                    <FontAwesomeIcon icon="server" className="h-3 w-3 mr-1" />
                    {m.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {stats && (
            <div className="space-y-1 mt-3 text-sm">
              <p>
                <span className="text-muted-foreground">{t('companies.users')}:</span>{' '}
                <strong>{stats.users}</strong>
              </p>
              <p>
                <span className="text-muted-foreground">{t('machines.title')}:</span>{' '}
                <strong>{stats.machines}</strong>
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CompanyCreateDialog({ onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', description: '' });

  const mutation = useMutation({
    mutationFn: (data) => companyApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      onClose();
    },
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('companies.createCompany')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('companies.companyName')}</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>{t('companies.description')}</Label>
            <textarea
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[60px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => mutation.mutate(form)}
            disabled={!form.name || mutation.isPending}
          >
            {t('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
