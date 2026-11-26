<?php

namespace App\Services\Ai;

use App\Models\AiConversation;
use App\Models\AiMessage;
use App\Models\Appointment;
use App\Models\Budget;
use App\Models\InventoryItem;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\ServicePackage;
use App\Models\Surgery;
use App\Models\Tenant;
use App\Models\Treatment;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ClinicAiAssistantService
{
    public function __construct(
        protected ?ClinicAiToolExecutor $toolExecutor = null
    ) {
        $this->toolExecutor = $toolExecutor ?? new ClinicAiToolExecutor();
    }

    public function handleUserMessage(string $tenantId, string $userId, string $userMessage, ?string $conversationId = null): array
    {
        $conversation = null;
        if ($conversationId) {
            $conversation = AiConversation::where('id', $conversationId)
                ->where('tenant_id', $tenantId)
                ->where('user_id', $userId)
                ->first();
        }

        if (!$conversation) {
            $conversation = AiConversation::where('tenant_id', $tenantId)
                ->where('user_id', $userId)
                ->where('is_active', true)
                ->latest()
                ->first();
        }

        if (!$conversation) {
            $conversation = AiConversation::create([
                'tenant_id' => $tenantId,
                'user_id'   => $userId,
                'title'     => mb_substr(trim($userMessage), 0, 80),
                'is_active' => true,
            ]);
        }

        AiMessage::create([
            'tenant_id'       => $tenantId,
            'conversation_id' => $conversation->id,
            'role'            => 'user',
            'content'         => $userMessage,
        ]);

        $contextData = $this->buildTenantContext($tenantId);
        $replyResult = $this->generateReply($tenantId, $userId, $conversation, $userMessage, $contextData);
        $replyText   = $replyResult['text'];

        AiMessage::create([
            'tenant_id'       => $tenantId,
            'conversation_id' => $conversation->id,
            'role'            => 'assistant',
            'content'         => $replyText,
        ]);

        return [
            'conversation_id'  => $conversation->id,
            'text'             => $replyText,
            'mutated'          => $replyResult['mutated'],
            'actions_executed' => $replyResult['actions_executed'],
        ];
    }

    /**
     * Construye un resumen real y actualizado de la clínica (100% aislado por tenant_id).
     */
    private function buildTenantContext(string $tenantId): array
    {
        $tenant = Tenant::find($tenantId);
        $todayStart = now()->startOfDay();
        $todayEnd   = now()->endOfDay();
        $monthStart = now()->startOfMonth();

        $totalPatients = Patient::where('tenant_id', $tenantId)->where('is_active', true)->count();

        $todayAppointments = Appointment::where('tenant_id', $tenantId)
            ->whereBetween('start_at', [$todayStart, $todayEnd])
            ->whereNotIn('status', ['cancelled'])
            ->with('patient:id,first_name,last_name')
            ->orderBy('start_at')
            ->take(10)
            ->get();

        $upcomingSurgeries = Surgery::where('tenant_id', $tenantId)
            ->where('scheduled_start_at', '>=', $todayStart)
            ->whereNotIn('status', ['cancelled', 'completed'])
            ->with('patient:id,first_name,last_name')
            ->orderBy('scheduled_start_at')
            ->take(5)
            ->get();

        $todayIncome = (float) Payment::where('tenant_id', $tenantId)
            ->whereDate('payment_date', now()->toDateString())
            ->sum('amount');

        $monthIncome = (float) Payment::where('tenant_id', $tenantId)
            ->where('payment_date', '>=', $monthStart->toDateString())
            ->sum('amount');

        $totalInventoryItems = InventoryItem::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->count();

        $totalInventoryUnits = (float) InventoryItem::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->sum('current_stock');

        $inventoryItems = InventoryItem::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->with('category:id,name')
            ->orderBy('name')
            ->take(150)
            ->get(['id', 'category_id', 'name', 'laboratory', 'therapeutic_use', 'current_stock', 'min_stock_level', 'unit', 'unit_cost']);

        $lowStockItems = $inventoryItems
            ->filter(fn ($item) => (float) $item->current_stock <= (float) $item->min_stock_level)
            ->sortBy('current_stock')
            ->take(10)
            ->values();

        $approvedBudgets = Budget::where('tenant_id', $tenantId)
            ->where('status', 'approved')
            ->with(['patient:id,first_name,last_name', 'payments:id,budget_id,amount'])
            ->get()
            ->map(function ($b) {
                $paid = (float) $b->payments->sum('amount');
                $bal  = max(0, round((float) $b->total - $paid, 2));
                return [
                    'number'  => $b->budget_number,
                    'patient' => $b->patient ? trim($b->patient->first_name . ' ' . $b->patient->last_name) : 'Sin paciente',
                    'total'   => (float) $b->total,
                    'paid'    => $paid,
                    'balance' => $bal,
                ];
            })
            ->filter(fn ($b) => $b['balance'] > 0)
            ->values();

        $activePackages = ServicePackage::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->get(['id', 'name', 'package_price', 'show_in_public']);

        $publicTreatments = Treatment::where('tenant_id', $tenantId)
            ->orderBy('name')
            ->take(80)
            ->get(['id', 'name', 'base_price', 'duration_minutes', 'is_active']);

        return [
            'clinic_name'           => $tenant?->name ?? 'Clínica',
            'today_date'            => now()->format('d/m/Y'),
            'total_patients'        => $totalPatients,
            'today_appointments'    => $todayAppointments,
            'upcoming_surgeries'    => $upcomingSurgeries,
            'today_income'          => $todayIncome,
            'month_income'          => $monthIncome,
            'total_inventory_items' => $totalInventoryItems,
            'total_inventory_units' => $totalInventoryUnits,
            'inventory_items'       => $inventoryItems,
            'low_stock_items'       => $lowStockItems,
            'pending_budgets'       => $approvedBudgets,
            'active_packages'       => $activePackages,
            'public_treatments'     => $publicTreatments,
        ];
    }

    private function generateReply(string $tenantId, string $userId, AiConversation $conversation, string $userMessage, array $ctx): array
    {
        $apiKey  = config('ai.providers.gemini.api_key');
        $model   = config('ai.providers.gemini.model', 'gemini-2.5-flash');
        $baseUrl = rtrim((string) config('ai.providers.gemini.base_url'), '/');

        if (empty($apiKey)) {
            return [
                'text'             => $this->buildLocalSmartReply($userMessage, $ctx),
                'mutated'          => false,
                'actions_executed' => [],
            ];
        }

        $systemPrompt = $this->buildSystemPrompt($ctx);

        $history = AiMessage::where('conversation_id', $conversation->id)
            ->orderByDesc('created_at')
            ->take((int) config('ai.max_history_messages', 8))
            ->get()
            ->reverse()
            ->map(fn ($m) => ['role' => $m->role, 'content' => $m->content])
            ->values()
            ->all();

        $messagesPayload = array_merge(
            [['role' => 'system', 'content' => $systemPrompt]],
            $history
        );

        $tools = $this->toolExecutor->getToolDefinitions();
        $modelsToTry = array_values(array_unique([$model, 'gemini-2.5-flash', 'gemini-2.0-flash']));
        $activeModel = null;
        $mutated = false;
        $actionsExecuted = [];

        // Bucle agéntico: permite hasta 4 rondas de ejecución real de herramientas (tools)
        for ($round = 0; $round < 4; $round++) {
            $responseJson = null;

            $candidates = $activeModel ? [$activeModel] : $modelsToTry;
            $hadNetworkError = false;
            foreach ($candidates as $candidateModel) {
                try {
                    $response = Http::withOptions(['verify' => (bool) config('ai.verify_ssl', false)])
                        ->connectTimeout(10)
                        ->timeout(45)
                        ->withToken($apiKey)
                        ->post("{$baseUrl}/chat/completions", [
                            'model'       => $candidateModel,
                            'messages'    => $messagesPayload,
                            'tools'       => $tools,
                            'tool_choice' => 'auto',
                            'temperature' => (float) config('ai.providers.gemini.temperature', 0.25),
                            'max_tokens'  => (int) config('ai.providers.gemini.max_tokens', 1200),
                        ]);

                    if ($response->successful()) {
                        $activeModel = $candidateModel;
                        $responseJson = $response->json();
                        break;
                    }

                    Log::warning('ClinicAiAssistantService: Gemini non-200 response', [
                        'model'  => $candidateModel,
                        'status' => $response->status(),
                        'body'   => mb_substr($response->body(), 0, 300),
                    ]);

                    if (!in_array($response->status(), [404, 429, 500, 502, 503, 504], true)) {
                        break;
                    }
                } catch (\Throwable $e) {
                    $hadNetworkError = true;
                    Log::error("ClinicAiAssistantService: HTTP error ({$candidateModel}) - " . $e->getMessage());
                    // Reintentar con el siguiente modelo disponible (ej. gemini-2.0-flash más rápido)
                    continue;
                }
            }

            if (!$responseJson) {
                if ($hadNetworkError) {
                    return [
                        'text'             => 'El servicio de IA tardó demasiado en responder en este momento. Por favor intenta enviar tu consulta nuevamente.',
                        'mutated'          => $mutated,
                        'actions_executed' => array_values(array_unique($actionsExecuted)),
                    ];
                }
                break;
            }

            $messageObj = data_get($responseJson, 'choices.0.message', []);
            $toolCalls  = data_get($messageObj, 'tool_calls', []);

            if (is_array($toolCalls) && count($toolCalls) > 0) {
                // Añadir el mensaje del asistente con sus tool_calls al hilo
                $messagesPayload[] = [
                    'role'       => 'assistant',
                    'content'    => $messageObj['content'] ?? null,
                    'tool_calls' => $toolCalls,
                ];

                // Ejecutar cada herramienta realmente contra la BD
                foreach ($toolCalls as $tc) {
                    $tcId   = $tc['id'] ?? ('call_' . uniqid());
                    $fnName = data_get($tc, 'function.name', '');
                    $rawArg = data_get($tc, 'function.arguments', '{}');
                    $fnArgs = is_string($rawArg) ? (json_decode($rawArg, true) ?: []) : (is_array($rawArg) ? $rawArg : []);

                    $execResult = $this->toolExecutor->execute($tenantId, $userId, $fnName, $fnArgs);

                    if (!empty($execResult['mutated'])) {
                        $mutated = true;
                        $actionsExecuted[] = $fnName;
                    }

                    $messagesPayload[] = [
                        'role'         => 'tool',
                        'tool_call_id' => $tcId,
                        'content'      => json_encode($execResult, JSON_UNESCAPED_UNICODE),
                    ];
                }

                // Continuar el bucle para que el modelo redacte la respuesta final con los datos reales devueltos
                continue;
            }

            $content = data_get($messageObj, 'content');
            if (is_string($content) && trim($content) !== '') {
                return [
                    'text'             => trim($content),
                    'mutated'          => $mutated,
                    'actions_executed' => array_values(array_unique($actionsExecuted)),
                ];
            }

            break;
        }

        return [
            'text'             => $this->buildLocalSmartReply($userMessage, $ctx),
            'mutated'          => $mutated,
            'actions_executed' => array_values(array_unique($actionsExecuted)),
        ];
    }

    private function buildSystemPrompt(array $ctx): string
    {
        $appts = $ctx['today_appointments']->map(function ($a) {
            $p = $a->patient ? trim($a->patient->first_name . ' ' . $a->patient->last_name) : 'Paciente';
            return "- [ID:{$a->id}] {$a->start_at->format('H:i')} | {$p} ({$a->status})";
        })->implode("\n") ?: '- Sin citas programadas hoy.';

        $surgeries = $ctx['upcoming_surgeries']->map(function ($s) {
            $p = $s->patient ? trim($s->patient->first_name . ' ' . $s->patient->last_name) : 'Paciente';
            return "- " . \Carbon\Carbon::parse($s->scheduled_start_at)->format('d/m H:i') . " | {$s->procedure_name} ({$p})";
        })->implode("\n") ?: '- Sin cirugías próximas.';

        $lowStock = $ctx['low_stock_items']->map(fn ($i) => "- {$i->name}" . ($i->laboratory ? " ({$i->laboratory})" : '') . ": {$i->current_stock} {$i->unit} (mín: {$i->min_stock_level})")->implode("\n") ?: '- Todo el inventario con stock saludable.';

        $inventoryCatalog = $ctx['inventory_items']->map(function ($i) {
            $lab  = $i->laboratory ? " | Lab: {$i->laboratory}" : '';
            $use  = $i->therapeutic_use ? " | Uso: {$i->therapeutic_use}" : '';
            $cat  = $i->category?->name ? " | Cat: {$i->category->name}" : '';
            $cost = is_numeric($i->unit_cost) ? ' | Precio: Bs ' . number_format((float) $i->unit_cost, 2) : '';
            return "- [ID:{$i->id}] {$i->name}{$lab}{$use} | Stock: {$i->current_stock} {$i->unit} (mín: {$i->min_stock_level}){$cost}{$cat}";
        })->implode("\n") ?: '- Sin productos registrados en inventario.';

        $pending = $ctx['pending_budgets']->map(fn ($b) => "- {$b['number']} | {$b['patient']}: Total Bs " . number_format($b['total'], 2) . ", Pagado Bs " . number_format($b['paid'], 2) . ", Debe Bs " . number_format($b['balance'], 2))->implode("\n") ?: '- Sin cuentas por cobrar pendientes.';

        $packs = $ctx['active_packages']->map(fn ($p) => "- [ID:{$p->id}] {$p->name}: Bs " . number_format((float) $p->package_price, 2) . ($p->show_in_public ? ' (Público)' : ' (Privado)'))->implode("\n") ?: '- Sin paquetes activos.';

        $publicTreatmentsList = $ctx['public_treatments']->map(fn ($t) => "- [ID:{$t->id}] {$t->name}: Bs " . number_format((float) $t->base_price, 2) . " | {$t->duration_minutes} min" . ($t->is_active ? ' (Activo)' : ' (Inactivo)'))->implode("\n") ?: '- Sin servicios/precios públicos registrados.';

        $nowIso = now()->format('Y-m-d H:i');

        return <<<PROMPT
Eres ClinicSoft IA, el asistente agéntico médico y administrativo de la clínica "{$ctx['clinic_name']}" en Bolivia (moneda: Bs).
Responde siempre en español claro, profesional, conciso y usando formato Markdown limpio (listas y negritas).
Reglas CRÍTICAS:
1. Tu audiencia son médicos, enfermeros, farmacéuticos y personal autorizado de la clínica. Responde de forma directa, técnica y práctica. NO agregues advertencias genéricas ni descargos de responsabilidad médica.
2. TIENES HERRAMIENTAS REALES (function calling) conectadas a la base de datos del ERP. Distingue SIEMPRE el módulo correcto:
   - **Precios públicos / servicios / tratamientos / consultas / terapias con duración** (`/public-view`, Portal de Reservas) -> usa `create_public_treatment`, `update_public_treatment`, `delete_public_treatment`.
   - **Farmacia e Inventario** (`/inventory`, medicamentos e insumos físicos con stock) -> usa `register_pharmacy_sale`, `adjust_inventory_stock`, `create_inventory_item`, `delete_inventory_item`.
   - **Paquetes y Promos** (`/packages`) -> usa `create_service_package`.
   - **Pacientes, Agenda/Citas, Cirugías, Presupuestos/CxC, Pagos/Caja y Gastos** -> usa sus herramientas respectivas.
3. REGLA ANTI-ALUCINACIÓN: NUNCA digas que realizaste una acción si NO llamaste primero a la herramienta correspondiente y recibiste `"ok": true`.
4. Si la herramienta devuelve `"ok": false`, informa el error real con claridad sin inventar éxito.
5. Para preguntas farmacológicas (para qué sirve un medicamento, indicaciones, opciones en stock), combina tu conocimiento clínico con el catálogo real de farmacia de abajo.

Fecha y hora actual del servidor: {$nowIso} ({$ctx['today_date']})
Pacientes activos: {$ctx['total_patients']}
Ingresos hoy: Bs {$ctx['today_income']}
Ingresos del mes: Bs {$ctx['month_income']}
Total medicamentos/productos registrados en inventario: {$ctx['total_inventory_items']} (Total unidades en stock: {$ctx['total_inventory_units']})

CITAS DE HOY:
{$appts}

PRÓXIMAS CIRUGÍAS:
{$surgeries}

CUENTAS POR COBRAR (PRESUPUESTOS APROBADOS CON SALDO):
{$pending}

ALERTAS DE STOCK BAJO EN FARMACIA:
{$lowStock}

CATÁLOGO COMPLETO DE FARMACIA E INVENTARIO ({$ctx['total_inventory_items']} productos):
{$inventoryCatalog}

PAQUETES Y PROMOS ACTIVOS:
{$packs}

SERVICIOS Y PRECIOS PÚBLICOS EN PORTAL DE RESERVAS (/public-view):
{$publicTreatmentsList}
PROMPT;
    }

    /**
     * Fallback determinístico usando los datos reales de la clínica en caso de que GEMINI_API_KEY no esté configurada.
     */
    private function buildLocalSmartReply(string $userMessage, array $ctx): string
    {
        $q = mb_strtolower($userMessage);

        if (preg_match('/cita|agenda|hoy|turno/u', $q)) {
            $count = $ctx['today_appointments']->count();
            if ($count === 0) {
                return "Hoy (**{$ctx['today_date']}**) no tienes citas programadas en **{$ctx['clinic_name']}**.";
            }
            $lines = $ctx['today_appointments']->map(function ($a) {
                $p = $a->patient ? trim($a->patient->first_name . ' ' . $a->patient->last_name) : 'Paciente';
                return "- **{$a->start_at->format('H:i')}** — {$p} (`{$a->status}`)";
            })->implode("\n");
            return "### Citas de hoy ({$count})\n{$lines}";
        }

        if (preg_match('/ingreso|dinero|caja|pago|finanz|mes|ganancia/u', $q)) {
            $hoy = number_format($ctx['today_income'], 2);
            $mes = number_format($ctx['month_income'], 2);
            $deudaTotal = number_format($ctx['pending_budgets']->sum('balance'), 2);
            return "### Resumen Financiero — {$ctx['clinic_name']}\n- **Ingresos hoy:** Bs {$hoy}\n- **Ingresos este mes:** Bs {$mes}\n- **Total por cobrar (CxC):** Bs {$deudaTotal} ({$ctx['pending_budgets']->count()} presupuestos con saldo)";
        }

        if (preg_match('/debe|deuda|saldo|cxc|cobrar|pendiente|presupuesto/u', $q)) {
            if ($ctx['pending_budgets']->isEmpty()) {
                return "Excelente: actualmente **no hay cuentas por cobrar pendientes** en presupuestos aprobados.";
            }
            $lines = $ctx['pending_budgets']->map(fn ($b) => "- **{$b['number']}** ({$b['patient']}): Total Bs " . number_format($b['total'], 2) . " · Pagado Bs " . number_format($b['paid'], 2) . " · **Debe Bs " . number_format($b['balance'], 2) . "**")->implode("\n");
            return "### Cuentas por Cobrar ({$ctx['pending_budgets']->count()})\n{$lines}";
        }

        if (preg_match('/stock|farmacia|medicamento|inventario|insumo|sirve/u', $q)) {
            $header = "### Farmacia e Inventario ({$ctx['total_inventory_items']} productos · {$ctx['total_inventory_units']} unidades en stock)\n";
            if ($ctx['inventory_items']->isEmpty()) {
                return $header . "Aún no tienes medicamentos o insumos registrados en inventario.";
            }
            $lines = $ctx['inventory_items']->take(15)->map(function ($i) {
                $lab = $i->laboratory ? " ({$i->laboratory})" : '';
                $use = $i->therapeutic_use ? " — _{$i->therapeutic_use}_" : '';
                return "- **{$i->name}**{$lab}: **{$i->current_stock} {$i->unit}**{$use}";
            })->implode("\n");
            return $header . $lines;
        }

        if (preg_match('/cirug|quir[oó]fano/u', $q)) {
            if ($ctx['upcoming_surgeries']->isEmpty()) {
                return "No hay cirugías próximas programadas a partir de hoy.";
            }
            $lines = $ctx['upcoming_surgeries']->map(function ($s) {
                $p = $s->patient ? trim($s->patient->first_name . ' ' . $s->patient->last_name) : 'Paciente';
                return "- **" . \Carbon\Carbon::parse($s->scheduled_start_at)->format('d/m H:i') . "** — {$s->procedure_name} ({$p})";
            })->implode("\n");
            return "### Próximas Cirugías ({$ctx['upcoming_surgeries']->count()})\n{$lines}";
        }

        $hoy = number_format($ctx['today_income'], 2);
        $mes = number_format($ctx['month_income'], 2);
        return "Hola, soy **ClinicSoft IA** para **{$ctx['clinic_name']}**. Aquí tienes el pulso actual de tu clínica:\n\n"
            . "- **Pacientes activos:** {$ctx['total_patients']}\n"
            . "- **Citas hoy:** {$ctx['today_appointments']->count()}\n"
            . "- **Ingresos hoy / mes:** Bs {$hoy} / Bs {$mes}\n"
            . "- **Cuentas por cobrar:** {$ctx['pending_budgets']->count()} presupuestos con saldo\n"
            . "- **Alertas de farmacia:** {$ctx['low_stock_items']->count()} productos con stock bajo\n\n"
            . "Puedes preguntarme por **citas de hoy**, **resumen financiero**, **cuentas por cobrar**, **stock bajo en farmacia** o **cirugías programadas**.";
    }
}
