import { notificationApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { useNotificationStore } from '@/store/notificationStore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/lib/utils';
import { useState } from 'react';

export default function NotificationsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { setNotifications, markAsRead, markAllAsRead, clearAll } = useNotificationStore();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', page],
    queryFn: async () => {
      const res = await notificationApi.getAll({ page, limit: 20 });
      setNotifications(res.data.notifications, res.data.unreadCount);
      return res.data;
    },
  });

  const totalPages = data ? Math.ceil(data.total / 20) : 1;

  const markReadMutation = useMutation({
    mutationFn: (id) => notificationApi.markAsRead(id),
    onSuccess: (_, id) => {
      markAsRead(id);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      markAllAsRead();
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => notificationApi.clearAll(),
    onSuccess: () => {
      clearAll();
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = data?.notifications || [];

  const getNotificationText = (n) => {
    const typeMap = {
      task_created: t('notifications.taskCreated'),
      task_assigned: t('notifications.taskAssigned'),
      task_status_changed: t('notifications.taskStatusChanged'),
      mention: t('notifications.mention'),
      task_due_reminder: t('notifications.taskDueReminder'),
    };
    return typeMap[n.type] || n.type;
  };

  if (isLoading) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="max-w-2xl space-y-3 sm:space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{t('notifications.title')}</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => markAllMutation.mutate()}>
            <FontAwesomeIcon icon="check" className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">{t('notifications.markAllRead')}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => clearMutation.mutate()}>
            <FontAwesomeIcon icon="trash" className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">{t('notifications.clearAll')}</span>
          </Button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <p className="text-muted-foreground">{t('notifications.noNotifications')}</p>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <Card key={n.id} className={n.read ? 'opacity-60' : ''}>
              <CardContent className="flex items-center gap-3 p-4">
                <FontAwesomeIcon icon="bell" className="h-4 w-4 text-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{getNotificationText(n)}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {n.payload?.taskTitle || ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(n.created_at)}
                  </p>
                </div>
                {!n.read && (
                  <Button variant="ghost" size="sm" onClick={() => markReadMutation.mutate(n.id)}>
                    <FontAwesomeIcon icon="check" className="h-4 w-4" />
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
