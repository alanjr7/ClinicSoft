import { useState, useMemo, useRef, useEffect } from "react";
import {
  Plus, Trash2, FileText, Download, Eye, Pencil, Search,
  CheckCircle2, Filter, Calculator, X, Loader2, Sparkles
} from "lucide-react";
import { router, usePage } from "@inertiajs/react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "../components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../components/ui/select";
import Layout from "../components/Layout";
import { downloadPdfDirect } from "../utils/downloadPdf";

/* ─── Types ──────────────────────────────────────────────────────────────── */

interface Treatment {
  id: string;
  name: string;
  base_price: number;
}

interface Patient {
  id: string;
  first_name: string;
  last_name: string;
}

interface BudgetItem {
  id: string;
  treatment_id: string | null;
  description?: string | null;
  treatment?: { id: string; name: string } | null;
  quantity: number;
  unit_price: number;
  total: number;
}

interface BudgetPayment {
  id: string;
  amount: number;
  payment_method: string;
  payment_date: string | null;
  created_at: string;
}

interface PackageOption {
  id: string;
  name: string;
  regular_price: number;
  package_price: number;
  valid_until: string | null;
  items: { id: string; treatment_id?: string | null; item_name: string; quantity: number; unit_price: number }[];
}

interface Budget {
  id: string;
  budget_number: string;
  status: "draft" | "sent" | "approved" | "rejected" | string;
  subtotal: number;
  discount_amount?: number;
  total: number;
  amount_paid?: number;
  balance_due?: number;
  valid_until: string | null;
  notes: string | null;
  created_at: string;
  patient?: { id: string; first_name: string; last_name: string } | null;
  items: BudgetItem[];
  payments?: BudgetPayment[];
}

interface BudgetLineItem {
  id: string;
  treatmentId: string | null;
  treatment: string;
  quantity: number;
  unitPrice: number;
}

interface PageProps {
  budgets: Budget[];
  patients: Patient[];
  treatments: Treatment[];
  packages?: PackageOption[];
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */

const fmtBs = (n: number) =>
  `Bs. ${Number(n || 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-BO", { day: "2-digit", month: "short", year: "numeric" });
};

const STATUS_OPTIONS = [
  { value: "draft", label: "Borrador", dot: "bg-amber-500" },
  { value: "sent", label: "Enviada", dot: "bg-sky-500" },
  { value: "approved", label: "Aprobada", dot: "bg-emerald-500" },
  { value: "rejected", label: "Rechazada", dot: "bg-red-500" },
] as const;

/* ─── Treatment Autocomplete ─────────────────────────────────────────────── */

function TreatmentInput({
  treatments,
  packages = [],
  value,
  onChange,
  onSelect,
  onSelectPackage,
}: {
  treatments: Treatment[];
  packages?: PackageOption[];
  value: string;
  onChange: (v: string) => void;
  onSelect: (t: Treatment) => void;
  onSelectPackage?: (p: PackageOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filteredPackages = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return packages.slice(0, 3);
    return packages.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 3);
  }, [packages, value]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return treatments.slice(0, 5);
    return treatments.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 5);
  }, [treatments, value]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <Input
        autoComplete="off"
        spellCheck={false}
        placeholder="Buscar tratamiento o paquete / promo..."
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        className="h-10 rounded-xl border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] text-sm"
      />
      {open && (filteredPackages.length > 0 || filtered.length > 0) && (
        <div className="absolute z-50 mt-1 w-full bg-white dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] shadow-xl max-h-56 overflow-y-auto divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
          {filteredPackages.map((p) => (
            <button
              key={`pkg-${p.id}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectPackage?.(p);
                setOpen(false);
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold shrink-0">
                  Promo
                </span>
                <span className="truncate font-semibold text-[#111827] dark:text-[#F8FAFC]">{p.name}</span>
              </span>
              <span className="text-xs font-bold text-sky-600 dark:text-sky-400 shrink-0">
                {fmtBs(p.package_price)}
              </span>
            </button>
          ))}
          {filtered.map((t) => (
            <button
              key={`tr-${t.id}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(t);
                setOpen(false);
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="truncate text-[#111827] dark:text-[#F8FAFC]">{t.name}</span>
              <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                {fmtBs(t.base_price)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Main Page ──────────────────────────────────────────────────────────── */

Budgets.layout = (page: React.ReactNode) => <Layout>{page}</Layout>;

export default function Budgets() {
  const { budgets = [], patients = [], treatments = [], packages = [] } = usePage().props as unknown as PageProps;

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [viewingBudget, setViewingBudget] = useState<Budget | null>(null);
  const [saving, setSaving] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);

  // Form state
  const [patientId, setPatientId] = useState<string | null>(null);
  const [patientName, setPatientName] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [discountAmount, setDiscountAmount] = useState("");
  const [approveImmediately, setApproveImmediately] = useState(false);
  const [lines, setLines] = useState<BudgetLineItem[]>([]);

  // Add-item bar state
  const [itemSearch, setItemSearch] = useState("");
  const [selectedTreatment, setSelectedTreatment] = useState<Treatment | null>(null);
  const [itemQty, setItemQty] = useState("1");
  const [itemPrice, setItemPrice] = useState("");

  // KPIs
  const totalRegistered = budgets.length;
  const approvedCount = budgets.filter((b) => b.status === "approved").length;
  const totalBudgeted = budgets.reduce((sum, b) => sum + Number(b.total || 0), 0);

  // Filtered table rows
  const filteredBudgets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return budgets.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      const pName = b.patient ? `${b.patient.first_name} ${b.patient.last_name}`.toLowerCase() : "";
      const code = (b.budget_number || "").toLowerCase();
      const hasItem = b.items.some((it) =>
        ((it.description || it.treatment?.name || "") as string).toLowerCase().includes(q)
      );
      return code.includes(q) || pName.includes(q) || hasItem;
    });
  }, [budgets, searchQuery, statusFilter]);

  const formSubtotal = useMemo(
    () => lines.reduce((sum, l) => sum + Number(l.unitPrice || 0) * Number(l.quantity || 1), 0),
    [lines]
  );
  const formDiscount = Math.min(formSubtotal, Math.max(0, parseFloat(discountAmount) || 0));
  const formTotal = Math.max(0, Math.round((formSubtotal - formDiscount) * 100) / 100);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingBudget(null);
    setPatientId(null);
    setPatientName("");
    setValidUntil("");
    setNotes("");
    setDiscountAmount("");
    setApproveImmediately(false);
    setLines([]);
    setItemSearch("");
    setSelectedTreatment(null);
    setItemQty("1");
    setItemPrice("");
    setShowFormModal(true);
  };

  // Open Edit Modal
  const openEditModal = (b: Budget) => {
    setEditingBudget(b);
    setPatientId(b.patient?.id ?? null);
    setPatientName(b.patient ? `${b.patient.first_name} ${b.patient.last_name}`.trim() : "");
    setValidUntil(b.valid_until ? b.valid_until.slice(0, 10) : "");
    setNotes(b.notes ?? "");
    setDiscountAmount(b.discount_amount && Number(b.discount_amount) > 0 ? String(b.discount_amount) : "");
    setLines(
      b.items.map((it) => ({
        id: it.id || crypto.randomUUID(),
        treatmentId: it.treatment_id ?? null,
        treatment: it.description || it.treatment?.name || "Procedimiento",
        quantity: Number(it.quantity || 1),
        unitPrice: Number(it.unit_price || 0),
      }))
    );
    setItemSearch("");
    setSelectedTreatment(null);
    setItemQty("1");
    setItemPrice("");
    setShowFormModal(true);
  };

  const matchedPatients = useMemo(() => {
    const q = patientName.trim().toLowerCase();
    if (!q) return [];
    return patients
      .filter((p) => `${p.first_name} ${p.last_name}`.toLowerCase().includes(q))
      .slice(0, 3);
  }, [patients, patientName]);

  const handlePatientInput = (val: string) => {
    setShowPatientSuggestions(true);
    setPatientName(val);
    const matched = patients.find(
      (p) => `${p.first_name} ${p.last_name}`.trim().toLowerCase() === val.trim().toLowerCase()
    );
    setPatientId(matched ? matched.id : null);
  };

  const handleAddLine = () => {
    const name = selectedTreatment ? selectedTreatment.name : itemSearch.trim();
    const qty = Math.max(1, parseInt(itemQty, 10) || 1);
    const price = parseFloat(itemPrice) || 0;
    if (!name || price < 0) return;

    setLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        treatmentId: selectedTreatment?.id ?? null,
        treatment: name,
        quantity: qty,
        unitPrice: price,
      },
    ]);
    setItemSearch("");
    setSelectedTreatment(null);
    setItemQty("1");
    setItemPrice("");
  };

  const handleRemoveLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) return;

    const payload = {
      patient_id: patientId,
      patient_name: patientName.trim() || "Paciente Nuevo",
      valid_until: validUntil || null,
      notes: notes.trim() || null,
      status: editingBudget ? editingBudget.status : (approveImmediately ? "approved" : "draft"),
      tax_rate: 0,
      discount_amount: formDiscount,
      items: lines.map((l) => ({
        treatment_id: l.treatmentId,
        description: l.treatment,
        quantity: l.quantity,
        unit_price: l.unitPrice,
        discount_amount: 0,
      })),
    };

    setSaving(true);
    if (editingBudget) {
      router.put(`/budgets/${editingBudget.id}`, payload, {
        preserveScroll: true,
        onSuccess: () => setShowFormModal(false),
        onFinish: () => setSaving(false),
      });
    } else {
      router.post("/budgets", payload, {
        preserveScroll: true,
        onSuccess: () => setShowFormModal(false),
        onFinish: () => setSaving(false),
      });
    }
  };

  const handleStatusChange = (budgetId: string, newStatus: string) => {
    router.put(
      `/budgets/${budgetId}`,
      { status: newStatus },
      { preserveScroll: true }
    );
  };

  const handleDownloadPdf = async (b: Budget) => {
    setDownloadingId(b.id);
    await downloadPdfDirect(`/budgets/${b.id}/pdf`, `Cotizacion-${b.budget_number || b.id.slice(0, 8)}.pdf`);
    setDownloadingId(null);
  };

  const handleDelete = (b: Budget) => {
    if (!confirm(`¿Eliminar la cotización ${b.budget_number}? Esta acción no se puede deshacer.`)) return;
    router.delete(`/budgets/${b.id}`, { preserveScroll: true });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-[#F8FAFC] transition-colors duration-200">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#F8FAFC] tracking-tight">
              Presupuestos y CxC
            </h1>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
              Presupuestos, planes de tratamiento y cuentas por cobrar
            </p>
          </div>
          <Button
            onClick={openCreateModal}
            className="h-11 bg-sky-600 hover:bg-sky-700 text-white rounded-xl shadow-md shadow-sky-600/20 px-5 gap-2 text-sm font-semibold cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Nueva Cotización
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#F3F4F6] dark:border-[#1E293B] p-5 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Total Registradas</p>
              <p className="text-2xl sm:text-3xl font-bold text-[#111827] dark:text-white mt-2">{totalRegistered}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#F3F4F6] dark:border-[#1E293B] p-5 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Aprobadas</p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">{approvedCount}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#F3F4F6] dark:border-[#1E293B] p-5 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Monto Presupuestado</p>
              <p className="text-2xl sm:text-3xl font-bold text-sky-600 dark:text-sky-400 mt-2">{fmtBs(totalBudgeted)}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Main Card: Search + Filter + Table */}
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#F3F4F6] dark:border-[#1E293B] shadow-sm overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 sm:p-5 border-b border-[#F3F4F6] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por código, paciente o tratamiento..."
                className="pl-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-[#111827] border-[#E5E7EB] dark:border-[#1E293B] text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#9CA3AF]" />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-44 h-10 rounded-xl border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-sm">
                  <SelectValue placeholder="Todos los estados" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-[#0F172A] border-[#E5E7EB] dark:border-[#1E293B]">
                  <SelectItem value="all">Todos los estados</SelectItem>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="border-b border-[#F3F4F6] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111827]">
                  <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Código / Fecha</th>
                  <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Paciente</th>
                  <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Ítems</th>
                  <th className="text-left px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Vigencia</th>
                  <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Pagado</th>
                  <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Total</th>
                  <th className="text-center px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Estado</th>
                  <th className="text-right px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                {filteredBudgets.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-14 text-center text-[#6B7280] dark:text-[#94A3B8]">
                      <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
                      <p className="text-sm font-medium">No se encontraron cotizaciones</p>
                    </td>
                  </tr>
                ) : (
                  filteredBudgets.map((b) => {
                    const pName = b.patient ? `${b.patient.first_name} ${b.patient.last_name}`.trim() : "Sin paciente";
                    const itemCount = b.items?.length ?? 0;
                    const currentOpt = STATUS_OPTIONS.find((s) => s.value === b.status) ?? STATUS_OPTIONS[0];

                    return (
                      <tr key={b.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/40 transition-colors">
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="font-bold text-[#111827] dark:text-white text-sm">{b.budget_number}</p>
                          <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">{fmtDate(b.created_at)}</p>
                        </td>
                        <td className="px-5 py-4 font-medium text-[#111827] dark:text-[#F8FAFC]">
                          {pName}
                        </td>
                        <td className="px-5 py-4 text-xs text-[#6B7280] dark:text-[#94A3B8] whitespace-nowrap">
                          {itemCount} {itemCount === 1 ? "procedimiento" : "procedimientos"}
                        </td>
                        <td className="px-5 py-4 text-xs text-[#6B7280] dark:text-[#94A3B8] whitespace-nowrap">
                          {fmtDate(b.valid_until)}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-[#111827] dark:text-[#F8FAFC] whitespace-nowrap">
                          {fmtBs(b.amount_paid ?? 0)}
                        </td>
                        <td className="px-5 py-4 text-right font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                          {fmtBs(b.total)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-center">
                            <Select value={b.status} onValueChange={(val) => handleStatusChange(b.id, val)}>
                              <SelectTrigger className="w-36 h-9 rounded-xl border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-medium">
                                <div className="flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full ${currentOpt.dot}`} />
                                  <span>{currentOpt.label}</span>
                                </div>
                              </SelectTrigger>
                              <SelectContent className="bg-white dark:bg-[#0F172A] border-[#E5E7EB] dark:border-[#1E293B]">
                                {STATUS_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingBudget(b)}
                              title="Ver detalle"
                              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8] hover:text-sky-600 hover:border-sky-300 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(b)}
                              title="Editar cotización"
                              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8] hover:text-sky-600 hover:border-sky-300 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={downloadingId === b.id}
                              onClick={() => handleDownloadPdf(b)}
                              title="Descargar PDF"
                              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8] hover:text-sky-600 hover:border-sky-300 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            >
                              {downloadingId === b.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(b)}
                              title="Eliminar"
                              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8] hover:text-red-600 hover:border-red-300 dark:hover:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Dialog open={showFormModal} onOpenChange={(open) => !open && setShowFormModal(false)}>
        <DialogContent className="w-[95vw] sm:max-w-3xl rounded-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0F172A] text-[#111827] dark:text-[#F8FAFC] border dark:border-[#1E293B]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingBudget ? `Editar Cotización ${editingBudget.budget_number}` : "Nueva Cotización"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Formulario para crear o editar una cotización de tratamientos.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-5 mt-2">
            {/* Patient & Valid Until */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Paciente</Label>
                <div className="relative">
                  <Input
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Buscar paciente o ingresar nuevo..."
                    value={patientName}
                    onFocus={() => setShowPatientSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowPatientSuggestions(false), 150)}
                    onChange={(e) => handlePatientInput(e.target.value)}
                    className="h-11 pr-24 rounded-xl border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827]"
                  />
                  {patientName.trim().length > 1 && !patientId && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[11px] font-semibold">
                      Nuevo
                    </span>
                  )}
                  {patientId && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-sky-500">
                      Encontrado
                    </span>
                  )}

                  {showPatientSuggestions && matchedPatients.length > 0 && !patientId && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl shadow-xl overflow-hidden divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                      {matchedPatients.map((p) => {
                        const fullName = `${p.first_name} ${p.last_name}`.trim();
                        const ini = `${p.first_name?.[0] ?? ""}${p.last_name?.[0] ?? ""}`.toUpperCase() || "P";
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setPatientId(p.id);
                              setPatientName(fullName);
                              setShowPatientSuggestions(false);
                            }}
                            className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 transition-colors text-left cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 font-bold text-xs flex items-center justify-center shrink-0">
                              {ini}
                            </div>
                            <span className="text-sm font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
                              {fullName}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Válido hasta</Label>
                <Input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="h-11 rounded-xl border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827]"
                />
              </div>
            </div>

            {/* Add Treatment / Package Box */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#111827] border border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
              <p className="text-xs font-bold text-[#111827] dark:text-white">Agregar tratamiento o paquete</p>
              <div className="grid grid-cols-12 gap-2.5 items-end">
                <div className="col-span-12 sm:col-span-6 space-y-1">
                  <Label className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">Tratamiento / Promo</Label>
                  <TreatmentInput
                    treatments={treatments}
                    packages={packages}
                    value={itemSearch}
                    onChange={(v) => {
                      setItemSearch(v);
                      if (!v) setSelectedTreatment(null);
                    }}
                    onSelect={(t) => {
                      setSelectedTreatment(t);
                      setItemSearch(t.name);
                      setItemPrice(String(t.base_price));
                    }}
                    onSelectPackage={(pkg) => {
                      const pkgLines: BudgetLineItem[] = pkg.items.map((it) => ({
                        id: crypto.randomUUID(),
                        treatmentId: it.treatment_id ?? null,
                        treatment: it.item_name,
                        quantity: Number(it.quantity || 1),
                        unitPrice: Number(it.unit_price || 0),
                      }));
                      const pkgDisc = Math.max(0, Math.round(Number(pkg.regular_price) - Number(pkg.package_price)));
                      setLines((prev) => [...prev, ...pkgLines]);
                      setDiscountAmount((prev) => {
                        const curr = parseInt(prev || "0", 10) || 0;
                        const next = curr + pkgDisc;
                        return next > 0 ? String(next) : "";
                      });
                      if (pkg.valid_until && !validUntil) setValidUntil(pkg.valid_until.slice(0, 10));
                      if (!notes) setNotes(`Paquete: ${pkg.name}`);
                      if (!editingBudget) setApproveImmediately(true);
                      setItemSearch("");
                      setSelectedTreatment(null);
                      setItemPrice("");
                    }}
                  />
                </div>
                <div className="col-span-4 sm:col-span-2 space-y-1">
                  <Label className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">Cant.</Label>
                  <Input
                    type="number"
                    min={1}
                    value={itemQty}
                    onChange={(e) => setItemQty(e.target.value)}
                    className="h-10 rounded-xl bg-white dark:bg-[#0F172A]"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2 space-y-1">
                  <Label className="text-[11px] text-[#6B7280] dark:text-[#94A3B8]">Precio (Bs.)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="0.00"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="h-10 rounded-xl bg-white dark:bg-[#0F172A]"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <Button
                    type="button"
                    onClick={handleAddLine}
                    disabled={!itemSearch.trim() && !selectedTreatment}
                    className="w-full h-10 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Añadir
                  </Button>
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-[#1E293B]">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">Tratamiento</th>
                    <th className="text-center px-3 py-2.5 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">Cant.</th>
                    <th className="text-right px-3 py-2.5 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">P. Unit.</th>
                    <th className="text-right px-4 py-2.5 text-xs font-semibold text-[#374151] dark:text-[#CBD5E1]">Subtotal</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#9CA3AF]">
                        No has agregado procedimientos a la cotización
                      </td>
                    </tr>
                  ) : (
                    lines.map((line) => (
                      <tr key={line.id}>
                        <td className="px-4 py-2.5 font-medium text-[#111827] dark:text-white">{line.treatment}</td>
                        <td className="px-3 py-2.5 text-center">{line.quantity}</td>
                        <td className="px-3 py-2.5 text-right text-[#6B7280] dark:text-[#94A3B8]">{fmtBs(line.unitPrice)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-sky-600 dark:text-sky-400">
                          {fmtBs(line.unitPrice * line.quantity)}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(line.id)}
                            className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Notes & Totals Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Notas / Observaciones</Label>
                  <Input
                    placeholder="Opcional"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="h-12 rounded-xl border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#111827]"
                  />
                </div>
                {!editingBudget && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={approveImmediately}
                      onChange={(e) => setApproveImmediately(e.target.checked)}
                      className="w-4 h-4 accent-sky-600 rounded"
                    />
                    <span className="text-xs font-medium text-[#374151] dark:text-[#CBD5E1]">
                      Aprobar inmediatamente (habilitar para pagos en caja)
                    </span>
                  </label>
                )}
              </div>
              <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  <span className="font-semibold uppercase tracking-wider">Subtotal</span>
                  <span className="font-bold text-sm text-[#111827] dark:text-[#F8FAFC]">{fmtBs(formSubtotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  <span className="font-semibold uppercase tracking-wider shrink-0">Descuento (Bs.)</span>
                  <Input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value.replace(/\D/g, ""))}
                    className="h-8 w-32 text-right rounded-lg border-[#D1D5DB] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] text-sm font-semibold"
                  />
                </div>
                <div className="pt-2 border-t border-sky-200/80 dark:border-sky-800/60 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">TOTAL</span>
                  <span className="text-xl font-extrabold text-sky-700 dark:text-sky-300">{fmtBs(formTotal)}</span>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2 border-t border-[#F3F4F6] dark:border-[#1E293B]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowFormModal(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving || lines.length === 0}
                className="bg-sky-600 hover:bg-sky-700 text-white rounded-xl px-6 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Guardando...
                  </>
                ) : editingBudget ? (
                  "Guardar Cambios"
                ) : (
                  "Crear Cotización"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Detail Modal */}
      <Dialog open={!!viewingBudget} onOpenChange={(open) => !open && setViewingBudget(null)}>
        <DialogContent className="max-w-lg rounded-2xl bg-white dark:bg-[#0F172A] text-[#111827] dark:text-[#F8FAFC] border dark:border-[#1E293B]">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Cotización {viewingBudget?.budget_number}</span>
            </DialogTitle>
            <DialogDescription>
              Paciente: {viewingBudget?.patient ? `${viewingBudget.patient.first_name} ${viewingBudget.patient.last_name}` : "Sin paciente"} · Vigencia: {fmtDate(viewingBudget?.valid_until ?? null)}
            </DialogDescription>
          </DialogHeader>
          {viewingBudget && (
            <div className="space-y-4 mt-2">
              <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                {viewingBudget.items.map((it) => (
                  <div key={it.id} className="px-4 py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium">{it.description || it.treatment?.name || "Procedimiento"}</p>
                      <p className="text-xs text-[#6B7280]">
                        {it.quantity} × {fmtBs(it.unit_price)}
                      </p>
                    </div>
                    <span className="font-semibold text-sky-600 dark:text-sky-400">{fmtBs(it.total)}</span>
                  </div>
                ))}
              </div>
              {viewingBudget.notes && (
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#111827] text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  <strong>Notas:</strong> {viewingBudget.notes}
                </div>
              )}
              <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 space-y-2">
                {Number(viewingBudget.discount_amount || 0) > 0 && (
                  <>
                    <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#94A3B8]">
                      <span className="font-semibold uppercase">Subtotal</span>
                      <span className="font-semibold text-[#111827] dark:text-[#F8FAFC]">{fmtBs(viewingBudget.subtotal)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400">
                      <span className="font-semibold uppercase">Descuento</span>
                      <span className="font-bold">- {fmtBs(Number(viewingBudget.discount_amount))}</span>
                    </div>
                    <div className="border-t border-sky-200/70 dark:border-sky-800/60 pt-2" />
                  </>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-sky-700 dark:text-sky-300">Total Cotizado</span>
                  <span className="text-xl font-extrabold text-sky-700 dark:text-sky-300">{fmtBs(viewingBudget.total)}</span>
                </div>
                <div className="border-t border-sky-200/70 dark:border-sky-800/60 pt-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Pagado a cuenta:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmtBs(viewingBudget.amount_paid ?? 0)}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#6B7280] dark:text-[#94A3B8]">Saldo pendiente:</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {fmtBs(Math.max(0, Number(viewingBudget.balance_due ?? (Number(viewingBudget.total) - Number(viewingBudget.amount_paid ?? 0)))))}
                  </span>
                </div>
              </div>

              {viewingBudget.payments && viewingBudget.payments.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
                    Abonos registrados ({viewingBudget.payments.length})
                  </p>
                  <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] divide-y divide-[#F3F4F6] dark:divide-[#1E293B] max-h-36 overflow-y-auto">
                    {viewingBudget.payments.map((p) => (
                      <div key={p.id} className="px-3.5 py-2 flex items-center justify-between text-xs">
                        <span className="text-[#6B7280] dark:text-[#94A3B8]">{fmtDate(p.payment_date || p.created_at)}</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">+ {fmtBs(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {viewingBudget && (
              <Button
                variant="outline"
                onClick={() => handleDownloadPdf(viewingBudget)}
                className="rounded-xl gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Descargar PDF
              </Button>
            )}
            <Button onClick={() => setViewingBudget(null)} className="bg-sky-600 hover:bg-sky-700 text-white rounded-xl cursor-pointer">
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
