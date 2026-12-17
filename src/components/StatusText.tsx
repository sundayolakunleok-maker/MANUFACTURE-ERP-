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
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A4DA2] dark:text-blue-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#0A4DA2] dark:text-blue-400" />
        <span>{value}</span>
      </span>
    );
  }

  if (['fail', 'rejected', 'cancelled', 'out', 'critical', 'overdue'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0 text-[#F06262] dark:text-[#FCA5A5]" />
        <span>{value}</span>
      </span>
    );
  }

  if (['under maintenance', 'maintenance'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8860B] dark:text-[#F9E2AF] whitespace-nowrap">
        <Wrench className="w-3.5 h-3.5 shrink-0 text-[#D4AF37] dark:text-[#F9E2AF]" />
        <span>{value}</span>
      </span>
    );
  }

  if (['pending', 'on hold', 'low', 'due_soon', 'due soon'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8860B] dark:text-[#F9E2AF] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#D4AF37] dark:text-[#F9E2AF]" />
        <span>{value}</span>
      </span>
    );
  }

  if (['in progress', 'adjust'].includes(norm)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A4DA2] dark:text-blue-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0 text-[#D4AF37] dark:text-[#F9E2AF]" />
        <span>{value}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-slate-400 whitespace-nowrap">
      <PauseCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{value || '—'}</span>
    </span>
  );
}
