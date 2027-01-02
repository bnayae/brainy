package com.eshet.byebored;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.function.Consumer;

/**
 * Listens to one sentence with the recognizer of the phone, for the search in the menu and for the box of suggestions, which
 * listens to one sentence after another (apps/web/src/voice.ts).
 * It keeps no sound and sends nothing by itself. When the phone knows the language on the device, that is the one used, and
 * the sound stays there. Otherwise the recognizer of the phone decides, and it may send the sound to its maker.
 * The microphone is asked for only when somebody presses it.
 */
@CapacitorPlugin(name = "Ears", permissions = @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }))
public class Ears extends Plugin {

    private static final int GUESSES = 3;
    /** The phone usually says at once what it knows. If it doesn't, one doesn't wait for it. */
    private static final long KNOWS_MS = 1200;

    /** Everything below is touched only on the main thread, as the recognizer asks for. */
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer ear;
    /** The turn that is listened to, or 0. */
    private int turn;
    /** The phone shows its question about the microphone, which also covers the app for a moment. */
    private boolean asksLeave;
    /** The app isn't on the screen, and then no turn begins. */
    private boolean away;
    /** Does the phone know the language on the device? Null until it was asked. */
    private Boolean stays;

    @PluginMethod
    public void ready(PluginCall call) {
        Context context = getContext();
        boolean can = mayAsk(context) && SpeechRecognizer.isRecognitionAvailable(context);
        if (!can && mayAsk(context) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            can = SpeechRecognizer.isOnDeviceRecognitionAvailable(context);
        }
        call.resolve(new JSObject().put("can", can));
    }

    /** A build without the search by voice has no permission to ask for, and then there is no microphone in the menu either. */
    private static boolean mayAsk(Context context) {
        try {
            String[] asks = context
                .getPackageManager()
                .getPackageInfo(context.getPackageName(), PackageManager.GET_PERMISSIONS)
                .requestedPermissions;
            return asks != null && Arrays.asList(asks).contains(Manifest.permission.RECORD_AUDIO);
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        int mine = call.getInt("turn", 0);
        main.post(() -> {
            silence();
            turn = mine;
            if (away) {
                call.resolve();
                turn = 0;
                end(mine, "silence");
            } else if (getPermissionState("microphone") == PermissionState.GRANTED) listen(call);
            else {
                asksLeave = true;
                requestPermissionForAlias("microphone", call, "answered");
            }
        });
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        main.post(() -> {
            asksLeave = false;
            if (getPermissionState("microphone") == PermissionState.GRANTED) {
                listen(call);
                return;
            }
            call.resolve();
            end(call.getInt("turn", 0), "denied");
        });
    }

    @PluginMethod
    public void drop(PluginCall call) {
        int mine = call.getInt("turn", 0);
        main.post(() -> {
            if (mine == turn) silence();
            call.resolve();
        });
    }

    /** Nobody is listened to while the app isn't on the screen. */
    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        away = !asksLeave;
        if (turn == 0 || asksLeave) return;
        int mine = turn;
        silence();
        end(mine, "silence");
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        away = false;
    }

    @Override
    protected void handleOnDestroy() {
        silence();
        super.handleOnDestroy();
    }

    private void silence() {
        turn = 0;
        if (ear == null) return;
        ear.destroy();
        ear = null;
    }

    private void listen(PluginCall call) {
        call.resolve();
        int mine = call.getInt("turn", 0);
        // Whoever left while the phone asked for permission isn't listened to.
        if (mine != turn) return;
        String language = call.getString("language", "he-IL");
        Intent words = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, GUESSES);
        if (stays != null) open(mine, words);
        else if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())
        ) ask(mine, words, language);
        else {
            stays = false;
            open(mine, words);
        }
    }

    /** Asks the phone if it already has the language on the device. Nothing is downloaded. */
    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private void ask(int mine, Intent words, String language) {
        SpeechRecognizer asked = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
        Runnable[] late = new Runnable[1];
        boolean[] done = new boolean[1];
        Consumer<Boolean> go = (knows) -> {
            if (done[0]) return;
            done[0] = true;
            main.removeCallbacks(late[0]);
            asked.destroy();
            stays = knows;
            if (mine == turn) open(mine, words);
        };
        late[0] = () -> go.accept(false);
        main.postDelayed(late[0], KNOWS_MS);
        asked.checkRecognitionSupport(
            words,
            getContext().getMainExecutor(),
            new RecognitionSupportCallback() {
                @Override
                public void onSupportResult(@NonNull RecognitionSupport support) {
                    go.accept(has(support.getInstalledOnDeviceLanguages(), language));
                }

                @Override
                public void onError(int error) {
                    go.accept(false);
                }
            }
        );
    }

    /** Hebrew also has an old name, and some phones still use it. */
    private static boolean has(List<String> languages, String language) {
        String name = Locale.forLanguageTag(language).getLanguage();
        for (String one : languages) if (Locale.forLanguageTag(one.replace('_', '-')).getLanguage().equals(name)) return true;
        return false;
    }

    private void open(int mine, Intent words) {
        Context context = getContext();
        boolean only = !SpeechRecognizer.isRecognitionAvailable(context);
        boolean here = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && (only || Boolean.TRUE.equals(stays));
        ear = here ? SpeechRecognizer.createOnDeviceSpeechRecognizer(context) : SpeechRecognizer.createSpeechRecognizer(context);
        ear.setRecognitionListener(new Turn(mine, here));
        ear.startListening(words);
    }

    private void tell(int mine, String kind, JSObject more) {
        notifyListeners("ears", more.put("turn", mine).put("kind", kind));
    }

    private void end(int mine, String why) {
        JSObject more = new JSObject();
        if (why != null) more.put("why", why);
        tell(mine, "end", more);
    }

    private class Turn implements RecognitionListener {

        private final int mine;
        private final boolean here;

        Turn(int mine, boolean here) {
            this.mine = mine;
            this.here = here;
        }

        private boolean over() {
            return mine != turn;
        }

        private void words(Bundle results, boolean last) {
            ArrayList<String> guesses = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (guesses == null || guesses.isEmpty()) return;
            JSArray all = new JSArray();
            for (String guess : guesses) all.put(guess);
            tell(mine, "words", new JSObject().put("words", all).put("last", last));
        }

        @Override
        public void onReadyForSpeech(Bundle params) {
            if (!over()) tell(mine, "open", new JSObject().put("stays", here));
        }

        @Override
        public void onPartialResults(Bundle results) {
            if (!over()) words(results, false);
        }

        @Override
        public void onResults(Bundle results) {
            if (over()) return;
            words(results, true);
            silence();
            end(mine, null);
        }

        @Override
        public void onError(int error) {
            if (over()) return;
            silence();
            end(mine, reason(error));
        }

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float loud) {}

        @Override
        public void onBufferReceived(byte[] sound) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onEvent(int kind, Bundle params) {}
    }

    /** The names that apps/web/src/voice.ts knows. */
    private static String reason(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "denied";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER:
            case SpeechRecognizer.ERROR_SERVER_DISCONNECTED:
                return "network";
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "silence";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                return "language";
            default:
                return "busy";
        }
    }
}
