package in.mohammedyaseenagha.paisa;

import android.os.CancellationSignal;
import androidx.core.content.ContextCompat;
import androidx.credentials.CreateCredentialResponse;
import androidx.credentials.CreatePasswordRequest;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.exceptions.CreateCredentialCancellationException;
import androidx.credentials.exceptions.CreateCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Offers to save the email and password to the phone's password manager after a successful sign-in or
 * sign-up (mobile/src/phone-extras.ts). The WebView's own autofill never asks: the app signs in with a
 * fetch and switches screens without a page load, so it never sees a form being submitted.
 */
@CapacitorPlugin(name = "Credentials")
public class CredentialsPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        String id = call.getString("id");
        String password = call.getString("password");
        if (id == null || id.isEmpty() || password == null || password.isEmpty()) {
            call.reject("id and password are required");
            return;
        }
        CredentialManager manager = CredentialManager.create(getContext());
        manager.createCredentialAsync(
            getActivity(),
            new CreatePasswordRequest(id, password),
            new CancellationSignal(),
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<CreateCredentialResponse, CreateCredentialException>() {
                @Override
                public void onResult(CreateCredentialResponse result) {
                    JSObject ret = new JSObject();
                    ret.put("saved", true);
                    call.resolve(ret);
                }

                @Override
                public void onError(CreateCredentialException e) {
                    // "Not now", already saved, or no password manager: not an error for the app.
                    JSObject ret = new JSObject();
                    ret.put("saved", false);
                    ret.put("reason", e instanceof CreateCredentialCancellationException ? "cancelled" : e.getType());
                    call.resolve(ret);
                }
            }
        );
    }
}
