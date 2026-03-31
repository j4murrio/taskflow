import { boardApi, taskApi } from '@/api';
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
import { ALL_PRIORITIES, Priorities } from '@/constants';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const PRIORITY_COLORS = {
  LOW: 'bg-green-500',
  MEDIUM: 'bg-yellow-500',
  HIGH: 'bg-orange-500',
  CRITICAL: 'bg-red-500',
};

export default function CreateTaskDialog({
  boardId,
  columnId,
  columns,
  modules: applications,
  onClose,
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: members = [] } = useQuery({
    queryKey: ['board-members', boardId],
    queryFn: () => boardApi.getMembers(boardId).then((r) => r.data),
  });

  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: Priorities.MEDIUM,
    column_id: columnId || columns.find((c) => c.is_initial_state)?.id || columns[0]?.id || '',
    application_id: applications[0]?.id || '',
    assignee_id: '',
    due_date: '',
    estimated_hours: '',
    dedicated_hours: '0',
  });

  const createMutation = useMutation({
    mutationFn: (data) => taskApi.create(boardId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', boardId] });
      queryClient.invalidateQueries({ queryKey: ['tasks-list', boardId] });
      onClose();
    },
  });

  const handleSubmit = () => {
    const data = { ...form };
    if (!data.assignee_id) data.assignee_id = null;
    if (!data.due_date) data.due_date = null;
    data.estimated_hours = parseFloat(form.estimated_hours) || 0;
    data.dedicated_hours = parseFloat(form.dedicated_hours) || 0;
    createMutation.mutate(data);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('tasks.createTask')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('tasks.title')}</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('tasks.description')}</Label>
            <textarea
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 ">
            <div className="space-y-2">
              <Label>{t('tasks.priority')}</Label>
              <Select
                value={form.priority}
                onValueChange={(v) => setForm({ ...form, priority: v })}
              >
                <SelectTrigger>
                  <span className="flex items-center">
                    <span
                      className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${PRIORITY_COLORS[form.priority]}`}
                    />
                    {t(`tasks.${form.priority.toLowerCase()}`)}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {ALL_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      <span className="flex items-center">
                        <span
                          className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${PRIORITY_COLORS[p]}`}
                        />
                        {t(`tasks.${p.toLowerCase()}`)}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('tasks.application')}</Label>
              <Select
                value={form.application_id}
                onValueChange={(v) => setForm({ ...form, application_id: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {applications.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-2">
              <Label>{t('tasks.assignee')}</Label>
              <Select
                value={form.assignee_id || '__none__'}
                onValueChange={(v) => setForm({ ...form, assignee_id: v === '__none__' ? '' : v })}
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
            </div>
            <div className="space-y-2">
              <Label>{t('tasks.dueDate')}</Label>
              <Input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-2">
              <Label>{t('tasks.estimatedHours')}</Label>
              <Input
                type="number"
                value={form.estimated_hours}
                onChange={(e) => setForm({ ...form, estimated_hours: e.target.value })}
                min="0"
                step="0.1"
              />
            </div>
            <div className="space-y-2">
              <Label>{t('tasks.dedicatedHours')}</Label>
              <Input
                type="number"
                value="0"
                disabled
                min="0"
                step="0.1"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.title || !form.application_id || createMutation.isPending}
          >
            {t('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
