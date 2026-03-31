import { adminApi, authApi, userApi } from '@/api';
import { useModulesStore } from '@/store/modulesStore';
import { ALL_ROLES, Priorities, Roles } from '@/constants';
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
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

export default function AdminPage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('admin.title')}</h1>
      <Tabs defaultValue="users">
        <TabsList className="w-full sm:w-auto flex-wrap">
          <TabsTrigger value="users" className="flex-1 sm:flex-none">{t('admin.users')}</TabsTrigger>
          <TabsTrigger value="modules" className="flex-1 sm:flex-none">{t('admin.modules')}</TabsTrigger>
          <TabsTrigger value="notifications" className="flex-1 sm:flex-none">{t('admin.notificationSettings')}</TabsTrigger>
        </TabsList>
        <TabsContent value="users">
          <UsersTab />
        </TabsContent>
        <TabsContent value="modules">
          <ModulesTab />
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [showInvite, setShowInvite] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [inviteForm, setInviteForm] = useState({ email: '', role: Roles.MEMBER });
  const [inviteLink, setInviteLink] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-users', debouncedSearch],
    queryFn: () => userApi.getAll({ search: debouncedSearch }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const inviteMutation = useMutation({
    mutationFn: (data) => authApi.invite(data),
    onSuccess: ({ data }) => {
      setInviteLink(data.invitation.link);
    },
  });

  const users = data?.users || [];

  return (
    <div className="space-y-4 mt-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 sm:gap-4">
        <div className="space-y-1 flex-1 sm:max-w-sm">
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
        <Button onClick={() => setShowInvite(true)} className="self-start sm:self-auto">
          <FontAwesomeIcon icon="user-plus" className="h-4 w-4 mr-2" />
          {t('admin.inviteUser')}
        </Button>
      </div>

      <div className="border rounded-md overflow-x-auto">
        <table className="w-full text-sm min-w-[500px]">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left p-3">{t('auth.name')}</th>
              <th className="text-left p-3">{t('auth.email')}</th>
              <th className="text-left p-3">{t('admin.role')}</th>
              <th className="text-left p-3">{t('admin.status')}</th>
              <th className="text-right p-3">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr
                key={user.id}
                className="border-b cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => setEditingUser(user)}
              >
                <td className="p-3">{user.name}</td>
                <td className="p-3">{user.email}</td>
                <td className="p-3">
                  <Badge variant="outline">{t(`roles.${user.role}`)}</Badge>
                </td>
                <td className="p-3">
                  <Badge variant={user.active ? 'default' : 'secondary'}>
                    {user.active ? t('admin.active') : t('admin.inactive')}
                  </Badge>
                </td>
                <td className="p-3 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingUser(user);
                    }}
                  >
                    <FontAwesomeIcon icon="pen" className="h-3 w-3" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingUser && (
        <EditUserDialog user={editingUser} onClose={() => setEditingUser(null)} />
      )}

      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.inviteUser')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('auth.email')}</Label>
              <Input
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.role')}</Label>
              <Select
                value={inviteForm.role}
                onValueChange={(v) => setInviteForm({ ...inviteForm, role: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {inviteLink && (
              <div className="p-3 bg-muted rounded-md text-sm break-all">
                <p className="font-medium mb-1">{t('admin.invitationLink')}:</p>
                {inviteLink}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowInvite(false);
                setInviteLink('');
              }}
            >
              {t('common.close')}
            </Button>
            <Button
              onClick={() => inviteMutation.mutate(inviteForm)}
              disabled={!inviteForm.email || inviteMutation.isPending}
            >
              {t('admin.inviteUser')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditUserDialog({ user, onClose }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: user.name || '',
    role: user.role || Roles.MEMBER,
    active: user.active,
  });
  const [resetMsg, setResetMsg] = useState('');

  const updateMutation = useMutation({
    mutationFn: (data) => userApi.update(user.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      onClose();
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: () => userApi.resetPassword(user.id, {}),
    onSuccess: () => {
      setResetMsg(t('admin.resetEmailSent'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => userApi.deactivate(user.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      onClose();
    },
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('admin.editUser')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('auth.email')}</Label>
            <Input value={user.email} disabled />
          </div>
          <div className="space-y-2">
            <Label>{t('auth.name')}</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.role')}</Label>
            <Select
              value={form.role}
              onValueChange={(v) => setForm({ ...form, role: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t('admin.status')}</Label>
            <Select
              value={form.active ? 'true' : 'false'}
              onValueChange={(v) => setForm({ ...form, active: v === 'true' })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="true">{t('admin.active')}</SelectItem>
                <SelectItem value="false">{t('admin.inactive')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="border-t pt-4 space-y-2">
            <Label>{t('admin.resetPassword')}</Label>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => resetPasswordMutation.mutate()}
              disabled={resetPasswordMutation.isPending}
            >
              <FontAwesomeIcon icon="paper-plane" className="h-4 w-4 mr-2" />
              {t('admin.sendResetEmail')}
            </Button>
            {resetMsg && (
              <p className="text-sm text-green-600">{resetMsg}</p>
            )}
            {resetPasswordMutation.isError && (
              <p className="text-sm text-destructive">
                {resetPasswordMutation.error?.response?.data?.error || 'Error'}
              </p>
            )}
          </div>
        </div>
        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              if (window.confirm(t('admin.deleteUserConfirm'))) deleteMutation.mutate();
            }}
            disabled={deleteMutation.isPending}
            className="sm:mr-auto"
          >
            <FontAwesomeIcon icon="user-minus" className="h-4 w-4 mr-2" />
            {t('admin.deleteUser')}
          </Button>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => updateMutation.mutate(form)}
            disabled={!form.name || updateMutation.isPending}
          >
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NotificationsTab() {
  const { t, i18n } = useTranslation();
  const [saved, setSaved] = useState(false);

  const NOTIF_LABELS = {
    task_assigned: t('admin.notifTaskAssigned'),
    task_status_changed: t('admin.notifTaskStatusChanged'),
    task_due_reminder: t('admin.notifTaskDueReminder'),
    mention: t('admin.notifTaskComment'),
  };

  // Map admin keys to template types for display
  const NOTIF_TEMPLATE_MAP = {
    task_assigned: 'task_assigned',
    task_status_changed: 'task_status_changed',
    task_due_reminder: 'task_due_reminder',
    mention: 'mention',
  };

  const { data: templates = [] } = useQuery({
    queryKey: ['email-templates'],
    queryFn: () => adminApi.getEmailTemplates().then((r) => r.data),
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin-settings', 'notifications'],
    queryFn: () => adminApi.getSettings('notifications').then((r) => r.data),
  });

  const defaults = {
    task_assigned: true,
    task_status_changed: true,
    task_due_reminder: true,
    mention: true,
  };

  const [form, setForm] = useState(defaults);
  const synced = useRef(false);

  if (settings && !synced.current && typeof settings === 'object' && Object.keys(settings).length > 0) {
    synced.current = true;
    setForm({ ...defaults, ...settings });
  }

  const mutation = useMutation({
    mutationFn: (data) => adminApi.updateSettings('notifications', data),
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const toggle = (key) => setForm((prev) => ({ ...prev, [key]: !prev[key] }));

  const lang = i18n.language?.startsWith('en') ? 'en' : 'es';

  const previewSubject = (subject: string) => {
    const examples = {
      '{{taskTitle}}': t('admin.exampleTaskTitle'),
      '{{taskPrefix}}': 'TF-42',
      '{{applicationName}}': t('admin.exampleAppName'),
      '{{boardName}}': 'Demo Board',
      '{{priority}}': Priorities.HIGH,
      '{{createdBy}}': 'usuario@ejemplo.com',
      '{{oldStatus}}': t('admin.exampleOldStatus'),
      '{{newStatus}}': t('admin.exampleNewStatus'),
      '{{changedBy}}': 'usuario@ejemplo.com',
      '{{mentionedBy}}': 'usuario@ejemplo.com',
      '{{dueDate}}': '25/03/2026',
    };
    let result = subject;
    for (const [placeholder, value] of Object.entries(examples)) {
      result = result.replaceAll(placeholder, value);
    }
    return result;
  };

  if (isLoading) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 mt-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.notificationSettings')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {Object.keys(NOTIF_LABELS).map((key) => {
            const tpl = templates.find((t) => t.type === (NOTIF_TEMPLATE_MAP[key] || key));
            return (
              <div key={key} className="flex items-start gap-3 border-b pb-3 last:border-0 last:pb-0">
                <input
                  type="checkbox"
                  checked={form[key] ?? true}
                  onChange={() => toggle(key)}
                  className="h-4 w-4 mt-0.5 rounded border-input accent-primary flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{NOTIF_LABELS[key]}</p>
                  {tpl && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t('admin.templateSubject')}: {previewSubject(tpl[`subject_${lang}`] || tpl.subject_es)}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex items-center gap-3 pt-2">
            <Button
              onClick={() => mutation.mutate(form)}
              disabled={mutation.isPending}
            >
              {t('common.save')}
            </Button>
            {saved && (
              <span className="text-sm text-green-600">{t('admin.settingsSaved')}</span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ModulesTab() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const setModules = useModulesStore((s) => s.setModules);
  const [saved, setSaved] = useState(false);

  const MODULE_KEYS = [
    'dashboard',
    'boards',
    'my_tasks',
    'companies',
    'machines',
    'applications',
    'documents',
    'audits',
    'notifications',
    'time_tracking',
  ];

  const { data: modules, isLoading } = useQuery({
    queryKey: ['admin-modules'],
    queryFn: () => adminApi.getModules().then((r) => r.data),
  });

  const defaults: Record<string, boolean> = {};
  MODULE_KEYS.forEach((k) => { defaults[k] = true; });
  defaults.time_tracking = false;

  const [form, setForm] = useState(defaults);
  const synced = useRef(false);

  if (modules && !synced.current && typeof modules === 'object') {
    synced.current = true;
    setForm({ ...defaults, ...modules });
  }

  const mutation = useMutation({
    mutationFn: (data) => adminApi.updateModules(data),
    onSuccess: ({ data }) => {
      setModules(data);
      queryClient.invalidateQueries({ queryKey: ['admin-modules'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const toggle = (key: string) => setForm((prev) => ({ ...prev, [key]: !prev[key] }));

  if (isLoading) return <div className="p-4">{t('common.loading')}</div>;

  return (
    <div className="space-y-4 mt-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.modules')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('admin.modulesDesc')}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {MODULE_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-3 border-b pb-3 last:border-0 last:pb-0">
              <input
                type="checkbox"
                checked={form[key] ?? true}
                onChange={() => toggle(key)}
                className="h-4 w-4 rounded border-input accent-primary flex-shrink-0"
              />
              <p className="text-sm font-medium">{t(`moduleNames.${key}`)}</p>
            </div>
          ))}
          <div className="flex items-center gap-3 pt-2">
            <Button
              onClick={() => mutation.mutate(form)}
              disabled={mutation.isPending}
            >
              {t('common.save')}
            </Button>
            {saved && (
              <span className="text-sm text-green-600">{t('admin.modulesSaved')}</span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

