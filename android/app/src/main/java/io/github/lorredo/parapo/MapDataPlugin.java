package io.github.lorredo.parapo;

import android.content.res.AssetFileDescriptor;
import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.FileInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The offline street map. The Mega Manila map file (PMTiles) ships inside the
 * APK as an uncompressed asset, and the map reads it in small pieces through
 * {@link #read}: the file's header and directories first, then one piece per
 * map tile.
 *
 * Why not let the WebView fetch it like the website does: Capacitor's local
 * server answers range requests with the rest of the file instead of the
 * bytes asked for (capacitor#8371), and the file is 38 MB.
 *
 * When the APK was built without the file (CI can skip it), {@link #info}
 * says so and the app streams the map from the website instead.
 */
@CapacitorPlugin(name = "MapData")
public class MapDataPlugin extends Plugin {

    private static final String TAG = "ParaPoMap";
    static final String ASSET = "map/mega-manila.pmtiles";
    /** pmtiles asks for 16 KB headers, directories and single tiles. */
    private static final int MAX_READ = 8 * 1024 * 1024;

    /** Reads run off the plugin thread, so the alarm calls never wait. */
    private final ExecutorService reader = Executors.newFixedThreadPool(2);

    private AssetFileDescriptor file;
    private FileInputStream stream;
    private FileChannel channel;
    private boolean missing;

    /** Opens the asset once; null when the APK doesn't have it. */
    private synchronized FileChannel channel() throws IOException {
        if (channel != null) return channel;
        if (missing) return null;
        try {
            // Only works for uncompressed assets: see noCompress in build.gradle.
            file = getContext().getAssets().openFd(ASSET);
        } catch (IOException e) {
            missing = true;
            Log.w(TAG, "No offline map in this build: " + e.getMessage());
            return null;
        }
        stream = file.createInputStream();
        channel = stream.getChannel();
        return channel;
    }

    /** Resolves { available, bytes }. */
    @PluginMethod
    public void info(PluginCall call) {
        reader.execute(() -> {
            try {
                FileChannel ch = channel();
                JSObject result = new JSObject();
                result.put("available", ch != null);
                result.put("bytes", ch != null ? file.getLength() : 0);
                call.resolve(result);
            } catch (IOException e) {
                call.reject("Couldn't open the offline map", e);
            }
        });
    }

    /** { offset, length } → { data: base64 }, cut short at the end of the file. */
    @PluginMethod
    public void read(PluginCall call) {
        Double offsetArg = call.getDouble("offset");
        Integer lengthArg = call.getInt("length");
        if (offsetArg == null || lengthArg == null || offsetArg < 0 || lengthArg <= 0
                || lengthArg > MAX_READ) {
            call.reject("Bad map read: offset " + offsetArg + ", length " + lengthArg);
            return;
        }
        long offset = offsetArg.longValue();
        int length = lengthArg;
        reader.execute(() -> {
            try {
                FileChannel ch = channel();
                if (ch == null) {
                    call.reject("No offline map in this build", "NO_MAP");
                    return;
                }
                long size = file.getLength();
                int n = (int) Math.max(0, Math.min(length, size - offset));
                ByteBuffer buffer = ByteBuffer.allocate(n);
                long position = file.getStartOffset() + offset;
                while (buffer.hasRemaining()) {
                    int got = ch.read(buffer, position + buffer.position());
                    if (got < 0) break;
                }
                JSObject result = new JSObject();
                result.put("data", Base64.encodeToString(buffer.array(), 0, buffer.position(), Base64.NO_WRAP));
                call.resolve(result);
            } catch (IOException e) {
                call.reject("Couldn't read the offline map", e);
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        reader.shutdownNow();
        synchronized (this) {
            try {
                if (stream != null) stream.close();
                if (file != null) file.close();
            } catch (IOException ignored) {
                // Closing on the way out; nothing to do.
            }
            channel = null;
            stream = null;
            file = null;
        }
    }
}
