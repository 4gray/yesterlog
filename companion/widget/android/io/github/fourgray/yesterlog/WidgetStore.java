package io.github.fourgray.yesterlog;

import android.content.Context;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONException;
import org.json.JSONObject;

/** The day the app left for the widget, and the login as ext/companion-vault/src/android.rs seals it. */
final class WidgetStore {
    private static final String STATE = "widget-day";
    private static final String LOGIN = "jira-login";
    private static final int NONCE = 12;
    private static final int TAG_BITS = 128;

    /** The text written last, or null. */
    static synchronized String read(Context context) {
        try {
            return new String(file(context).readFully(), StandardCharsets.UTF_8);
        } catch (IOException none) {
            return null;
        }
    }

    static synchronized void write(Context context, String text) throws IOException {
        AtomicFile file = file(context);
        if (text.isEmpty()) {
            file.delete();
            return;
        }
        FileOutputStream stream = file.startWrite();
        try {
            stream.write(text.getBytes(StandardCharsets.UTF_8));
            file.finishWrite(stream);
        } catch (IOException error) {
            file.failWrite(stream);
            throw error;
        }
    }

    /** Keeps a reading from Jira, unless the app wrote something newer meanwhile. */
    static synchronized void renew(Context context, String before, JSONObject next) throws IOException {
        if (before.equals(read(context))) write(context, next.toString());
    }

    /** Null when nobody is signed in. */
    static JSONObject login(Context context) throws IOException, GeneralSecurityException, JSONException {
        File file = new File(context.getNoBackupFilesDir(), LOGIN);
        if (!file.exists()) return null;
        byte[] sealed = Files.readAllBytes(file.toPath());
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        Key key = store.getKey(LOGIN, null);
        if (key == null || sealed.length < NONCE) return null;
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, Arrays.copyOf(sealed, NONCE)));
        return new JSONObject(new String(cipher.doFinal(sealed, NONCE, sealed.length - NONCE), StandardCharsets.UTF_8));
    }

    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getNoBackupFilesDir(), STATE));
    }

    private WidgetStore() {}
}
