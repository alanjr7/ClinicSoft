<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\AiCreditTransaction;
use App\Models\SubscriptionPlan;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Carbon\Carbon;

class TenantCreditController extends Controller
{
    /**
     * Muestra la tabla de clínicas para administración de Créditos IA
     */
    public function index(Request $request)
    {
        $tenants = Tenant::with('plan')
            ->orderByDesc('created_at')
            ->get()
            ->map(function ($t) {
                return [
                    'id'                 => $t->id,
                    'name'               => $t->name,
                    'email'              => $t->email,
                    'city'               => $t->city,
                    'status'             => $t->status,
                    'plan_name'          => $t->plan?->name ?? 'Estándar',
                    'plan_id'            => $t->plan_id,
                    'ai_enabled'         => (bool) ($t->ai_enabled ?? true),
                    'ai_credits_balance' => (float) ($t->ai_credits_balance ?? 0),
                    'ai_credits_total'   => (float) ($t->ai_credits_total ?? 0),
                ];
            });

        $plans = SubscriptionPlan::orderBy('name')->get(['id', 'name']);

        return Inertia::render('superadmin/Credits', [
            'tenants' => $tenants,
            'plans'   => $plans,
        ]);
    }

    /**
     * Ajusta el saldo de créditos de una clínica (agregar / quitar)
     */
    public function updateCredits(Request $request, $id)
    {
        $validated = $request->validate([
            'add_amount'    => 'nullable|numeric|min:0',
            'remove_amount' => 'nullable|numeric|min:0',
            'notes'         => 'nullable|string|max:255',
        ]);

        $tenant = Tenant::findOrFail($id);
        $add = (float) ($validated['add_amount'] ?? 0);
        $remove = (float) ($validated['remove_amount'] ?? 0);

        if ($add <= 0 && $remove <= 0) {
            return back()->with('error', 'Debes ingresar un monto para agregar o quitar.');
        }

        $tenant->adjustAiCredits(
            $add,
            $remove,
            $validated['notes'] ?? ($add > 0 ? "Carga manual de $$add" : "Deducción manual de $$remove")
        );

        return back()->with('success', 'Créditos de IA actualizados correctamente para ' . $tenant->name);
    }

    /**
     * Muestra las métricas detalladas y gráficos de uso de IA de una clínica específica
     */
    public function showDetail($id)
    {
        $tenant = Tenant::with('plan')->findOrFail($id);

        $balance = (float) ($tenant->ai_credits_balance ?? 0);
        $total = (float) ($tenant->ai_credits_total ?? 0);
        if ($total < $balance) {
            $total = $balance;
        }

        // 1. Desglose de consumo por canal
        $whatsappUsage = (float) AiCreditTransaction::where('tenant_id', $tenant->id)
            ->where('type', 'usage_whatsapp')
            ->sum('amount');

        $chatUsage = (float) AiCreditTransaction::where('tenant_id', $tenant->id)
            ->where('type', 'usage_chat')
            ->sum('amount');

        $pieData = [
            [
                'name'  => 'RESPUESTAS POR WHATSAPP',
                'value' => round($whatsappUsage, 2),
                'color' => '#10B981',
            ],
            [
                'name'  => 'CHAT IA',
                'value' => round($chatUsage, 2),
                'color' => '#0284C7',
            ],
            [
                'name'  => 'CREDITO SIN OCUPAR',
                'value' => round($balance, 2),
                'color' => '#F97316',
            ],
        ];

        // 2. Gráfico de barras mensual (últimos 9 meses)
        $monthlyUsage = [];
        for ($i = 8; $i >= 0; $i--) {
            $monthDate = Carbon::today()->startOfMonth()->subMonths($i);
            $monthKey = $monthDate->format('Y-m');
            $shortName = $monthDate->translatedFormat('M');

            $used = (float) AiCreditTransaction::where('tenant_id', $tenant->id)
                ->whereIn('type', ['usage_whatsapp', 'usage_chat'])
                ->whereYear('created_at', $monthDate->year)
                ->whereMonth('created_at', $monthDate->month)
                ->sum('amount');

            $monthlyUsage[] = [
                'month'      => ucfirst($shortName),
                'usage'      => round($used, 2),
                'year_month' => $monthKey,
            ];
        }

        // 3. Transacciones recientes
        $transactions = AiCreditTransaction::where('tenant_id', $tenant->id)
            ->orderByDesc('created_at')
            ->take(20)
            ->get()
            ->map(function ($tr) {
                return [
                    'id'            => $tr->id,
                    'type'          => $tr->type,
                    'amount'        => $tr->amount,
                    'balance_after' => $tr->balance_after,
                    'description'   => $tr->description,
                    'date'          => $tr->created_at->format('d/m/Y H:i'),
                ];
            });

        return Inertia::render('superadmin/ClinicAiUsage', [
            'tenant' => [
                'id'                 => $tenant->id,
                'name'               => $tenant->name,
                'email'              => $tenant->email,
                'city'               => $tenant->city,
                'plan_name'          => $tenant->plan?->name ?? 'Estándar',
                'ai_credits_balance' => $balance,
                'ai_credits_total'   => $total,
                'ai_enabled'         => (bool) ($tenant->ai_enabled ?? true),
            ],
            'pieData'      => $pieData,
            'monthlyUsage' => $monthlyUsage,
            'transactions' => $transactions,
        ]);
    }
}
