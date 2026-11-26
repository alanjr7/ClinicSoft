<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('service_packages')) {
            Schema::create('service_packages', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('tenant_id');
                $table->string('name', 180);
                $table->string('code', 50)->nullable();
                $table->string('category', 30)->default('promotional');
                $table->text('description')->nullable();
                $table->string('image_path', 255)->nullable();
                $table->decimal('regular_price', 12, 2)->default(0);
                $table->string('discount_type', 20)->default('amount'); // amount | percent
                $table->decimal('discount_value', 12, 2)->default(0);
                $table->decimal('package_price', 12, 2)->default(0);
                $table->boolean('is_active')->default(true);
                $table->boolean('show_in_public')->default(true);
                $table->uuid('public_treatment_id')->nullable();
                $table->date('valid_from')->nullable();
                $table->date('valid_until')->nullable();
                $table->timestamps();

                $table->foreign('tenant_id')->references('id')->on('tenants')->onDelete('cascade');
                $table->foreign('public_treatment_id')->references('id')->on('treatments')->nullOnDelete();
                $table->index(['tenant_id', 'is_active']);
                $table->index(['tenant_id', 'show_in_public']);
            });
        } else {
            Schema::table('service_packages', function (Blueprint $table) {
                if (!Schema::hasColumn('service_packages', 'image_path')) {
                    $table->string('image_path', 255)->nullable()->after('description');
                }
                if (!Schema::hasColumn('service_packages', 'discount_type')) {
                    $table->string('discount_type', 20)->default('amount')->after('regular_price');
                }
                if (!Schema::hasColumn('service_packages', 'discount_value')) {
                    $table->decimal('discount_value', 12, 2)->default(0)->after('discount_type');
                }
                if (!Schema::hasColumn('service_packages', 'show_in_public')) {
                    $table->boolean('show_in_public')->default(true)->after('is_active');
                }
                if (!Schema::hasColumn('service_packages', 'public_treatment_id')) {
                    $table->uuid('public_treatment_id')->nullable()->after('show_in_public');
                    $table->foreign('public_treatment_id')->references('id')->on('treatments')->nullOnDelete();
                }
                if (!Schema::hasColumn('service_packages', 'valid_from')) {
                    $table->date('valid_from')->nullable()->after('public_treatment_id');
                }
            });
        }

        if (!Schema::hasTable('service_package_items')) {
            Schema::create('service_package_items', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('tenant_id');
                $table->uuid('package_id');
                $table->uuid('treatment_id')->nullable();
                $table->string('item_name', 200);
                $table->integer('quantity')->default(1);
                $table->decimal('unit_price', 12, 2)->default(0);
                $table->timestamps();

                $table->foreign('tenant_id')->references('id')->on('tenants')->onDelete('cascade');
                $table->foreign('package_id')->references('id')->on('service_packages')->onDelete('cascade');
                $table->foreign('treatment_id')->references('id')->on('treatments')->nullOnDelete();
                $table->index(['tenant_id', 'package_id']);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('service_packages')) {
            Schema::table('service_packages', function (Blueprint $table) {
                if (Schema::hasColumn('service_packages', 'public_treatment_id')) {
                    $table->dropForeign(['public_treatment_id']);
                }
                $cols = ['image_path', 'discount_type', 'discount_value', 'show_in_public', 'public_treatment_id', 'valid_from'];
                foreach ($cols as $col) {
                    if (Schema::hasColumn('service_packages', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
