import { useState } from 'react';
import {
  Check,
  Printer,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react';
import { NIGER_SANITARY_DEFAULT_PROFILE, NIGER_SANITARY_LOGO_PATH } from '../lib/companyDefaults';
import { formatCurrency, isValidImageDataUrl } from '../lib/constraints';
import type { CompanyProfile, ReceiptRecord } from '../types/erp';

interface ReceiptViewModalProps {
  receipt: ReceiptRecord | null;
  company: CompanyProfile | null;
  currency: string;
  onClose: () => void;
  onReprint?: (receipt: ReceiptRecord) => Promise<void>;
}

export function ReceiptViewModal({
  receipt,
  company,
  currency,
  onClose,
  onReprint,
}: ReceiptViewModalProps) {
  const [paperMode, setPaperMode] = useState<'a4' | 'thermal'>('a4');
  const [reprinting, setReprinting] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!receipt) return null;

  const co = {
    name: company?.name || NIGER_SANITARY_DEFAULT_PROFILE.name,
    address:
      [company?.address, company?.city, company?.state, company?.country]
        .filter(Boolean)
        .join(', ') || NIGER_SANITARY_DEFAULT_PROFILE.address,
    phone: company?.phone || NIGER_SANITARY_DEFAULT_PROFILE.phone,
    email: company?.email || NIGER_SANITARY_DEFAULT_PROFILE.email || '',
    logo:
      company?.logoDataUrl && isValidImageDataUrl(company.logoDataUrl)
        ? company.logoDataUrl
        : NIGER_SANITARY_LOGO_PATH,
  };

  const docTitle =
    receipt.documentKind === 'INVOICE'
      ? 'SALES INVOICE'
      : receipt.documentKind === 'PAYMENT_RECEIPT'
        ? 'PAYMENT RECEIPT'
        : 'SALES RECEIPT';

  const docSubNote =
    receipt.documentKind === 'INVOICE'
      ? 'Formal invoice — NOT proof of payment until funds are confirmed by Executive Director.'
      : receipt.documentKind === 'PAYMENT_RECEIPT'
        ? 'Official customer account payment receipt — funds verified.'
        : 'Official sales receipt — payment confirmed.';

  const handlePrint = () => {
    window.print();
  };

  const handleReprint = async () => {
    if (!onReprint) {
      window.print();
      return;
    }
    setReprinting(true);
    try {
      await onReprint(receipt);
      setTimeout(() => window.print(), 120);
    } finally {
      setReprinting(false);
    }
  };

  const handleShare = async () => {
    const lines = [
      `${co.name} — ${docTitle}`,
      `Doc No: ${receipt.receiptNo}${receipt.invoiceNo ? ` | Invoice: ${receipt.invoiceNo}` : ''}`,
      `Date: ${receipt.transactionDateTime}`,
      `Customer: ${receipt.customerName} (${receipt.customerCode})`,
      `Grand Total: ${formatCurrency(receipt.grandTotal, currency)}`,
      `Amount Paid: ${formatCurrency(receipt.amountPaid, currency)}`,
      `Remaining Balance: ${formatCurrency(receipt.remainingBalance, currency)}`,
      `Status: ${receipt.paymentStatus}`,
      'Thank you for doing business with us.',
    ];
    const summaryText = lines.join('\n');
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${docTitle} ${receipt.receiptNo}`,
          text: summaryText,
        });
      } else {
        await navigator.clipboard.writeText(summaryText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(summaryText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {
        // ignore clipboard denial
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className={`bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] print:max-h-none print:shadow-none print:border-0 print:rounded-none ${
          paperMode === 'thermal' ? 'w-full max-w-[380px]' : 'w-full max-w-3xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen Action Bar */}
        <div className="no-print px-4 py-3 bg-[#F8FAFC] dark:bg-[#07152B] border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-white dark:bg-[#0D1E3A] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPaperMode('a4')}
              className={`px-2.5 py-1 rounded font-medium ${
                paperMode === 'a4'
                  ? 'bg-[#0A4DA2] text-white'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              A4 Paper
            </button>
            <button
              type="button"
              onClick={() => setPaperMode('thermal')}
              className={`px-2.5 py-1 rounded font-medium ${
                paperMode === 'thermal'
                  ? 'bg-[#0A4DA2] text-white'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              80mm Thermal
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-md hover:bg-white dark:hover:bg-[#13294B]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0A4DA2]" /> : <Share2 className="w-3.5 h-3.5 text-[#0A4DA2]" />}
              {copied ? 'Copied' : 'Share / Copy'}
            </button>
            {onReprint && (
              <button
                type="button"
                disabled={reprinting}
                onClick={handleReprint}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#B8860B] dark:text-[#F9E2AF] border border-[#D4AF37]/50 rounded-md hover:bg-[#FFFDF5] dark:hover:bg-[#13294B]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reprinting ? 'animate-spin' : ''}`} />
                Reprint {receipt.reprintCount > 0 ? `(#${receipt.reprintCount + 1})` : ''}
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#063A7A] rounded-md"
            >
              <Printer className="w-3.5 h-3.5 text-[#F9E2AF]" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#475569] hover:text-[#0F172A] dark:text-slate-400 rounded-md"
              title="Close receipt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div
          className={`flex-1 overflow-y-auto bg-white text-[#0F172A] print:overflow-visible ${
            paperMode === 'thermal' ? 'p-4 text-[11px] font-mono' : 'p-6 sm:p-8 text-sm'
          }`}
        >
          {/* Header */}
          <div
            className={`border-b-2 border-[#063A7A] pb-4 mb-4 ${
              paperMode === 'thermal' ? 'text-center space-y-2' : 'flex items-start justify-between gap-4'
            }`}
          >
            <div className={paperMode === 'thermal' ? 'flex flex-col items-center gap-1.5' : 'flex items-start gap-3'}>
              <img
                src={co.logo}
                alt={co.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-contain border border-[#E2E8F0] rounded-md p-1 bg-white shrink-0"
              />
              <div>
                <h2 className="font-display font-bold text-[#063A7A] text-base leading-tight">
                  {co.name}
                </h2>
                <p className="text-[11px] text-[#475569] max-w-xs">{co.address}</p>
                <p className="text-[11px] text-[#475569]">
                  {co.phone} {co.email ? `· ${co.email}` : ''}
                </p>
              </div>
            </div>

            <div className={paperMode === 'thermal' ? 'pt-2 border-t border-dashed border-slate-300' : 'text-right shrink-0'}>
              <div
                className={`inline-block px-2.5 py-1 text-xs font-bold tracking-wider uppercase rounded ${
                  receipt.documentKind === 'INVOICE'
                    ? 'bg-amber-50 text-[#B8860B] border border-[#D4AF37]/50'
                    : 'bg-[#F0F7FF] text-[#063A7A] border border-[#0A4DA2]/30'
                }`}
              >
                {docTitle}
              </div>
              {receipt.reprintCount > 0 && (
                <div className="text-[10px] font-mono text-[#B8860B] mt-1 font-semibold">
                  REPRINT COPY #{receipt.reprintCount}
                </div>
              )}
              <div className="text-xs font-mono font-bold text-[#0F172A] mt-1">
                {receipt.receiptNo}
              </div>
              {receipt.invoiceNo && (
                <div className="text-[11px] font-mono text-[#475569]">
                  Invoice: {receipt.invoiceNo}
                </div>
              )}
            </div>
          </div>

          <div
            className={`mb-4 px-3 py-1.5 rounded text-[11px] font-medium ${
              receipt.documentKind === 'INVOICE'
                ? 'bg-amber-50 text-[#92400E] border border-amber-200'
                : 'bg-blue-50 text-[#063A7A] border border-blue-200'
            }`}
          >
            {docSubNote}
          </div>

          {/* Metadata Grid */}
          <div
            className={`grid ${
              paperMode === 'thermal' ? 'grid-cols-1 gap-1.5 text-[11px]' : 'grid-cols-2 gap-4 text-xs'
            } mb-5 bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]`}
          >
            <div className="space-y-0.5">
              <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">
                Customer Details
              </div>
              <div className="font-bold text-[#0F172A]">{receipt.customerName}</div>
              <div className="font-mono text-[#475569]">ID: {receipt.customerCode}</div>
              {receipt.customerPhone && <div className="text-[#475569]">{receipt.customerPhone}</div>}
              {receipt.customerAddress && <div className="text-[#475569]">{receipt.customerAddress}</div>}
            </div>
            <div className={`space-y-0.5 ${paperMode === 'thermal' ? '' : 'text-right'}`}>
              <div className="text-[10px] uppercase tracking-wider text-[#475569] font-semibold">
                Transaction Info
              </div>
              <div className="font-mono">Date: {receipt.transactionDateTime}</div>
              <div>Payment Method: {receipt.paymentMethod || 'N/A'}</div>
              <div>Processed By: {receipt.processedByName}</div>
              <div>
                Status:{' '}
                <span className="font-bold text-[#063A7A]">{receipt.paymentStatus}</span>
              </div>
            </div>
          </div>

          {/* Purchased Products Table */}
          {receipt.items && receipt.items.length > 0 && (
            <div className="mb-5 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-[#063A7A] text-[11px] uppercase text-[#475569]">
                    <th className="py-2 pr-2 font-semibold">Item Description</th>
                    {paperMode === 'a4' && <th className="py-2 px-2 font-semibold">Code</th>}
                    <th className="py-2 px-2 font-semibold text-right">Qty</th>
                    <th className="py-2 px-2 font-semibold text-right">Unit Price</th>
                    <th className="py-2 pl-2 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {receipt.items.map((line, i) => (
                    <tr key={`${line.itemId}_${i}`}>
                      <td className="py-2 pr-2">
                        <div className="font-medium text-[#0F172A]">{line.itemName}</div>
                        {paperMode === 'thermal' && (
                          <div className="text-[10px] text-[#475569]">{line.sku}</div>
                        )}
                      </td>
                      {paperMode === 'a4' && (
                        <td className="py-2 px-2 font-mono text-xs text-[#475569]">{line.sku}</td>
                      )}
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {line.quantity} {line.unit}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrency(line.unitPrice, currency)}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        {formatCurrency(line.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals & Balance Summary */}
          <div className="border-t-2 border-[#E2E8F0] pt-3 space-y-1.5 text-xs max-w-xs ml-auto">
            {receipt.documentKind !== 'PAYMENT_RECEIPT' && (
              <>
                <div className="flex justify-between text-[#475569]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(receipt.subtotal, currency)}</span>
                </div>
                {receipt.discountTotal > 0 && (
                  <div className="flex justify-between text-[#DC2626]">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">-{formatCurrency(receipt.discountTotal, currency)}</span>
                  </div>
                )}
                {receipt.taxTotal > 0 && (
                  <div className="flex justify-between text-[#475569]">
                    <span>Tax</span>
                    <span className="font-mono tabular-nums">{formatCurrency(receipt.taxTotal, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-[#0F172A] pt-1 border-t border-[#E2E8F0]">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(receipt.grandTotal, currency)}</span>
                </div>
              </>
            )}

            <div className="flex justify-between text-[#475569]">
              <span>Previous Outstanding</span>
              <span className="font-mono tabular-nums">{formatCurrency(receipt.previousBalance, currency)}</span>
            </div>

            <div className="flex justify-between font-bold text-[#0A4DA2]">
              <span>Amount Paid (Confirmed)</span>
              <span className="font-mono tabular-nums">{formatCurrency(receipt.amountPaid, currency)}</span>
            </div>

            <div className="flex justify-between font-bold text-sm text-[#063A7A] pt-1.5 border-t border-[#063A7A]/30">
              <span>Remaining Balance</span>
              <span className="font-mono tabular-nums">{formatCurrency(receipt.remainingBalance, currency)}</span>
            </div>
          </div>

          {receipt.notes && (
            <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-[11px] text-[#475569]">
              <span className="font-semibold text-[#0F172A]">Note:</span> {receipt.notes}
            </div>
          )}

          {/* Mandatory Professional Footer */}
          <div className="mt-6 pt-4 border-t border-dashed border-[#CBD5E1] text-center space-y-1">
            <p className="text-xs font-bold text-[#063A7A]">
              Thank you for doing business with us.
            </p>
            <p className="text-[10px] text-[#475569]">
              Generated by {co.name} Manufacturing ERP
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
