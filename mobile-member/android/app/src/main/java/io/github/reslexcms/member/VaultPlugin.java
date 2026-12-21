package io.github.reslexcms.member;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Vault for the web app: get / set / remove of the names allowed by
 * {@link Vault#KEYS}. Available to the app's own pages only (Capacitor
 * serves them from the APK; other origins are opened in the browser).
 */
@CapacitorPlugin(name = "Vault")
public class VaultPlugin extends Plugin {

    private String name(PluginCall call) {
        String key = call.getString("key", "");

        if (!Vault.allowed(key)) {
            call.reject("This name is not kept in the vault");

            return null;
        }

        return key;
    }

    @PluginMethod
    public void get(PluginCall call) {
        String key = name(call);

        if (key != null) {
            JSObject r = new JSObject();
            String value = Vault.get(getContext(), key);
            if (value != null) {
                r.put("value", value); // no value: the field is missing (undefined in JavaScript)
            }
            call.resolve(r);
        }
    }

    @PluginMethod
    public void set(PluginCall call) {
        String key = name(call);

        if (key == null) {
            return;
        }

        String value = call.getString("value", "");

        if (value.length() > 4096) {
            call.reject("Value too long");
        } else if (Vault.set(getContext(), key, value)) {
            call.resolve();
        } else {
            call.reject("Cannot encrypt");
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String key = name(call);

        if (key != null) {
            Vault.remove(getContext(), key);
            call.resolve();
        }
    }
}
