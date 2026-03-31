import { cn } from '@/lib/utils';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Option {
  id: string;
  name: string;
  disabled?: boolean;
}

interface MultiSelectSearchProps {
  options: Option[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  className?: string;
}

export function MultiSelectSearch({
  options,
  selected,
  onChange,
  placeholder,
  className,
}: MultiSelectSearchProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const filtered = options.filter((o) =>
    o.name.toLowerCase().includes(search.toLowerCase()),
  );

  const enabledOptions = options.filter((o) => !o.disabled);
  const allEnabledSelected =
    enabledOptions.length > 0 && enabledOptions.every((o) => selected.includes(o.id));

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  };

  const toggleAll = () => {
    onChange(allEnabledSelected ? [] : enabledOptions.map((o) => o.id));
  };

  const selectedCount = selected.length;

  return (
    <div ref={containerRef} className={className}>
      <button
        type="button"
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-md border bg-background px-3 py-2 text-sm',
          open ? 'border-ring ring-2 ring-ring' : 'border-input',
        )}
        onClick={() => {
          setOpen(!open);
          if (!open) setTimeout(() => inputRef.current?.focus(), 30);
        }}
      >
        <span className={cn('truncate', selectedCount === 0 && 'text-muted-foreground')}>
          {selectedCount === 0
            ? placeholder || t('common.select')
            : `${selectedCount} ${t('common.selected')}`}
        </span>
        <FontAwesomeIcon
          icon="chevron-down"
          className={cn('h-4 w-4 opacity-50 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="mt-1 rounded-md border bg-popover text-popover-foreground shadow-sm">
          <div className="p-2 border-b">
            <div className="relative">
              <FontAwesomeIcon
                icon="magnifying-glass"
                className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={inputRef}
                type="text"
                className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-3 text-sm outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
                placeholder={t('common.search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-[180px] overflow-y-auto p-1">
            {!search && (
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                onClick={toggleAll}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 items-center justify-center rounded border flex-shrink-0',
                    allEnabledSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input',
                  )}
                >
                  {allEnabledSelected && <FontAwesomeIcon icon="check" className="h-3 w-3" />}
                </span>
                <span className="font-medium">{t('common.all')}</span>
              </button>
            )}
            {filtered.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                {t('common.noResults')}
              </p>
            ) : (
              filtered.map((option) => {
                const isSelected = selected.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm',
                      option.disabled
                        ? 'opacity-40 cursor-not-allowed'
                        : 'hover:bg-accent hover:text-accent-foreground cursor-pointer',
                    )}
                    disabled={option.disabled}
                    onClick={() => toggle(option.id)}
                  >
                    <span
                      className={cn(
                        'flex h-4 w-4 items-center justify-center rounded border flex-shrink-0',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input',
                      )}
                    >
                      {isSelected && <FontAwesomeIcon icon="check" className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{option.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
