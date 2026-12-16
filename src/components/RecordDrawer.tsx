import { useEffect } from 'react';
import { Pencil, X } from 'lucide-react';
import { StatusText } from './StatusText';

export interface DrawerField {
  label: string;
  value: string;
  mono?: boolean;
  isStatus?: boolean;
}

interface RecordDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  fields: DrawerField[];
  onClose: () => void;
  onEdit?: () => void;
}

export function RecordDrawer({
  open,
  title,
  subtitle,
  fields,
  onClose,
  onEdit,
}: RecordDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2D5C]/45 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-white dark:bg-[#101F36] border-l border-[#DCE5F2] dark:border-[#1E3356] h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#DCE5F2] dark:border-[#1E3356] bg-[#F6F8FC] dark:bg-[#0A1526] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#0F2442] dark:text-white truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[#B47B09] dark:text-[#F3C64F] font-medium truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#5B6B84] hover:text-[#0F2442] dark:hover:text-white rounded-lg hover:bg-white dark:hover:bg-[#162947]"
            title="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 divide-y divide-[#DCE5F2] dark:divide-[#1E3356]">
          {fields.map((f) => (
            <div key={f.label} className="py-3 space-y-1">
              <div className="text-[11px] font-medium text-[#5B6B84] dark:text-[#94A3B8]">
                {f.label}
              </div>
              {f.isStatus ? (
                <div>
                  <StatusText value={f.value} />
                </div>
              ) : (
                <div
                  className={`text-sm text-[#0F2442] dark:text-white break-words ${
                    f.mono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {f.value || '—'}
                </div>
              )}
            </div>
          ))}
        </div>

        {onEdit && (
          <div className="px-6 py-4 border-t border-[#DCE5F2] dark:border-[#1E3356] bg-[#F6F8FC] dark:bg-[#0A1526] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#0F2442] dark:text-white bg-white dark:bg-[#162947] border border-[#DCE5F2] dark:border-[#1E3356] rounded-lg hover:bg-[#EFF6FF] dark:hover:bg-[#193F7A]/40"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
            >
              <Pencil className="w-3.5 h-3.5 text-[#F3C64F]" />
              Edit Record
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
