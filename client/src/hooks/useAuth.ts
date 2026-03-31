import { Roles } from '../constants';
import { useAuthStore } from '../store/authStore';

export function useAuth() {
  const { user, isAuthenticated, logout } = useAuthStore();

  const hasRole = (...roles) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  const isAdmin = () => hasRole(Roles.ADMIN);
  const isModuleResponsible = () => hasRole(Roles.MODULE_RESPONSIBLE);
  const isMember = () => hasRole(Roles.MEMBER);
  const isViewer = () => hasRole(Roles.VIEWER);

  const canModifyTask = (task) => {
    if (!user) return false;
    if (user.role === Roles.ADMIN) return true;
    if (user.role === Roles.MODULE_RESPONSIBLE && task?.module_responsible_id === user.id) return true;
    if (user.role === Roles.MEMBER && task?.assignee_id === user.id) return true;
    return false;
  };

  const canFullEditTask = (task) => {
    if (!user) return false;
    if (user.role === Roles.ADMIN) return true;
    if (user.role === Roles.MODULE_RESPONSIBLE && task?.module_responsible_id === user.id) return true;
    return false;
  };

  const canDeleteComment = (comment, task) => {
    if (!user) return false;
    if (user.role === Roles.ADMIN) return true;
    if (comment?.user_id === user.id) return true;
    if (user.role === Roles.MODULE_RESPONSIBLE && task?.module_responsible_id === user.id) return true;
    return false;
  };

  return {
    user,
    isAuthenticated,
    logout,
    hasRole,
    isAdmin,
    isModuleResponsible,
    isMember,
    isViewer,
    canModifyTask,
    canFullEditTask,
    canDeleteComment,
  };
}
