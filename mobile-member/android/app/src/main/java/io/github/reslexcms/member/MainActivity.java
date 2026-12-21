package io.github.reslexcms.member;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/**
 * The app window: a Capacitor WebView with the web app from www/.
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // A token from an older version (plain text) moves into the vault first.
        Vault.migrate(getApplicationContext());
        registerPlugin(VaultPlugin.class);
        super.onCreate(savedInstanceState);
        CabinetWorker.schedule(getApplicationContext());
    }
}
