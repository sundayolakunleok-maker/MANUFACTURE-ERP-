import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Wrench,
  XCircle,
} from 'lucide-react';

export function StatusText({ value }: { value: string }) {
  const norm = (value || '').toLowerCase();

  if (['active', 'pass', 'approved', 'completed', 'paid', 'in', 'healthy', 'ok'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8] dark:text-blue-400" />
        <span>{value}</span>
      </span>
    );
  }

  if (['fail', 'rejected', 'cancelled', 'out', 'critical', 'overdue'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D94848] dark:text-[#FCA5A5] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0 text-[#F06262] dark:text-[#FCA5A5]" />
        <span>{value}</span>
      </span>
    );
  }

  if (['under maintenance', 'maintenance'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B47B09] dark:text-[#F3C64F] whitespace-nowrap">
        <Wrench className="w-3.5 h-3.5 shrink-0 text-[#D49A1A] dark:text-[#F3C64F]" />
        <span>{value}</span>
      </span>
    );
  }

  if (['pending', 'on hold', 'low', 'due_soon', 'due soon'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B47B09] dark:text-[#F3C64F] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#D49A1A] dark:text-[#F3C64F]" />
        <span>{value}</span>
      </span>
    );
  }

  if (['in progress', 'adjust'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0 text-[#D49A1A] dark:text-[#F3C64F]" />
        <span>{value}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6B84] dark:text-slate-400 whitespace-nowrap">
      <PauseCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{value || '—'}</span>
    </span>
  );
}
