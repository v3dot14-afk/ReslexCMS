package io.github.reslexcms.member;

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
 * Checks the site for staff replies to the member's tickets and chat
 * messages while the app is closed, about every 15 minutes (the shortest
 * period Android allows), and shows them as notifications.
 *
 * It reads the same settings as the web app (Capacitor Preferences keep
 * them in the "CapacitorStorage" shared preferences): rc_api is the site
 * address, rc_cursor the last seen messages and
 * rc_bg is "0" when background checks are turned off. The cursor is shared,
 * so a message is announced only once, either here or in the app. The
 * member session (rc_token) is kept encrypted in the {@link Vault}.
 */
public class CabinetWorker extends Worker {

    static final String WORK = "reslex-cabinet-activity";
    static final String CHANNEL = "reslex_cabinet";
    static final String PREFS = "CapacitorStorage";
    static final int SUMMARY_ID = 1;

    public CabinetWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    /**
     * Plans the periodic check; an existing plan is kept.
     */
    static void schedule(Context context) {
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(CabinetWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build();

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, request);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Vault.migrate(context);
        String api = prefs.getString("rc_api", "");
        String key = Vault.get(context, "rc_token");

        // Only over HTTPS: the session token is never sent in the clear.
        if (key == null || key.isEmpty() || !api.regionMatches(true, 0, "https://", 0, 8)
            || "0".equals(prefs.getString("rc_bg", "1"))) {
            return Result.success();
        }

        HttpURLConnection conn = null;

        try {
            JSONObject cursor = null;
            String saved = prefs.getString("rc_cursor", "");

            if (!saved.isEmpty()) {
                cursor = new JSONObject(saved);
            }

            String url = api + (api.contains("?") ? "&" : "?") + "reslex_support=app&op=activity";

            if (cursor != null) {
                url += "&t=" + cursor.optLong("t") + "&c=" + cursor.optLong("c");
            }

            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setInstanceFollowRedirects(false); // the token goes to this address only
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("X-Reslex-Member", key);
            conn.setRequestProperty("Accept", "application/json");

            int status = conn.getResponseCode();

            if (status == 401) {
                // The session was ended or has expired: the app asks to sign in again.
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
                prefs.edit().putString("rc_cursor", next.toString()).apply();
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

    // "Reply to ticket #…" or "Chat message", with the author's name.
    private static String title(JSONObject item) {
        String name = item.optString("name");
        String what;

        if ("chat_message".equals(item.optString("type"))) {
            what = russian() ? "Сообщение в чате" : "Chat message";
        } else {
            what = (russian() ? "Ответ по заявке #" : "Reply to ticket #") + item.optString("number", item.optString("ref"));
        }

        return name.isEmpty() ? what : what + " · " + name;
    }

    private static boolean russian() {
        return "ru".equals(Locale.getDefault().getLanguage());
    }

    static void channel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL,
                russian() ? "Ответы поддержки" : "Support replies",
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
            int ref = (int) item.optLong("ref");
            String title = title(item);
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
            String summary = russian() ? "Новых сообщений: " + count : count + " new messages";
            NotificationCompat.Builder s = new NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_reslex)
                .setColor(0xFFD0021B)
                .setContentTitle("Reslex кабинет")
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

    // Opens the app on the event: the web app gets reslexcabinet://open?type=…&ref=…
    private static PendingIntent open(Context context, String type, int ref, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);

        if (!type.isEmpty()) {
            try {
                intent.setAction(Intent.ACTION_VIEW);
                intent.setData(Uri.parse("reslexcabinet://open?type=" + URLEncoder.encode(type, "UTF-8") + "&ref=" + ref));
            } catch (Exception e) {
                intent.setAction(Intent.ACTION_MAIN);
            }
        }

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
