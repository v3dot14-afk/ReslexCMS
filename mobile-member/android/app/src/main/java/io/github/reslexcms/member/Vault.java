package io.github.reslexcms.member;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Secrets of the app (the member session token) encrypted with AES-256-GCM.
 * The key lives in the Android Keystore and cannot be read out of the phone;
 * the encrypted values are kept in the "ReslexVault" shared preferences.
 *
 * Only the names in {@link #KEYS} are accepted, so the web app cannot use
 * the vault as a general store.
 */
public final class Vault {

    static final String PREFS = "ReslexVault";
    static final String ALIAS = "reslex_member_v1";
    static final String[] KEYS = {"rc_token"};

    private Vault() {
    }

    static boolean allowed(String key) {
        for (String k : KEYS) {
            if (k.equals(key)) {
                return true;
            }
        }

        return false;
    }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);

        if (ks.containsAlias(ALIAS)) {
            return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        }

        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());

        return gen.generateKey();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /**
     * @return the value, or null when there is none or it cannot be decrypted
     */
    static synchronized String get(Context context, String name) {
        String stored = prefs(context).getString(name, null);

        if (stored == null) {
            return null;
        }

        try {
            byte[] all = Base64.decode(stored, Base64.NO_WRAP);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, 12));
            // The name is bound to the value: a value cannot be moved to another name.
            c.updateAAD(name.getBytes(StandardCharsets.UTF_8));

            return new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) {
            // The Keystore key is gone (e.g. the lock screen was reset): sign in again.
            prefs(context).edit().remove(name).apply();

            return null;
        }
    }

    static synchronized boolean set(Context context, String name, String value) {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            c.updateAAD(name.getBytes(StandardCharsets.UTF_8));
            byte[] iv = c.getIV();
            byte[] ct = c.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] all = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, all, 0, iv.length);
            System.arraycopy(ct, 0, all, iv.length, ct.length);

            return prefs(context).edit().putString(name, Base64.encodeToString(all, Base64.NO_WRAP)).commit();
        } catch (Exception e) {
            return false;
        }
    }

    static synchronized void remove(Context context, String name) {
        prefs(context).edit().remove(name).apply();
    }

    /**
     * Moves a token saved by an older version in plain text (Capacitor
     * Preferences) into the vault.
     */
    static synchronized void migrate(Context context) {
        SharedPreferences plain = context.getApplicationContext().getSharedPreferences(CabinetWorker.PREFS, Context.MODE_PRIVATE);

        for (String name : KEYS) {
            String value = plain.getString(name, null);

            if (value != null) {
                if (value.isEmpty() || set(context, name, value)) {
                    plain.edit().remove(name).commit();
                }
            }
        }
    }
}
