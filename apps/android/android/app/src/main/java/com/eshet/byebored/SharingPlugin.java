package com.eshet.byebored;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Hands a picture that the player saw and chose over to the phone: to its own sheet, where one chooses where to, or to its
 * pictures. It needs no permission, sends nothing by itself and keeps no list of where things went.
 * The other side is apps/web/src/share/send.ts, which asks a grown-up first.
 */
@CapacitorPlugin(name = "Sharing")
public class SharingPlugin extends Plugin {

    private static final String JPEG = "image/jpeg";

    /** The sheet of the phone. The picture waits in the cache of the app, and the next one takes its place. */
    @PluginMethod
    public void send(PluginCall call) {
        try {
            File file = new File(getContext().getCacheDir(), "byebored.jpg");
            try (OutputStream out = new FileOutputStream(file)) {
                out.write(pictureOf(call));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent what = new Intent(Intent.ACTION_SEND)
                .setType(JPEG)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .putExtra(Intent.EXTRA_TEXT, call.getString("text", ""))
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            // So that the sheet itself can show the picture too.
            what.setClipData(ClipData.newRawUri(null, uri));
            getActivity().startActivity(Intent.createChooser(what, null));
            call.resolve();
        } catch (IOException | RuntimeException e) {
            call.reject("It can't be handed over");
        }
    }

    /** Among the pictures of the phone. An older Android asks where to, because there it would need a permission. */
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "byebored.jpg");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            Intent where = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(JPEG)
                .putExtra(Intent.EXTRA_TITLE, name);
            try {
                startActivityForResult(call, where, "chosen");
            } catch (RuntimeException e) {
                call.reject("It can't be kept");
            }
            return;
        }
        ContentResolver pictures = getContext().getContentResolver();
        ContentValues about = new ContentValues();
        about.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        about.put(MediaStore.Images.Media.MIME_TYPE, JPEG);
        about.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Byebored");
        Uri uri = null;
        try {
            uri = pictures.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, about);
            write(call, uri);
            call.resolve();
        } catch (IOException | RuntimeException e) {
            // Nothing half made stays among the pictures.
            if (uri != null) pictures.delete(uri, null, null);
            call.reject("It can't be kept");
        }
    }

    @ActivityCallback
    private void chosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null) {
            call.reject("Nothing was chosen", "none");
            return;
        }
        try {
            write(call, data.getData());
            call.resolve();
        } catch (IOException | RuntimeException e) {
            call.reject("It can't be kept");
        }
    }

    private void write(PluginCall call, Uri uri) throws IOException {
        if (uri == null) throw new IOException("There is no place for it");
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new IOException("There is no place for it");
            out.write(pictureOf(call));
        }
    }

    private static byte[] pictureOf(PluginCall call) {
        return Base64.decode(call.getString("picture", ""), Base64.DEFAULT);
    }
}
