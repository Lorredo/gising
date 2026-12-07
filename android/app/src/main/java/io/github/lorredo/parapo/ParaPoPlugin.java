package io.github.lorredo.parapo;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.AssetFileDescriptor;
import android.location.Location;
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
import android.util.Log;
import android.view.WindowManager;

import androidx.core.app.NotificationCompat;
import androidx.localbroadcastmanager.content.LocalBroadcastManager;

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
 * Gising's own native bits: notification permission (Android 13+), a status
 * report for the in-app diagnostics, a shortcut to the app's settings, and
 * the alarm itself.
 *
 * The alarm rings like a clock alarm: alarm volume (so it rings in silent and
 * vibrate mode), vibration, and a full-screen notification that wakes the
 * screen and shows Gising over the lock screen, where "I'm getting off"
 * works without unlocking.
 *
 * During a trip it also watches for the stop natively (armTrip): with the
 * screen off, a real phone deep-sleeps between GPS readings and the WebView's
 * JavaScript, where the main geofence lives, may not run in time. A partial
 * wake lock keeps the CPU up for that JavaScript, and a simple native check
 * on the same readings rings the alarm even if the WebView is asleep.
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

    /**
     * The readings the background-geolocation service broadcasts in-process
     * (BackgroundGeolocationService.ACTION_BROADCAST, which is package-private).
     */
    static final String LOCATION_BROADCAST =
        "com.equimaps.capacitor_background_geolocation.broadcast";
    /** Readings less accurate than this don't count. */
    static final float MAX_ACCURACY_M = 100f;
    /** Inside the radius this many readings in a row rings (filters glitches). */
    static final int INSIDE_READINGS_TO_RING = 2;
    private static final long TRIP_WAKE_LOCK_MS = 4L * 60 * 60 * 1000;

    private MediaPlayer player;
    private String playingRingtone;
    private BroadcastReceiver tripReceiver;
    private PowerManager.WakeLock tripWakeLock;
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

    /** Opens Gising's page in Android Settings (battery, permissions). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    /**
     * Android 14+: opens the "full-screen notifications" switch for Gising,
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
     * Safe to call again: the same ringtone keeps ringing (the native trip
     * check may have started it already); a different one restarts.
     */
    @PluginMethod
    public void startAlarm(PluginCall call) {
        String ringtone = call.getString("ringtone", "jeepney");
        String title = call.getString("title", "Gising!");
        String body = call.getString("body", "You're near your stop.");
        boolean crescendo = Boolean.TRUE.equals(call.getBoolean("crescendo", true));
        try {
            ring(ringtone, title, body, crescendo);
        } catch (Exception error) {
            // Notification and vibration still alert the rider.
            call.reject("Could not play the alarm sound", error);
            return;
        }
        call.resolve();
    }

    private void ring(String ringtone, String title, String body, boolean crescendo)
        throws Exception {
        if (player != null && ringtone.equals(playingRingtone)) return;
        Context context = getContext();
        stopEverything();
        showOverLockScreen(true);
        postAlarmNotification(context, title, body);
        vibrate(context);
        playSound(context, ringtone, crescendo);
        playingRingtone = ringtone;
    }

    /**
     * A trip started: { lat, lng, radiusM, ringtone, title, body }. Holds a
     * partial wake lock and rings natively once the rider is inside the
     * radius, after having been outside it. Calling it again replaces the
     * previous trip. Fires "tripAlarm" when it rings.
     */
    @PluginMethod
    public void armTrip(PluginCall call) {
        Double lat = call.getDouble("lat");
        Double lng = call.getDouble("lng");
        Double radius = call.getDouble("radiusM");
        if (lat == null || lng == null || radius == null) {
            call.reject("lat, lng and radiusM are required");
            return;
        }
        final String ringtone = call.getString("ringtone", "jeepney");
        final String title = call.getString("title", "Gising!");
        final String body = call.getString("body", "You're near your stop.");
        disarm();

        Context context = getContext();
        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (power != null) {
            tripWakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "gising:trip");
            tripWakeLock.setReferenceCounted(false);
            tripWakeLock.acquire(TRIP_WAKE_LOCK_MS);
        }

        final StopWatch watch = new StopWatch(lat, lng, radius.floatValue());
        tripReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent intent) {
                Location location = intent.getParcelableExtra("location");
                if (location == null || !watch.onReading(location)) return;
                // Rang: stop watching; the wake lock stays until the trip ends.
                Log.i("Gising", "Native stop check: near the stop, ringing");
                LocalBroadcastManager.getInstance(c).unregisterReceiver(this);
                if (tripReceiver == this) tripReceiver = null;
                try {
                    ring(ringtone, title, body, true);
                } catch (Exception ignored) {
                    // Notification and vibration still alert the rider.
                }
                notifyListeners("tripAlarm", new JSObject(), true);
            }
        };
        LocalBroadcastManager.getInstance(context)
            .registerReceiver(tripReceiver, new IntentFilter(LOCATION_BROADCAST));
        call.resolve();
    }

    /** The trip ended or the stop moved: stop watching, release the wake lock. */
    @PluginMethod
    public void disarmTrip(PluginCall call) {
        disarm();
        call.resolve();
    }

    private void disarm() {
        if (tripReceiver != null) {
            LocalBroadcastManager.getInstance(getContext()).unregisterReceiver(tripReceiver);
            tripReceiver = null;
        }
        if (tripWakeLock != null) {
            if (tripWakeLock.isHeld()) tripWakeLock.release();
            tripWakeLock = null;
        }
    }

    /**
     * The native stop check, deliberately simpler than the JavaScript
     * geofence: arm after one good reading outside the radius, then ring
     * after INSIDE_READINGS_TO_RING good readings in a row inside it.
     */
    static final class StopWatch {
        private final double lat;
        private final double lng;
        private final float radiusM;
        private boolean armed = false;
        private int insideInARow = 0;

        StopWatch(double lat, double lng, float radiusM) {
            this.lat = lat;
            this.lng = lng;
            this.radiusM = radiusM;
        }

        /** True when it's time to ring. */
        boolean onReading(Location location) {
            if (!location.hasAccuracy() || location.getAccuracy() > MAX_ACCURACY_M) return false;
            float[] distance = new float[1];
            Location.distanceBetween(
                location.getLatitude(), location.getLongitude(), lat, lng, distance);
            return step(distance[0]);
        }

        boolean step(float distanceM) {
            if (distanceM > radiusM) {
                armed = true;
                insideInARow = 0;
                return false;
            }
            if (!armed) return false;
            insideInARow++;
            return insideInARow >= INSIDE_READINGS_TO_RING;
        }
    }

    @PluginMethod
    public void stopAlarm(PluginCall call) {
        stopEverything();
        showOverLockScreen(false);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        disarm();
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
            // Wakes the screen and opens Gising over the lock screen.
            .setFullScreenIntent(pending, true);
        manager.notify(ALARM_NOTIFICATION_ID, builder.build());
    }

    /** While ringing, Gising may appear over the lock screen and wake it. */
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
        playingRingtone = null;
        Vibrator v = vibrator(getContext());
        if (v != null) v.cancel();
        NotificationManager manager =
            (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.cancel(ALARM_NOTIFICATION_ID);
    }
}
