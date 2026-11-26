<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use App\Models\Traits\BelongsToTenant;
use App\Models\Traits\Auditable;

class ServicePackage extends Model
{
    use HasFactory, HasUuids, BelongsToTenant, Auditable;

    protected $fillable = [
        'tenant_id',
        'name',
        'code',
        'category',
        'description',
        'image_path',
        'regular_price',
        'discount_type',
        'discount_value',
        'package_price',
        'is_active',
        'show_in_public',
        'public_treatment_id',
        'valid_from',
        'valid_until',
    ];

    protected $casts = [
        'regular_price'  => 'decimal:2',
        'discount_value' => 'decimal:2',
        'package_price'  => 'decimal:2',
        'is_active'      => 'boolean',
        'show_in_public' => 'boolean',
        'valid_from'     => 'date',
        'valid_until'    => 'date',
    ];

    public function items()
    {
        return $this->hasMany(ServicePackageItem::class, 'package_id');
    }

    public function publicTreatment()
    {
        return $this->belongsTo(Treatment::class, 'public_treatment_id');
    }
}
