package com.eshet.byebored;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Ears.class);
        registerPlugin(LaterPlugin.class);
        registerPlugin(SharingPlugin.class);
        registerPlugin(UpdatesPlugin.class);
        super.onCreate(savedInstanceState);
        getBridge().setWebViewClient(new LaterClient(getBridge()));
        EdgeToEdge.enable(this);
        // Back closes what is open in the game, and when nothing is, it leaves the app as on any other one.
        // The App plugin's own way stays inside the app forever.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView page = getBridge().getWebView();
                if (page.canGoBack()) page.goBack();
                else moveTaskToBack(true);
            }
        });
    }
}
