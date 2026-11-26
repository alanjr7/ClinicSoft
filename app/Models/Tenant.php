<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Tenant extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'plan_id',
        'name',
        'slug',
        'email',
        'phone',
        'address',
        'city',
        'state',
        'country',
        'logo_url',
        'timezone',
        'currency',
        'default_tax_rate',
        'payment_qr_path',
        'primary_color',
        'header_text_color',
        'status',
        'ai_enabled',
        'ai_credits_balance',
        'ai_credits_total',
        'enabled_modules',
        'trial_ends_at',
    ];

    protected $casts = [
        'trial_ends_at'      => 'datetime',
        'ai_enabled'         => 'boolean',
        'ai_credits_balance' => 'float',
        'ai_credits_total'   => 'float',
        'enabled_modules'    => 'array',
    ];

    public const AI_COST_PER_MESSAGE = 0.004; // $0.004 USD por interacción de IA

    /**
     * Verifica si la clínica tiene créditos de IA disponibles para operar
     */
    public function hasAiCredits(): bool
    {
        return (bool) ($this->ai_enabled ?? true) && (float) ($this->ai_credits_balance ?? 0) >= self::AI_COST_PER_MESSAGE;
    }

    /**
     * Deduce saldo de créditos de IA por consumo ($0.004 por mensaje)
     */
    public function deductAiCredit(float $amount = self::AI_COST_PER_MESSAGE, string $type = 'usage_chat', ?string $description = null): bool
    {
        $current = (float) ($this->ai_credits_balance ?? 0);
        $newBalance = max(0.0, round($current - $amount, 4));

        $this->ai_credits_balance = $newBalance;
        $this->save();

        AiCreditTransaction::create([
            'tenant_id'     => $this->id,
            'type'          => $type,
            'amount'        => $amount,
            'balance_after' => $newBalance,
            'description'   => $description,
        ]);

        return true;
    }

    /**
     * Ajusta (agrega o quita) créditos por el superadministrador
     */
    public function adjustAiCredits(float $addAmount, float $removeAmount = 0.0, ?string $description = null): float
    {
        $currentBalance = (float) ($this->ai_credits_balance ?? 0);
        $currentTotal = (float) ($this->ai_credits_total ?? 0);

        $newBalance = max(0.0, round($currentBalance + $addAmount - $removeAmount, 4));

        $newTotal = max($newBalance, round($currentTotal + $addAmount, 4));
        if ($newTotal <= 0 && $newBalance > 0) {
            $newTotal = $newBalance;
        }

        $this->ai_credits_balance = $newBalance;
        $this->ai_credits_total = $newTotal;
        $this->save();

        if ($addAmount > 0) {
            AiCreditTransaction::create([
                'tenant_id'     => $this->id,
                'type'          => 'recharge',
                'amount'        => $addAmount,
                'balance_after' => $newBalance,
                'description'   => $description ?: 'Carga de créditos por SuperAdmin',
            ]);
        }

        if ($removeAmount > 0) {
            AiCreditTransaction::create([
                'tenant_id'     => $this->id,
                'type'          => 'deduction',
                'amount'        => $removeAmount,
                'balance_after' => $newBalance,
                'description'   => $description ?: 'Deducción manual de créditos por SuperAdmin',
            ]);
        }

        return $newBalance;
    }

    public const ALL_MODULES = [
        'dashboard' => [
            'name'        => 'Dashboard',
            'description' => 'Métricas principales, accesos rápidos y resumen de la clínica',
            'path'        => '/',
            'category'    => 'General',
        ],
        'ai_chat' => [
            'name'        => 'Chat Asistente IA',
            'description' => 'Asistente clínico inteligente por voz y texto con botón flotante',
            'path'        => '/ai-chat',
            'category'    => 'Inteligencia Artificial',
        ],
        'patients' => [
            'name'        => 'Pacientes',
            'description' => 'Gestión de expedientes, contactos y fichas médicas',
            'path'        => '/patients',
            'category'    => 'Clínico',
        ],
        'appointments' => [
            'name'        => 'Agenda y Citas',
            'description' => 'Calendario interactivo, citas y programación de turnos',
            'path'        => '/appointments',
            'category'    => 'Clínico',
        ],
        'surgeries' => [
            'name'        => 'Cirugías y Quirófano',
            'description' => 'Programación quirúrgica, quirófanos y protocolos operatorios',
            'path'        => '/surgeries',
            'category'    => 'Clínico',
        ],
        'clinical' => [
            'name'        => 'Consultas Médicas',
            'description' => 'Evoluciones médicas, notas clínicas, diagnósticos y recetas',
            'path'        => '/clinical-history',
            'category'    => 'Clínico',
        ],
        'radiographs' => [
            'name'        => 'Estudios Diagnósticos',
            'description' => 'Visor y almacenamiento de estudios, imágenes y laboratorios',
            'path'        => '/radiographs',
            'category'    => 'Clínico',
        ],
        'budgets' => [
            'name'        => 'Presupuestos y CxC',
            'description' => 'Cotizaciones, planes de tratamiento y cuentas por cobrar',
            'path'        => '/budgets',
            'category'    => 'Financiero',
        ],
        'payments' => [
            'name'        => 'Pagos y Caja',
            'description' => 'Cobros, abonos a cuenta, recibos y control de caja',
            'path'        => '/payments',
            'category'    => 'Financiero',
        ],
        'packages' => [
            'name'        => 'Paquetes y Promos',
            'description' => 'Combos promocionales y publicación en portal de reservas',
            'path'        => '/packages',
            'category'    => 'Financiero',
        ],
        'inventory' => [
            'name'        => 'Farmacia e Insumos',
            'description' => 'Stock de medicamentos, insumos médicos y punto de venta',
            'path'        => '/inventory',
            'category'    => 'Administrativo',
        ],
        'accounting' => [
            'name'        => 'Contabilidad',
            'description' => 'Gastos, plan de cuentas, asientos contables y libro mayor',
            'path'        => '/accounting',
            'category'    => 'Financiero',
        ],
        'reports' => [
            'name'        => 'Reportes y KPI',
            'description' => 'Estadísticas de ingresos, citas y rendimiento clínico',
            'path'        => '/reports',
            'category'    => 'Administrativo',
        ],
        'public_view' => [
            'name'        => 'Portal de Reservas',
            'description' => 'Página web pública de citas online y pagos QR',
            'path'        => '/public-view',
            'category'    => 'Portal Web',
        ],
        'audit_log' => [
            'name'        => 'Bitácora',
            'description' => 'Registro de auditoría de accesos, modificaciones y eliminaciones',
            'path'        => '/audit-logs',
            'category'    => 'Administrativo',
        ],
        'settings' => [
            'name'        => 'Configuración',
            'description' => 'Gestión de personal de la clínica, roles y contraseñas',
            'path'        => '/settings',
            'category'    => 'Administrativo',
        ],
        'chat_guide' => [
            'name'        => 'Chat Guía',
            'description' => 'Guía de uso y tutoriales interactivos del sistema',
            'path'        => '/chat-guide',
            'category'    => 'Soporte',
        ],
    ];

    public function getActiveModules(): array
    {
        if (is_array($this->enabled_modules)) {
            return $this->enabled_modules;
        }

        return array_keys(self::ALL_MODULES);
    }

    public function isModuleEnabled(string $module): bool
    {
        return in_array($module, $this->getActiveModules(), true);
    }

    public function plan()
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }

    public function users()
    {
        return $this->belongsToMany(User::class, 'tenant_users', 'tenant_id', 'user_id')
            ->withPivot('role', 'is_active', 'joined_at')
            ->withTimestamps();
    }

    public function settings()
    {
        return $this->hasOne(TenantSetting::class);
    }

    public function areas()
    {
        return $this->belongsToMany(Area::class, 'area_tenants', 'tenant_id', 'area_id')
            ->withTimestamps();
    }
}
