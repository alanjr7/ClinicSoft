import React, { useState, useEffect } from 'react';
import { router } from '@inertiajs/react';
import {
    Layers, Check, ToggleLeft, ToggleRight, Loader2,
    LayoutDashboard, Bot, Users, Calendar, Activity,
    Stethoscope, Scan, FileSpreadsheet, CreditCard, Sparkles,
    Package, BookOpen, BarChart3, Globe, Settings, PlayCircle,
    ClipboardList
} from 'lucide-react';
import {
    Dialog, DialogContent, DialogTitle, DialogDescription
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

export interface ModuleDefinition {
    name: string;
    description: string;
    path: string;
    category: string;
}

export interface ClinicTenant {
    id: string;
    name: string;
    email?: string;
    enabled_modules?: string[];
}

interface Props {
    isOpen: boolean;
    onClose: () => void;
    tenant: ClinicTenant | null;
    allModules?: Record<string, ModuleDefinition>;
}

const MODULE_ICONS: Record<string, React.ElementType> = {
    dashboard:    LayoutDashboard,
    ai_chat:      Bot,
    patients:     Users,
    appointments: Calendar,
    surgeries:    Activity,
    clinical:     Stethoscope,
    radiographs:  Scan,
    budgets:      FileSpreadsheet,
    payments:     CreditCard,
    packages:     Sparkles,
    inventory:    Package,
    accounting:   BookOpen,
    reports:      BarChart3,
    public_view:  Globe,
    audit_log:    ClipboardList,
    settings:     Settings,
    chat_guide:   PlayCircle,
};

const DEFAULT_MODULE_DEFINITIONS: Record<string, ModuleDefinition> = {
    dashboard:    { name: 'Dashboard', description: 'Métricas principales, accesos rápidos y resumen de la clínica', path: '/', category: 'General' },
    ai_chat:      { name: 'Chat Asistente IA', description: 'Asistente clínico inteligente por voz y texto con botón flotante', path: '/ai-chat', category: 'Inteligencia Artificial' },
    patients:     { name: 'Pacientes', description: 'Gestión de expedientes, contactos y fichas médicas', path: '/patients', category: 'Clínico' },
    appointments: { name: 'Agenda y Citas', description: 'Calendario interactivo, citas y programación de turnos', path: '/appointments', category: 'Clínico' },
    surgeries:    { name: 'Cirugías y Quirófano', description: 'Programación quirúrgica, quirófanos y protocolos operatorios', path: '/surgeries', category: 'Clínico' },
    clinical:     { name: 'Consultas Médicas', description: 'Evoluciones médicas, notas clínicas, diagnósticos y recetas', path: '/clinical-history', category: 'Clínico' },
    radiographs:  { name: 'Estudios Diagnósticos', description: 'Visor y almacenamiento de estudios, imágenes y laboratorios', path: '/radiographs', category: 'Clínico' },
    budgets:      { name: 'Presupuestos y CxC', description: 'Cotizaciones, planes de tratamiento y cuentas por cobrar', path: '/budgets', category: 'Financiero' },
    payments:     { name: 'Pagos y Caja', description: 'Cobros, abonos a cuenta, recibos y control de caja', path: '/payments', category: 'Financiero' },
    packages:     { name: 'Paquetes y Promos', description: 'Combos promocionales y publicación en portal de reservas', path: '/packages', category: 'Financiero' },
    inventory:    { name: 'Farmacia e Insumos', description: 'Stock de medicamentos, insumos médicos y punto de venta', path: '/inventory', category: 'Administrativo' },
    accounting:   { name: 'Contabilidad', description: 'Gastos, plan de cuentas, asientos contables y libro mayor', path: '/accounting', category: 'Financiero' },
    reports:      { name: 'Reportes y KPI', description: 'Estadísticas de ingresos, citas y rendimiento clínico', path: '/reports', category: 'Administrativo' },
    public_view:  { name: 'Portal de Reservas', description: 'Página web pública de citas online y pagos QR', path: '/public-view', category: 'Portal Web' },
    audit_log:    { name: 'Bitácora', description: 'Registro de auditoría de accesos, modificaciones y eliminaciones', path: '/audit-logs', category: 'Administrativo' },
    settings:     { name: 'Configuración', description: 'Gestión de personal de la clínica, roles y contraseñas', path: '/settings', category: 'Administrativo' },
    chat_guide:   { name: 'Chat Guía', description: 'Guía de uso y tutoriales interactivos del sistema', path: '/chat-guide', category: 'Soporte' },
};

export default function ClinicModulesDialog({ isOpen, onClose, tenant, allModules }: Props) {
    const modulesCatalog = allModules || DEFAULT_MODULE_DEFINITIONS;
    const allKeys = Object.keys(modulesCatalog);

    const [selectedModules, setSelectedModules] = useState<string[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (tenant && isOpen) {
            if (tenant.enabled_modules && Array.isArray(tenant.enabled_modules)) {
                setSelectedModules(tenant.enabled_modules);
            } else {
                setSelectedModules(allKeys);
            }
            setSelectedCategory('all');
        }
    }, [tenant, isOpen]);

    const toggleModule = (moduleKey: string) => {
        setSelectedModules((prev) =>
            prev.includes(moduleKey)
                ? prev.filter((k) => k !== moduleKey)
                : [...prev, moduleKey]
        );
    };

    const handleSelectAll = () => setSelectedModules(allKeys);
    const handleDeselectAll = () => setSelectedModules([]);

    const handleSave = () => {
        if (!tenant) return;
        setIsSaving(true);

        router.patch(
            `/superadmin/clinics/${tenant.id}/modules`,
            { modules: selectedModules },
            {
                preserveScroll: true,
                onSuccess: () => onClose(),
                onFinish: () => setIsSaving(false),
            }
        );
    };

    const categories = ['all', ...Array.from(new Set(Object.values(modulesCatalog).map((m) => m.category)))];

    const filteredKeys = allKeys.filter((key) => {
        if (selectedCategory === 'all') return true;
        return modulesCatalog[key]?.category === selectedCategory;
    });

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="!max-w-5xl sm:!max-w-5xl md:!max-w-5xl lg:!max-w-6xl w-[96vw] max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0F172A] border-[#E5E7EB] dark:border-[#1E293B] text-[#111827] dark:text-[#F8FAFC] shadow-2xl p-0 overflow-hidden">
                {/* Header */}
                <div className="p-6 border-b border-[#F3F4F6] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111827]">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-sky-500/10 dark:bg-sky-500/20 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                                <Layers className="w-5 h-5" />
                            </div>
                            <div>
                                <DialogTitle className="text-lg sm:text-xl font-bold tracking-tight">
                                    Control de Módulos: {tenant?.name}
                                </DialogTitle>
                                <DialogDescription className="text-xs sm:text-sm text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
                                    Define individualmente qué módulos y menús tendrá disponibles esta clínica.
                                </DialogDescription>
                            </div>
                        </div>
                    </div>

                    {/* Resumen & Botones masivos */}
                    <div className="mt-4 pt-4 border-t border-gray-200/60 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs px-2.5 py-0.5 bg-white dark:bg-[#0F172A] border-sky-200 dark:border-sky-900/50 text-[#0284C7] dark:text-[#38BDF8] font-semibold">
                                {selectedModules.length} de {allKeys.length} activos
                            </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleSelectAll}
                                className="text-xs font-semibold px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/40 transition-colors cursor-pointer"
                            >
                                Activar Todos
                            </button>
                            <button
                                type="button"
                                onClick={handleDeselectAll}
                                className="text-xs font-semibold px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/40 transition-colors cursor-pointer"
                            >
                                Desactivar Todos
                            </button>
                        </div>
                    </div>

                    {/* Filtro por categorías */}
                    <div className="flex items-center gap-1.5 mt-3 overflow-x-auto pb-1 scrollbar-none">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`text-xs px-3 py-1 rounded-lg whitespace-nowrap font-medium transition-colors cursor-pointer ${
                                    selectedCategory === cat
                                        ? 'bg-[#0284C7] text-white shadow-xs'
                                        : 'bg-white dark:bg-[#0F172A] text-[#6B7280] dark:text-[#94A3B8] border border-gray-200 dark:border-gray-800 hover:border-sky-300'
                                }`}
                            >
                                {cat === 'all' ? 'Todos los menús' : cat}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Lista de Módulos (Scrollable) */}
                <div className="p-6 overflow-y-auto max-h-[55vh] space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {filteredKeys.map((moduleKey) => {
                            const mod = modulesCatalog[moduleKey];
                            const isEnabled = selectedModules.includes(moduleKey);
                            const IconComponent = MODULE_ICONS[moduleKey] || Layers;

                            return (
                                <div
                                    key={moduleKey}
                                    onClick={() => toggleModule(moduleKey)}
                                    className={`flex items-center justify-between p-4 rounded-xl border transition-all cursor-pointer select-none ${
                                        isEnabled
                                            ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-400/80 dark:border-emerald-700/60 shadow-xs'
                                            : 'bg-white dark:bg-[#0F172A] border-gray-200 dark:border-[#1E293B] opacity-70 hover:opacity-100 hover:border-gray-300'
                                    }`}
                                >
                                    <div className="flex items-center gap-3.5 min-w-0 pr-2">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                            isEnabled
                                                ? 'bg-emerald-500 text-white shadow-xs'
                                                : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500'
                                        }`}>
                                            <IconComponent className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="font-semibold text-sm sm:text-base text-[#111827] dark:text-[#F8FAFC] whitespace-nowrap">
                                                    {mod.name}
                                                </h4>
                                                <span className="text-[11px] px-2 py-0.5 rounded-md font-mono bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                                                    {mod.path}
                                                </span>
                                            </div>
                                            {mod.description ? (
                                                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
                                                    {mod.description}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2.5 shrink-0 pl-3">
                                        <span className={`text-xs font-semibold ${
                                            isEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400 dark:text-gray-500'
                                        }`}>
                                            {isEnabled ? 'Activo' : 'Inactivo'}
                                        </span>
                                        {isEnabled ? (
                                            <ToggleRight className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                                        ) : (
                                            <ToggleLeft className="w-8 h-8 text-gray-300 dark:text-gray-600" />
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 px-6 border-t border-[#F3F4F6] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#111827] flex items-center justify-end gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        className="rounded-xl text-xs sm:text-sm cursor-pointer"
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        disabled={isSaving}
                        onClick={handleSave}
                        className="bg-[#0284C7] hover:bg-[#075985] text-white rounded-xl text-xs sm:text-sm font-semibold cursor-pointer gap-1.5 shadow-sm"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" /> Guardando...
                            </>
                        ) : (
                            <>
                                <Check className="w-4 h-4" /> Guardar Módulos
                            </>
                        )}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
