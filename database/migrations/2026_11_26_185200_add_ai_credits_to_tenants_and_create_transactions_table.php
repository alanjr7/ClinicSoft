<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'ai_credits_balance')) {
                $table->decimal('ai_credits_balance', 10, 4)->default(0.0000)->after('ai_enabled');
            }
            if (!Schema::hasColumn('tenants', 'ai_credits_total')) {
                $table->decimal('ai_credits_total', 10, 4)->default(0.0000)->after('ai_credits_balance');
            }
        });

        if (!Schema::hasTable('ai_credit_transactions')) {
            Schema::create('ai_credit_transactions', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('tenant_id')->constrained('tenants')->onDelete('cascade');
                $table->string('type', 30); // recharge, deduction, usage_whatsapp, usage_chat
                $table->decimal('amount', 10, 4);
                $table->decimal('balance_after', 10, 4);
                $table->string('description')->nullable();
                $table->timestamps();

                $table->index(['tenant_id', 'created_at']);
                $table->index(['tenant_id', 'type']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_credit_transactions');

        Schema::table('tenants', function (Blueprint $table) {
            if (Schema::hasColumn('tenants', 'ai_credits_total')) {
                $table->dropColumn('ai_credits_total');
            }
            if (Schema::hasColumn('tenants', 'ai_credits_balance')) {
                $table->dropColumn('ai_credits_balance');
            }
        });
    }
};
