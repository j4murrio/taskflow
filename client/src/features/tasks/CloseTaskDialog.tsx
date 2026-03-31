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
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface CloseTaskDialogProps {
  taskTitle: string;
  estimatedHours: number;
  currentDedicatedHours: number;
  onConfirm: (dedicatedHours: number) => void;
  onCancel: () => void;
}

export default function CloseTaskDialog({
  taskTitle,
  estimatedHours,
  currentDedicatedHours,
  onConfirm,
  onCancel,
}: CloseTaskDialogProps) {
  const { t } = useTranslation();
  const [dedicatedHours, setDedicatedHours] = useState(currentDedicatedHours || 0);

  const handleConfirm = () => {
    if (dedicatedHours <= 0) return;
    onConfirm(dedicatedHours);
  };

  return (
    <Dialog open={true} onOpenChange={onCancel}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FontAwesomeIcon icon="circle-check" className="h-5 w-5 text-green-600" />
            {t('tasks.closeTask')}
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground truncate" title={taskTitle}>
          {taskTitle}
        </p>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">{t('tasks.estimatedHours')}</Label>
            <p className="text-sm font-medium">{estimatedHours || 0}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="close-dedicated-hours" className="text-xs text-muted-foreground">
              {t('tasks.dedicatedHours')} *
            </Label>
            <Input
              id="close-dedicated-hours"
              type="number"
              min="0.1"
              step="0.1"
              value={dedicatedHours}
              onChange={(e) => setDedicatedHours(parseFloat(e.target.value) || 0)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirm();
              }}
            />
            {dedicatedHours <= 0 && (
              <p className="text-xs text-destructive">{t('tasks.dedicatedHoursRequired')}</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={dedicatedHours <= 0}
            className="bg-green-600 hover:bg-green-700"
          >
            <FontAwesomeIcon icon="circle-check" className="h-4 w-4 mr-1" />
            {t('tasks.closeTask')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
