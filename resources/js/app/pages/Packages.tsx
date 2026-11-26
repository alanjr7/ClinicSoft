import { useState, useMemo, useRef } from 'react';
import { router } from '@inertiajs/react';
import {
  Sparkles, Plus, Search, Pencil, Trash2, Globe, Upload,
  PlusCircle, X, Image as ImageIcon, Loader2
} from 'lucide-react';
import Layout from '../components/Layout';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '../components/ui/dialog';

type PackageItem = {
  id?: string;
  treatment_id?: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
};

interface ServicePackage {
  id: string;
  name: string;
  code: string | null;
  category: string;
  description: string | null;
  image_path: string | null;
  regular_price: number;
  discount_type: 'amount' | 'percent';
  discount_value: number;
  package_price: number;
  is_active: boolean;
  show_in_public: boolean;
  valid_from: string | null;
  valid_until: string | null;
  items: PackageItem[];
}

interface TreatmentOption {
  id: string;
  name: string;
  base_price: number;
}

interface Props {
  packages: ServicePackage[];
  treatments: TreatmentOption[];
  currency: string;
}

const fmtDateShort = (iso: string | null) => {
  if (!iso) return '';
  return new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('es-BO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

Packages.layout = (page: React.ReactNode) => <Layout>{page}</Layout>;

export default function Packages({ packages, treatments, currency = 'Bs' }: Props) {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPkg, setEditingPkg] = useState<ServicePackage | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [activeItemIdx, setActiveItemIdx] = useState<number | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount');
  const [discountValue, setDiscountValue] = useState('');
  const [showInPublic, setShowInPublic] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [items, setItems] = useState<PackageItem[]>([{ item_name: '', quantity: 1, unit_price: 0 }]);

  const formatMoney = (val: number) =>
    `${Number(val || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${currency}`;

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter(
      (pkg) =>
        pkg.name.toLowerCase().includes(q) ||
        (pkg.description && pkg.description.toLowerCase().includes(q)) ||
        pkg.items.some((it) => it.item_name.toLowerCase().includes(q))
    );
  }, [packages, search]);

  const regularPriceCalc = useMemo(
    () => items.reduce((sum, it) => sum + Number(it.unit_price || 0) * Number(it.quantity || 1), 0),
    [items]
  );

  const discountValNum = Math.max(0, parseFloat(discountValue) || 0);
  const discountMoneyCalc =
    discountType === 'percent'
      ? Math.round((regularPriceCalc * Math.min(100, discountValNum)) / 100 * 100) / 100
      : Math.min(regularPriceCalc, discountValNum);
  const finalPriceCalc = Math.max(0, Math.round((regularPriceCalc - discountMoneyCalc) * 100) / 100);

  const openCreateModal = () => {
    setEditingPkg(null);
    setName('');
    setDescription('');
    setValidFrom('');
    setValidUntil('');
    setDiscountType('amount');
    setDiscountValue('');
    setShowInPublic(true);
    setImageFile(null);
    setItems([{ item_name: '', quantity: 1, unit_price: 0 }]);
    setShowModal(true);
  };

  const openEditModal = (pkg: ServicePackage) => {
    setEditingPkg(pkg);
    setName(pkg.name);
    setDescription(pkg.description ?? '');
    setValidFrom(pkg.valid_from ? pkg.valid_from.slice(0, 10) : '');
    setValidUntil(pkg.valid_until ? pkg.valid_until.slice(0, 10) : '');
    setDiscountType(pkg.discount_type || 'amount');
    setDiscountValue(Number(pkg.discount_value || 0) > 0 ? String(pkg.discount_value) : '');
    setShowInPublic(Boolean(pkg.show_in_public));
    setImageFile(null);
    setItems(
      pkg.items.length > 0
        ? pkg.items.map((it) => ({
            treatment_id: it.treatment_id ?? null,
            item_name: it.item_name,
            quantity: Number(it.quantity || 1),
            unit_price: Number(it.unit_price || 0),
          }))
        : [{ item_name: '', quantity: 1, unit_price: 0 }]
    );
    setShowModal(true);
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, { item_name: '', quantity: 1, unit_price: 0 }]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSelectTreatment = (idx: number, treatmentId: string) => {
    const found = treatments.find((t) => t.id === treatmentId);
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              treatment_id: treatmentId || null,
              item_name: found ? found.name : it.item_name,
              unit_price: found ? Number(found.base_price) : it.unit_price,
            }
          : it
      )
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.item_name.trim() !== '');
    if (validItems.length === 0) return;

    setIsSaving(true);
    if (editingPkg) {
      router.put(
        `/packages/${editingPkg.id}`,
        {
          name: name.trim(),
          description: description.trim() || null,
          valid_from: validFrom || null,
          valid_until: validUntil || null,
          discount_type: discountType,
          discount_value: discountValNum,
          show_in_public: showInPublic,
          is_active: editingPkg.is_active,
          items: validItems,
        },
        {
          preserveScroll: true,
          onSuccess: () => setShowModal(false),
          onFinish: () => setIsSaving(false),
        }
      );
    } else {
      router.post(
        '/packages',
        {
          name: name.trim(),
          description: description.trim() || null,
          valid_from: validFrom || null,
          valid_until: validUntil || null,
          discount_type: discountType,
          discount_value: discountValNum,
          show_in_public: showInPublic ? 1 : 0,
          is_active: 1,
          image: imageFile,
          items: validItems,
        } as any,
        {
          forceFormData: Boolean(imageFile),
          preserveScroll: true,
          onSuccess: () => setShowModal(false),
          onFinish: () => setIsSaving(false),
        }
      );
    }
  };

  const handleRowImageUpload = (pkgId: string, file: File | null) => {
    if (!file) return;
    setUploadingId(pkgId);
    router.post(
      `/packages/${pkgId}/image`,
      { image: file },
      {
        forceFormData: true,
        preserveScroll: true,
        onFinish: () => setUploadingId(null),
      }
    );
  };

  const handleTogglePublic = (pkg: ServicePackage) => {
    router.patch(`/packages/${pkg.id}/toggle-public`, {}, { preserveScroll: true });
  };

  const handleDelete = (pkg: ServicePackage) => {
    if (!confirm(`¿Eliminar el paquete "${pkg.name}"?`)) return;
    router.delete(`/packages/${pkg.id}`, { preserveScroll: true });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-[#F8FAFC] transition-colors duration-200">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#F8FAFC] tracking-tight flex items-center gap-2.5">
              <Sparkles className="w-7 h-7 text-sky-600 dark:text-sky-400" />
              Paquetes y Promos
            </h1>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8] mt-1">
              Crea paquetes promocionales, publícalos en el portal de reservas y cóbralos directo desde Caja.
            </p>
          </div>
          <Button
            onClick={openCreateModal}
            className="h-11 bg-sky-600 hover:bg-sky-700 text-white rounded-xl shadow-md shadow-sky-600/20 px-6 gap-2 text-sm font-semibold cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Añadir
          </Button>
        </div>

        {/* Main Table Card */}
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#F3F4F6] dark:border-[#1E293B] shadow-sm overflow-hidden">
          {/* Search Bar */}
          <div className="p-4 sm:p-5 border-b border-[#F3F4F6] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar paquete, promo o tratamiento..."
                className="pl-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-[#111827] border-[#E5E7EB] dark:border-[#1E293B] text-sm"
              />
            </div>
            <div className="flex items-center gap-3 text-xs text-[#6B7280] dark:text-[#94A3B8]">
              <span>Total: <strong className="text-[#111827] dark:text-white">{packages.length}</strong></span>
              <span>·</span>
              <span>En Portal Público: <strong className="text-emerald-600 dark:text-emerald-400">{packages.filter(p => p.show_in_public).length}</strong></span>
            </div>
          </div>

          {/* Table matching Mockup 1 */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[980px]">
              <thead>
                <tr className="border-b border-[#F3F4F6] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111827]">
                  <th className="text-left px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] w-24">Img</th>
                  <th className="text-left px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Nombre</th>
                  <th className="text-left px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Inicio - Vencimiento</th>
                  <th className="text-left px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Tratamientos</th>
                  <th className="text-right px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Precio Unit.</th>
                  <th className="text-right px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Descuento</th>
                  <th className="text-right px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Total</th>
                  <th className="text-right px-4 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                {filteredPackages.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-14 text-center text-[#6B7280] dark:text-[#94A3B8]">
                      <Sparkles className="w-10 h-10 mx-auto mb-2 text-sky-400 opacity-50" />
                      <p className="text-sm font-medium">No hay paquetes ni promociones registrados aún.</p>
                    </td>
                  </tr>
                ) : (
                  filteredPackages.map((pkg) => {
                    const validityStr =
                      pkg.valid_from || pkg.valid_until
                        ? `${fmtDateShort(pkg.valid_from) || 'Sin inicio'} - ${fmtDateShort(pkg.valid_until) || 'Sin límite'}`
                        : 'Permanente';

                    const discountLabel =
                      Number(pkg.discount_value || 0) > 0
                        ? pkg.discount_type === 'percent'
                          ? `${Number(pkg.discount_value)}%`
                          : `${Number(pkg.discount_value).toLocaleString('es-BO')} ${currency}`
                        : '0 Bs';

                    return (
                      <tr key={pkg.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/40 transition-colors align-top">
                        {/* IMG + Subir */}
                        <td className="px-4 py-4">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            ref={(el) => { fileInputRefs.current[pkg.id] = el; }}
                            onChange={(e) => handleRowImageUpload(pkg.id, e.target.files?.[0] ?? null)}
                          />
                          <button
                            type="button"
                            disabled={uploadingId === pkg.id}
                            onClick={() => fileInputRefs.current[pkg.id]?.click()}
                            title="Subir o cambiar imagen"
                            className="w-16 h-16 rounded-xl border border-dashed border-[#D1D5DB] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#111827] overflow-hidden flex flex-col items-center justify-center gap-1 hover:border-sky-500 transition-colors cursor-pointer group relative"
                          >
                            {uploadingId === pkg.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                            ) : pkg.image_path ? (
                              <>
                                <img src={pkg.image_path} alt={pkg.name} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Upload className="w-4 h-4 text-white" />
                                </div>
                              </>
                            ) : (
                              <>
                                <ImageIcon className="w-4 h-4 text-[#9CA3AF]" />
                                <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">Subir</span>
                              </>
                            )}
                          </button>
                        </td>

                        {/* NOMBRE */}
                        <td className="px-4 py-4">
                          <p className="font-bold text-[#111827] dark:text-white text-sm">{pkg.name}</p>
                          {pkg.description && (
                            <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-0.5 max-w-[200px] line-clamp-2">
                              {pkg.description}
                            </p>
                          )}
                        </td>

                        {/* INICIO - VENCIMIENTO */}
                        <td className="px-4 py-4 text-xs text-[#374151] dark:text-[#CBD5E1] whitespace-nowrap">
                          {validityStr}
                        </td>

                        {/* TRATAMIENTOS (lista vertical) */}
                        <td className="px-4 py-4">
                          <ul className="space-y-1">
                            {pkg.items.map((it, i) => (
                              <li key={i} className="text-xs font-medium text-[#111827] dark:text-[#E2E8F0] leading-5">
                                {it.quantity > 1 ? `${it.quantity}x ` : ''}{it.item_name}
                              </li>
                            ))}
                          </ul>
                        </td>

                        {/* PRECIO UNIT (alineado con tratamientos) */}
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <ul className="space-y-1">
                            {pkg.items.map((it, i) => (
                              <li key={i} className="text-xs text-[#6B7280] dark:text-[#94A3B8] leading-5">
                                {Number(it.unit_price).toLocaleString('es-BO')} {currency}
                              </li>
                            ))}
                          </ul>
                        </td>

                        {/* DESCUENTO */}
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                            Number(pkg.discount_value || 0) > 0
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                              : 'text-[#9CA3AF]'
                          }`}>
                            {discountLabel}
                          </span>
                        </td>

                        {/* TOTAL */}
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <p className="text-base font-extrabold text-sky-600 dark:text-sky-400">
                            {formatMoney(pkg.package_price)}
                          </p>
                          {Number(pkg.regular_price) > Number(pkg.package_price) && (
                            <p className="text-[11px] text-[#9CA3AF] line-through">
                              {formatMoney(pkg.regular_price)}
                            </p>
                          )}
                        </td>

                        {/* ACCIONES: Editar, Eliminar, Toggle Vista Pública */}
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleTogglePublic(pkg)}
                              title={pkg.show_in_public ? 'Visible en Portal Público (clic para ocultar)' : 'Oculto en Portal Público (clic para publicar)'}
                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                pkg.show_in_public
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[#F8FAFC] dark:bg-[#111827] border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8]'
                              }`}
                            >
                              <Globe className="w-3.5 h-3.5" />
                              {pkg.show_in_public ? 'Público' : 'Privado'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(pkg)}
                              title="Editar"
                              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8] hover:text-sky-600 hover:border-sky-300 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(pkg)}
                              title="Eliminar"
                              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#94A3B8] hover:text-red-600 hover:border-red-300 cursor-pointer"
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
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0F172A] border-[#E5E7EB] dark:border-[#1E293B]">
          <DialogHeader>
            <DialogTitle>{editingPkg ? 'Editar Paquete / Promo' : 'Añadir Paquete o Promoción'}</DialogTitle>
            <DialogDescription>
              Configura los tratamientos incluidos, vigencia, descuento y visibilidad en el Portal Público.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label>Nombre del Paquete / Promo *</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Promo Papanicolaou / Perfil Laboratorio"
                  className="mt-1 rounded-xl h-11"
                />
              </div>

              <div>
                <Label>Fecha Inicio</Label>
                <Input
                  type="date"
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  className="mt-1 rounded-xl h-10"
                />
              </div>
              <div>
                <Label>Fecha Vencimiento</Label>
                <Input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="mt-1 rounded-xl h-10"
                />
              </div>

              {!editingPkg && (
                <div className="sm:col-span-2">
                  <Label>Imagen promocional (Opcional)</Label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                    className="mt-1 rounded-xl cursor-pointer"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <Label>Descripción breve (Opcional)</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalles o indicaciones de la promoción..."
                  className="mt-1 rounded-xl h-10"
                />
              </div>
            </div>

            {/* Included Treatments */}
            <div className="space-y-2.5 pt-2 border-t border-[#F3F4F6] dark:border-[#1E293B]">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-bold">Tratamientos Incluidos *</Label>
                <Button type="button" size="sm" variant="outline" onClick={handleAddItem} className="rounded-xl gap-1 text-xs cursor-pointer">
                  <PlusCircle className="w-3.5 h-3.5" /> Agregar tratamiento
                </Button>
              </div>

              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end bg-[#F8FAFC] dark:bg-[#111827] p-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B]">
                  <div className="col-span-12 sm:col-span-6 relative">
                    <Label className="text-[10px]">Tratamiento / Servicio</Label>
                    <Input
                      required
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="Buscar o escribir tratamiento..."
                      value={item.item_name}
                      onFocus={() => setActiveItemIdx(idx)}
                      onBlur={() => setTimeout(() => setActiveItemIdx((curr) => (curr === idx ? null : curr)), 150)}
                      onChange={(e) => {
                        setActiveItemIdx(idx);
                        const val = e.target.value;
                        setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, treatment_id: null, item_name: val } : it)));
                      }}
                      className="h-9 text-xs rounded-lg mt-0.5"
                    />
                    {activeItemIdx === idx && item.item_name.trim().length > 0 && (() => {
                      const q = item.item_name.trim().toLowerCase();
                      const matches = treatments
                        .filter((t) => t.name.toLowerCase().includes(q) && t.name.toLowerCase() !== q)
                        .slice(0, 3);
                      if (matches.length === 0) return null;
                      return (
                        <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl shadow-lg overflow-hidden divide-y divide-[#F3F4F6] dark:divide-[#1E293B]">
                          {matches.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectTreatment(idx, t.id);
                                setActiveItemIdx(null);
                              }}
                              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 cursor-pointer"
                            >
                              <span className="truncate font-medium text-[#111827] dark:text-[#F8FAFC]">{t.name}</span>
                              <span className="shrink-0 font-semibold text-sky-600 dark:text-sky-400">
                                {Number(t.base_price).toLocaleString('es-BO')} {currency}
                              </span>
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Label className="text-[10px]">Cant.</Label>
                    <Input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, quantity: Math.max(1, Number(e.target.value)) } : it)))
                      }
                      className="h-9 text-xs rounded-lg text-center mt-0.5"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <Label className="text-[10px]">Precio Unit. ({currency})</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.unit_price}
                      onChange={(e) =>
                        setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, unit_price: Math.max(0, Number(e.target.value)) } : it)))
                      }
                      className="h-9 text-xs rounded-lg text-right mt-0.5"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end pb-0.5">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Discount & Public Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F3F4F6] dark:border-[#1E293B]">
              <div className="space-y-2">
                <Label className="text-xs font-bold">Descuento</Label>
                <div className="flex items-center gap-2">
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'amount' | 'percent')}
                    className="h-10 px-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-xs font-semibold"
                  >
                    <option value="amount">{currency} (Monto)</option>
                    <option value="percent">% (Porcentaje)</option>
                  </select>
                  <Input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value.replace(/\D/g, ''))}
                    className="h-10 rounded-xl text-right font-bold"
                  />
                </div>

                <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showInPublic}
                    onChange={(e) => setShowInPublic(e.target.checked)}
                    className="w-4 h-4 accent-sky-600 rounded"
                  />
                  <span className="text-xs font-medium text-[#374151] dark:text-[#CBD5E1]">
                    Publicar automáticamente en el Portal de Reservas
                  </span>
                </label>
              </div>

              <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 space-y-1.5">
                <div className="flex justify-between text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  <span>Subtotal Regular:</span>
                  <span className="font-semibold">{formatMoney(regularPriceCalc)}</span>
                </div>
                <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400">
                  <span>Descuento:</span>
                  <span className="font-semibold">- {formatMoney(discountMoneyCalc)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-sky-200 dark:border-sky-800/60">
                  <span className="text-xs font-bold uppercase text-sky-700 dark:text-sky-300">Total Paquete:</span>
                  <span className="text-lg font-extrabold text-sky-600 dark:text-sky-400">{formatMoney(finalPriceCalc)}</span>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)} className="rounded-xl cursor-pointer">
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving} className="bg-sky-600 hover:bg-sky-700 text-white rounded-xl cursor-pointer px-6">
                {isSaving ? 'Guardando...' : editingPkg ? 'Guardar Cambios' : 'Crear Paquete'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
