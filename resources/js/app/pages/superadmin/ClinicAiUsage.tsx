import { Link } from '@inertiajs/react';
import { ArrowLeft, Sparkles, History } from 'lucide-react';
import SuperAdminLayout from '../../../components/SuperAdminLayout';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip as RechartsTooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

interface Props {
    tenant: {
        id: string;
        name: string;
        email: string;
        city: string | null;
        plan_name: string;
        ai_credits_balance: number;
        ai_credits_total: number;
        ai_enabled: boolean;
    };
    pieData: {
        name: string;
        value: number;
        color: string;
    }[];
    monthlyUsage: {
        month: string;
        usage: number;
        year_month: string;
    }[];
    transactions: {
        id: string;
        type: string;
        amount: number;
        balance_after: number;
        description: string;
        date: string;
    }[];
}

ClinicAiUsage.layout = (page: React.ReactNode) => <SuperAdminLayout>{page}</SuperAdminLayout>;

export default function ClinicAiUsage({ tenant, pieData = [], monthlyUsage = [], transactions = [] }: Props) {
    const balance = Number(tenant.ai_credits_balance || 0);

    const hasPieData = pieData.some((p) => p.value > 0);
    const displayPieData = hasPieData
        ? pieData
        : [
              { name: 'RESPUESTAS POR WHATSAPP', value: 0, color: '#10B981' },
              { name: 'CHAT IA', value: 0, color: '#0284C7' },
              { name: 'CREDITO SIN OCUPAR', value: balance > 0 ? balance : 1, color: '#F97316' },
          ];

    return (
        <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#111827] dark:text-[#F8FAFC] transition-colors duration-200">
            {/* Barra superior */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-6 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                <div className="flex items-center gap-4">
                    <Link
                        href="/superadmin/credits"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition-colors group"
                    >
                        <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                        <span>volver</span>
                    </Link>

                    <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                        Uso de IA en Clínica {tenant.name}
                    </h1>
                </div>

                <div className="text-left md:text-right">
                    <div className="inline-flex items-center gap-2 text-xl sm:text-2xl font-black text-[#0F172A] dark:text-white">
                        <span>SALDO :</span>
                        <span className={`text-2xl sm:text-3xl font-black ${balance > 0 ? 'text-[#0284C7] dark:text-[#38BDF8]' : 'text-red-500'}`}>
                            ${balance.toFixed(2)}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 justify-start md:justify-end mt-1">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${balance > 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800'}`}>
                            {balance > 0 ? '● Saldo disponible activo' : '● Saldo agotado'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Grid con Gráficos */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {/* 1. Gráfico Circular */}
                <div className="bg-white dark:bg-[#0F172A] p-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-sm flex flex-col items-center">
                    <div className="w-full flex items-center justify-between mb-4">
                        <h2 className="text-base font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#0284C7]" />
                            Distribución de Consumo de IA
                        </h2>
                        <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            Por canal
                        </span>
                    </div>

                    <div className="w-full h-72 sm:h-80 flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={displayPieData}
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={100}
                                    innerRadius={0}
                                    dataKey="value"
                                    nameKey="name"
                                    label={({ percent }) =>
                                        percent && percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ''
                                    }
                                >
                                    {displayPieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                                    ))}
                                </Pie>
                                <RechartsTooltip
                                    formatter={(val: number) => [`$${Number(val).toFixed(2)}`, 'Monto']}
                                    contentStyle={{
                                        backgroundColor: '#0F172A',
                                        borderRadius: '0.75rem',
                                        border: '1px solid #334155',
                                        color: '#FFFFFF',
                                    }}
                                    itemStyle={{ color: '#FFFFFF', fontWeight: 600 }}
                                    labelStyle={{ color: '#FFFFFF', fontWeight: 'bold' }}
                                />
                                <Legend
                                    verticalAlign="bottom"
                                    height={40}
                                    iconType="circle"
                                    formatter={(value) => (
                                        <span className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">
                                            {value}
                                        </span>
                                    )}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="w-full mt-4 grid grid-cols-3 gap-2 text-center pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
                            <p className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">WhatsApp</p>
                            <p className="text-sm font-black text-emerald-800 dark:text-emerald-200 mt-0.5">
                                ${(pieData.find((p) => p.name.includes('WHATSAPP'))?.value || 0).toFixed(2)}
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/50">
                            <p className="text-[10px] font-black text-sky-700 dark:text-sky-400 uppercase tracking-wider">Chat IA</p>
                            <p className="text-sm font-black text-sky-800 dark:text-sky-200 mt-0.5">
                                ${(pieData.find((p) => p.name.includes('CHAT'))?.value || 0).toFixed(2)}
                            </p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/50">
                            <p className="text-[10px] font-black text-orange-700 dark:text-orange-400 uppercase tracking-wider">Disponible</p>
                            <p className="text-sm font-black text-orange-800 dark:text-orange-200 mt-0.5">
                                ${balance.toFixed(2)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* 2. Gráfico de Barras Mensual */}
                <div className="bg-white dark:bg-[#0F172A] p-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-sm flex flex-col">
                    <div className="w-full flex items-center justify-between mb-4">
                        <div>
                            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                                Consumo Mensual de IA
                            </h2>
                            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                                Histórico de uso en dólares por mes
                            </p>
                        </div>
                        <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                            Año actual
                        </span>
                    </div>

                    <div className="w-full h-72 sm:h-80 flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={monthlyUsage} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.5} />
                                <XAxis
                                    dataKey="month"
                                    tick={{ fill: '#94A3B8', fontSize: 12 }}
                                    axisLine={{ stroke: '#CBD5E1' }}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: '#94A3B8', fontSize: 12 }}
                                    axisLine={{ stroke: '#CBD5E1' }}
                                    tickLine={false}
                                    domain={[0, 'auto']}
                                />
                                <RechartsTooltip
                                    formatter={(val: number) => [`$${Number(val).toFixed(2)}`, 'Consumo']}
                                    contentStyle={{
                                        backgroundColor: '#0F172A',
                                        borderRadius: '0.75rem',
                                        border: '1px solid #334155',
                                        color: '#FFFFFF',
                                    }}
                                    itemStyle={{ color: '#FFFFFF', fontWeight: 600 }}
                                    labelStyle={{ color: '#FFFFFF', fontWeight: 'bold' }}
                                />
                                <Bar dataKey="usage" fill="#0284C7" radius={[6, 6, 0, 0]} maxBarSize={45} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                        <span>Estado del servicio:</span>
                        <span className={`font-semibold ${balance > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                            {balance > 0 ? 'Operativo con saldo activo' : 'Pausado (Sin saldo)'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Historial de Transacciones */}
            <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
                    <h3 className="font-bold text-[#0F172A] dark:text-white flex items-center gap-2 text-sm sm:text-base">
                        <History className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                        Historial Reciente de Créditos y Consumos
                    </h3>
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        Últimos movimientos
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                        <thead>
                            <tr className="border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#1E293B]/50 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                                <th className="py-3 px-5">Fecha</th>
                                <th className="py-3 px-5">Tipo</th>
                                <th className="py-3 px-5">Descripción</th>
                                <th className="py-3 px-5 text-right">Monto</th>
                                <th className="py-3 px-5 text-right">Saldo Resultante</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                            {transactions.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-8 text-center text-xs text-[#94A3B8]">
                                        No hay transacciones registradas para esta clínica.
                                    </td>
                                </tr>
                            ) : (
                                transactions.map((tr) => (
                                    <tr key={tr.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                                        <td className="py-3 px-5 text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                                            {tr.date}
                                        </td>
                                        <td className="py-3 px-5 whitespace-nowrap">
                                            <span
                                                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                                                    tr.type === 'recharge'
                                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                                        : tr.type === 'deduction'
                                                        ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400'
                                                        : tr.type === 'usage_whatsapp'
                                                        ? 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-400'
                                                        : 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400'
                                                }`}
                                            >
                                                {tr.type === 'recharge'
                                                    ? 'Recarga'
                                                    : tr.type === 'deduction'
                                                    ? 'Ajuste (-)'
                                                    : tr.type === 'usage_whatsapp'
                                                    ? 'WhatsApp IA'
                                                    : 'Chat IA'}
                                            </span>
                                        </td>
                                        <td className="py-3 px-5 text-xs text-[#334155] dark:text-[#CBD5E1]">
                                            {tr.description || 'Operación de crédito'}
                                        </td>
                                        <td className="py-3 px-5 text-right font-bold text-xs whitespace-nowrap">
                                            <span className={tr.type === 'recharge' ? 'text-emerald-600' : 'text-slate-700 dark:text-slate-300'}>
                                                {tr.type === 'recharge' ? '+' : '-'}${Number(tr.amount).toFixed(4)}
                                            </span>
                                        </td>
                                        <td className="py-3 px-5 text-right font-bold text-xs text-[#0F172A] dark:text-white whitespace-nowrap">
                                            ${Number(tr.balance_after).toFixed(2)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
