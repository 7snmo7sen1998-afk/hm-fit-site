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
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import android.content.ContentValues;
import android.provider.MediaStore;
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

    /** 1.1.0: share a saved picture straight to one app (Instagram, WhatsApp, TikTok...). path = a file in the app's cache
     *  (from the Filesystem plugin). story = true opens Instagram's / Facebook's story editor. Not installed -> resolve {ok:false}. */
    @PluginMethod
    public void saveImage(PluginCall call) {
        // 1.1.0: photo goes to the gallery (Pictures/HMFit). Android 10+ needs no permission for this.
        JSObject r = new JSObject();
        if (Build.VERSION.SDK_INT < 29) { r.put("ok", false); call.resolve(r); return; }
        try {
            File f = new File(call.getString("path", "").replace("file://", ""));
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, "hmfit-" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/HMFit");
            Uri u = getContext().getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            try (InputStream in = new FileInputStream(f); OutputStream out = getContext().getContentResolver().openOutputStream(u)) {
                byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n);
            }
            r.put("ok", true);
        } catch (Exception e) { r.put("ok", false); }
        call.resolve(r);
    }

    @PluginMethod
    public void shareTo(PluginCall call) {
        Context c = getContext(); String path = call.getString("path", ""); String pkg = call.getString("pkg", ""); boolean story = Boolean.TRUE.equals(call.getBoolean("story", false));
        JSObject r = new JSObject();
        try {
            File f = new File(path.replace("file://", ""));
            Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
            // Instagram and Facebook stories need a Meta app id for their own story intent, so we send the photo to the app
            // and it asks Story / Feed / Chats itself. Every app gets the same plain share with the photo.
            Intent it = new Intent(Intent.ACTION_SEND); it.setType("image/jpeg"); it.putExtra(Intent.EXTRA_STREAM, uri);
            String t = call.getString("text", ""); if (!t.isEmpty() && !story) it.putExtra(Intent.EXTRA_TEXT, t);
            it.setPackage(pkg); it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try { c.grantUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception g) { }
            c.startActivity(it); r.put("ok", true);
        } catch (Exception e) { r.put("ok", false); }
        call.resolve(r);
    }
}
