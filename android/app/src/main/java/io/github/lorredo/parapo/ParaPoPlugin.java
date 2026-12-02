package io.github.lorredo.parapo;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.WindowManager;

import androidx.core.app.NotificationCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.IOException;

/**
 * Para Po's own native bits: notification permission (Android 13+), a status
 * report for the in-app diagnostics, a shortcut to the app's settings, and
 * the alarm itself.
 *
 * The alarm rings like a clock alarm: alarm volume (so it rings in silent and
 * vibrate mode), vibration, and a full-screen notification that wakes the
 * screen and shows Para Po over the lock screen, where "I'm getting off"
 * works without unlocking.
 */
@CapacitorPlugin(
    name = "ParaPo",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class ParaPoPlugin extends Plugin {

    private static final String ALARM_CHANNEL = "parapo_alarm";
    private static final String ALARM_GROUP = "io.github.lorredo.parapo.ALARM";
    private static final int ALARM_NOTIFICATION_ID = 7001;
    private static final long[] VIBRATION = { 0, 700, 300, 700, 300 };
    private static final float CRESCENDO_FROM = 0.55f;
    private static final long CRESCENDO_MS = 8000;

    private MediaPlayer player;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private boolean notificationsGranted() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
        return getPermissionState("notifications") == PermissionState.GRANTED;
    }

    /** Asks for notification permission if needed. Resolves { granted }. */
    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (notificationsGranted()) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        requestPermissionForAlias("notifications", call, "onNotificationsResult");
    }

    @PermissionCallback
    private void onNotificationsResult(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", notificationsGranted());
        call.resolve(result);
    }

    /** Everything the diagnostics panel needs, in one call. */
    @PluginMethod
    public void status(PluginCall call) {
        Context context = getContext();
        JSObject result = new JSObject();
        result.put("notificationsGranted", notificationsGranted());

        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        boolean unrestricted = power != null
            && power.isIgnoringBatteryOptimizations(context.getPackageName());
        result.put("batteryUnrestricted", unrestricted);

        boolean fullScreen = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager notifications =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            fullScreen = notifications != null && notifications.canUseFullScreenIntent();
        }
        result.put("fullScreenIntentAllowed", fullScreen);

        boolean offlineMap;
        try (AssetFileDescriptor map = context.getAssets().openFd(MapDataPlugin.ASSET)) {
            offlineMap = true;
        } catch (IOException e) {
            offlineMap = false;
        }
        result.put("offlineMap", offlineMap);

        result.put("sdk", Build.VERSION.SDK_INT);
        result.put("release", Build.VERSION.RELEASE);
        result.put("manufacturer", Build.MANUFACTURER);
        result.put("model", Build.MODEL);
        call.resolve(result);
    }

    /** Opens Para Po's page in Android Settings (battery, permissions). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    /**
     * Android 14+: opens the "full-screen notifications" switch for Para Po,
     * which lets the alarm wake the screen. Sideloaded apps start without it.
     */
    @PluginMethod
    public void openFullScreenIntentSettings(PluginCall call) {
        Intent intent;
        if (Build.VERSION.SDK_INT >= 34) {
            intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        }
        intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    /**
     * Starts the alarm: { ringtone, title, body, crescendo }.
     * Safe to call again (restarts with the new sound).
     */
    @PluginMethod
    public void startAlarm(PluginCall call) {
        String ringtone = call.getString("ringtone", "jeepney");
        String title = call.getString("title", "Para po!");
        String body = call.getString("body", "You're near your stop.");
        boolean crescendo = Boolean.TRUE.equals(call.getBoolean("crescendo", true));
        Context context = getContext();

        stopEverything();
        showOverLockScreen(true);
        postAlarmNotification(context, title, body);
        vibrate(context);
        try {
            playSound(context, ringtone, crescendo);
        } catch (Exception error) {
            // Notification and vibration still alert the rider.
            call.reject("Could not play the alarm sound", error);
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void stopAlarm(PluginCall call) {
        stopEverything();
        showOverLockScreen(false);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        stopEverything();
    }

    private void playSound(Context context, String ringtone, boolean crescendo) throws Exception {
        int resId = context.getResources().getIdentifier(
            "ringtone_" + ringtone, "raw", context.getPackageName());
        if (resId == 0) {
            resId = context.getResources().getIdentifier(
                "ringtone_jeepney", "raw", context.getPackageName());
        }
        MediaPlayer mp = new MediaPlayer();
        // USAGE_ALARM: alarm volume, plays in silent and vibrate mode.
        mp.setAudioAttributes(new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
        mp.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK);
        Uri uri = Uri.parse("android.resource://" + context.getPackageName() + "/" + resId);
        mp.setDataSource(context, uri);
        mp.setLooping(true);
        mp.prepare();
        final float start = crescendo ? CRESCENDO_FROM : 1f;
        mp.setVolume(start, start);
        mp.start();
        player = mp;
        if (crescendo) rampVolume(mp, start, System.currentTimeMillis());
    }

    /** Builds up from 55% to full volume over 8 s, so it isn't a shock. */
    private void rampVolume(final MediaPlayer mp, final float from, final long startedAt) {
        handler.postDelayed(() -> {
            if (player != mp) return;
            float k = Math.min(1f, (System.currentTimeMillis() - startedAt) / (float) CRESCENDO_MS);
            float volume = from + (1f - from) * k;
            mp.setVolume(volume, volume);
            if (k < 1f) rampVolume(mp, from, startedAt);
        }, 250);
    }

    private Vibrator vibrator(Context context) {
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager manager =
                (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return manager != null ? manager.getDefaultVibrator() : null;
        }
        return (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private void vibrate(Context context) {
        Vibrator v = vibrator(context);
        if (v == null || !v.hasVibrator()) return;
        if (Build.VERSION.SDK_INT < 26) {
            // Android 7: no VibrationEffect yet.
            v.vibrate(VIBRATION, 1);
            return;
        }
        AudioAttributes alarm = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .build();
        v.vibrate(VibrationEffect.createWaveform(VIBRATION, 1), alarm);
    }

    private void postAlarmNotification(Context context, String title, String body) {
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26 && manager.getNotificationChannel(ALARM_CHANNEL) == null) {
            NotificationChannel channel = new NotificationChannel(
                ALARM_CHANNEL, "Stop alarm", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Rings when you're near your stop");
            // We play the sound and vibration ourselves, as an alarm.
            channel.setSound(null, null);
            channel.enableVibration(false);
            channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(channel);
        }
        Intent open = new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(
            context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, ALARM_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_parapo)
            .setColor(0xFFB3121F)
            .setContentTitle(title)
            .setContentText(body)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(pending)
            // Its own group: otherwise Android auto-groups it with the trip
            // notification, marks it SILENT as a group child, and then won't
            // launch the full-screen intent (found on an Android 16 emulator).
            .setGroup(ALARM_GROUP)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_ALL)
            // Wakes the screen and opens Para Po over the lock screen.
            .setFullScreenIntent(pending, true);
        manager.notify(ALARM_NOTIFICATION_ID, builder.build());
    }

    /** While ringing, Para Po may appear over the lock screen and wake it. */
    private void showOverLockScreen(final boolean show) {
        final Activity activity = getActivity();
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= 27) {
                activity.setShowWhenLocked(show);
                activity.setTurnScreenOn(show);
            } else if (show) {
                activity.getWindow().addFlags(
                    WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                        | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
            } else {
                activity.getWindow().clearFlags(
                    WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                        | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
            }
        });
    }

    private void stopEverything() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) {
            try {
                player.stop();
            } catch (IllegalStateException ignored) {
                // Already stopped.
            }
            player.release();
            player = null;
        }
        Vibrator v = vibrator(getContext());
        if (v != null) v.cancel();
        NotificationManager manager =
            (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.cancel(ALARM_NOTIFICATION_ID);
    }
}
