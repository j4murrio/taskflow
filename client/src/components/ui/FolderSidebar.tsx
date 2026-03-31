import { folderApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface FolderSidebarProps {
  entityType: 'company' | 'machine' | 'application';
  selectedFolderId: string | null; // null = all, '__none__' = no folder
  onSelectFolder: (folderId: string | null) => void;
}

export function FolderSidebar({ entityType, selectedFolderId, onSelectFolder }: FolderSidebarProps) {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const { data: folders = [] } = useQuery({
    queryKey: ['folders', entityType],
    queryFn: () => folderApi.getAll(entityType).then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: { name: string; entity_type: string }) => folderApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders', entityType] });
      setCreating(false);
      setNewName('');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string } }) => folderApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders', entityType] });
      setEditingId(null);
      setEditName('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => folderApi.remove(id),
    onSuccess: (_, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['folders', entityType] });
      if (selectedFolderId === deletedId) onSelectFolder(null);
    },
  });

  const handleCreate = () => {
    if (!newName.trim()) return;
    createMutation.mutate({ name: newName.trim(), entity_type: entityType });
  };

  const handleUpdate = (id: string) => {
    if (!editName.trim()) return;
    updateMutation.mutate({ id, data: { name: editName.trim() } });
  };

  return (
    <div className="space-y-1">
      <button
        className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors ${
          selectedFolderId === null
            ? 'bg-primary text-primary-foreground'
            : 'hover:bg-muted'
        }`}
        onClick={() => onSelectFolder(null)}
      >
        <FontAwesomeIcon icon="list" className="h-3.5 w-3.5" />
        {t('folders.allItems')}
      </button>

      <button
        className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors ${
          selectedFolderId === '__none__'
            ? 'bg-primary text-primary-foreground'
            : 'hover:bg-muted'
        }`}
        onClick={() => onSelectFolder('__none__')}
      >
        <FontAwesomeIcon icon="folder-open" className="h-3.5 w-3.5" />
        {t('folders.noFolder')}
      </button>

      {folders.map((folder) => (
        <div key={folder.id} className="group flex items-center">
          {editingId === folder.id ? (
            <div className="flex-1 flex items-center gap-1">
              <Input
                className="h-7 text-sm"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUpdate(folder.id);
                  if (e.key === 'Escape') setEditingId(null);
                }}
                autoFocus
              />
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleUpdate(folder.id)}>
                <FontAwesomeIcon icon="check" className="h-3 w-3" />
              </Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setEditingId(null)}>
                <FontAwesomeIcon icon="xmark" className="h-3 w-3" />
              </Button>
            </div>
          ) : (
            <>
              <button
                className={`flex-1 flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors text-left ${
                  selectedFolderId === folder.id
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                }`}
                onClick={() => onSelectFolder(folder.id)}
              >
                <FontAwesomeIcon icon="folder" className="h-3.5 w-3.5" />
                <span className="truncate">{folder.name}</span>
              </button>
              {isAdmin() && (
                <div className="hidden group-hover:flex items-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={() => { setEditingId(folder.id); setEditName(folder.name); }}
                  >
                    <FontAwesomeIcon icon="pen" className="h-2.5 w-2.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-destructive"
                    onClick={() => {
                      if (window.confirm(t('folders.confirmDelete'))) {
                        deleteMutation.mutate(folder.id);
                      }
                    }}
                  >
                    <FontAwesomeIcon icon="trash" className="h-2.5 w-2.5" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      ))}

      {isAdmin() && (
        creating ? (
          <div className="flex items-center gap-1 mt-1">
            <Input
              className="h-7 text-sm"
              placeholder={t('folders.folderName')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') { setCreating(false); setNewName(''); }
              }}
              autoFocus
            />
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleCreate}>
              <FontAwesomeIcon icon="check" className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { setCreating(false); setNewName(''); }}>
              <FontAwesomeIcon icon="xmark" className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
            onClick={() => setCreating(true)}
          >
            <FontAwesomeIcon icon="folder-plus" className="h-3.5 w-3.5" />
            {t('folders.createFolder')}
          </button>
        )
      )}
    </div>
  );
}
