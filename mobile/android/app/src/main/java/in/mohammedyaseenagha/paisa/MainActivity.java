package in.mohammedyaseenagha.paisa;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The app's own native code: the home-screen widget's bridge, and saving passwords.
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(CredentialsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
