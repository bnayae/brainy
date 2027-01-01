package com.eshet.byebored;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Whether Google Play has a newer version of the app for whoever plays here, and the way to it.
 * The other side is apps/web/src/about/version.ts.
 */
@CapacitorPlugin(name = "Updates")
public class UpdatesPlugin extends Plugin {

    private static final String PLAY = "com.android.vending";

    /** Fails without the net, and when the app didn't come from Google Play. Nothing is said to the player then. */
    @PluginMethod
    public void newer(PluginCall call) {
        AppUpdateManagerFactory
            .create(getContext())
            .getAppUpdateInfo()
            .addOnSuccessListener((info) ->
                call.resolve(
                    new JSObject().put("newer", info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE)
                )
            )
            .addOnFailureListener((e) -> call.reject(String.valueOf(e.getMessage())));
    }

    /** The page of the app in Google Play itself, where the button to update is. Never a browser. */
    @PluginMethod
    public void open(PluginCall call) {
        Uri page = Uri.parse("market://details?id=" + getContext().getPackageName());
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, page).setPackage(PLAY));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("There is no Google Play here");
        }
    }
}
