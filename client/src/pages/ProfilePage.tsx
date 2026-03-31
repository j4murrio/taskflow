import { userApi } from '@/api';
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
import { useAuthStore } from '@/store/authStore';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const NOTIF_DEFAULTS = {
  task_created: true,
  task_assigned: true,
  task_status_changed: true,
  task_due_reminder: true,
  mention: true,
};

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const setUser = useAuthStore((s) => s.setUser);

  const [name, setName] = useState(user?.name || '');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');

  const updateProfileMutation = useMutation({
    mutationFn: (data) => userApi.updateProfile(data),
    onSuccess: ({ data }) => {
      setUser({ ...user, ...data });
      setMessage('Profile updated');
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (data) => userApi.changePassword(data),
    onSuccess: () => {
      setOldPassword('');
      setNewPassword('');
      setMessage('Password changed');
    },
    onError: (err) => setMessage(err.response?.data?.error || 'Error'),
  });

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatar', file);
    try {
      await userApi.uploadAvatar(formData);
      setMessage('Avatar updated');
    } catch {
      setMessage('Error uploading avatar');
    }
  };

  const handleLanguageChange = (lang) => {
    i18n.changeLanguage(lang);
    updateProfileMutation.mutate({ lang_preference: lang });
  };

  // Notification preferences
  const { data: notifPrefs } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => userApi.getNotificationPreferences().then((r) => r.data),
  });

  const [notifForm, setNotifForm] = useState(NOTIF_DEFAULTS);
  const notifSynced = useRef(false);
  const [notifSaved, setNotifSaved] = useState(false);

  if (notifPrefs && !notifSynced.current && typeof notifPrefs === 'object') {
    notifSynced.current = true;
    setNotifForm({ ...NOTIF_DEFAULTS, ...notifPrefs });
  }

  const notifMutation = useMutation({
    mutationFn: (prefs) => userApi.updateProfile({ notification_preferences: prefs }),
    onSuccess: () => {
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    },
  });

  const NOTIF_LABELS = {
    task_created: t('profile.notifTaskCreated'),
    task_assigned: t('profile.notifTaskAssigned'),
    task_status_changed: t('profile.notifTaskStatusChanged'),
    task_due_reminder: t('profile.notifTaskDueReminder'),
    mention: t('profile.notifMention'),
  };

  const toggleNotif = (key) => setNotifForm((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="max-w-2xl space-y-4 sm:space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold">{t('profile.title')}</h1>

      {message && (
        <div className="text-sm text-green-600 bg-green-50 p-3 rounded-md">{message}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.changeName')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t('auth.name')}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button
            onClick={() => updateProfileMutation.mutate({ name })}
            disabled={updateProfileMutation.isPending}
          >
            {t('common.save')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.changeAvatar')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Input type="file" accept="image/*" onChange={handleAvatarUpload} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.changeLanguage')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={i18n.language} onValueChange={handleLanguageChange}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="es">{t('profile.spanish')}</SelectItem>
              <SelectItem value="en">{t('profile.english')}</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.emailNotifications')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('profile.emailNotificationsDesc')}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {Object.keys(NOTIF_LABELS).map((key) => (
            <div key={key} className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={notifForm[key] ?? true}
                onChange={() => toggleNotif(key)}
                className="h-4 w-4 rounded border-input accent-primary flex-shrink-0"
              />
              <span className="text-sm">{NOTIF_LABELS[key]}</span>
            </div>
          ))}
          <div className="flex items-center gap-3 pt-2">
            <Button
              onClick={() => notifMutation.mutate(notifForm)}
              disabled={notifMutation.isPending}
            >
              {t('common.save')}
            </Button>
            {notifSaved && (
              <span className="text-sm text-green-600">{t('profile.preferencesSaved')}</span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('profile.changePassword')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t('profile.currentPassword')}</Label>
            <Input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('profile.newPassword')}</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button
            onClick={() =>
              changePasswordMutation.mutate({
                old_password: oldPassword,
                new_password: newPassword,
              })
            }
            disabled={changePasswordMutation.isPending}
          >
            {t('common.save')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
