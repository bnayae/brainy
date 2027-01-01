package com.eshet.byebored;

import android.net.Uri;
import android.os.SystemClock;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.PluginHandle;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Gives the page the files that came after the install, at the same addresses as if they were in it. */
public class LaterClient extends BridgeWebViewClient {

    /** When the drawing part was last gone. The screen starts over with a new client, so it is kept for all of them. */
    private static long lastGone = 0;

    private final Bridge bridge;

    public LaterClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        PluginHandle handle = bridge.getPlugin("Later");
        if (handle == null || !bridge.getHost().equalsIgnoreCase(url.getHost())) return super.shouldInterceptRequest(view, request);
        LaterPlugin later = (LaterPlugin) handle.getInstance();
        String path = url.getPath();
        if (!later.isLater(path)) return super.shouldInterceptRequest(view, request);
        File file = later.find(path);
        if (file != null) {
            try {
                Map<String, String> headers = new HashMap<>();
                headers.put("Content-Length", String.valueOf(file.length()));
                headers.put("Cache-Control", "no-cache");
                return answer(typeOf(path), 200, "OK", headers, new FileInputStream(file));
            } catch (IOException e) {
                // It was taken away this very moment.
            }
        }
        return answer("text/plain", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    /**
     * Android took away the part of the web view that draws, mostly for want of memory. Nobody handles that by itself, and
     * then the whole app is closed. Here the game starts over, and only when that doesn't help does the app close.
     */
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        super.onRenderProcessGone(view, detail);
        long now = SystemClock.elapsedRealtime();
        boolean again = lastGone != 0 && now - lastGone < 60_000;
        lastGone = now;
        Log.e("Byebored", "onRenderProcessGone: " + (detail.didCrash() ? "it fell" : "it was taken away") + (again ? ", again" : ""));
        if (again) return false;
        bridge.getActivity().recreate();
        return true;
    }

    private static WebResourceResponse answer(
        String type,
        int code,
        String reason,
        Map<String, String> headers,
        InputStream body
    ) {
        return new WebResourceResponse(type, null, code, reason, headers, body);
    }

    private static String typeOf(String path) {
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".avif")) return "image/avif";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".m4a")) return "audio/mp4";
        return "application/octet-stream";
    }
}
