package com.hmfit.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

/** Home-screen widget: today's workout and calories left, with Start and Log food buttons. Text comes from the app (HMNativePlugin.widget). */
public class HMWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { draw(c, m, ids); }

    static PendingIntent link(Context c, String url, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url), c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void draw(Context c, AppWidgetManager m, int[] ids) {
        SharedPreferences p = c.getSharedPreferences(HMNativePlugin.PREFS, Context.MODE_PRIVATE);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.hm_widget);
            v.setTextViewText(R.id.w_head, p.getString("head", "HMFit"));
            v.setTextViewText(R.id.w_workout, p.getString("workout", "Open HMFit"));
            v.setTextViewText(R.id.w_kcal, p.getString("kcal", "—"));
            v.setTextViewText(R.id.w_kcal_label, p.getString("kcalLabel", "kcal left"));
            v.setTextViewText(R.id.w_start, p.getString("start", "Start"));
            v.setTextViewText(R.id.w_meal, p.getString("meal", "Log food"));
            v.setOnClickPendingIntent(R.id.w_root, link(c, "hmfit://today", 11));
            v.setOnClickPendingIntent(R.id.w_start, link(c, "hmfit://start", 12));
            v.setOnClickPendingIntent(R.id.w_meal, link(c, "hmfit://food", 13));
            m.updateAppWidget(id, v);
        }
    }
}
