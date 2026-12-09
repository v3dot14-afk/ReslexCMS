package io.github.reslexcms.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Checks the site for new tickets, chat messages and members while the app
 * is closed, about every 15 minutes (the shortest period Android allows),
 * and shows them as notifications.
 *
 * It reads the same settings as the web app (Capacitor Preferences keep
 * them in the "CapacitorStorage" shared preferences): rx_api is the API
 * address, rx_key the access key, rx_cursor the last seen events and rx_bg
 * is "0" when background checks are turned off. The cursor is shared, so
 * an event is announced only once, either here or in the app.
 */
public class ActivityWorker extends Worker {

    static final String WORK = "reslex-activity";
    static final String CHANNEL = "reslex_events";
    static final String PREFS = "CapacitorStorage";
    static final int SUMMARY_ID = 1;

    public ActivityWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    /**
     * Plans the periodic check; an existing plan is kept.
     */
    static void schedule(Context context) {
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(ActivityWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build();

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, request);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String api = prefs.getString("rx_api", "");
        String key = prefs.getString("rx_key", "");

        if (api.isEmpty() || key.isEmpty() || "0".equals(prefs.getString("rx_bg", "1"))) {
            return Result.success();
        }

        HttpURLConnection conn = null;

        try {
            JSONObject cursor = null;
            String saved = prefs.getString("rx_cursor", "");

            if (!saved.isEmpty()) {
                cursor = new JSONObject(saved);
            }

            String url = api + "?event=api&op=activity";

            if (cursor != null) {
                url += "&t=" + cursor.optLong("t") + "&c=" + cursor.optLong("c") + "&m=" + cursor.optLong("m");
            }

            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("X-Reslex-Key", key);
            conn.setRequestProperty("Accept", "application/json");

            int status = conn.getResponseCode();

            if (status == 401) {
                // The key was revoked or has expired: the app asks to sign in again.
                return Result.success();
            }

            if (status != 200) {
                return Result.retry();
            }

            JSONObject json = new JSONObject(read(conn.getInputStream()));

            if (!json.optBoolean("ok")) {
                return Result.success();
            }

            JSONObject next = json.optJSONObject("cursor");

            if (next != null) {
                prefs.edit().putString("rx_cursor", next.toString()).apply();
            }

            // The first check only remembers where we are.
            if (cursor != null) {
                show(context, json.optJSONArray("items"));
            }

            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;

        try {
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
        } finally {
            in.close();
        }

        return out.toString("UTF-8");
    }

    private static boolean russian() {
        return "ru".equals(Locale.getDefault().getLanguage());
    }

    static void channel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL,
                russian() ? "Заявки, чат и участники" : "Tickets, chat and members",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            NotificationManager nm = context.getSystemService(NotificationManager.class);

            if (nm != null) {
                nm.createNotificationChannel(ch);
            }
        }
    }

    private static void show(Context context, JSONArray items) {
        if (items == null || items.length() == 0) {
            return;
        }

        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        channel(context);

        NotificationManagerCompat nm = NotificationManagerCompat.from(context);
        int count = items.length();
        int from = Math.max(0, count - 5);

        for (int i = from; i < count; i++) {
            JSONObject item = items.optJSONObject(i);

            if (item == null) {
                continue;
            }

            String type = item.optString("type");
            int ref = item.optInt("ref");
            String title = item.optString("title");
            String text = item.optString("text");
            int id = (type.hashCode() * 31 + ref) & 0x7fffffff;

            if (id <= SUMMARY_ID) {
                id += 2;
            }

            NotificationCompat.Builder b = new NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_reslex)
                .setColor(0xFFD0021B)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setWhen(item.optLong("time") * 1000L)
                .setShowWhen(true)
                .setAutoCancel(true)
                .setGroup(WORK)
                .setContentIntent(open(context, type, ref, id));

            try {
                nm.notify(id, b.build());
            } catch (SecurityException e) {
                return;
            }
        }

        if (count > 1) {
            String summary = russian() ? "Новых событий: " + count : count + " new events";
            NotificationCompat.Builder s = new NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_reslex)
                .setColor(0xFFD0021B)
                .setContentTitle("ReslexCMS")
                .setContentText(summary)
                .setGroup(WORK)
                .setGroupSummary(true)
                .setAutoCancel(true)
                .setContentIntent(open(context, "", 0, SUMMARY_ID));

            try {
                nm.notify(SUMMARY_ID, s.build());
            } catch (SecurityException e) {
                // Permission withdrawn meanwhile.
            }
        }
    }

    // Opens the app on the event: the web app gets reslexcms://open?type=…&ref=…
    private static PendingIntent open(Context context, String type, int ref, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);

        if (!type.isEmpty()) {
            try {
                intent.setAction(Intent.ACTION_VIEW);
                intent.setData(Uri.parse("reslexcms://open?type=" + URLEncoder.encode(type, "UTF-8") + "&ref=" + ref));
            } catch (Exception e) {
                intent.setAction(Intent.ACTION_MAIN);
            }
        }

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
