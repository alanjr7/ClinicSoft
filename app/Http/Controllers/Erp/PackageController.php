<?php

namespace App\Http\Controllers\Erp;

use App\Http\Controllers\Controller;
use App\Models\ServicePackage;
use App\Models\ServicePackageItem;
use App\Models\Tenant;
use App\Models\TenantSetting;
use App\Models\Treatment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class PackageController extends Controller
{
    private function ensureModuleEnabled(string $tenantId): void
    {
        $tenant = Tenant::find($tenantId);
        if ($tenant && !$tenant->isModuleEnabled('packages')) {
            abort(403, 'El módulo de Paquetes y Promos está desactivado para esta clínica.');
        }
    }

    /**
     * Sincroniza automáticamente el paquete con un Treatment visible en el Portal Público (/book/{slug}).
     */
    private function syncPublicTreatment(ServicePackage $package): void
    {
        $package->load('items');

        $shouldBePublic = (bool) $package->show_in_public && (bool) $package->is_active;
        $itemsSummary = $package->items
            ->map(fn ($it) => ($it->quantity > 1 ? "{$it->quantity}x " : '') . $it->item_name)
            ->implode(' · ');

        $validity = '';
        if ($package->valid_from || $package->valid_until) {
            $from = $package->valid_from ? $package->valid_from->format('d/m/Y') : '';
            $to   = $package->valid_until ? $package->valid_until->format('d/m/Y') : '';
            $validity = trim("Vigencia: {$from}" . ($from && $to ? ' al ' : '') . $to);
        }

        $descParts = array_filter([
            $package->description,
            $itemsSummary ? "Incluye: {$itemsSummary}" : null,
            $validity ?: null,
        ]);
        $fullDesc = implode(' | ', $descParts);

        $treatment = $package->public_treatment_id
            ? Treatment::where('id', $package->public_treatment_id)->where('tenant_id', $package->tenant_id)->first()
            : null;

        if ($shouldBePublic) {
            if ($treatment) {
                $treatment->update([
                    'name'        => $package->name,
                    'description' => $fullDesc ?: 'Paquete promocional',
                    'base_price'  => $package->package_price,
                    'image_path'  => $package->image_path,
                    'is_active'   => true,
                ]);
            } else {
                $treatment = Treatment::create([
                    'tenant_id'        => $package->tenant_id,
                    'name'             => $package->name,
                    'description'      => $fullDesc ?: 'Paquete promocional',
                    'base_price'       => $package->package_price,
                    'duration_minutes' => 60,
                    'image_path'       => $package->image_path,
                    'is_active'        => true,
                ]);
                $package->updateQuietly(['public_treatment_id' => $treatment->id]);
            }
        } elseif ($treatment) {
            $treatment->update(['is_active' => false]);
        }
    }

    private function calculatePackagePrice(float $regularPrice, string $discountType, float $discountValue): float
    {
        $discountAmount = $discountType === 'percent'
            ? round($regularPrice * min(100, max(0, $discountValue)) / 100, 2)
            : min($regularPrice, max(0, $discountValue));

        return max(0, round($regularPrice - $discountAmount, 2));
    }

    public function index(Request $request)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $packages = ServicePackage::where('tenant_id', $tenantId)
            ->with('items')
            ->orderByDesc('created_at')
            ->get();

        // Excluir los tratamientos espejo de paquetes para no duplicarlos en el selector de tratamientos
        $mirrorIds = $packages->pluck('public_treatment_id')->filter()->values();

        $treatments = Treatment::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->when($mirrorIds->isNotEmpty(), fn ($q) => $q->whereNotIn('id', $mirrorIds))
            ->orderBy('name')
            ->get(['id', 'name', 'base_price']);

        $tenant = Tenant::find($tenantId);

        return Inertia::render('Packages', [
            'packages'   => $packages,
            'treatments' => $treatments,
            'currency'   => ($tenant?->currency === 'BOB' || !$tenant?->currency) ? 'Bs' : $tenant->currency,
        ]);
    }

    public function store(Request $request)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $validated = $request->validate([
            'name'                 => 'required|string|max:180',
            'code'                 => 'nullable|string|max:50',
            'category'             => 'nullable|string|in:promotional,laboratory,surgical,general',
            'description'          => 'nullable|string|max:1000',
            'discount_type'        => 'required|string|in:amount,percent',
            'discount_value'       => 'nullable|numeric|min:0',
            'valid_from'           => 'nullable|date',
            'valid_until'          => 'nullable|date',
            'show_in_public'       => 'nullable|boolean',
            'is_active'            => 'nullable|boolean',
            'image'                => 'nullable|image|mimes:jpeg,png,jpg,webp|max:4096',
            'items'                => 'required|array|min:1',
            'items.*.treatment_id' => 'nullable|exists:treatments,id',
            'items.*.item_name'    => 'required|string|max:200',
            'items.*.quantity'     => 'required|integer|min:1',
            'items.*.unit_price'   => 'required|numeric|min:0',
        ]);

        DB::transaction(function () use ($validated, $request, $tenantId) {
            $regularPrice = collect($validated['items'])->sum(
                fn ($item) => round((float) $item['unit_price'] * (int) $item['quantity'], 2)
            );
            $discountType  = $validated['discount_type'] ?? 'amount';
            $discountValue = (float) ($validated['discount_value'] ?? 0);
            $packagePrice  = $this->calculatePackagePrice($regularPrice, $discountType, $discountValue);

            $imagePath = null;
            if ($request->hasFile('image')) {
                $imagePath = '/storage/' . $request->file('image')->store('packages/' . $tenantId, 'public');
            }

            $package = ServicePackage::create([
                'tenant_id'      => $tenantId,
                'name'           => trim($validated['name']),
                'code'           => !empty($validated['code']) ? trim($validated['code']) : null,
                'category'       => $validated['category'] ?? 'promotional',
                'description'    => $validated['description'] ?? null,
                'image_path'     => $imagePath,
                'regular_price'  => $regularPrice,
                'discount_type'  => $discountType,
                'discount_value' => $discountValue,
                'package_price'  => $packagePrice,
                'valid_from'     => $validated['valid_from'] ?? null,
                'valid_until'    => $validated['valid_until'] ?? null,
                'show_in_public' => $validated['show_in_public'] ?? true,
                'is_active'      => $validated['is_active'] ?? true,
            ]);

            foreach ($validated['items'] as $item) {
                ServicePackageItem::create([
                    'tenant_id'    => $tenantId,
                    'package_id'   => $package->id,
                    'treatment_id' => $item['treatment_id'] ?: null,
                    'item_name'    => trim($item['item_name']),
                    'quantity'     => (int) $item['quantity'],
                    'unit_price'   => (float) $item['unit_price'],
                ]);
            }

            $this->syncPublicTreatment($package);
        });

        return back()->with('success', 'Paquete creado y sincronizado correctamente.');
    }

    public function update(Request $request, $id)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $package = ServicePackage::where('id', $id)->where('tenant_id', $tenantId)->firstOrFail();

        $validated = $request->validate([
            'name'                 => 'required|string|max:180',
            'code'                 => 'nullable|string|max:50',
            'category'             => 'nullable|string|in:promotional,laboratory,surgical,general',
            'description'          => 'nullable|string|max:1000',
            'discount_type'        => 'required|string|in:amount,percent',
            'discount_value'       => 'nullable|numeric|min:0',
            'valid_from'           => 'nullable|date',
            'valid_until'          => 'nullable|date',
            'show_in_public'       => 'nullable|boolean',
            'is_active'            => 'nullable|boolean',
            'items'                => 'required|array|min:1',
            'items.*.treatment_id' => 'nullable|exists:treatments,id',
            'items.*.item_name'    => 'required|string|max:200',
            'items.*.quantity'     => 'required|integer|min:1',
            'items.*.unit_price'   => 'required|numeric|min:0',
        ]);

        DB::transaction(function () use ($validated, $package, $tenantId) {
            $regularPrice = collect($validated['items'])->sum(
                fn ($item) => round((float) $item['unit_price'] * (int) $item['quantity'], 2)
            );
            $discountType  = $validated['discount_type'] ?? 'amount';
            $discountValue = (float) ($validated['discount_value'] ?? 0);
            $packagePrice  = $this->calculatePackagePrice($regularPrice, $discountType, $discountValue);

            $package->update([
                'name'           => trim($validated['name']),
                'code'           => !empty($validated['code']) ? trim($validated['code']) : null,
                'category'       => $validated['category'] ?? $package->category,
                'description'    => $validated['description'] ?? null,
                'regular_price'  => $regularPrice,
                'discount_type'  => $discountType,
                'discount_value' => $discountValue,
                'package_price'  => $packagePrice,
                'valid_from'     => $validated['valid_from'] ?? null,
                'valid_until'    => $validated['valid_until'] ?? null,
                'show_in_public' => $validated['show_in_public'] ?? $package->show_in_public,
                'is_active'      => $validated['is_active'] ?? $package->is_active,
            ]);

            $package->items()->delete();
            foreach ($validated['items'] as $item) {
                ServicePackageItem::create([
                    'tenant_id'    => $tenantId,
                    'package_id'   => $package->id,
                    'treatment_id' => $item['treatment_id'] ?: null,
                    'item_name'    => trim($item['item_name']),
                    'quantity'     => (int) $item['quantity'],
                    'unit_price'   => (float) $item['unit_price'],
                ]);
            }

            $this->syncPublicTreatment($package);
        });

        return back()->with('success', 'Paquete actualizado correctamente.');
    }

    public function uploadImage(Request $request, $id)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $package = ServicePackage::where('id', $id)->where('tenant_id', $tenantId)->firstOrFail();

        $request->validate([
            'image' => 'required|image|mimes:jpeg,png,jpg,webp|max:4096',
        ]);

        if ($package->image_path) {
            $oldRel = ltrim(str_replace('/storage/', '', $package->image_path), '/');
            Storage::disk('public')->delete($oldRel);
        }

        $path = '/storage/' . $request->file('image')->store('packages/' . $tenantId, 'public');
        $package->update(['image_path' => $path]);
        $this->syncPublicTreatment($package);

        return back()->with('success', 'Imagen del paquete actualizada.');
    }

    public function togglePublic(Request $request, $id)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $package = ServicePackage::where('id', $id)->where('tenant_id', $tenantId)->firstOrFail();
        $package->update(['show_in_public' => !$package->show_in_public]);
        $this->syncPublicTreatment($package);

        return back()->with('success', $package->show_in_public
            ? 'Paquete activado en el Portal Público.'
            : 'Paquete ocultado del Portal Público.');
    }

    public function toggleActive(Request $request, $id)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $package = ServicePackage::where('id', $id)->where('tenant_id', $tenantId)->firstOrFail();
        $package->update(['is_active' => !$package->is_active]);
        $this->syncPublicTreatment($package);

        return back()->with('success', $package->is_active ? 'Paquete activado.' : 'Paquete desactivado.');
    }

    public function destroy(Request $request, $id)
    {
        $tenantId = $request->attributes->get('tenant_id');
        $this->ensureModuleEnabled($tenantId);

        $package = ServicePackage::where('id', $id)->where('tenant_id', $tenantId)->firstOrFail();

        DB::transaction(function () use ($package) {
            if ($package->public_treatment_id) {
                Treatment::where('id', $package->public_treatment_id)
                    ->where('tenant_id', $package->tenant_id)
                    ->update(['is_active' => false]);
            }
            $package->delete();
        });

        return back()->with('success', 'Paquete eliminado.');
    }
}
