package com.eshet.byebored;

import android.util.Log;
import androidx.annotation.Nullable;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManager;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
import com.google.android.play.core.assetpacks.AssetPackState;
import com.google.android.play.core.assetpacks.AssetPackStateUpdateListener;
import com.google.android.play.core.assetpacks.model.AssetPackStatus;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The parts of the game that aren't in the install: Google Play keeps them and brings them (Play Asset Delivery).
 * The other side is packages/world/src/later.ts.
 */
@CapacitorPlugin(name = "Later")
public class LaterPlugin extends Plugin {

    private static final String TAG = "Later";
    /** What split.mjs took out of the install. In a build that wasn't split there is no such file, and all is here. */
    private static final String LIST = "public/in-parts.json";

    private AssetPackManager packs;
    /** The part of every file that isn't in the install, by the file's address. Doesn't change after `load`. */
    private Map<String, String> partOf = Collections.emptyMap();
    private final Map<String, List<PluginCall>> waiting = new HashMap<>();
    private final AssetPackStateUpdateListener listener = this::onState;

    @Override
    public void load() {
        packs = AssetPackManagerFactory.getInstance(getContext());
        packs.registerListener(listener);
        partOf = readList();
    }

    @Override
    protected void handleOnDestroy() {
        packs.unregisterListener(listener);
    }

    private Map<String, String> readList() {
        Map<String, String> parts = new HashMap<>();
        try (InputStream in = getContext().getAssets().open(LIST)) {
            byte[] bytes = new byte[in.available()];
            int at = 0;
            for (int n; at < bytes.length && (n = in.read(bytes, at, bytes.length - at)) > 0; ) at += n;
            JSONObject list = new JSONObject(new String(bytes, 0, at, StandardCharsets.UTF_8));
            for (Iterator<String> it = list.keys(); it.hasNext(); ) {
                String part = it.next();
                JSONArray files = list.getJSONArray(part);
                for (int i = 0; i < files.length(); i++) parts.put("/" + files.getString(i), part);
            }
        } catch (FileNotFoundException e) {
            // Everything is in the install.
        } catch (IOException | JSONException e) {
            Log.e(TAG, "The list of parts can't be read", e);
        }
        return parts;
    }

    /** Whether the file belongs to a part, and so is not in the install. */
    boolean isLater(@Nullable String path) {
        return partOf.containsKey(path);
    }

    /** The file on this phone. Null when its part didn't come yet. */
    @Nullable
    File find(String path) {
        String part = partOf.get(path);
        AssetPackLocation at = part == null ? null : packs.getPackLocation(part);
        String folder = at == null ? null : at.assetsPath();
        if (folder == null) return null;
        File file = new File(folder, path);
        return file.isFile() ? file : null;
    }

    /** All of it, and of this version: right after an update the files of the one before may still lie there. */
    private boolean isHere(String part) {
        for (Map.Entry<String, String> file : partOf.entrySet()) {
            if (file.getValue().equals(part) && find(file.getKey()) == null) return false;
        }
        return true;
    }

    @PluginMethod
    public void here(PluginCall call) {
        call.resolve(new JSObject().put("here", isHere(call.getString("part", ""))));
    }

    /** Settles when the part is whole on this phone, or can't come now. It is safe to ask for one that is on its way. */
    @PluginMethod
    public void bring(PluginCall call) {
        String part = call.getString("part", "");
        if (isHere(part)) {
            call.resolve();
            return;
        }
        synchronized (waiting) {
            List<PluginCall> calls = waiting.get(part);
            if (calls == null) waiting.put(part, calls = new ArrayList<>());
            calls.add(call);
        }
        packs
            .fetch(Collections.singletonList(part))
            .addOnSuccessListener((states) -> {
                AssetPackState state = states.packStates().get(part);
                if (state != null) onState(state);
            })
            .addOnFailureListener((e) -> settle(part, String.valueOf(e.getMessage())));
    }

    private void onState(AssetPackState state) {
        String part = state.name();
        switch (state.status()) {
            case AssetPackStatus.COMPLETED:
                settle(part, null);
                break;
            case AssetPackStatus.FAILED:
            case AssetPackStatus.CANCELED:
            // Play asks a grown-up only about parts of more than 200 MB, or in an app that it doesn't know. Ours are neither.
            case AssetPackStatus.WAITING_FOR_WIFI:
            case AssetPackStatus.REQUIRES_USER_CONFIRMATION:
                settle(part, "status " + state.status() + ", error " + state.errorCode());
                break;
            default:
                long all = state.totalBytesToDownload();
                double share = all > 0 ? Math.min(0.99, (double) state.bytesDownloaded() / all) : 0;
                notifyListeners("share", new JSObject().put("part", part).put("share", share));
        }
    }

    private void settle(String part, @Nullable String problem) {
        List<PluginCall> calls;
        synchronized (waiting) {
            calls = waiting.remove(part);
        }
        if (calls == null) return;
        if (problem != null) Log.w(TAG, part + " didn't come: " + problem);
        for (PluginCall call : calls) {
            if (problem == null) call.resolve();
            else call.reject(problem);
        }
    }
}
