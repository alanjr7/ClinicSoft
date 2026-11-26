<?php

namespace App\Http\Controllers\Erp;

use App\Http\Controllers\Controller;
use App\Models\AiConversation;
use App\Models\Tenant;
use App\Services\Ai\ClinicAiAssistantService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class AiAgentController extends Controller
{
    public function __construct(
        protected ClinicAiAssistantService $assistant
    ) {}

    private function isAiEnabledForTenant(?string $tenantId): bool
    {
        if (!$tenantId) return false;
        $tenant = Tenant::find($tenantId);
        if (!$tenant) return false;
        return $tenant->isModuleEnabled('ai_chat') && (bool) ($tenant->ai_enabled ?? true);
    }

    public function index(Request $request)
    {
        $tenantId = $request->attributes->get('tenant_id');
        if (!$this->isAiEnabledForTenant($tenantId)) {
            return redirect()->route('dashboard')->with('error', 'El módulo de Chat IA está desactivado para esta clínica.');
        }

        return Inertia::render('AiChat', [
            'aiEnabled' => true,
        ]);
    }

    public function message(Request $request)
    {
        $tenantId = $request->attributes->get('tenant_id');
        if (!$this->isAiEnabledForTenant($tenantId)) {
            return response()->json([
                'success' => false,
                'message' => 'El módulo de Chat IA está desactivado para esta clínica.',
            ], 403);
        }

        $tenant = Tenant::find($tenantId);
        if ($tenant && !$tenant->hasAiCredits()) {
            return response()->json([
                'success' => true,
                'data'    => [
                    'conversation_id' => $request->input('conversation_id'),
                    'text'            => 'Tu clínica no cuenta con saldo de créditos de IA disponible. Por favor, solicita al SuperAdmin una recarga de créditos para continuar usando el Asistente IA.',
                ],
            ]);
        }

        $validated = $request->validate([
            'message'         => 'required|string|max:1500',
            'conversation_id' => 'nullable|uuid',
        ]);

        try {
            $result = $this->assistant->handleUserMessage(
                tenantId: $tenantId,
                userId: Auth::id(),
                userMessage: $validated['message'],
                conversationId: $validated['conversation_id'] ?? null
            );

            if ($tenant) {
                $tenant->deductAiCredit(
                    Tenant::AI_COST_PER_MESSAGE,
                    'usage_chat',
                    'Consulta en Chat IA'
                );
            }

            return response()->json([
                'success' => true,
                'data'    => $result,
            ]);
        } catch (\Throwable $e) {
            Log::error('Error en AiAgentController@message: ' . $e->getMessage());
            return response()->json([
                'success' => true,
                'data'    => [
                    'conversation_id' => $validated['conversation_id'] ?? null,
                    'text'            => 'Disculpa, ocurrió un inconveniente al procesar tu consulta. Intenta nuevamente en unos segundos.',
                ],
            ]);
        }
    }

    public function history(Request $request)
    {
        $tenantId = $request->attributes->get('tenant_id');
        if (!$this->isAiEnabledForTenant($tenantId)) {
            return response()->json(['success' => true, 'data' => ['conversation_id' => null, 'messages' => []]]);
        }

        $conversation = AiConversation::where('tenant_id', $tenantId)
            ->where('user_id', Auth::id())
            ->where('is_active', true)
            ->latest()
            ->first();

        if (!$conversation) {
            return response()->json([
                'success' => true,
                'data'    => ['conversation_id' => null, 'messages' => []],
            ]);
        }

        $messages = $conversation->messages()
            ->take(40)
            ->get(['id', 'role', 'content', 'created_at']);

        return response()->json([
            'success' => true,
            'data'    => [
                'conversation_id' => $conversation->id,
                'messages'        => $messages,
            ],
        ]);
    }

    public function reset(Request $request)
    {
        $tenantId = $request->attributes->get('tenant_id');
        AiConversation::where('tenant_id', $tenantId)
            ->where('user_id', Auth::id())
            ->where('is_active', true)
            ->update(['is_active' => false]);

        return response()->json(['success' => true]);
    }
}
