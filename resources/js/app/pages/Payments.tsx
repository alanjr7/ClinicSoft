import { useState, useEffect } from 'react';
import { router, usePage } from '@inertiajs/react';
import { DollarSign, CheckCircle, Clock, AlertCircle, Plus, Loader2, Trash2, Printer, Wallet, TrendingUp, Calendar, ChevronLeft, ChevronRight, ChevronDown, Sparkles } from 'lucide-react';
import Layout from '../components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from '../components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../components/ui/select';
import { downloadPdfDirect } from '../utils/downloadPdf';

// ── Types ──────────────────────────────────────────────────────────────────────
interface PatientOption { id: string; first_name: string; last_name: string; national_id: string | null; }
interface AccountOption { id: string; code: string; name: string; }
interface TreatmentOption { id: string; name: string; base_price: number; }
interface PaymentItem { id?: string; description: string; quantity?: number; unit_price?: number; amount: number; }
interface PaymentRecord {
  id: string;
  patient_id: string | null;
  amount: number;
  payment_method: string;
  payment_date: string | null;
  created_at: string;
  notes: string | null;
  customer_name?: string | null;
  customer_ci?: string | null;
  patient?: { id: string; first_name: string; last_name: string; national_id: string | null; } | null;
  items?: PaymentItem[];
}

interface PackageItemOption {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
}

interface PackageOption {
  id: string;
  name: string;
  regular_price: number;
  package_price: number;
  items: PackageItemOption[];
}

interface FormItem {
  description: string;
  quantity: number | string;
  unit_price: number | string;
  amount: number;
  package_id?: string | null;
  selectedPackageItemIds?: string[];
}

interface ApprovedBudgetOption {
  id: string;
  patient_id: string | null;
  budget_number: string;
  total: number;
  amount_paid?: number;
  balance_due?: number;
  status: string;
  items?: { id: string; description?: string | null; treatment?: { name: string } | null; quantity: number; unit_price: number; total: number }[];
}

interface Props {
  payments: PaymentRecord[];
  patients: PatientOption[];
  treatments?: TreatmentOption[];
  accounts: AccountOption[];
  approvedBudgets?: ApprovedBudgetOption[];
  packages?: PackageOption[];
  flash?: { success?: string; new_payment_id?: string; };
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(amount: number) {
  return amount.toLocaleString('es-BO', { style: 'currency', currency: 'BOB', minimumFractionDigits: 0 });
}

function fmtDec(amount: number) {
  return amount.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initials(first: string, last: string) {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase();
}

const METHOD_LABELS: Record<string, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  check: 'Cheque',
  other: 'Otro',
};

Payments.layout = (page: React.ReactNode) => <Layout>{page}</Layout>;

export default function Payments({ payments, patients, treatments = [], accounts, approvedBudgets = [], packages = [], flash }: Props) {
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleteConfirmPayment, setDeleteConfirmPayment] = useState<PaymentRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);
  const [activeItemIndex, setActiveItemIndex] = useState<number | null>(null);
  const [openPackageDropdownIdx, setOpenPackageDropdownIdx] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 12;

  const [form, setForm] = useState<{
    patient_id: string;
    budget_id: string;
    patient_name: string;
    patient_ci: string;
    payment_method: string;
    notes: string;
    account_id: string;
    discount_amount: string;
    items: FormItem[];
  }>({
    patient_id: '',
    budget_id: '',
    patient_name: '',
    patient_ci: '',
    payment_method: 'cash',
    notes: '',
    account_id: '',
    discount_amount: '',
    items: [{ description: '', quantity: 1, unit_price: '', amount: 0 }]
  });

  async function handleDownloadPdf(id: string) {
    setDownloadingId(id);
    await downloadPdfDirect(`/payments/${id}/pdf`, `Recibo-Pago-${id.slice(0, 8)}.pdf`);
    setDownloadingId(null);
  }

  function handleDeletePayment() {
    if (!deleteConfirmPayment) return;
    setDeletingId(deleteConfirmPayment.id);
    router.delete(`/payments/${deleteConfirmPayment.id}`, {
      preserveScroll: true,
      onSuccess: () => setDeleteConfirmPayment(null),
      onFinish: () => setDeletingId(null),
    });
  }

  // Handle new payment auto download
  useEffect(() => {
    if (flash?.new_payment_id) {
      handleDownloadPdf(flash.new_payment_id);
    }
  }, [flash]);

  const totalCollected = payments.reduce((s, p) => s + Number(p.amount), 0);

  const nowDate = new Date();
  const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const currentMonthPrefix = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;

  const todayPayments = payments.filter((p) => {
    const raw = (p.payment_date || p.created_at || '').slice(0, 10);
    return raw === todayStr;
  });
  const monthPayments = payments.filter((p) => {
    const raw = (p.payment_date || p.created_at || '').slice(0, 7);
    return raw === currentMonthPrefix;
  });

  const todayCollected = todayPayments.reduce((s, p) => s + Number(p.amount), 0);
  const monthCollected = monthPayments.reduce((s, p) => s + Number(p.amount), 0);

  // Pagination (max 12 rows per page)
  const totalPages = Math.max(1, Math.ceil(payments.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPayments = payments.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Cascading total calculation
  const currentSubtotal = form.items.reduce((s, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    return s + (qty * price);
  }, 0);
  const currentDiscount = Math.min(currentSubtotal, Math.max(0, parseInt(form.discount_amount || '0', 10) || 0));
  const currentTotal = Math.max(0, Math.round((currentSubtotal - currentDiscount) * 100) / 100);

  const openModal = () => {
    setForm({
      patient_id: '', budget_id: '', patient_name: '', patient_ci: '',
      payment_method: 'cash', notes: '', account_id: '', discount_amount: '',
      items: [{ description: '', quantity: 1, unit_price: '', amount: 0 }]
    });
    setSaveError(null);
    setShowModal(true);
  };
  const closeModal = () => { setShowModal(false); setSaveError(null); };

  const patientApprovedBudgets = form.patient_id
    ? approvedBudgets.filter((b) => b.patient_id === form.patient_id)
    : [];

  function handleSelectBudget(budgetId: string) {
    if (!budgetId || budgetId === 'none') {
      setForm(f => ({ ...f, budget_id: '' }));
      return;
    }
    const selected = patientApprovedBudgets.find((b) => b.id === budgetId);
    setForm(f => {
      const hasFilledItems = f.items.some((i) => i.description.trim() !== '' && Number(i.unit_price) > 0);
      let nextItems = f.items;
      if (!hasFilledItems && selected && selected.items && selected.items.length > 0) {
        nextItems = selected.items.map((it) => ({
          description: it.description || it.treatment?.name || `Cotización ${selected.budget_number}`,
          quantity: Number(it.quantity || 1),
          unit_price: Number(it.unit_price || 0),
          amount: Number(it.total || (Number(it.quantity || 1) * Number(it.unit_price || 0))),
        }));
      }
      return { ...f, budget_id: budgetId, items: nextItems };
    });
  }

  const matchedPatients = form.patient_name.trim().length > 0
    ? patients.filter((p) => {
        const full = `${p.first_name} ${p.last_name}`.toLowerCase();
        const q = form.patient_name.trim().toLowerCase();
        return full.includes(q) || (p.national_id && p.national_id.toLowerCase().includes(q));
      }).slice(0, 3)
    : [];

  function handleSelectPatientSuggestion(p: PatientOption) {
    setForm(f => ({
      ...f,
      patient_id: p.id,
      patient_name: `${p.first_name} ${p.last_name}`.trim(),
      patient_ci: p.national_id || '',
      budget_id: p.id === f.patient_id ? f.budget_id : '',
    }));
    setShowPatientSuggestions(false);
  }

  function handlePatientNameChange(val: string) {
    setShowPatientSuggestions(true);
    let newCi = form.patient_ci;
    let newId = form.patient_id;
    const exact = patients.find(p => `${p.first_name} ${p.last_name}`.trim().toLowerCase() === val.trim().toLowerCase());
    if (exact) {
      newCi = exact.national_id || '';
      newId = exact.id;
    } else {
      newId = '';
    }
    setForm(f => ({
      ...f,
      patient_name: val,
      patient_ci: newCi,
      patient_id: newId,
      budget_id: newId === f.patient_id ? f.budget_id : '',
    }));
  }

  function addItem() {
    setForm(f => ({
      ...f,
      items: [...f.items, { description: '', quantity: 1, unit_price: '', amount: 0 }]
    }));
  }

  function removeItem(index: number) {
    if (form.items.length === 1) return;
    setForm(f => {
      const newItems = [...f.items];
      newItems.splice(index, 1);
      return { ...f, items: newItems };
    });
  }

  function updateItem(index: number, field: keyof FormItem, value: any) {
    setForm(f => {
      const newItems = [...f.items];
      const item = { ...newItems[index], [field]: value };

      // Check if description matches a known treatment to auto-fill unit_price
      if (field === 'description' && treatments.length > 0) {
        const matched = treatments.find(t => t.name.toLowerCase() === String(value).trim().toLowerCase());
        if (matched && (!item.unit_price || Number(item.unit_price) === 0)) {
          item.unit_price = matched.base_price;
        }
      }

      // Cascade recalculation of item subtotal amount
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      item.amount = Math.round(qty * price * 100) / 100;

      newItems[index] = item;
      return { ...f, items: newItems };
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.patient_name) {
      setSaveError('Debe ingresar el nombre del paciente.');
      return;
    }

    const invalidItem = form.items.find(i => !i.description.trim() || Number(i.quantity) <= 0 || Number(i.unit_price) < 0);
    if (invalidItem) {
      setSaveError('Cada ítem debe tener procedimiento, cantidad mayor a 0 y precio unitario válido.');
      return;
    }

    setSaving(true);

    const formattedItems = form.items.map(i => {
      const qty = Number(i.quantity) || 1;
      const price = Number(i.unit_price) || 0;
      return {
        description: i.description.trim(),
        quantity: qty,
        unit_price: price,
        amount: Math.round(qty * price * 100) / 100
      };
    });

    const linkedPackageId = form.items.find((i) => i.package_id)?.package_id || null;

    const payload = {
      ...form,
      patient_id: form.patient_id || null,
      budget_id: form.budget_id || null,
      package_id: linkedPackageId,
      account_id: form.account_id || null,
      discount_amount: currentDiscount,
      amount: currentTotal,
      items: formattedItems,
    };

    router.post('/payments', payload as any, {
      onSuccess: closeModal,
      onError: (errors) => {
        console.error("Validation errors:", errors);
        const errorMsg = Object.values(errors).join(', ');
        setSaveError('Revise los datos ingresados. ' + errorMsg);
      },
      onFinish: () => setSaving(false),
    });
  }

  return (
    <div className="p-4 sm:p-8 min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-[#F8FAFC] transition-colors duration-200">
      {/* Header */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#F8FAFC] mb-1">Cobros y Pagos</h1>
          <p className="text-[#6B7280] dark:text-[#94A3B8] text-sm">Control financiero del consultorio</p>
        </div>
        <Button
          onClick={openModal}
          className="h-11 bg-[#0284C7] hover:bg-[#075985] text-white rounded-xl shadow-lg shadow-[#0284C7]/20 px-6 gap-2 text-sm font-medium transition-all"
        >
          <Plus className="w-4 h-4" /> Registrar Pago
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#F3F4F6] dark:border-[#1E293B] shadow-sm hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/40 flex items-center justify-center">
                <Wallet className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8]" />
              </div>
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-[#38BDF8]">
                Hoy
              </span>
            </div>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] mb-1">Ingresos Hoy</p>
            <p className="text-3xl font-bold text-[#111827] dark:text-[#F8FAFC]">{fmt(todayCollected)}</p>
            <p className="text-xs text-[#0284C7] dark:text-[#38BDF8] flex items-center gap-1.5 mt-2 font-medium">
              <CheckCircle className="w-3.5 h-3.5" />
              {todayPayments.length} {todayPayments.length === 1 ? 'cobro hoy' : 'cobros hoy'}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#F3F4F6] dark:border-[#1E293B] shadow-sm hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                Este Mes
              </span>
            </div>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] mb-1">Ingresos Este Mes</p>
            <p className="text-3xl font-bold text-[#111827] dark:text-[#F8FAFC]">{fmt(monthCollected)}</p>
            <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1.5 mt-2">
              <Calendar className="w-3.5 h-3.5" />
              {monthPayments.length} {monthPayments.length === 1 ? 'cobro este mes' : 'cobros este mes'}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#F3F4F6] dark:border-[#1E293B] shadow-sm hover:shadow-lg transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 flex items-center justify-center">
                <Clock className="w-5 h-5 text-[#F59E0B] dark:text-amber-400" />
              </div>
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#FEF3C7] dark:bg-amber-950/50 text-[#D97706] dark:text-amber-400">
                Totales
              </span>
            </div>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] mb-1">Ingresos Totales</p>
            <p className="text-3xl font-bold text-[#111827] dark:text-[#F8FAFC]">{fmt(totalCollected)}</p>
            <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] flex items-center gap-1.5 mt-2">
              <Calendar className="w-3.5 h-3.5" />
              {payments.length} {payments.length === 1 ? 'cobro histórico' : 'cobros históricos'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Payments Table */}
      <Card className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#F3F4F6] dark:border-[#1E293B] shadow-sm overflow-hidden">
        <CardHeader>
          <CardTitle className="text-[#111827] dark:text-[#F8FAFC]">Historial de Pagos</CardTitle>
          <CardDescription className="text-[#6B7280] dark:text-[#94A3B8]">Registro de todos los pagos y cobros</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#9CA3AF] dark:text-[#94A3B8]">
              <DollarSign className="w-12 h-12 text-[#D1D5DB] dark:text-gray-600 mb-3" />
              <p className="text-sm">No hay pagos registrados aún.</p>
              <Button size="sm" variant="ghost" onClick={openModal} className="mt-3 text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/10">
                <Plus className="w-4 h-4 mr-1" /> Registrar primer pago
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#F8FAFC] dark:bg-[#111827] border-b border-[#F3F4F6] dark:border-[#1E293B] hover:bg-[#F8FAFC] dark:hover:bg-[#111827]">
                    <TableHead className="text-[#111827] dark:text-[#F8FAFC]">Paciente</TableHead>
                    <TableHead className="text-[#111827] dark:text-[#F8FAFC]">Conceptos</TableHead>
                    <TableHead className="text-[#111827] dark:text-[#F8FAFC]">Método</TableHead>
                    <TableHead className="text-[#111827] dark:text-[#F8FAFC]">Fecha</TableHead>
                    <TableHead className="text-[#111827] dark:text-[#F8FAFC] text-right">Monto</TableHead>
                    <TableHead className="text-[#111827] dark:text-[#F8FAFC] text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedPayments.map((payment) => {
                    const isWalkin = !payment.patient && Boolean(payment.customer_name);
                    const displayName = payment.patient
                      ? `${payment.patient.first_name} ${payment.patient.last_name}`.trim()
                      : (payment.customer_name || 'Cliente Mostrador');
                    const displayCi = payment.patient?.national_id ?? payment.customer_ci;
                    const initialsText = payment.patient
                      ? initials(payment.patient.first_name, payment.patient.last_name)
                      : (payment.customer_name ? payment.customer_name.substring(0, 2).toUpperCase() : 'CM');
                    const itemsDesc = payment.items && payment.items.length > 0
                      ? payment.items.map(i => {
                        const qty = i.quantity ? Number(i.quantity) : 1;
                        const unit = i.unit_price ? ` (Bs ${fmtDec(Number(i.unit_price))})` : '';
                        return qty > 1 ? `${qty}x ${i.description}${unit}` : `${i.description}${unit}`;
                      }).join(', ')
                      : 'Pago';
                    return (
                      <TableRow key={payment.id} className="border-b border-[#F3F4F6] dark:border-[#1E293B] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 transition-colors">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded flex items-center justify-center flex-shrink-0 ${isWalkin
                              ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white'
                              : 'bg-gradient-to-br from-[#0284C7] to-[#075985] text-white'
                              }`}>
                              <span className="text-xs font-medium">{initialsText}</span>
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[#111827] dark:text-[#F8FAFC] font-medium block">{displayName}</span>
                                {isWalkin && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-semibold border border-emerald-200 dark:border-emerald-800/60">
                                    Mostrador
                                  </span>
                                )}
                              </div>
                              {displayCi && <span className="text-xs text-[#6B7280] dark:text-[#94A3B8]">CI: {displayCi}</span>}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-[#6B7280] dark:text-gray-300 max-w-[240px] truncate" title={itemsDesc}>
                          {itemsDesc}
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-[#F3F4F6] dark:bg-[#1E293B] text-[#374151] dark:text-gray-200 border-0 hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B]">
                            {METHOD_LABELS[payment.payment_method] ?? payment.payment_method}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[#6B7280] dark:text-[#94A3B8]">
                          {fmtDate(payment.payment_date ?? payment.created_at)}
                        </TableCell>
                        <TableCell className="text-[#0284C7] dark:text-[#38BDF8] font-semibold text-right">
                          {fmt(Number(payment.amount))}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={downloadingId === payment.id}
                              onClick={() => handleDownloadPdf(payment.id)}
                              className="text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-white"
                              title="Descargar comprobante PDF"
                            >
                              {downloadingId === payment.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
                              ) : (
                                <Printer className="w-4 h-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={deletingId === payment.id}
                              onClick={() => setDeleteConfirmPayment(payment)}
                              className="text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
                              title="Eliminar pago"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-[#F3F4F6] dark:border-[#1E293B]">
                  <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    Mostrando {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, payments.length)} de {payments.length} pagos
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="h-8 px-3 rounded-lg text-xs gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Anterior
                    </Button>
                    <span className="text-xs font-medium text-[#111827] dark:text-[#F8FAFC] px-2">
                      Página {safePage} de {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="h-8 px-3 rounded-lg text-xs gap-1 cursor-pointer"
                    >
                      Siguiente <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Treatments datalist for autocomplete */}
      <datalist id="clinic-treatments-list">
        {treatments.map(t => (
          <option key={t.id} value={t.name}>
            Bs {fmtDec(Number(t.base_price))}
          </option>
        ))}
      </datalist>

      {/* Register Payment Modal */}
      <Dialog open={showModal} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="w-[95vw] sm:max-w-4xl rounded-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0F172A] text-[#111827] dark:text-[#F8FAFC] border dark:border-[#1E293B]">
          <DialogHeader className="flex flex-row items-center justify-between gap-4 pr-6">
            <DialogTitle className="text-[#111827] dark:text-[#F8FAFC] text-xl font-bold">Registrar Pago</DialogTitle>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Fecha</span>
              <Input
                type="date"
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="h-9 w-36 rounded-lg border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs text-[#111827] dark:text-[#F8FAFC]"
              />
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6 py-2">
            {saveError && (
              <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-xl px-4 py-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" /> {saveError}
              </div>
            )}

            {/* Patient Name & CI */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[#111827] dark:text-[#F8FAFC] text-sm font-medium">Nombre del paciente *</Label>
                <div className="relative">
                  <Input
                    placeholder="Buscar o ingresar nuevo..."
                    autoComplete="off"
                    spellCheck={false}
                    value={form.patient_name}
                    onFocus={() => setShowPatientSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowPatientSuggestions(false), 150)}
                    onChange={(e) => handlePatientNameChange(e.target.value)}
                    className="rounded-xl h-11 pr-24 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC]"
                  />
                  {form.patient_name.length > 2 && !form.patient_id && (
                    <div className="absolute right-3 top-3 text-xs text-[#F59E0B] dark:text-amber-400 font-medium">Nuevo</div>
                  )}
                  {form.patient_id && (
                    <div className="absolute right-3 top-3 text-xs text-[#0284C7] dark:text-[#38BDF8] font-medium">Encontrado</div>
                  )}

                  {showPatientSuggestions && matchedPatients.length > 0 && !form.patient_id && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl shadow-xl overflow-hidden divide-y divide-[#F3F4F6] dark:divide-[#1E293B] max-h-60 overflow-y-auto">
                      {matchedPatients.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectPatientSuggestion(p);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 transition-colors text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-[#38BDF8] font-bold text-xs flex items-center justify-center shrink-0">
                              {initials(p.first_name, p.last_name) || 'P'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                                {`${p.first_name} ${p.last_name}`.trim()}
                              </p>
                              <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate">
                                {p.national_id ? `CI: ${p.national_id}` : 'Sin carnet registrado'}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 px-3 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-[#38BDF8] text-xs font-semibold">
                            Seleccionar
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[#111827] dark:text-[#F8FAFC] text-sm font-medium">Carnet de Identidad (CI)</Label>
                <Input
                  placeholder="Ej. 1234567"
                  value={form.patient_ci}
                  onChange={(e) => setForm(f => ({ ...f, patient_ci: e.target.value }))}
                  className="rounded-xl h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC]"
                />
              </div>
            </div>

            {/* Procedures / Items Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[#111827] dark:text-[#F8FAFC] font-medium text-sm">
                  Procedimiento / Motivo de cobro *
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                  className="h-8 gap-1 text-[#0284C7] dark:text-[#38BDF8] border-[#0284C7]/40 dark:border-[#0284C7]/40 hover:bg-[#F0F9FF] dark:hover:bg-[#0284C7]/10 rounded-lg text-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> Agregar ítem
                </Button>
              </div>

              {/* Column Headers */}
              <div className="hidden sm:grid sm:grid-cols-12 gap-2.5 text-xs font-medium text-[#6B7280] dark:text-[#94A3B8] pt-1">
                <div className="col-span-5">Concepto / Descripción</div>
                <div className="col-span-2 text-center">Cant.</div>
                <div className="col-span-2 text-right">P. Unitario (Bs)</div>
                <div className="col-span-3 text-right">Subtotal (Bs)</div>
              </div>

              <div className="space-y-2">
                {form.items.map((item, index) => {
                  const lineSubtotal = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
                  return (
                    <div key={index} className="flex flex-col sm:grid sm:grid-cols-12 gap-2.5 items-center">
                      <div className="w-full sm:col-span-5 relative">
                        <label className="sm:hidden text-xs text-gray-500 font-medium mb-1 block">Concepto / Descripción</label>
                        <Input
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="Ej. Consulta médica, Laboratorio, etc."
                          value={item.description}
                          onFocus={() => setActiveItemIndex(index)}
                          onBlur={() => setTimeout(() => setActiveItemIndex((curr) => (curr === index ? null : curr)), 150)}
                          onChange={(e) => {
                            setActiveItemIndex(index);
                            updateItem(index, 'description', e.target.value);
                          }}
                          className="rounded-lg h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC]"
                        />
                        {activeItemIndex === index && item.description.trim().length > 0 && (() => {
                          const q = item.description.trim().toLowerCase();
                          const matches = treatments
                            .filter((t) => t.name.toLowerCase().includes(q) && t.name.toLowerCase() !== q)
                            .slice(0, 2);
                          if (matches.length === 0) return null;
                          return (
                            <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl shadow-lg overflow-hidden divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                              {matches.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setForm((f) => {
                                      const next = [...f.items];
                                      const qty = Number(next[index].quantity) || 1;
                                      const price = Number(t.base_price) || 0;
                                      next[index] = {
                                        ...next[index],
                                        description: t.name,
                                        unit_price: price,
                                        amount: Math.round(qty * price * 100) / 100,
                                      };
                                      return { ...f, items: next };
                                    });
                                    setActiveItemIndex(null);
                                  }}
                                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 cursor-pointer"
                                >
                                  <span className="truncate font-medium text-[#111827] dark:text-[#F8FAFC]">{t.name}</span>
                                  <span className="shrink-0 font-semibold text-[#0284C7] dark:text-[#38BDF8]">Bs {fmtDec(Number(t.base_price))}</span>
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                      <div className="w-full sm:col-span-2">
                        <label className="sm:hidden text-xs text-gray-500 font-medium mb-1 block">Cant.</label>
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          placeholder="1"
                          value={item.quantity}
                          onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                          className="rounded-lg h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC] text-center"
                        />
                      </div>
                      <div className="w-full sm:col-span-2">
                        <label className="sm:hidden text-xs text-gray-500 font-medium mb-1 block">P. Unitario (Bs)</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={item.unit_price}
                          onChange={(e) => updateItem(index, 'unit_price', e.target.value)}
                          className="rounded-lg h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC] text-right"
                        />
                      </div>
                      <div className="w-full sm:col-span-3 flex items-center gap-1.5">
                        <div className="flex-1 h-11 flex items-center justify-end px-3 rounded-lg bg-[#F8FAFC] dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1E293B] font-medium text-sm text-[#111827] dark:text-[#F8FAFC]">
                          {fmtDec(lineSubtotal)}
                        </div>
                        {form.items.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => removeItem(index)}
                            className="h-10 w-10 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg shrink-0"
                            title="Eliminar ítem"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom 2-column section: Left (Notes, Budget, Method) | Right (Subtotal, Discount, Total + Actions) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-3 border-t border-[#F3F4F6] dark:border-[#1E293B] items-start">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-[#111827] dark:text-[#F8FAFC] text-sm font-medium">Notas (opcional)</Label>
                  <Input
                    placeholder="Referencia, comentario..."
                    value={form.notes}
                    onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
                    className="rounded-xl h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC]"
                  />
                </div>

                {patientApprovedBudgets.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-[#111827] dark:text-[#F8FAFC] text-sm font-medium">Vincular con presupuesto</Label>
                    <Select value={form.budget_id || 'none'} onValueChange={handleSelectBudget}>
                      <SelectTrigger className="rounded-xl h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC]">
                        <SelectValue placeholder="Sin asignar..." />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-[#111827] border-[#D1D5DB] dark:border-[#1E293B] text-[#111827] dark:text-[#F8FAFC]">
                        <SelectItem value="none">Sin asignar...</SelectItem>
                        {patientApprovedBudgets.map((b) => {
                          const bal = Math.max(0, Number(b.balance_due ?? (Number(b.total) - Number(b.amount_paid ?? 0))));
                          return (
                            <SelectItem key={b.id} value={b.id}>
                              <span className="font-bold mr-2">{b.budget_number}</span>
                              <span className="text-xs text-[#6B7280] dark:text-[#94A3B8] mr-2">Total {Number(b.total).toFixed(0)} Bs</span>
                              <span className={`font-bold ${bal > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                                {bal > 0 ? `Debe ${bal.toFixed(0)} Bs` : 'Saldado'}
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    {(() => {
                      const sel = patientApprovedBudgets.find((b) => b.id === form.budget_id);
                      if (!sel) return null;
                      const paid = Number(sel.amount_paid ?? 0);
                      const bal = Math.max(0, Number(sel.balance_due ?? (Number(sel.total) - paid)));
                      return (
                        <div className="mt-1.5 px-3 py-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#6B7280] dark:text-[#94A3B8]">
                            Total: <strong className="text-[#111827] dark:text-white">Bs {fmtDec(Number(sel.total))}</strong> · Pagado: <strong className="text-emerald-600 dark:text-emerald-400">Bs {fmtDec(paid)}</strong>
                          </span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            Debe: Bs {fmtDec(bal)}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-[#111827] dark:text-[#F8FAFC] text-sm font-medium">Método de pago</Label>
                  <Select value={form.payment_method} onValueChange={(v) => setForm(f => ({ ...f, payment_method: v }))}>
                    <SelectTrigger className="rounded-xl h-11 border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#111827] dark:text-[#F8FAFC]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-[#111827] border-[#D1D5DB] dark:border-[#1E293B] text-[#111827] dark:text-[#F8FAFC]">
                      {Object.entries(METHOD_LABELS).map(([val, label]) => (
                        <SelectItem key={val} value={val}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Right Column: Totals Summary + Buttons */}
              <div className="flex flex-col justify-between h-full space-y-4">
                <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    <span className="font-semibold uppercase tracking-wider">Subtotal</span>
                    <span className="font-bold text-base text-[#111827] dark:text-[#F8FAFC]">Bs. {fmtDec(currentSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                    <span className="font-semibold uppercase tracking-wider shrink-0">Descuento (Bs.)</span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={form.discount_amount}
                      onChange={(e) => setForm(f => ({ ...f, discount_amount: e.target.value.replace(/\D/g, '') }))}
                      className="h-9 w-32 text-right rounded-lg border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] text-sm font-semibold"
                    />
                  </div>
                  <div className="pt-3 border-t border-sky-200/80 dark:border-sky-800/60 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">TOTAL</span>
                    <span className="text-2xl font-extrabold text-sky-600 dark:text-sky-400">Bs. {fmtDec(currentTotal)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button type="button" variant="outline" onClick={closeModal} className="border-gray-200 dark:border-[#1E293B] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#1E293B] rounded-xl cursor-pointer">
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-[#0284C7] hover:bg-[#075985] text-white rounded-xl shadow-md shadow-[#0284C7]/20 px-6 cursor-pointer"
                  >
                    {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Guardando...</> : 'Guardar pago'}
                  </Button>
                </div>
              </div>
            </div>

          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deleteConfirmPayment} onOpenChange={(open) => !open && setDeleteConfirmPayment(null)}>
        <DialogContent className="max-w-md rounded-2xl bg-white dark:bg-[#0F172A] text-[#111827] dark:text-[#F8FAFC] border dark:border-[#1E293B]">
          <DialogHeader>
            <DialogTitle className="text-red-600 dark:text-red-400 flex items-center gap-2">
              <Trash2 className="w-5 h-5" /> Eliminar Registro de Pago
            </DialogTitle>
            <DialogDescription className="text-gray-600 dark:text-gray-400 pt-2">
              ¿Estás seguro de que deseas eliminar este pago de{' '}
              <strong className="text-gray-900 dark:text-gray-200 font-semibold">
                {deleteConfirmPayment ? fmt(Number(deleteConfirmPayment.amount)) : ''}
              </strong>
              {deleteConfirmPayment?.patient && ` perteneciente a ${deleteConfirmPayment.patient.first_name} ${deleteConfirmPayment.patient.last_name}`}?
              <br /><br />
              <span className="text-xs text-amber-600 dark:text-amber-400">
                Esta acción eliminará el comprobante y reversará los asientos contables asociados en el sistema.
              </span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              disabled={!!deletingId}
              onClick={() => setDeleteConfirmPayment(null)}
              className="border-gray-200 dark:border-[#1E293B] text-gray-700 dark:text-gray-200 rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              disabled={!!deletingId}
              onClick={handleDeletePayment}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl"
            >
              {deletingId ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Eliminando...</> : 'Sí, eliminar pago'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
