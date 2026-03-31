import { companyApi, documentApi, machineApi, applicationApi } from '@/api';
import { Pagination } from '@/components/ui/Pagination';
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
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { canPreviewInBrowser, downloadFile, formatDateTime, openFilePreview } from '@/lib/utils';

export default function DocumentsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['documents', filterType, debouncedSearch, dateFrom, dateTo, page],
    queryFn: () => {
      const params: Record<string, string> = { page: String(page), limit: '10' };
      if (filterType) params.entity_type = filterType;
      if (debouncedSearch) params.search = debouncedSearch;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      return documentApi.getAll(params).then((r) => r.data);
    },
    placeholderData: keepPreviousData,
  });

  const documents = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / (data?.limit || 10));

  const deleteMutation = useMutation({
    mutationFn: (id) => documentApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
  });

  if (isLoading && !data) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('nav.documents')}</h1>
        <Button onClick={() => setUploadOpen(true)}>
          <FontAwesomeIcon icon="upload" className="h-4 w-4 mr-2" />
          {t('documents.upload')}
        </Button>
      </div>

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
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('documents.entityType')}</Label>
          <Select
            value={filterType || '__all__'}
            onValueChange={(v) => { setFilterType(v === '__all__' ? '' : v); setPage(1); }}
          >
            <SelectTrigger className="w-[150px] sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t('common.all')}</SelectItem>
              <SelectItem value="general">{t('documents.types.general')}</SelectItem>
              <SelectItem value="machine">{t('nav.machines')}</SelectItem>
              <SelectItem value="application">{t('nav.applications')}</SelectItem>
              <SelectItem value="company">{t('nav.companies')}</SelectItem>
              <SelectItem value="task">{t('documents.types.task')}</SelectItem>
              <SelectItem value="audit">{t('audits.title')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('documents.dateFrom')}</Label>
          <Input
            type="date"
            className="w-[150px]"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{t('documents.dateTo')}</Label>
          <Input
            type="date"
            className="w-[150px]"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
          />
        </div>
        {(dateFrom || dateTo) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setDateFrom(''); setDateTo(''); setPage(1); }}
          >
            <FontAwesomeIcon icon="xmark" className="h-3 w-3 mr-1" />
            {t('common.clearFilters')}
          </Button>
        )}
      </div>

      {documents.length === 0 ? (
        <p className="text-muted-foreground">{t('documents.noDocuments')}</p>
      ) : (
        <div className="border rounded-md overflow-x-auto -mx-3 sm:mx-0">
          <table className="w-full text-sm min-w-[600px]">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-3 whitespace-nowrap">{t('documents.file')}</th>
                <th className="text-left p-3 whitespace-nowrap">{t('documents.entityType')}</th>
                <th className="text-left p-3 whitespace-nowrap">{t('documents.comment')}</th>
                <th className="text-left p-3 whitespace-nowrap">{t('documents.uploadedBy')}</th>
                <th className="text-left p-3 whitespace-nowrap">{t('common.date')}</th>
                <th className="text-right p-3 whitespace-nowrap">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id} className="border-b hover:bg-muted/30">
                  <td className="p-3">
                    <div
                      className={`flex items-center gap-2 min-w-0 ${canPreviewInBrowser(doc.mimetype) ? 'cursor-pointer hover:text-primary' : ''}`}
                      onClick={canPreviewInBrowser(doc.mimetype) ? async () => {
                        const res = await documentApi.download(doc.id);
                        openFilePreview(res.data, doc.filename, doc.mimetype);
                      } : undefined}
                    >
                      <FontAwesomeIcon
                        icon={doc.mimetype?.startsWith('image/') ? 'image' : 'file'}
                        className="h-4 w-4 text-muted-foreground flex-shrink-0"
                      />
                      <span className="font-medium truncate max-w-[200px]">{doc.filename}</span>
                    </div>
                  </td>
                  <td className="p-3">
                    <Badge variant="outline" className="text-xs">
                      {t(`documents.types.${doc.entity_type}`, doc.entity_type)}
                    </Badge>
                  </td>
                  <td className="p-3 text-muted-foreground truncate max-w-[150px]">{doc.comment || '—'}</td>
                  <td className="p-3 text-muted-foreground whitespace-nowrap">{doc.uploader_name || '—'}</td>
                  <td className="p-3 text-muted-foreground whitespace-nowrap">{formatDateTime(doc.created_at)}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={async () => {
                          const res = await documentApi.download(doc.id);
                          downloadFile(res.data, doc.filename);
                        }}
                        title={t('documents.download')}
                      >
                        <FontAwesomeIcon icon="download" className="h-3.5 w-3.5" />
                      </Button>
                      {doc.entity_type !== 'audit' && doc._source !== 'task_images' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => setEditingDoc(doc)}
                          title={t('common.edit')}
                        >
                          <FontAwesomeIcon icon="pen" className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {doc.entity_type !== 'audit' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => {
                            if (window.confirm(t('common.confirm'))) deleteMutation.mutate(doc.id);
                          }}
                          title={t('common.delete')}
                        >
                          <FontAwesomeIcon icon="trash" className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {uploadOpen && <UploadDialog onClose={() => setUploadOpen(false)} />}
      {editingDoc && <EditDocumentDialog doc={editingDoc} onClose={() => setEditingDoc(null)} />}
    </div>
  );
}

function UploadDialog({ onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [entityType, setEntityType] = useState('general');
  const [entityId, setEntityId] = useState('');
  const [comment, setComment] = useState('');
  const [file, setFile] = useState(null);

  const isGeneral = entityType === 'general';

  const { data: machines = [] } = useQuery({
    queryKey: ['machines'],
    queryFn: () => machineApi.getAll({ limit: 999 }).then((r) => r.data.data),
    enabled: entityType === 'machine',
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications-all'],
    queryFn: () => applicationApi.getAll({ limit: 999 }).then((r) => r.data.data),
    enabled: entityType === 'application',
  });

  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companyApi.getAll({ limit: 999 }).then((r) => r.data.data),
    enabled: entityType === 'company',
  });

  const entities =
    entityType === 'machine' ? machines :
    entityType === 'application' ? applications :
    entityType === 'company' ? companies :
    [];

  const uploadMutation = useMutation({
    mutationFn: (formData) => documentApi.upload(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      onClose();
    },
  });

  const handleUpload = () => {
    if (!file || (!isGeneral && !entityId)) return;
    const formData = new FormData();
    formData.append('document', file);
    formData.append('entity_type', entityType);
    if (!isGeneral) formData.append('entity_id', entityId);
    if (comment) formData.append('comment', comment);
    uploadMutation.mutate(formData);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('documents.upload')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('documents.entityType')}</Label>
            <Select value={entityType} onValueChange={(v) => { setEntityType(v); setEntityId(''); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="general">{t('documents.types.general')}</SelectItem>
                <SelectItem value="machine">{t('nav.machines')}</SelectItem>
                <SelectItem value="application">{t('nav.applications')}</SelectItem>
                <SelectItem value="company">{t('nav.companies')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!isGeneral && (
            <div className="space-y-2">
              <Label>{t('documents.entity')}</Label>
              <Select value={entityId} onValueChange={setEntityId}>
                <SelectTrigger><SelectValue placeholder={t('documents.selectEntity')} /></SelectTrigger>
                <SelectContent>
                  {entities.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-2">
            <Label>{t('documents.file')}</Label>
            <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>
          <div className="space-y-2">
            <Label>{t('documents.comment')}</Label>
            <Input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('documents.commentPlaceholder')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={handleUpload}
            disabled={!file || (!isGeneral && !entityId) || uploadMutation.isPending}
          >
            {t('documents.upload')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditDocumentDialog({ doc, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [comment, setComment] = useState(doc.comment || '');
  const [newFile, setNewFile] = useState(null);

  const updateMutation = useMutation({
    mutationFn: () => {
      if (newFile) {
        const formData = new FormData();
        formData.append('document', newFile);
        formData.append('comment', comment);
        return documentApi.replace(doc.id, formData);
      }
      return documentApi.update(doc.id, { comment });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      onClose();
    },
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('documents.edit')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">{t('documents.currentFile')}</Label>
            <p className="text-sm font-medium">{doc.filename}</p>
          </div>
          <div className="space-y-2">
            <Label>{t('documents.replaceFile')}</Label>
            <Input type="file" onChange={(e) => setNewFile(e.target.files?.[0] || null)} />
          </div>
          <div className="space-y-2">
            <Label>{t('documents.comment')}</Label>
            <Input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('documents.commentPlaceholder')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
          >
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
