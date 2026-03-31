import { applicationApi, exportApi, folderApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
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

export default function ApplicationsPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [page, setPage] = useState(1);

  const { data: applicationsData, isLoading } = useQuery({
    queryKey: ['applications', page, debouncedSearch, selectedFolder],
    queryFn: () => applicationApi.getAll({ page, limit: 20, search: debouncedSearch || undefined, folder_id: selectedFolder || undefined }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const applications = applicationsData?.data || [];
  const totalPages = applicationsData ? Math.ceil(applicationsData.total / 20) : 1;

  const { data: folders = [] } = useQuery({
    queryKey: ['folders', 'application'],
    queryFn: () => folderApi.getAll('application').then((r) => r.data),
  });

  useEffect(() => { setPage(1); }, [selectedFolder, search]);

  const deleteMutation = useMutation({
    mutationFn: (id) => applicationApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['applications'] }),
  });

  const assignMutation = useMutation({
    mutationFn: (data: { entity_type: string; entity_id: string; folder_id: string | null }) =>
      folderApi.assign(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['applications'] }),
  });

  if (isLoading && !applicationsData) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('nav.applications')}</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            const res = await exportApi.exportApplications(i18n.language);
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'applications_export.xlsx';
            a.click();
            window.URL.revokeObjectURL(url);
          }}
        >
          <FontAwesomeIcon icon="download" className="h-4 w-4 mr-1" />
          Excel
        </Button>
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
            entityType="application"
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

          {applications.length === 0 ? (
            <p className="text-muted-foreground">{t('common.noResults')}</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {applications.map((app) => (
                <ApplicationCard
                  key={app.id}
                  application={app}
                  folders={folders}
                  onDelete={deleteMutation}
                  onAssignFolder={(folderId) =>
                    assignMutation.mutate({ entity_type: 'application', entity_id: app.id, folder_id: folderId })
                  }
                />
              ))}
            </div>
          )}

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      </div>
    </div>
  );
}

function ApplicationCard({ application, folders, onDelete, onAssignFolder }) {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [showFolderMenu, setShowFolderMenu] = useState(false);

  const { data: stats } = useQuery({
    queryKey: ['application-stats', application.id],
    queryFn: () => applicationApi.getStats(application.id).then((r) => r.data),
  });

  const currentFolder = folders.find((f) => f.id === application.folder_id);

  return (
    <Card
      className="hover:shadow-md transition-shadow cursor-pointer"
      onClick={() => navigate(`/applications/${application.id}`)}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <CardTitle className="text-lg">{application.name}</CardTitle>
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
                          application.folder_id === f.id ? 'font-medium text-primary' : ''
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
                    onDelete.mutate(application.id);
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
          <div>
            <span className="text-xs text-muted-foreground">{t('applications.board')}</span>
            <p className="text-sm">{application.board_name}</p>
          </div>
          <div>
            <span className="text-xs text-muted-foreground">{t('applications.responsible')}</span>
            <div className="flex flex-wrap gap-1 mt-0.5">
              <Badge variant="outline" className="text-xs">
                <FontAwesomeIcon icon="user" className="h-3 w-3 mr-1" />
                {application.responsible_name}
              </Badge>
            </div>
          </div>
          {application.machine && (
            <div>
              <span className="text-xs text-muted-foreground">{t('applications.machine')}</span>
              <div className="flex flex-wrap gap-1 mt-0.5">
                <Badge variant="secondary" className="text-xs">
                  <FontAwesomeIcon icon="server" className="h-3 w-3 mr-1" />
                  {application.machine.name}
                </Badge>
              </div>
            </div>
          )}
          {application.company_name && (
            <div>
              <span className="text-xs text-muted-foreground">{t('applications.company')}</span>
              <div className="flex flex-wrap gap-1 mt-0.5">
                <Badge variant="outline" className="text-xs text-primary">
                  <FontAwesomeIcon icon="building" className="h-3 w-3 mr-1" />
                  {application.company_name}
                </Badge>
              </div>
            </div>
          )}
        </div>
        {stats && (
          <div className="space-y-1 mt-3 text-sm">
            <p>
              <span className="text-muted-foreground">{t('applications.openTasks')}:</span>{' '}
              <strong>{stats.open}</strong>
            </p>
            <p>
              <span className="text-muted-foreground">{t('applications.closedTasks')}:</span>{' '}
              <strong>{stats.closed}</strong>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
