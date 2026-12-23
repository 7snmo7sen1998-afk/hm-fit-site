package com.hmfit.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lock-screen rest countdown (an ongoing notification with a count-down clock) and the data for the home-screen widget. */
@CapacitorPlugin(name = "HMNative")
public class HMNativePlugin extends Plugin {
    static final String CH = "rest_live";
    static final int REST_ID = 7301;
    static final String PREFS = "hmfit_widget";

    @PluginMethod
    public void restShow(PluginCall call) {
        Context c = getContext();
        long end = call.getLong("end", 0L);
        if (end <= System.currentTimeMillis()) { restClearNow(c); call.resolve(); return; }
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) { call.resolve(); return; }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, call.getString("title", "Rest"), NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false); ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC); nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH)
            .setSmallIcon(c.getResources().getIdentifier("ic_stat_hmfit", "drawable", c.getPackageName()) != 0 ? c.getResources().getIdentifier("ic_stat_hmfit", "drawable", c.getPackageName()) : R.mipmap.ic_launcher)
            .setContentTitle(call.getString("title", "Rest"))
            .setContentText(call.getString("text", ""))
            .setWhen(end).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
            .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setTimeoutAfter(Math.max(1000L, end - System.currentTimeMillis() + 1500L))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setColor(0xFFC8F542).setContentIntent(pi);
        try { NotificationManagerCompat.from(c).notify(REST_ID, b.build()); } catch (SecurityException e) { }
        call.resolve();
    }

    @PluginMethod
    public void restClear(PluginCall call) { restClearNow(getContext()); call.resolve(); }

    static void restClearNow(Context c) { NotificationManagerCompat.from(c).cancel(REST_ID); }

    /** Saves the widget text and redraws every HMFit widget on the home screen. */
    @PluginMethod
    public void widget(PluginCall call) {
        Context c = getContext();
        SharedPreferences.Editor e = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        for (String k : new String[] { "head", "workout", "kcal", "kcalLabel", "start", "meal" }) e.putString(k, call.getString(k, ""));
        e.apply();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, HMWidget.class));
        if (ids.length > 0) HMWidget.draw(c, m, ids);
        JSObject r = new JSObject(); r.put("widgets", ids.length); call.resolve(r);
    }
}
