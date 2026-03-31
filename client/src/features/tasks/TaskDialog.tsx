import { applicationApi, boardApi, columnApi, taskApi } from '@/api';
import { AuthImage } from '@/components/ui/AuthImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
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
import { ALL_PRIORITIES } from '@/constants';
import { useAuth } from '@/hooks/useAuth';
import { getSocket } from '@/hooks/useSocket';
import { formatTaskId } from '@/hooks/useTaskPrefix';
import { canPreviewInBrowser, downloadFile, formatDateTime, openFilePreview } from '@/lib/utils';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import CloseTaskDialog from '@/features/tasks/CloseTaskDialog';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const PRIORITY_COLORS = {
  LOW: 'bg-green-500',
  MEDIUM: 'bg-yellow-500',
  HIGH: 'bg-orange-500',
  CRITICAL: 'bg-red-500',
};

export default function TaskDialog({ taskId, boardId, readOnly = false, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user, canModifyTask, canFullEditTask, canDeleteComment } = useAuth();
  const [comment, setComment] = useState('');
  const [editingComment, setEditingComment] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [showCloseDialog, setShowCloseDialog] = useState(false);

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => taskApi.getById(taskId).then((r) => r.data),
    enabled: !!taskId,
  });

  const canEdit = !readOnly && task && canModifyTask(task);
  const canFullEdit = !readOnly && task && canFullEditTask(task);
  const isTaskClosed = !!task?.is_closed_state;
  const canEditFields = canFullEdit && !isTaskClosed;
  const canEditDocs = canEdit;

  const { data: columns = [] } = useQuery({
    queryKey: ['columns', boardId],
    queryFn: () => columnApi.getByBoard(boardId).then((r) => r.data),
    enabled: !!canEdit,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications', boardId],
    queryFn: () => applicationApi.getByBoard(boardId).then((r) => r.data),
    enabled: !!canFullEdit,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['board-members', boardId],
    queryFn: () => boardApi.getMembers(boardId).then((r) => r.data),
    enabled: !!canEdit,
  });

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    queryClient.invalidateQueries({ queryKey: ['tasks', boardId] });
    queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
  }, [queryClient, taskId, boardId]);

  // Real-time: refresh task (including history) when updated via socket
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !boardId) return;

    const handleUpdate = (data) => {
      if (data?.id === taskId || data?.taskId === taskId) {
        queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      }
    };

    socket.on('task:updated', handleUpdate);
    socket.on('task:moved', handleUpdate);
    socket.on('comment:created', handleUpdate);
    return () => {
      socket.off('task:updated', handleUpdate);
      socket.off('task:moved', handleUpdate);
      socket.off('comment:created', handleUpdate);
    };
  }, [taskId, boardId, queryClient]);

  const updateMutation = useMutation({
    mutationFn: (data) => taskApi.update(taskId, data),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: () => taskApi.remove(taskId),
    onSuccess: () => {
      invalidate();
      onClose();
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (content) => taskApi.addComment(taskId, { content }),
    onSuccess: () => {
      setComment('');
      invalidate();
    },
  });

  const updateCommentMutation = useMutation({
    mutationFn: ({ commentId, content }) => taskApi.updateComment(taskId, commentId, { content }),
    onSuccess: () => {
      setEditingComment(null);
      invalidate();
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId) => taskApi.deleteComment(taskId, commentId),
    onSuccess: invalidate,
  });

  const uploadImageMutation = useMutation({
    mutationFn: (formData) => taskApi.uploadImage(taskId, formData),
    onSuccess: invalidate,
  });

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);
    uploadImageMutation.mutate(formData);
  };

  const { data: documents = [] } = useQuery({
    queryKey: ['task-documents', taskId],
    queryFn: () => taskApi.getDocuments(taskId).then((r) => r.data?.data || r.data || []),
    enabled: !!taskId,
  });

  const uploadDocMutation = useMutation({
    mutationFn: (formData) => taskApi.uploadDocument(taskId, formData),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['task-documents', taskId] }),
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId) => taskApi.deleteDocument(taskId, docId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['task-documents', taskId] }),
  });

  const handleDocUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    uploadDocMutation.mutate(formData);
    e.target.value = '';
  };

  const saveField = (field, value) => {
    if (value === undefined || value === task[field]) return;
    updateMutation.mutate({ [field]: value === '' ? null : value });
  };

  const isCommentEditable = (c) => {
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
    return c.user_id === user?.id && new Date(c.created_at) > fifteenMinAgo;
  };

  if (isLoading || !task) return null;

  const isOverdue = task.due_date && new Date(task.due_date) < new Date();

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] sm:max-h-[85vh] overflow-y-auto mx-2 sm:mx-auto" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          {task.task_number && (
            <span className="text-sm font-mono text-muted-foreground">
              {formatTaskId(task.task_number)}
            </span>
          )}
          <div className="flex items-center justify-between pr-8">
            <DialogTitle className="flex-1">
              {canEditFields ? (
                <Input
                  defaultValue={task.title}
                  className="text-lg font-semibold border-transparent hover:border-input focus:border-input"
                  onBlur={(e) => saveField('title', e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
              ) : (
                task.title
              )}
            </DialogTitle>
            {canEdit &&
              (() => {
                const closedColumn = columns.find((c) => c.is_closed_state);
                const isAlreadyClosed = closedColumn && task.column_id === closedColumn.id;
                if (!closedColumn || isAlreadyClosed) return null;
                return (
                  <Button
                    variant="outline"
                    size="sm"
                    className="ml-2 text-green-600 border-green-600 hover:bg-green-50 dark:hover:bg-green-950"
                    onClick={() => setShowCloseDialog(true)}
                  >
                    <FontAwesomeIcon icon="circle-check" className="h-4 w-4 mr-1" />
                    {t('tasks.closeTask')}
                  </Button>
                );
              })()}
            {canEditFields && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive ml-2"
                onClick={() => {
                  if (window.confirm(t('common.confirm'))) deleteMutation.mutate();
                }}
              >
                <FontAwesomeIcon icon="trash" className="h-4 w-4" />
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Campos principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.priority')}</Label>
              {canEditFields ? (
                <Select value={task.priority} onValueChange={(v) => saveField('priority', v)}>
                  <SelectTrigger>
                    <span className="flex items-center gap-2">
                      <span
                        className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${PRIORITY_COLORS[task.priority]}`}
                      />
                      {t(`tasks.${task.priority.toLowerCase()}`)}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {ALL_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        <span className="flex items-center gap-2">
                          <span
                            className={`inline-block w-2.5 h-2.5 rounded-full ${PRIORITY_COLORS[p]}`}
                          />
                          {t(`tasks.${p.toLowerCase()}`)}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div>
                  <Badge variant={task.priority}>{t(`tasks.${task.priority.toLowerCase()}`)}</Badge>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.application')}</Label>
              {canEditFields ? (
                <Select
                  value={task.application_id || ''}
                  onValueChange={(v) => saveField('application_id', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {applications.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm">{task.application_name || '—'}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.status')}</Label>
              {canEdit ? (
                <Select
                  value={task.column_id || ''}
                  onValueChange={(v) => {
                    const targetCol = columns.find((c: any) => c.id === v);
                    if (targetCol?.is_closed_state) {
                      setShowCloseDialog(true);
                    } else {
                      saveField('column_id', v);
                    }
                  }}
                >
                  <SelectTrigger>
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full mr-2"
                        style={{
                          backgroundColor:
                            columns.find((c) => c.id === task.column_id)?.color ||
                            task.column_color ||
                            '#6b7280',
                        }}
                      />
                      {columns.find((c) => c.id === task.column_id)?.name || task.column_name}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {columns.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="flex items-center gap-2">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: c.color || '#6b7280' }}
                          />
                          {c.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div>
                  <span
                    className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: task.column_color || '#6b7280' }}
                  >
                    {task.column_name}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.assignee')}</Label>
              {canEdit ? (
                <Select
                  value={task.assignee_id || '__none__'}
                  onValueChange={(v) => saveField('assignee_id', v === '__none__' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">—</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm">{task.assignee_name || '—'}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.responsible')}</Label>
              {canFullEdit || (canEdit && isTaskClosed) ? (
                <Select
                  value={task.responsible_id || '__none__'}
                  onValueChange={(v) => saveField('responsible_id', v === '__none__' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">—</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm">{task.responsible_name || '—'}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.dueDate')}</Label>
              {canEditFields ? (
                <Input
                  type="date"
                  defaultValue={task.due_date ? task.due_date.split('T')[0] : ''}
                  className={isOverdue ? 'border-destructive' : ''}
                  onBlur={(e) => saveField('due_date', e.target.value)}
                />
              ) : (
                <p className={`text-sm ${isOverdue ? 'text-destructive font-bold' : ''}`}>
                  {task.due_date ? new Date(task.due_date).toLocaleDateString() : '—'}
                </p>
              )}
              {isOverdue && <p className="text-xs text-destructive">{t('tasks.overdue')}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.estimatedHours')}</Label>
              {canEditFields ? (
                <Input
                  type="number"
                  defaultValue={task.estimated_hours || 0}
                  min="0"
                  step="0.1"
                  onBlur={(e) => saveField('estimated_hours', parseFloat(e.target.value) || 0)}
                />
              ) : (
                <p className="text-sm">{task.estimated_hours || 0}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t('tasks.dedicatedHours')}</Label>
              {canEdit && !isTaskClosed ? (
                <Input
                  type="number"
                  defaultValue={task.dedicated_hours || 0}
                  min="0"
                  step="0.1"
                  onBlur={(e) => saveField('dedicated_hours', parseFloat(e.target.value) || 0)}
                />
              ) : (
                <p className="text-sm">{task.dedicated_hours || 0}</p>
              )}
            </div>
          </div>

          {/* Descripción */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">{t('tasks.description')}</Label>
            {canEditFields ? (
              <textarea
                className="flex w-full rounded-md border border-transparent hover:border-input focus:border-input bg-background px-3 py-2 text-sm min-h-[80px] outline-none focus:ring-1 focus:ring-ring"
                defaultValue={task.description || ''}
                onBlur={(e) => saveField('description', e.target.value)}
              />
            ) : task.description ? (
              <div className="border rounded-md p-3">
                <div
                  className="prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(task.description) }}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>

          {/* Tags */}
          {task.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {task.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="text-xs px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: tag.color + '20', color: tag.color }}
                >
                  {tag.label}
                </span>
              ))}
            </div>
          )}

          <Tabs defaultValue="comments">
            <TabsList>
              <TabsTrigger value="comments">
                <FontAwesomeIcon icon="message" className="h-4 w-4 mr-1" />
                {t('tasks.comments')} ({task.comments?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="files">
                <FontAwesomeIcon icon="paperclip" className="h-4 w-4 mr-1" />
                {t('tasks.files')} ({(task.images?.length || 0) + documents.length})
              </TabsTrigger>
              <TabsTrigger value="history">
                <FontAwesomeIcon icon="clock-rotate-left" className="h-4 w-4 mr-1" />
                {t('tasks.history')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="comments" className="space-y-3">
              {task.comments?.map((c) => (
                <div key={c.id} className="border rounded-md p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{c.user_name}</span>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(c.created_at)}
                      </span>
                      {isCommentEditable(c) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => {
                            setEditingComment(c.id);
                            setEditContent(c.content);
                          }}
                        >
                          <FontAwesomeIcon icon="pen" className="h-3 w-3" />
                        </Button>
                      )}
                      {!isTaskClosed && canDeleteComment(c, task) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          onClick={() => deleteCommentMutation.mutate(c.id)}
                        >
                          <FontAwesomeIcon icon="trash" className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {editingComment === c.id ? (
                    <div className="flex gap-2">
                      <Input value={editContent} onChange={(e) => setEditContent(e.target.value)} />
                      <Button
                        size="sm"
                        onClick={() =>
                          updateCommentMutation.mutate({ commentId: c.id, content: editContent })
                        }
                      >
                        {t('common.save')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingComment(null)}>
                        {t('common.cancel')}
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm">{c.content}</p>
                  )}
                </div>
              ))}

              <div className="flex gap-2">
                <Input
                  placeholder={t('tasks.addComment')}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && comment.trim()) addCommentMutation.mutate(comment);
                  }}
                />
                <Button
                  size="icon"
                  onClick={() => {
                    if (comment.trim()) addCommentMutation.mutate(comment);
                  }}
                  disabled={!comment.trim()}
                >
                  <FontAwesomeIcon icon="paper-plane" className="h-4 w-4" />
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="files" className="space-y-3">
              {/* Images */}
              {task.images?.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {task.images.map((img) => (
                    <div key={img.id} className="border rounded-md overflow-hidden">
                      <AuthImage
                        url={`/tasks/${taskId}/images/${img.id}`}
                        alt={img.filename}
                        className="w-full h-24 object-cover cursor-pointer"
                        onClick={async () => {
                          const res = await taskApi.downloadImage(taskId, img.id);
                          const url = URL.createObjectURL(res.data);
                          window.open(url, '_blank');
                        }}
                      />
                      <p className="text-xs p-1 truncate">{img.filename}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Documents */}
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center gap-3 border rounded-md p-2">
                  <FontAwesomeIcon
                    icon={
                      doc.mimetype?.startsWith('image/')
                        ? 'image'
                        : doc.mimetype?.includes('pdf')
                          ? 'file-lines'
                          : 'file'
                    }
                    className="h-5 w-5 text-muted-foreground flex-shrink-0"
                  />
                  <div
                    className={`flex-1 min-w-0 ${canPreviewInBrowser(doc.mimetype) ? 'cursor-pointer hover:text-primary' : ''}`}
                    onClick={
                      canPreviewInBrowser(doc.mimetype)
                        ? async () => {
                            const res = await taskApi.downloadDocument(taskId, doc.id);
                            openFilePreview(res.data, doc.filename, doc.mimetype);
                          }
                        : undefined
                    }
                  >
                    <p className="text-sm font-medium truncate">{doc.filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.uploader_name} · {formatDateTime(doc.created_at)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0"
                    title={t('documents.download')}
                    onClick={async () => {
                      const res = await taskApi.downloadDocument(taskId, doc.id);
                      downloadFile(res.data, doc.filename);
                    }}
                  >
                    <FontAwesomeIcon icon="download" className="h-3 w-3" />
                  </Button>
                  {canEditDocs && !isTaskClosed && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 flex-shrink-0 text-destructive"
                      onClick={() => {
                        if (window.confirm(t('common.confirm'))) deleteDocMutation.mutate(doc.id);
                      }}
                    >
                      <FontAwesomeIcon icon="trash" className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}

              {task.images?.length === 0 && documents.length === 0 && (
                <p className="text-sm text-muted-foreground">{t('tasks.noFiles')}</p>
              )}

              {canEditDocs && (
                <div className="pb-2">
                  <Label>{t('tasks.addFile')}</Label>
                  <Input
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.type.startsWith('image/')) {
                        handleImageUpload(e);
                      } else {
                        handleDocUpload(e);
                      }
                    }}
                    className="mt-1"
                  />
                </div>
              )}
            </TabsContent>

            <TabsContent value="history" className="space-y-2">
              {task.history?.map((h) => (
                <div key={h.id} className="flex items-start gap-2 text-sm border-b pb-2">
                  <span className="font-medium">{h.user_name}</span>
                  <Badge variant="outline" className="text-xs">
                    {t(`tasks.actions.${h.action}`, h.action)}
                  </Badge>
                  {h.old_value && (
                    <span className="text-muted-foreground line-through">{h.old_value}</span>
                  )}
                  {h.new_value && <span>{h.new_value}</span>}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {formatDateTime(h.created_at)}
                  </span>
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>

      {showCloseDialog && (
        <CloseTaskDialog
          taskTitle={task.title}
          estimatedHours={task.estimated_hours || 0}
          currentDedicatedHours={task.dedicated_hours || 0}
          onConfirm={async (hours) => {
            const closedColumn = columns.find((c: any) => c.is_closed_state);
            if (closedColumn) {
              await taskApi.update(taskId, { dedicated_hours: hours, column_id: closedColumn.id });
              setShowCloseDialog(false);
              invalidate();
            }
          }}
          onCancel={() => setShowCloseDialog(false)}
        />
      )}
    </Dialog>
  );
}
