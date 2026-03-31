import { authApi } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/store/authStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useTheme } from '@/hooks/useTheme';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

interface HeaderProps {
  onMenuToggle?: () => void;
}

export function Header({ onMenuToggle }: HeaderProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const logout = useAuthStore((s) => s.logout);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const { theme, toggleTheme } = useTheme();

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    logout();
    navigate('/login');
  };

  return (
    <header className="flex h-14 sm:h-16 items-center justify-between border-b bg-background px-3 sm:px-6">
      <div className="flex items-center gap-2 sm:gap-4">
        <button
          className="md:hidden p-2 -ml-1"
          onClick={onMenuToggle}
        >
          <FontAwesomeIcon icon="bars" className="h-5 w-5" />
        </button>
        <Link to="/" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">TF</span>
          </div>
          <span className="text-xl font-bold hidden sm:block">TaskFlow</span>
        </Link>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        <Select value={i18n.language.substring(0, 2)} onValueChange={(v) => i18n.changeLanguage(v)}>
          <SelectTrigger className="w-[60px] sm:w-[70px] h-8 sm:h-9 text-xs sm:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="es">ES</SelectItem>
            <SelectItem value="en">EN</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 sm:h-9 sm:w-9"
          onClick={toggleTheme}
          title={t('common.toggleTheme')}
        >
          <FontAwesomeIcon icon={theme === 'dark' ? 'sun' : 'moon'} className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 sm:h-9 sm:w-9"
          onClick={() => navigate('/notifications')}
        >
          <FontAwesomeIcon icon="bell" className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-[10px]"
              variant="destructive"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>

        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={() => navigate('/profile')}>
          <FontAwesomeIcon icon="user" className="h-4 w-4" />
        </Button>

        <div className="hidden sm:block text-sm text-muted-foreground">{user?.name}</div>

        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={handleLogout} title={t('auth.logout')}>
          <FontAwesomeIcon icon="right-from-bracket" className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
