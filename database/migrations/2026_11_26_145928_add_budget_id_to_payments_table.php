<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'budget_id')) {
                $table->uuid('budget_id')->nullable()->after('invoice_id');
                $table->foreign('budget_id')->references('id')->on('budgets')->nullOnDelete();
                $table->index(['tenant_id', 'budget_id']);
            }
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (Schema::hasColumn('payments', 'budget_id')) {
                $table->dropForeign(['budget_id']);
                $table->dropIndex(['tenant_id', 'budget_id']);
                $table->dropColumn('budget_id');
            }
        });
    }
};
