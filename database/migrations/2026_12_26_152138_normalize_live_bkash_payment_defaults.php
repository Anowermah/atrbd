<?php

use App\Models\PlatformSetting;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('platform_settings')) {
            return;
        }

        PlatformSetting::set('payment_sandbox_mode', false, 'boolean');
        PlatformSetting::set('bkash_enabled', true, 'boolean');
        PlatformSetting::set('bkash_sandbox_mode', false, 'boolean');
        PlatformSetting::set('wallet_payment_enabled', true, 'boolean');
        PlatformSetting::set('nagad_enabled', false, 'boolean');
        PlatformSetting::set('rocket_enabled', false, 'boolean');

        $sslStoreId = trim((string) PlatformSetting::get('sslcommerz_store_id', ''));
        $sslPass = trim((string) PlatformSetting::get('sslcommerz_store_password', ''));
        if ($sslStoreId === '' || $sslPass === '') {
            PlatformSetting::set('sslcommerz_enabled', false, 'boolean');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Non-destructive normalization; no rollback required.
    }
};
