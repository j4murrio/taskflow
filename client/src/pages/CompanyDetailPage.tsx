import { companyApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { useAuth } from '@/hooks/useAuth';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { canPreviewInBrowser, downloadFile, formatDate, openFilePreview } from '@/lib/utils';

export default function CompanyDetailPage() {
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

  const { data: company, isLoading } = useQuery({
    queryKey: ['company', id],
    queryFn: () => companyApi.getById(id).then((r) => r.data),
  });

  const { data: stats } = useQuery({
    queryKey: ['company-stats', id],
    queryFn: () => companyApi.getStats(id).then((r) => r.data),
  });

  const { data: docData } = useQuery({
    queryKey: ['company-documents', id, docPage, debouncedDocSearch, docSortBy, docSortOrder],
    queryFn: () => companyApi.getDocuments(id, { page: docPage, limit: 10, search: debouncedDocSearch || undefined, sort_by: docSortBy, sort_order: docSortOrder }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const documents = docData?.data || [];
  const docTotal = docData?.total || 0;
  const docTotalPages = Math.ceil(docTotal / 10);

  const updateMutation = useMutation({
    mutationFn: (data) => companyApi.update(id, data),
    onSuccess: () => {
      setEditing(false);
      setForm(null);
      queryClient.invalidateQueries({ queryKey: ['company', id] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (formData) => companyApi.uploadDocument(id, formData),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['company-documents', id] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (docId) => companyApi.deleteDocument(id, docId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['company-documents', id] }),
  });

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    uploadMutation.mutate(formData);
    e.target.value = '';
  };

  const startEditing = () => {
    setForm({
      name: company.name || '',
      description: company.description || '',
    });
    setEditing(true);
  };

  if (isLoading) return <div className="p-4">{t('common.loading')}</div>;
  if (!company) return <div className="p-4">{t('common.noResults')}</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Link to="/companies">
          <Button variant="ghost" size="sm">
            <FontAwesomeIcon icon="arrow-left" className="h-4 w-4 mr-1" />
            {t('common.back')}
          </Button>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold">{company.name}</h1>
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
            <CardTitle>{t('companies.details')}</CardTitle>
          </CardHeader>
          <CardContent>
            {editing ? (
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
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => { setEditing(false); setForm(null); }}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    onClick={() => updateMutation.mutate(form)}
                    disabled={!form.name || updateMutation.isPending}
                  >
                    {t('common.save')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                {company.description && (
                  <div>
                    <span className="font-medium text-muted-foreground">{t('companies.description')}:</span>{' '}
                    {company.description}
                  </div>
                )}
                {stats && (
                  <>
                    <p>
                      <span className="font-medium text-muted-foreground">{t('companies.users')}:</span>{' '}
                      {stats.users}
                    </p>
                    <p>
                      <span className="font-medium text-muted-foreground">{t('machines.title')}:</span>{' '}
                      {stats.machines}
                    </p>
                  </>
                )}
                {(company.machines || []).length > 0 && (
                  <div>
                    <span className="font-medium text-muted-foreground">{t('machines.title')}:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {company.machines.map((m) => (
                        <Badge key={m.id} variant="secondary" className="text-xs">
                          <FontAwesomeIcon icon="server" className="h-3 w-3 mr-1" />
                          {m.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                {(company.applications || []).length > 0 && (
                  <div>
                    <span className="font-medium text-muted-foreground">{t('nav.applications')}:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {company.applications.map((app) => (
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
                        const res = await companyApi.downloadDocument(id, doc.id);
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
                          const res = await companyApi.downloadDocument(id, doc.id);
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
    </div>
  );
}
