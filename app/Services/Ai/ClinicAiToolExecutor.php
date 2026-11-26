<?php

namespace App\Services\Ai;

use App\Models\Appointment;
use App\Models\Budget;
use App\Models\BudgetItem;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\InventoryCategory;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\ServicePackage;
use App\Models\ServicePackageItem;
use App\Models\Surgery;
use App\Models\TenantUser;
use App\Models\Treatment;
use App\Services\AccountingEntryService;
use App\Services\SequenceGeneratorService;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class ClinicAiToolExecutor
{
    /**
     * Definición OpenAI/Gemini-compatible de herramientas reales del ERP.
     */
    public function getToolDefinitions(): array
    {
        return [
            $this->tool('register_pharmacy_sale', 'Registra una venta real al mostrador (POS) en Farmacia/Inventario: descuenta stock, crea movimiento de salida, registra el pago en caja y genera el asiento contable.', [
                'items' => [
                    'type'        => 'array',
                    'description' => 'Lista de productos a vender',
                    'items'       => [
                        'type'       => 'object',
                        'properties' => [
                            'item_id'    => ['type' => 'string', 'description' => 'UUID exacto del producto en inventario (preferido si está en el catálogo)'],
                            'item_name'  => ['type' => 'string', 'description' => 'Nombre del producto si no se tiene el UUID'],
                            'laboratory' => ['type' => 'string', 'description' => 'Laboratorio para desambiguar si hay productos con el mismo nombre'],
                            'quantity'   => ['type' => 'integer', 'description' => 'Cantidad a vender (entero >= 1)'],
                            'unit_price' => ['type' => 'number', 'description' => 'Precio unitario opcional en Bs (por defecto usa unit_cost del producto)'],
                        ],
                        'required' => ['quantity'],
                    ],
                ],
                'customer_name'   => ['type' => 'string', 'description' => 'Nombre del cliente o paciente (por defecto Cliente Mostrador)'],
                'payment_method'  => ['type' => 'string', 'enum' => ['cash', 'card', 'transfer', 'check', 'other'], 'description' => 'Método de pago (por defecto cash)'],
                'discount_amount' => ['type' => 'number', 'description' => 'Descuento en Bs (por defecto 0)'],
                'notes'           => ['type' => 'string', 'description' => 'Observaciones de la venta'],
            ], ['items']),

            $this->tool('adjust_inventory_stock', 'Registra una entrada (reposición/compra), salida o ajuste de stock de un medicamento o insumo en Farmacia.', [
                'item_id'       => ['type' => 'string', 'description' => 'UUID del producto en inventario'],
                'item_name'     => ['type' => 'string', 'description' => 'Nombre del producto si no se provee item_id'],
                'movement_type' => ['type' => 'string', 'enum' => ['in', 'out', 'adjustment'], 'description' => 'in = sumar stock, out = restar stock, adjustment = fijar stock exacto'],
                'quantity'      => ['type' => 'integer', 'description' => 'Cantidad (entero >= 0)'],
                'reason'        => ['type' => 'string', 'description' => 'Motivo del movimiento (ej. Reposición, Uso interno, Conteo físico)'],
            ], ['movement_type', 'quantity']),

            $this->tool('create_inventory_item', 'Crea un nuevo MEDICAMENTO o INSUMO FÍSICO en el módulo de Farmacia e Inventario (/inventory). NO usar para servicios, consultas ni precios públicos del Portal de Reservas.', [
                'name'            => ['type' => 'string', 'description' => 'Nombre comercial o genérico con presentación (ej. Ibuprofeno 400mg)'],
                'laboratory'      => ['type' => 'string', 'description' => 'Laboratorio fabricante (ej. Genérico, Inti, Cofar, SAE)'],
                'therapeutic_use' => ['type' => 'string', 'description' => 'Uso terapéutico principal'],
                'unit'            => ['type' => 'string', 'description' => 'Unidad de medida (ej. tabletas, cajas, frascos, unidades)'],
                'current_stock'   => ['type' => 'integer', 'description' => 'Stock inicial'],
                'min_stock_level' => ['type' => 'integer', 'description' => 'Stock mínimo para alerta'],
                'unit_cost'       => ['type' => 'number', 'description' => 'Precio / costo unitario en Bs'],
            ], ['name', 'current_stock', 'unit_cost']),

            $this->tool('delete_inventory_item', 'Elimina (desactiva) un producto o medicamento del módulo de Farmacia e Inventario (/inventory).', [
                'item_id'   => ['type' => 'string', 'description' => 'UUID exacto del producto en inventario'],
                'item_name' => ['type' => 'string', 'description' => 'Nombre del producto si no se provee item_id'],
            ], []),

            $this->tool('create_public_treatment', 'Crea un nuevo servicio, tratamiento o PRECIO PÚBLICO en el Portal de Reservas (/public-view) con su nombre, duración en minutos y precio en Bs.', [
                'name'             => ['type' => 'string', 'description' => 'Nombre del servicio o tratamiento (ej. Masajes, Consulta General, Ecografía)'],
                'base_price'       => ['type' => 'number', 'description' => 'Precio público en Bs'],
                'duration_minutes' => ['type' => 'integer', 'description' => 'Duración en minutos (por defecto 30)'],
                'description'      => ['type' => 'string', 'description' => 'Descripción opcional del servicio'],
                'is_active'        => ['type' => 'boolean', 'description' => 'true para publicarlo activo en el portal (por defecto true)'],
            ], ['name', 'base_price']),

            $this->tool('update_public_treatment', 'Actualiza el nombre, precio público, duración o estado de un servicio/tratamiento existente en el Portal de Reservas (/public-view).', [
                'treatment_id'     => ['type' => 'string', 'description' => 'UUID del tratamiento'],
                'treatment_name'   => ['type' => 'string', 'description' => 'Nombre actual del tratamiento si no se provee UUID'],
                'name'             => ['type' => 'string', 'description' => 'Nuevo nombre (opcional)'],
                'base_price'       => ['type' => 'number', 'description' => 'Nuevo precio público en Bs (opcional)'],
                'duration_minutes' => ['type' => 'integer', 'description' => 'Nueva duración en minutos (opcional)'],
                'is_active'        => ['type' => 'boolean', 'description' => 'true = activo, false = oculto/inactivo (opcional)'],
            ], []),

            $this->tool('delete_public_treatment', 'Elimina un servicio/tratamiento del Portal de Reservas (/public-view).', [
                'treatment_id'   => ['type' => 'string', 'description' => 'UUID del tratamiento'],
                'treatment_name' => ['type' => 'string', 'description' => 'Nombre del tratamiento si no se provee UUID'],
            ], []),

            $this->tool('create_service_package', 'Crea un Paquete o Promoción en el módulo Paquetes y Promos (/packages).', [
                'name'           => ['type' => 'string', 'description' => 'Nombre del paquete o promoción'],
                'description'    => ['type' => 'string', 'description' => 'Descripción del paquete'],
                'package_price'  => ['type' => 'number', 'description' => 'Precio promocional final en Bs'],
                'show_in_public' => ['type' => 'boolean', 'description' => 'Mostrar en el portal público de reservas (por defecto true)'],
                'items'          => [
                    'type'        => 'array',
                    'description' => 'Servicios incluidos en el paquete',
                    'items'       => [
                        'type'       => 'object',
                        'properties' => [
                            'item_name'  => ['type' => 'string', 'description' => 'Nombre del servicio incluido'],
                            'quantity'   => ['type' => 'integer', 'description' => 'Cantidad (por defecto 1)'],
                            'unit_price' => ['type' => 'number', 'description' => 'Precio regular unitario en Bs'],
                        ],
                        'required' => ['item_name', 'unit_price'],
                    ],
                ],
            ], ['name', 'package_price', 'items']),

            $this->tool('search_patients', 'Busca pacientes registrados en la clínica por nombre, apellido, CI o teléfono.', [
                'query' => ['type' => 'string', 'description' => 'Texto de búsqueda (nombre, apellido, CI o teléfono)'],
            ], ['query']),

            $this->tool('create_patient', 'Registra un nuevo paciente en la clínica.', [
                'first_name'  => ['type' => 'string', 'description' => 'Nombre(s) del paciente'],
                'last_name'   => ['type' => 'string', 'description' => 'Apellido(s) del paciente'],
                'national_id' => ['type' => 'string', 'description' => 'Cédula de identidad (CI)'],
                'phone'       => ['type' => 'string', 'description' => 'Teléfono / celular'],
                'email'       => ['type' => 'string', 'description' => 'Correo electrónico'],
                'gender'      => ['type' => 'string', 'enum' => ['male', 'female', 'other'], 'description' => 'Género'],
            ], ['first_name']),

            $this->tool('schedule_appointment', 'Agenda una cita médica real en el calendario de la clínica.', [
                'patient_id'       => ['type' => 'string', 'description' => 'UUID del paciente si ya existe'],
                'patient_name'     => ['type' => 'string', 'description' => 'Nombre completo del paciente (si no existe, se crea automáticamente)'],
                'patient_phone'    => ['type' => 'string', 'description' => 'Teléfono del paciente si es nuevo'],
                'start_at'         => ['type' => 'string', 'description' => 'Fecha y hora de inicio en formato YYYY-MM-DD HH:MM'],
                'duration_minutes' => ['type' => 'integer', 'description' => 'Duración en minutos (por defecto 30)'],
                'notes'            => ['type' => 'string', 'description' => 'Motivo de consulta o notas'],
            ], ['start_at']),

            $this->tool('update_appointment_status', 'Actualiza el estado o reprograma una cita existente.', [
                'appointment_id' => ['type' => 'string', 'description' => 'UUID de la cita'],
                'status'         => ['type' => 'string', 'enum' => ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'], 'description' => 'Nuevo estado de la cita'],
                'start_at'       => ['type' => 'string', 'description' => 'Nueva fecha y hora (YYYY-MM-DD HH:MM) si se reprograma'],
                'notes'          => ['type' => 'string', 'description' => 'Notas adicionales'],
            ], ['appointment_id']),

            $this->tool('schedule_surgery', 'Programa una cirugía en el módulo de Cirugías y Quirófano.', [
                'patient_id'         => ['type' => 'string', 'description' => 'UUID del paciente si ya existe'],
                'patient_name'       => ['type' => 'string', 'description' => 'Nombre del paciente'],
                'procedure_name'     => ['type' => 'string', 'description' => 'Nombre del procedimiento quirúrgico'],
                'surgeon_name'       => ['type' => 'string', 'description' => 'Nombre del cirujano'],
                'operating_room'     => ['type' => 'string', 'description' => 'Quirófano (ej. Quirófano 1)'],
                'scheduled_start_at' => ['type' => 'string', 'description' => 'Fecha y hora programada (YYYY-MM-DD HH:MM)'],
                'anesthesia_type'    => ['type' => 'string', 'description' => 'Tipo de anestesia (local, general, regional, sedación)'],
                'estimated_cost'     => ['type' => 'number', 'description' => 'Costo estimado en Bs'],
            ], ['procedure_name', 'scheduled_start_at']),

            $this->tool('create_budget', 'Crea una cotización / presupuesto (y cuenta por cobrar si se aprueba) para un paciente.', [
                'patient_id'      => ['type' => 'string', 'description' => 'UUID del paciente si ya existe'],
                'patient_name'    => ['type' => 'string', 'description' => 'Nombre completo del paciente'],
                'items'           => [
                    'type'        => 'array',
                    'description' => 'Procedimientos o ítems del presupuesto',
                    'items'       => [
                        'type'       => 'object',
                        'properties' => [
                            'description' => ['type' => 'string', 'description' => 'Descripción del procedimiento o paquete'],
                            'quantity'    => ['type' => 'integer', 'description' => 'Cantidad (por defecto 1)'],
                            'unit_price'  => ['type' => 'number', 'description' => 'Precio unitario en Bs'],
                        ],
                        'required' => ['description', 'unit_price'],
                    ],
                ],
                'discount_amount' => ['type' => 'number', 'description' => 'Descuento total en Bs (por defecto 0)'],
                'approve_now'     => ['type' => 'boolean', 'description' => 'true para aprobar inmediatamente como cuenta por cobrar'],
                'notes'           => ['type' => 'string', 'description' => 'Notas del presupuesto'],
            ], ['items']),

            $this->tool('update_budget_status', 'Cambia el estado de un presupuesto (por número como PRES-00001 o UUID).', [
                'budget_identifier' => ['type' => 'string', 'description' => 'Número de presupuesto (ej. PRES-00004) o UUID'],
                'status'            => ['type' => 'string', 'enum' => ['draft', 'sent', 'approved', 'rejected'], 'description' => 'Nuevo estado'],
            ], ['budget_identifier', 'status']),

            $this->tool('register_payment', 'Registra un pago o abono a cuenta real en Pagos y Caja (y su asiento contable).', [
                'patient_id'        => ['type' => 'string', 'description' => 'UUID del paciente'],
                'patient_name'      => ['type' => 'string', 'description' => 'Nombre del paciente'],
                'budget_identifier' => ['type' => 'string', 'description' => 'Número de presupuesto aprobado (ej. PRES-00004) o UUID si es un abono a cuenta'],
                'description'       => ['type' => 'string', 'description' => 'Concepto o motivo del cobro'],
                'amount'            => ['type' => 'number', 'description' => 'Monto cobrado en Bs'],
                'payment_method'    => ['type' => 'string', 'enum' => ['cash', 'card', 'transfer', 'check', 'other'], 'description' => 'Método de pago (por defecto cash)'],
                'notes'             => ['type' => 'string', 'description' => 'Observaciones del pago'],
            ], ['description', 'amount']),

            $this->tool('register_expense', 'Registra un gasto operativo de la clínica en Contabilidad.', [
                'description'    => ['type' => 'string', 'description' => 'Descripción del gasto'],
                'amount'         => ['type' => 'number', 'description' => 'Monto del gasto en Bs'],
                'category_name'  => ['type' => 'string', 'description' => 'Nombre de categoría (ej. Insumos, Servicios Básicos, Alquiler, General)'],
                'payment_method' => ['type' => 'string', 'enum' => ['cash', 'transfer', 'qr', 'check', 'card', 'other'], 'description' => 'Método de pago (por defecto cash)'],
                'expense_date'   => ['type' => 'string', 'description' => 'Fecha YYYY-MM-DD (por defecto hoy)'],
            ], ['description', 'amount']),
        ];
    }

    /**
     * Ejecuta una herramienta real contra la base de datos (100% aislada por tenant_id).
     * Retorna ['ok' => bool, 'mutated' => bool, 'data' => ..., 'error' => ...]
     */
    public function execute(string $tenantId, string $userId, string $toolName, array $args): array
    {
        try {
            return match ($toolName) {
                'register_pharmacy_sale'    => $this->registerPharmacySale($tenantId, $userId, $args),
                'adjust_inventory_stock'    => $this->adjustInventoryStock($tenantId, $userId, $args),
                'create_inventory_item'     => $this->createInventoryItem($tenantId, $args),
                'delete_inventory_item'     => $this->deleteInventoryItem($tenantId, $args),
                'create_public_treatment'   => $this->createPublicTreatment($tenantId, $args),
                'update_public_treatment'   => $this->updatePublicTreatment($tenantId, $args),
                'delete_public_treatment'   => $this->deletePublicTreatment($tenantId, $args),
                'create_service_package'    => $this->createServicePackage($tenantId, $args),
                'search_patients'           => $this->searchPatients($tenantId, $args),
                'create_patient'            => $this->createPatient($tenantId, $userId, $args),
                'schedule_appointment'      => $this->scheduleAppointment($tenantId, $userId, $args),
                'update_appointment_status' => $this->updateAppointmentStatus($tenantId, $args),
                'schedule_surgery'          => $this->scheduleSurgery($tenantId, $userId, $args),
                'create_budget'             => $this->createBudget($tenantId, $userId, $args),
                'update_budget_status'      => $this->updateBudgetStatus($tenantId, $args),
                'register_payment'          => $this->registerPayment($tenantId, $userId, $args),
                'register_expense'          => $this->registerExpense($tenantId, $userId, $args),
                default                     => ['ok' => false, 'mutated' => false, 'error' => "Herramienta desconocida: {$toolName}"],
            };
        } catch (\Throwable $e) {
            return [
                'ok'      => false,
                'mutated' => false,
                'error'   => $e->getMessage(),
            ];
        }
    }

    private function tool(string $name, string $description, array $properties, array $required = []): array
    {
        return [
            'type'     => 'function',
            'function' => [
                'name'        => $name,
                'description' => $description,
                'parameters'  => [
                    'type'       => 'object',
                    'properties' => $properties,
                    'required'   => $required,
                ],
            ],
        ];
    }

    private function resolveInventoryItem(string $tenantId, ?string $itemId, ?string $itemName, ?string $lab = null): ?InventoryItem
    {
        if ($itemId) {
            $byId = InventoryItem::where('tenant_id', $tenantId)
                ->where('is_active', true)
                ->where('id', $itemId)
                ->first();
            if ($byId) return $byId;
        }

        if ($itemName) {
            $query = InventoryItem::where('tenant_id', $tenantId)
                ->where('is_active', true)
                ->where('name', 'like', '%' . trim($itemName) . '%');

            if ($lab) {
                $withLab = (clone $query)->where('laboratory', 'like', '%' . trim($lab) . '%')->first();
                if ($withLab) return $withLab;
            }

            // Priorizar el que tenga mayor stock disponible
            return $query->orderByDesc('current_stock')->first();
        }

        return null;
    }

    private function resolveOrCreatePatient(string $tenantId, string $userId, ?string $patientId, ?string $patientName, ?string $phone = null): ?Patient
    {
        if ($patientId) {
            $p = Patient::where('tenant_id', $tenantId)->where('id', $patientId)->first();
            if ($p) return $p;
        }

        if (!$patientName || trim($patientName) === '') {
            return null;
        }

        $clean = trim($patientName);
        $existing = Patient::where('tenant_id', $tenantId)
            ->where(function ($q) use ($clean) {
                $q->whereRaw("CONCAT(first_name, ' ', COALESCE(last_name, '')) LIKE ?", ["%{$clean}%"])
                  ->orWhere('first_name', 'like', "%{$clean}%")
                  ->orWhere('last_name', 'like', "%{$clean}%");
            })
            ->first();

        if ($existing) {
            return $existing;
        }

        $parts = preg_split('/\s+/', $clean, 2);
        return Patient::create([
            'tenant_id'  => $tenantId,
            'created_by' => $userId,
            'first_name' => $parts[0],
            'last_name'  => $parts[1] ?? '',
            'phone'      => $phone,
            'is_active'  => true,
        ]);
    }

    private function registerPharmacySale(string $tenantId, string $userId, array $args): array
    {
        $itemsInput = $args['items'] ?? [];
        if (empty($itemsInput) || !is_array($itemsInput)) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Debe especificar al menos un producto para la venta.'];
        }

        $customerName  = trim((string) ($args['customer_name'] ?? 'Cliente Mostrador')) ?: 'Cliente Mostrador';
        $paymentMethod = in_array($args['payment_method'] ?? 'cash', ['cash', 'card', 'transfer', 'check', 'other'], true)
            ? $args['payment_method']
            : 'cash';
        $discount = max(0, (float) ($args['discount_amount'] ?? 0));
        $notes    = trim((string) ($args['notes'] ?? ''));

        $result = DB::transaction(function () use ($tenantId, $userId, $itemsInput, $customerName, $paymentMethod, $discount, $notes) {
            $ticketNumber = 'POS-' . date('Ymd') . '-' . strtoupper(substr(uniqid(), -4));
            $totalSubtotal = 0.0;
            $processed = [];

            foreach ($itemsInput as $reqItem) {
                $qty = max(1, (int) ($reqItem['quantity'] ?? 1));
                $item = $this->resolveInventoryItem(
                    $tenantId,
                    $reqItem['item_id'] ?? null,
                    $reqItem['item_name'] ?? null,
                    $reqItem['laboratory'] ?? null
                );

                if (!$item) {
                    throw new \RuntimeException('No se encontró el producto "' . ($reqItem['item_name'] ?? $reqItem['item_id'] ?? 'desconocido') . '" en el inventario.');
                }

                // Re-lock row for atomic update
                $item = InventoryItem::where('id', $item->id)->where('tenant_id', $tenantId)->lockForUpdate()->firstOrFail();

                $stockBefore = (int) $item->current_stock;
                if ($stockBefore < $qty) {
                    throw new \RuntimeException("Stock insuficiente para {$item->name}" . ($item->laboratory ? " ({$item->laboratory})" : '') . ": disponible {$stockBefore} {$item->unit}, solicitado {$qty}.");
                }

                $unitPrice = isset($reqItem['unit_price']) && is_numeric($reqItem['unit_price'])
                    ? (float) $reqItem['unit_price']
                    : (float) ($item->unit_cost ?? 0);

                $lineTotal = round($qty * $unitPrice, 2);
                $totalSubtotal += $lineTotal;
                $stockAfter = max(0, $stockBefore - $qty);

                InventoryMovement::create([
                    'tenant_id'     => $tenantId,
                    'user_id'       => $userId,
                    'item_id'       => $item->id,
                    'movement_type' => 'out',
                    'quantity'      => $qty,
                    'stock_after'   => $stockAfter,
                    'reason'        => 'Venta POS IA (' . $ticketNumber . ')',
                    'reference'     => $ticketNumber,
                    'notes'         => 'Venta en mostrador / Farmacia (Asistente IA) a ' . $customerName,
                ]);

                $item->update(['current_stock' => $stockAfter]);

                $processed[] = [
                    'item_id'      => $item->id,
                    'name'         => $item->name,
                    'laboratory'   => $item->laboratory,
                    'unit'         => $item->unit,
                    'quantity'     => $qty,
                    'unit_price'   => $unitPrice,
                    'total'        => $lineTotal,
                    'stock_before' => $stockBefore,
                    'stock_after'  => $stockAfter,
                    'min_stock'    => (int) $item->min_stock_level,
                ];
            }

            $grandTotal = max(0, round($totalSubtotal - $discount, 2));

            $payment = Payment::create([
                'tenant_id'        => $tenantId,
                'patient_id'       => null,
                'customer_name'    => $customerName,
                'received_by'      => $userId,
                'amount'           => $grandTotal,
                'payment_method'   => $paymentMethod,
                'reference_number' => $ticketNumber,
                'notes'            => 'Venta Farmacia/POS Ticket #' . $ticketNumber . ($notes ? ' - ' . $notes : ''),
                'payment_date'     => now(),
            ]);

            foreach ($processed as $pItem) {
                $payment->items()->create([
                    'tenant_id'   => $tenantId,
                    'description' => $pItem['name'] . ' (x' . $pItem['quantity'] . ' ' . $pItem['unit'] . ')',
                    'amount'      => $pItem['total'],
                ]);
            }

            AccountingEntryService::recordPaymentEntry(
                tenantId: $tenantId,
                payment: $payment,
                description: 'Ingreso por Venta Farmacia / POS #' . $ticketNumber . ' - ' . $customerName,
                accountAssetId: null,
                incomeAccountCode: '4400'
            );

            return [
                'ticket_number'  => $ticketNumber,
                'payment_id'     => $payment->id,
                'customer_name'  => $customerName,
                'payment_method' => $paymentMethod,
                'subtotal'       => $totalSubtotal,
                'discount'       => $discount,
                'total'          => $grandTotal,
                'items'          => $processed,
            ];
        });

        return ['ok' => true, 'mutated' => true, 'data' => $result];
    }

    private function adjustInventoryStock(string $tenantId, string $userId, array $args): array
    {
        $type = $args['movement_type'] ?? 'in';
        if (!in_array($type, ['in', 'out', 'adjustment'], true)) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Tipo de movimiento inválido.'];
        }
        $qty = max(0, (int) ($args['quantity'] ?? 0));
        $reason = trim((string) ($args['reason'] ?? 'Ajuste por Asistente IA'));

        $item = $this->resolveInventoryItem($tenantId, $args['item_id'] ?? null, $args['item_name'] ?? null);
        if (!$item) {
            return ['ok' => false, 'mutated' => false, 'error' => 'No se encontró el producto en el inventario.'];
        }

        $data = DB::transaction(function () use ($tenantId, $userId, $item, $type, $qty, $reason) {
            $locked = InventoryItem::where('id', $item->id)->where('tenant_id', $tenantId)->lockForUpdate()->firstOrFail();
            $before = (int) $locked->current_stock;
            $after = match ($type) {
                'in'         => $before + $qty,
                'out'        => max(0, $before - $qty),
                'adjustment' => $qty,
            };

            InventoryMovement::create([
                'tenant_id'     => $tenantId,
                'user_id'       => $userId,
                'item_id'       => $locked->id,
                'movement_type' => $type,
                'quantity'      => $qty,
                'stock_after'   => $after,
                'reason'        => $reason,
                'notes'         => 'Registrado desde Asistente Clínico IA',
            ]);

            $locked->update(['current_stock' => $after]);

            return [
                'name'         => $locked->name,
                'laboratory'   => $locked->laboratory,
                'unit'         => $locked->unit,
                'stock_before' => $before,
                'stock_after'  => $after,
                'type'         => $type,
            ];
        });

        return ['ok' => true, 'mutated' => true, 'data' => $data];
    }

    private function createInventoryItem(string $tenantId, array $args): array
    {
        $name = trim((string) ($args['name'] ?? ''));
        if ($name === '') {
            return ['ok' => false, 'mutated' => false, 'error' => 'El nombre del producto es obligatorio.'];
        }

        $category = InventoryCategory::where('tenant_id', $tenantId)->first();
        if (!$category) {
            $category = InventoryCategory::create([
                'tenant_id'   => $tenantId,
                'name'        => 'Farmacia',
                'description' => 'Medicamentos y farmacia',
            ]);
        }

        $item = InventoryItem::create([
            'tenant_id'       => $tenantId,
            'category_id'     => $category->id,
            'name'            => $name,
            'laboratory'      => $args['laboratory'] ?? 'Genérico',
            'therapeutic_use' => $args['therapeutic_use'] ?? null,
            'unit'            => $args['unit'] ?? 'unidades',
            'current_stock'   => max(0, (int) ($args['current_stock'] ?? 0)),
            'min_stock_level' => max(1, (int) ($args['min_stock_level'] ?? 5)),
            'unit_cost'       => max(0, (float) ($args['unit_cost'] ?? 0)),
            'is_active'       => true,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'id'            => $item->id,
                'name'          => $item->name,
                'laboratory'    => $item->laboratory,
                'current_stock' => $item->current_stock,
                'unit'          => $item->unit,
                'unit_cost'     => (float) $item->unit_cost,
            ],
        ];
    }

    private function deleteInventoryItem(string $tenantId, array $args): array
    {
        $item = $this->resolveInventoryItem($tenantId, $args['item_id'] ?? null, $args['item_name'] ?? null);
        if (!$item) {
            return ['ok' => false, 'mutated' => false, 'error' => 'No se encontró el producto en el inventario.'];
        }

        $item->update(['is_active' => false]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'id'   => $item->id,
                'name' => $item->name,
            ],
        ];
    }

    private function createPublicTreatment(string $tenantId, array $args): array
    {
        $name = trim((string) ($args['name'] ?? ''));
        if ($name === '') {
            return ['ok' => false, 'mutated' => false, 'error' => 'El nombre del servicio/tratamiento es obligatorio.'];
        }

        $treatment = Treatment::create([
            'tenant_id'        => $tenantId,
            'name'             => $name,
            'description'      => $args['description'] ?? null,
            'base_price'       => max(0, (float) ($args['base_price'] ?? 0)),
            'duration_minutes' => max(1, (int) ($args['duration_minutes'] ?? 30)),
            'is_active'        => isset($args['is_active']) ? (bool) $args['is_active'] : true,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'id'               => $treatment->id,
                'name'             => $treatment->name,
                'base_price'       => (float) $treatment->base_price,
                'duration_minutes' => (int) $treatment->duration_minutes,
                'is_active'        => (bool) $treatment->is_active,
                'module'           => '/public-view (Portal de Reservas)',
            ],
        ];
    }

    private function updatePublicTreatment(string $tenantId, array $args): array
    {
        $treatment = null;
        if (!empty($args['treatment_id'])) {
            $treatment = Treatment::where('tenant_id', $tenantId)->where('id', $args['treatment_id'])->first();
        }
        if (!$treatment && !empty($args['treatment_name'])) {
            $treatment = Treatment::where('tenant_id', $tenantId)
                ->where('name', 'like', '%' . trim((string) $args['treatment_name']) . '%')
                ->first();
        }
        if (!$treatment) {
            return ['ok' => false, 'mutated' => false, 'error' => 'No se encontró el tratamiento/servicio en el Portal de Reservas.'];
        }

        $update = [];
        if (isset($args['name']) && trim((string) $args['name']) !== '') $update['name'] = trim((string) $args['name']);
        if (isset($args['base_price'])) $update['base_price'] = max(0, (float) $args['base_price']);
        if (isset($args['duration_minutes'])) $update['duration_minutes'] = max(1, (int) $args['duration_minutes']);
        if (isset($args['is_active'])) $update['is_active'] = (bool) $args['is_active'];

        $treatment->update($update);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'id'               => $treatment->id,
                'name'             => $treatment->name,
                'base_price'       => (float) $treatment->base_price,
                'duration_minutes' => (int) $treatment->duration_minutes,
                'is_active'        => (bool) $treatment->is_active,
            ],
        ];
    }

    private function deletePublicTreatment(string $tenantId, array $args): array
    {
        $treatment = null;
        if (!empty($args['treatment_id'])) {
            $treatment = Treatment::where('tenant_id', $tenantId)->where('id', $args['treatment_id'])->first();
        }
        if (!$treatment && !empty($args['treatment_name'])) {
            $treatment = Treatment::where('tenant_id', $tenantId)
                ->where('name', 'like', '%' . trim((string) $args['treatment_name']) . '%')
                ->first();
        }
        if (!$treatment) {
            return ['ok' => false, 'mutated' => false, 'error' => 'No se encontró el tratamiento en el Portal de Reservas.'];
        }

        $name = $treatment->name;
        $treatment->delete();

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => ['deleted_name' => $name],
        ];
    }

    private function createServicePackage(string $tenantId, array $args): array
    {
        $name = trim((string) ($args['name'] ?? ''));
        $items = $args['items'] ?? [];
        if ($name === '' || empty($items)) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Nombre e ítems del paquete son obligatorios.'];
        }

        $packagePrice = max(0, (float) ($args['package_price'] ?? 0));
        $showInPublic = isset($args['show_in_public']) ? (bool) $args['show_in_public'] : true;

        $pkg = DB::transaction(function () use ($tenantId, $name, $items, $packagePrice, $showInPublic, $args) {
            $regularPrice = 0.0;
            foreach ($items as $it) {
                $qty = max(1, (int) ($it['quantity'] ?? 1));
                $unit = max(0, (float) ($it['unit_price'] ?? 0));
                $regularPrice += round($qty * $unit, 2);
            }

            $p = ServicePackage::create([
                'tenant_id'      => $tenantId,
                'name'           => $name,
                'description'    => $args['description'] ?? null,
                'regular_price'  => $regularPrice,
                'package_price'  => $packagePrice,
                'show_in_public' => $showInPublic,
                'is_active'      => true,
            ]);

            foreach ($items as $it) {
                ServicePackageItem::create([
                    'tenant_id'  => $tenantId,
                    'package_id' => $p->id,
                    'item_name'  => trim((string) $it['item_name']),
                    'quantity'   => max(1, (int) ($it['quantity'] ?? 1)),
                    'unit_price' => max(0, (float) ($it['unit_price'] ?? 0)),
                ]);
            }

            return $p;
        });

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'id'            => $pkg->id,
                'name'          => $pkg->name,
                'regular_price' => (float) $pkg->regular_price,
                'package_price' => (float) $pkg->package_price,
                'module'        => '/packages (Paquetes y Promos)',
            ],
        ];
    }

    private function searchPatients(string $tenantId, array $args): array
    {
        $q = trim((string) ($args['query'] ?? ''));
        $patients = Patient::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->where(function ($sub) use ($q) {
                $sub->where('first_name', 'like', "%{$q}%")
                    ->orWhere('last_name', 'like', "%{$q}%")
                    ->orWhere('national_id', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%");
            })
            ->take(10)
            ->get(['id', 'first_name', 'last_name', 'national_id', 'phone', 'email']);

        return [
            'ok'      => true,
            'mutated' => false,
            'data'    => $patients->map(fn ($p) => [
                'id'          => $p->id,
                'full_name'   => trim($p->first_name . ' ' . $p->last_name),
                'national_id' => $p->national_id,
                'phone'       => $p->phone,
                'email'       => $p->email,
            ])->all(),
        ];
    }

    private function createPatient(string $tenantId, string $userId, array $args): array
    {
        $first = trim((string) ($args['first_name'] ?? ''));
        if ($first === '') {
            return ['ok' => false, 'mutated' => false, 'error' => 'El nombre del paciente es obligatorio.'];
        }

        $patient = Patient::create([
            'tenant_id'   => $tenantId,
            'created_by'  => $userId,
            'first_name'  => $first,
            'last_name'   => trim((string) ($args['last_name'] ?? '')),
            'national_id' => $args['national_id'] ?? null,
            'phone'       => $args['phone'] ?? null,
            'email'       => $args['email'] ?? null,
            'gender'      => $args['gender'] ?? null,
            'is_active'   => true,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'id'          => $patient->id,
                'full_name'   => trim($patient->first_name . ' ' . $patient->last_name),
                'national_id' => $patient->national_id,
                'phone'       => $patient->phone,
            ],
        ];
    }

    private function scheduleAppointment(string $tenantId, string $userId, array $args): array
    {
        $patient = $this->resolveOrCreatePatient(
            $tenantId,
            $userId,
            $args['patient_id'] ?? null,
            $args['patient_name'] ?? null,
            $args['patient_phone'] ?? null
        );

        if (!$patient) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Debe indicar el nombre o ID del paciente para agendar la cita.'];
        }

        $startAt = Carbon::parse($args['start_at']);
        $duration = max(15, (int) ($args['duration_minutes'] ?? 30));
        $endAt = (clone $startAt)->addMinutes($duration);

        // Asignar al usuario actual o a un doctor activo del tenant
        $doctorId = TenantUser::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->whereIn('role', ['doctor', 'dentist', 'owner', 'admin'])
            ->value('user_id') ?? $userId;

        $appt = Appointment::create([
            'tenant_id'  => $tenantId,
            'patient_id' => $patient->id,
            'dentist_id' => $doctorId,
            'start_at'   => $startAt,
            'end_at'     => $endAt,
            'status'     => 'scheduled',
            'notes'      => $args['notes'] ?? null,
            'created_by' => $userId,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'appointment_id' => $appt->id,
                'patient'        => trim($patient->first_name . ' ' . $patient->last_name),
                'start_at'       => $startAt->format('d/m/Y H:i'),
                'end_at'         => $endAt->format('H:i'),
                'status'         => $appt->status,
            ],
        ];
    }

    private function updateAppointmentStatus(string $tenantId, array $args): array
    {
        $appt = Appointment::where('tenant_id', $tenantId)->where('id', $args['appointment_id'] ?? '')->first();
        if (!$appt) {
            return ['ok' => false, 'mutated' => false, 'error' => 'No se encontró la cita especificada.'];
        }

        $update = [];
        if (!empty($args['status'])) $update['status'] = $args['status'];
        if (!empty($args['start_at'])) {
            $newStart = Carbon::parse($args['start_at']);
            $update['start_at'] = $newStart;
            $update['end_at'] = (clone $newStart)->addMinutes(30);
        }
        if (isset($args['notes'])) $update['notes'] = $args['notes'];

        $appt->update($update);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'appointment_id' => $appt->id,
                'status'         => $appt->status,
                'start_at'       => $appt->start_at?->format('d/m/Y H:i'),
            ],
        ];
    }

    private function scheduleSurgery(string $tenantId, string $userId, array $args): array
    {
        $patient = $this->resolveOrCreatePatient($tenantId, $userId, $args['patient_id'] ?? null, $args['patient_name'] ?? null);
        if (!$patient) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Debe indicar el paciente para programar la cirugía.'];
        }

        $startAt = Carbon::parse($args['scheduled_start_at']);
        $surgery = Surgery::create([
            'tenant_id'          => $tenantId,
            'patient_id'         => $patient->id,
            'procedure_name'     => trim((string) $args['procedure_name']),
            'surgeon_name'       => $args['surgeon_name'] ?? 'Por asignar',
            'operating_room'     => $args['operating_room'] ?? 'Quirófano 1',
            'scheduled_start_at' => $startAt,
            'scheduled_end_at'   => (clone $startAt)->addHours(1),
            'anesthesia_type'    => $args['anesthesia_type'] ?? 'local',
            'estimated_cost'     => isset($args['estimated_cost']) ? (float) $args['estimated_cost'] : null,
            'status'             => 'scheduled',
            'created_by'         => $userId,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'surgery_id'         => $surgery->id,
                'patient'            => trim($patient->first_name . ' ' . $patient->last_name),
                'procedure_name'     => $surgery->procedure_name,
                'operating_room'     => $surgery->operating_room,
                'scheduled_start_at' => $startAt->format('d/m/Y H:i'),
            ],
        ];
    }

    private function createBudget(string $tenantId, string $userId, array $args): array
    {
        $patient = $this->resolveOrCreatePatient($tenantId, $userId, $args['patient_id'] ?? null, $args['patient_name'] ?? null);
        if (!$patient) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Debe indicar el paciente para crear el presupuesto.'];
        }

        $items = $args['items'] ?? [];
        if (empty($items)) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Debe incluir al menos un ítem en el presupuesto.'];
        }

        $approveNow = (bool) ($args['approve_now'] ?? true);
        $discount = max(0, (float) ($args['discount_amount'] ?? 0));

        $budget = DB::transaction(function () use ($tenantId, $userId, $patient, $items, $discount, $approveNow, $args) {
            $budgetNumber = SequenceGeneratorService::generateNext($tenantId, Budget::class, 'budget_number', 'PRES', 5);
            $subtotal = 0.0;
            foreach ($items as $it) {
                $qty = max(1, (int) ($it['quantity'] ?? 1));
                $price = max(0, (float) ($it['unit_price'] ?? 0));
                $subtotal += round($qty * $price, 2);
            }
            $total = max(0, round($subtotal - $discount, 2));

            $b = Budget::create([
                'tenant_id'       => $tenantId,
                'patient_id'      => $patient->id,
                'created_by'      => $userId,
                'budget_number'   => $budgetNumber,
                'status'          => $approveNow ? 'approved' : 'draft',
                'approved_at'     => $approveNow ? now() : null,
                'subtotal'        => $subtotal,
                'tax_rate'        => 0,
                'tax_amount'      => 0,
                'discount_amount' => $discount,
                'total'           => $total,
                'valid_until'     => now()->addDays(30)->toDateString(),
                'notes'           => $args['notes'] ?? null,
            ]);

            foreach ($items as $it) {
                $qty = max(1, (int) ($it['quantity'] ?? 1));
                $price = max(0, (float) ($it['unit_price'] ?? 0));
                BudgetItem::create([
                    'tenant_id'       => $tenantId,
                    'budget_id'       => $b->id,
                    'description'     => trim((string) $it['description']),
                    'quantity'        => $qty,
                    'unit_price'      => $price,
                    'discount_amount' => 0,
                    'total'           => round($qty * $price, 2),
                ]);
            }

            return $b;
        });

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'budget_id'     => $budget->id,
                'budget_number' => $budget->budget_number,
                'patient'       => trim($patient->first_name . ' ' . $patient->last_name),
                'status'        => $budget->status,
                'total'         => (float) $budget->total,
            ],
        ];
    }

    private function updateBudgetStatus(string $tenantId, array $args): array
    {
        $ident = trim((string) ($args['budget_identifier'] ?? ''));
        $budget = Budget::where('tenant_id', $tenantId)
            ->where(function ($q) use ($ident) {
                $q->where('id', $ident)->orWhere('budget_number', $ident);
            })
            ->first();

        if (!$budget) {
            return ['ok' => false, 'mutated' => false, 'error' => "No se encontró el presupuesto {$ident}."];
        }

        $status = $args['status'];
        $budget->update([
            'status'      => $status,
            'approved_at' => $status === 'approved' ? ($budget->approved_at ?? now()) : $budget->approved_at,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'budget_number' => $budget->budget_number,
                'status'        => $budget->status,
                'total'         => (float) $budget->total,
            ],
        ];
    }

    private function registerPayment(string $tenantId, string $userId, array $args): array
    {
        $amount = round((float) ($args['amount'] ?? 0), 2);
        if ($amount <= 0) {
            return ['ok' => false, 'mutated' => false, 'error' => 'El monto del pago debe ser mayor a 0.'];
        }

        $budget = null;
        if (!empty($args['budget_identifier'])) {
            $ident = trim((string) $args['budget_identifier']);
            $budget = Budget::where('tenant_id', $tenantId)
                ->where('status', 'approved')
                ->where(function ($q) use ($ident) {
                    $q->where('id', $ident)->orWhere('budget_number', $ident);
                })
                ->with('patient')
                ->first();
        }

        $patient = $budget?->patient ?? $this->resolveOrCreatePatient(
            $tenantId,
            $userId,
            $args['patient_id'] ?? null,
            $args['patient_name'] ?? null
        );

        if (!$patient) {
            return ['ok' => false, 'mutated' => false, 'error' => 'Debe indicar el paciente o el presupuesto aprobado para registrar el pago.'];
        }

        $paymentMethod = in_array($args['payment_method'] ?? 'cash', ['cash', 'card', 'transfer', 'check', 'other'], true)
            ? $args['payment_method']
            : 'cash';

        $data = DB::transaction(function () use ($tenantId, $userId, $patient, $budget, $amount, $paymentMethod, $args) {
            $payment = Payment::create([
                'tenant_id'       => $tenantId,
                'budget_id'       => $budget?->id,
                'patient_id'      => $patient->id,
                'received_by'     => $userId,
                'amount'          => $amount,
                'subtotal'        => $amount,
                'discount_amount' => 0,
                'total_amount'    => $amount,
                'payment_method'  => $paymentMethod,
                'notes'           => $args['notes'] ?? 'Registrado desde Asistente Clínico IA',
                'payment_date'    => now(),
            ]);

            $payment->items()->create([
                'tenant_id'   => $tenantId,
                'description' => trim((string) ($args['description'] ?? 'Pago de consulta')),
                'quantity'    => 1,
                'unit_price'  => $amount,
                'amount'      => $amount,
            ]);

            AccountingEntryService::recordPaymentEntry(
                tenantId: $tenantId,
                payment: $payment,
                description: 'Ingreso por pago de paciente: ' . trim($patient->first_name . ' ' . $patient->last_name),
                accountAssetId: null,
                incomeAccountCode: '4100'
            );

            $remaining = null;
            if ($budget) {
                $paidTotal = (float) Payment::where('budget_id', $budget->id)->sum('amount');
                $remaining = max(0, round((float) $budget->total - $paidTotal, 2));
            }

            return [
                'payment_id'       => $payment->id,
                'patient'          => trim($patient->first_name . ' ' . $patient->last_name),
                'amount'           => $amount,
                'payment_method'   => $paymentMethod,
                'budget_number'    => $budget?->budget_number,
                'budget_remaining' => $remaining,
            ];
        });

        return ['ok' => true, 'mutated' => true, 'data' => $data];
    }

    private function registerExpense(string $tenantId, string $userId, array $args): array
    {
        $amount = round((float) ($args['amount'] ?? 0), 2);
        $desc = trim((string) ($args['description'] ?? ''));
        if ($amount <= 0 || $desc === '') {
            return ['ok' => false, 'mutated' => false, 'error' => 'Descripción y monto (> 0) son obligatorios para el gasto.'];
        }

        $catName = trim((string) ($args['category_name'] ?? 'General'));
        $category = ExpenseCategory::where('tenant_id', $tenantId)
            ->where('name', 'like', "%{$catName}%")
            ->first()
            ?? ExpenseCategory::where('tenant_id', $tenantId)->first();

        if (!$category) {
            $category = ExpenseCategory::create([
                'tenant_id' => $tenantId,
                'name'      => $catName ?: 'General',
            ]);
        }

        $expenseNumber = SequenceGeneratorService::generateNext($tenantId, Expense::class, 'expense_number', 'GAS', 5);
        $expense = Expense::create([
            'tenant_id'           => $tenantId,
            'expense_category_id' => $category->id,
            'expense_number'      => $expenseNumber,
            'expense_date'        => !empty($args['expense_date']) ? Carbon::parse($args['expense_date'])->toDateString() : now()->toDateString(),
            'description'         => $desc,
            'amount'              => $amount,
            'currency'            => 'BOB',
            'payment_method'      => $args['payment_method'] ?? 'cash',
            'status'              => 'paid',
            'created_by'          => $userId,
        ]);

        return [
            'ok'      => true,
            'mutated' => true,
            'data'    => [
                'expense_number' => $expense->expense_number,
                'description'    => $expense->description,
                'amount'         => (float) $expense->amount,
                'category'       => $category->name,
            ],
        ];
    }
}
