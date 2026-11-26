<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            if (!Schema::hasColumn('tenants', 'ai_enabled')) {
                $table->boolean('ai_enabled')->default(true)->after('status');
            }
            if (!Schema::hasColumn('tenants', 'enabled_modules')) {
                $table->json('enabled_modules')->nullable()->after('ai_enabled');
            }
        });
    }

    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            if (Schema::hasColumn('tenants', 'enabled_modules')) {
                $table->dropColumn('enabled_modules');
            }
            if (Schema::hasColumn('tenants', 'ai_enabled')) {
                $table->dropColumn('ai_enabled');
            }
        });
    }
};
