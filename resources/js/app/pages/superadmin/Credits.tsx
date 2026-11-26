import { useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { Search, Eye, Plus } from 'lucide-react';
import SuperAdminLayout from '../../../components/SuperAdminLayout';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { toast } from 'sonner';

interface TenantCredit {
    id: string;
    name: string;
    email: string;
    city: string | null;
    status: string;
    plan_name: string;
    plan_id: string | null;
    ai_enabled: boolean;
    ai_credits_balance: number;
    ai_credits_total: number;
}

interface Plan {
    id: string;
    name: string;
}

interface Props {
    tenants: TenantCredit[];
    plans: Plan[];
}

Credits.layout = (page: React.ReactNode) => <SuperAdminLayout>{page}</SuperAdminLayout>;

export default function Credits({ tenants = [], plans = [] }: Props) {
    const [search, setSearch] = useState('');
    const [selectedTenant, setSelectedTenant] = useState<TenantCredit | null>(null);
    const [addAmount, setAddAmount] = useState<string>('');
    const [removeAmount, setRemoveAmount] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [showCreateClinic, setShowCreateClinic] = useState(false);
    const [newClinicForm, setNewClinicForm] = useState({
        name: '',
        slug: '',
        email: '',
        plan_id: plans[0]?.id || '',
    });

    const filteredTenants = tenants.filter(
        (t) =>
            t.name.toLowerCase().includes(search.toLowerCase()) ||
            t.email.toLowerCase().includes(search.toLowerCase()) ||
            (t.city && t.city.toLowerCase().includes(search.toLowerCase()))
    );

    const handleOpenCreditModal = (tenant: TenantCredit) => {
        setSelectedTenant(tenant);
        setAddAmount('');
        setRemoveAmount('');
    };

    const handleCloseCreditModal = () => {
        setSelectedTenant(null);
        setAddAmount('');
        setRemoveAmount('');
    };

    const currentBalance = selectedTenant ? Number(selectedTenant.ai_credits_balance || 0) : 0;
    const addVal = parseFloat(addAmount) || 0;
    const remVal = parseFloat(removeAmount) || 0;
    const calculatedTotal = Math.max(0, currentBalance + addVal - remVal);

    const handleSubmitCredits = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTenant) return;

        if (addVal <= 0 && remVal <= 0) {
            toast.error('Ingresa una cantidad para agregar o quitar créditos.');
            return;
        }

        setIsSubmitting(true);
        router.post(
            `/superadmin/clinics/${selectedTenant.id}/credits`,
            {
                add_amount: addVal > 0 ? addVal : 0,
                remove_amount: remVal > 0 ? remVal : 0,
                notes: addVal > 0 ? `Recarga de $${addVal}` : `Ajuste de -$${remVal}`,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(`Créditos actualizados con éxito para ${selectedTenant.name}`);
                    handleCloseCreditModal();
                },
                onError: (errors) => {
                    toast.error(errors.message || 'Error al procesar los créditos');
                },
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    const handleToggleAiStatus = (tenant: TenantCredit) => {
        router.patch(`/superadmin/clinics/${tenant.id}/ai-status`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                const nextState = !tenant.ai_enabled ? 'activada' : 'suspendida';
                toast.success(`Inteligencia Artificial ${nextState} para ${tenant.name}`);
            },
            onError: () => toast.error('Error al actualizar estado de IA'),
        });
    };

    const handleCreateClinic = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newClinicForm.name || !newClinicForm.slug || !newClinicForm.email) {
            toast.error('Completa los campos obligatorios');
            return;
        }
        setIsSubmitting(true);
        router.post('/superadmin/clinics', newClinicForm, {
            onSuccess: () => {
                setShowCreateClinic(false);
                setNewClinicForm({ name: '', slug: '', email: '', plan_id: plans[0]?.id || '' });
                toast.success('Clínica creada');
            },
            onError: () => toast.error('Error al crear clínica'),
            onFinish: () => setIsSubmitting(false),
        });
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-[#F8FAFC] transition-colors duration-200">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#0F172A] dark:text-white uppercase">
                        CRÉDITOS IA
                    </h1>
                    <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        Carga de créditos de la IA de chat y asistente clínico
                    </p>
                </div>

                <Button
                    onClick={() => setShowCreateClinic(true)}
                    className="bg-[#0284C7] hover:bg-[#075985] text-white rounded-xl gap-2 text-sm shadow-sm font-medium self-start sm:self-auto cursor-pointer"
                >
                    <Plus className="w-4 h-4" /> Nueva clínica
                </Button>
            </div>

            {/* Barra de búsqueda */}
            <div className="relative mb-6 max-w-md w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                <Input
                    placeholder="Buscar por nombre o email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 h-10 rounded-xl border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] text-sm focus:ring-2 focus:ring-[#0284C7]"
                />
            </div>

            {/* Tabla de Clínicas */}
            <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#1E293B]/50 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                                <th className="py-4 px-6">CLÍNICA</th>
                                <th className="py-4 px-6">PLAN</th>
                                <th className="py-4 px-6">CIUDAD</th>
                                <th className="py-4 px-6">ESTADO IA</th>
                                <th className="py-4 px-6 text-right">ACCIONES</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B] text-sm">
                            {filteredTenants.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-[#94A3B8]">
                                        No se encontraron clínicas registradas
                                    </td>
                                </tr>
                            ) : (
                                filteredTenants.map((tenant) => (
                                    <tr
                                        key={tenant.id}
                                        className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02] transition-colors"
                                    >
                                        <td className="py-4 px-6">
                                            <div className="font-bold text-[#0F172A] dark:text-white">
                                                {tenant.name}
                                            </div>
                                            <div className="text-xs text-[#94A3B8]">
                                                {tenant.email}
                                            </div>
                                            <div className="text-[11px] font-semibold text-[#0284C7] dark:text-[#38BDF8] mt-0.5">
                                                Saldo IA: ${Number(tenant.ai_credits_balance || 0).toFixed(2)}
                                            </div>
                                        </td>

                                        <td className="py-4 px-6 text-[#334155] dark:text-[#CBD5E1] font-medium">
                                            {tenant.plan_name || 'Estándar'}
                                        </td>

                                        <td className="py-4 px-6 text-[#64748B] dark:text-[#94A3B8]">
                                            {tenant.city || '—'}
                                        </td>

                                        <td className="py-4 px-6">
                                            <span
                                                className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                                                    tenant.ai_enabled
                                                        ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                                        : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800'
                                                }`}
                                            >
                                                {tenant.ai_enabled ? 'Activa' : 'Suspendida'}
                                            </span>
                                        </td>

                                        <td className="py-4 px-6 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-4 justify-end">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenCreditModal(tenant)}
                                                    className="text-sm font-semibold text-[#0F172A] dark:text-white hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                                                >
                                                    agregar
                                                </button>

                                                <Link
                                                    href={`/superadmin/clinics/${tenant.id}/credits-detail`}
                                                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F172A] dark:text-white hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors"
                                                >
                                                    <Eye className="w-4 h-4 text-[#0284C7]" />
                                                    <span>Ver</span>
                                                </Link>

                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleAiStatus(tenant)}
                                                    className={`text-sm font-semibold transition-colors cursor-pointer ${
                                                        tenant.ai_enabled
                                                            ? 'text-[#EF4444] hover:text-[#DC2626]'
                                                            : 'text-[#0284C7] hover:text-[#075985]'
                                                    }`}
                                                >
                                                    {tenant.ai_enabled ? 'Suspender' : 'Activar'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal "clínica [nombre]" */}
            <Dialog open={!!selectedTenant} onOpenChange={(open) => !open && handleCloseCreditModal()}>
                <DialogContent className="max-w-md bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl shadow-2xl p-6">
                    <DialogHeader className="text-center pb-2">
                        <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-white text-center">
                            clínica {selectedTenant?.name}
                        </DialogTitle>
                    </DialogHeader>

                    <form onSubmit={handleSubmitCredits} className="space-y-4 py-2">
                        <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                            <span className="text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
                                saldo actual:
                            </span>
                            <span className="text-base font-bold text-[#0F172A] dark:text-white">
                                ${currentBalance.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <Label htmlFor="add_cred" className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                                agregar :
                            </Label>
                            <Input
                                id="add_cred"
                                type="number"
                                step="0.5"
                                min="0"
                                placeholder="0.00"
                                value={addAmount}
                                onChange={(e) => setAddAmount(e.target.value)}
                                className="w-36 text-right font-semibold rounded-xl border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B]"
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <Label htmlFor="rem_cred" className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
                                quitar :
                            </Label>
                            <Input
                                id="rem_cred"
                                type="number"
                                step="0.5"
                                min="0"
                                placeholder="0.00"
                                value={removeAmount}
                                onChange={(e) => setRemoveAmount(e.target.value)}
                                className="w-36 text-right font-semibold rounded-xl border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#1E293B]"
                            />
                        </div>

                        <div className="flex items-center justify-between py-3 border-t border-[#E2E8F0] dark:border-[#1E293B] mt-4">
                            <span className="text-base font-bold text-[#0F172A] dark:text-white">
                                total :
                            </span>
                            <span className="text-xl font-black text-[#0284C7] dark:text-[#38BDF8]">
                                ${calculatedTotal.toFixed(2)}
                            </span>
                        </div>

                        <DialogFooter className="mt-4 gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleCloseCreditModal}
                                className="rounded-xl border-[#E2E8F0] dark:border-[#334155]"
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="bg-[#0284C7] hover:bg-[#075985] text-white rounded-xl font-semibold shadow-md shadow-sky-500/20"
                            >
                                {isSubmitting ? 'Guardando...' : 'Confirmar Saldo'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Crear Clínica */}
            <Dialog open={showCreateClinic} onOpenChange={setShowCreateClinic}>
                <DialogContent className="max-w-md bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-[#0F172A] dark:text-white">
                            Nueva Clínica Médica
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateClinic} className="space-y-4">
                        <div>
                            <Label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Nombre de la Clínica</Label>
                            <Input
                                required
                                value={newClinicForm.name}
                                onChange={(e) => {
                                    const n = e.target.value;
                                    const s = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                                    setNewClinicForm({ ...newClinicForm, name: n, slug: s });
                                }}
                                placeholder="Clínica Salud Integral"
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Slug identificador (subdominio/citas)</Label>
                            <Input
                                required
                                value={newClinicForm.slug}
                                onChange={(e) => setNewClinicForm({ ...newClinicForm, slug: e.target.value })}
                                placeholder="clinica-salud-integral"
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Correo Electrónico Administrador</Label>
                            <Input
                                required
                                type="email"
                                value={newClinicForm.email}
                                onChange={(e) => setNewClinicForm({ ...newClinicForm, email: e.target.value })}
                                placeholder="admin@clinica.com"
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <Label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Plan de Suscripción</Label>
                            <select
                                value={newClinicForm.plan_id}
                                onChange={(e) => setNewClinicForm({ ...newClinicForm, plan_id: e.target.value })}
                                className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white"
                            >
                                {plans.map((p) => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>
                        </div>
                        <DialogFooter className="mt-4">
                            <Button type="button" variant="outline" onClick={() => setShowCreateClinic(false)}>Cancelar</Button>
                            <Button type="submit" disabled={isSubmitting} className="bg-[#0284C7] hover:bg-[#075985] text-white">Guardar</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
