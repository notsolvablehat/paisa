package in.mohammedyaseenagha.paisa;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONObject;

/**
 * Home-screen widget: today's safe-to-spend and a button that opens Quick add.
 *
 * The app writes the number with Capacitor Preferences (key "paisa.widget", which lands in the
 * "CapacitorStorage" SharedPreferences) each time the overview loads: {"day":"2026-12-13","amount":"₹1,250"}.
 * A number from an earlier day is not shown, since today's would differ.
 */
public class SafeToSpendWidget extends AppWidgetProvider {

    /** Redraws every placed widget; called by WidgetBridgePlugin after the app saves a new number. */
    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, SafeToSpendWidget.class));
        for (int id : ids) draw(context, manager, id);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) draw(context, manager, id);
    }

    private static void draw(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_safe_to_spend);

        String amount = "—";
        String note = "Open paisa to see today's number";
        try {
            SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = prefs.getString("paisa.widget", null);
            if (raw != null) {
                JSONObject saved = new JSONObject(raw);
                // "day" is paisa's today, which is India's date (APP_TZ in src/lib/dates.ts), not the phone's.
                SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                iso.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
                String today = iso.format(new Date());
                if (today.equals(saved.optString("day"))) {
                    amount = saved.optString("amount", amount);
                    note = saved.optString("note", "");
                }
            }
        } catch (Exception ignored) {
            // A damaged entry shows the empty state.
        }
        views.setTextViewText(R.id.widget_amount, amount);
        views.setTextViewText(R.id.widget_note, note);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent open = new Intent(context, MainActivity.class);
        views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, open, flags));

        Intent add = new Intent(Intent.ACTION_VIEW, Uri.parse("paisa://add/spend"), context, MainActivity.class);
        views.setOnClickPendingIntent(R.id.widget_add, PendingIntent.getActivity(context, 1, add, flags));

        manager.updateAppWidget(id, views);
    }
}
