package io.github.lorredo.parapo;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Para Po's own native bits: notification permission (Android 13+), a status
 * report for the in-app diagnostics, and a shortcut to the app's settings.
 * The alarm (ring with the screen locked) is added in phase A3.
 */
@CapacitorPlugin(
    name = "ParaPo",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class ParaPoPlugin extends Plugin {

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
}
