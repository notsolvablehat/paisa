package in.mohammedyaseenagha.paisa;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the app redraw the home-screen widget right after it saves a new number (mobile/src/widget.ts). */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void refresh(PluginCall call) {
        SafeToSpendWidget.refreshAll(getContext());
        call.resolve();
    }
}
