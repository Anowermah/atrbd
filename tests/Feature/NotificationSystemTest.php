<?php

namespace Tests\Feature;

use App\Models\NotificationBroadcast;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class NotificationSystemTest extends TestCase
{
    use RefreshDatabase;

    public function test_cache_invalidation_on_create_read_and_delete(): void
    {
        $user = User::factory()->create();
        $cacheKey = "inertia:notif:{$user->id}";

        Cache::put($cacheKey, ['unreadCount' => 99, 'items' => []], 60);
        $notif = UserNotification::notifyUser($user->id, 'Test Title', 'Test Message', 'info', '/dashboard');
        $this->assertNotNull($notif);
        $this->assertFalse(Cache::has($cacheKey));

        Cache::put($cacheKey, ['unreadCount' => 1, 'items' => []], 60);
        $this->actingAs($user)->postJson("/notifications/{$notif->id}/read")->assertOk();
        $this->assertFalse(Cache::has($cacheKey));
        $this->assertNotNull($notif->refresh()->read_at);

        Cache::put($cacheKey, ['unreadCount' => 0, 'items' => []], 60);
        $this->actingAs($user)->deleteJson("/notifications/{$notif->id}")->assertOk();
        $this->assertFalse(Cache::has($cacheKey));
        $this->assertNull(UserNotification::find($notif->id));
    }

    public function test_user_preferences_mute_optional_types_but_never_critical_wallet_or_kyc(): void
    {
        $user = User::factory()->create([
            'notification_preferences' => [
                'profile' => false,
                'followers' => false,
                'promotions' => false,
                'browser_alerts' => false,
            ],
        ]);

        $this->assertNull(UserNotification::notifyUser($user->id, 'Badge', 'XP earned', 'profile'));
        $this->assertNull(UserNotification::notifyUser($user->id, 'Follow', 'New follower', 'follow'));
        $this->assertNull(UserNotification::notifyUser($user->id, 'Promo', 'Offer', 'promo'));

        $this->assertNotNull(UserNotification::notifyUser($user->id, 'Wallet', '৳500 added', 'wallet'));
        $this->assertNotNull(UserNotification::notifyUser($user->id, 'KYC', 'Approved', 'kyc'));

        // Save preferences via endpoint
        $this->actingAs($user)
            ->post('/notifications/preferences', [
                'profile' => true,
                'followers' => false,
                'promotions' => true,
                'browser_alerts' => true,
            ])
            ->assertSessionHas('success');

        $this->assertTrue((bool) $user->refresh()->notification_preferences['profile']);
        $this->assertNotNull(UserNotification::notifyUser($user->id, 'Badge', 'Enabled now', 'profile'));
    }

    public function test_super_admin_broadcast_targets_audience_and_tracks_read_rate(): void
    {
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'status' => 'active']);
        $creator = User::factory()->create(['role' => 'creator', 'status' => 'active']);
        $normalUser = User::factory()->create(['role' => 'user', 'status' => 'active']);

        // Normal user blocked
        $this->actingAs($normalUser)
            ->post('/admin/notifications/broadcast', [
                'audience' => 'all',
                'title' => 'Nope',
                'message' => 'Should fail',
                'type' => 'notice',
            ])
            ->assertForbidden();

        // Unsafe link blocked
        $this->actingAs($superAdmin)
            ->post('/admin/notifications/broadcast', [
                'audience' => 'creators',
                'title' => 'Bad Link',
                'message' => 'Should fail',
                'type' => 'notice',
                'link' => 'javascript:alert(1)',
            ])
            ->assertSessionHas('error');

        // Valid broadcast to creators only
        $this->actingAs($superAdmin)
            ->post('/admin/notifications/broadcast', [
                'audience' => 'creators',
                'title' => 'Creator Contest',
                'message' => 'Join our Eid frame contest!',
                'type' => 'notice',
                'link' => '/creator/studio',
            ])
            ->assertSessionHas('success');

        $broadcast = NotificationBroadcast::firstOrFail();
        $this->assertSame(2, $broadcast->recipients_count); // superAdmin + creator
        $this->assertSame(0, UserNotification::where('user_id', $normalUser->id)->count());

        $creatorNotif = UserNotification::where('user_id', $creator->id)->firstOrFail();
        $this->actingAs($creator)->postJson("/notifications/{$creatorNotif->id}/read")->assertOk();

        // Admin page shows 50% read rate (1/2)
        $this->actingAs($superAdmin)
            ->get('/admin/notifications')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Notifications')
                ->where('broadcasts.0.read_count', 1)
                ->where('broadcasts.0.delivered_count', 2)
                ->where('broadcasts.0.read_rate', 50)
            );

        // Delete broadcast cleans copies too
        $this->actingAs($superAdmin)
            ->delete("/admin/notifications/broadcasts/{$broadcast->id}")
            ->assertSessionHas('success');
        $this->assertSame(0, UserNotification::where('broadcast_id', $broadcast->id)->count());
    }

    public function test_cleanup_command_prunes_only_old_read_notifications(): void
    {
        $user = User::factory()->create();

        $oldRead = UserNotification::create(['user_id' => $user->id, 'title' => 'Old Read', 'message' => 'm', 'read_at' => now()->subDays(90)]);
        $oldUnread = UserNotification::create(['user_id' => $user->id, 'title' => 'Old Unread', 'message' => 'm', 'read_at' => null]);
        $recentRead = UserNotification::create(['user_id' => $user->id, 'title' => 'Recent Read', 'message' => 'm', 'read_at' => now()->subDays(10)]);

        Artisan::call('notifications:cleanup', ['--days' => 60]);

        $this->assertNull(UserNotification::find($oldRead->id));
        $this->assertNotNull(UserNotification::find($oldUnread->id));
        $this->assertNotNull(UserNotification::find($recentRead->id));
    }
}
