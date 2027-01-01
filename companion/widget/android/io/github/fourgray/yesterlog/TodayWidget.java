package io.github.fourgray.yesterlog;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.format.DateFormat;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import java.io.IOException;
import java.util.Calendar;
import java.util.Date;
import org.json.JSONException;
import org.json.JSONObject;

/** The home screen widget: what is left to log today, and a button to log it. */
public final class TodayWidget extends AppWidgetProvider {
    static final String TAG = "YesterlogWidget";
    /** From this width on, in dp, the button has room for words. */
    private static final int WIDE = 200;

    /** Called by the app (ext/companion-vault). */
    public static String read(Context context) {
        return WidgetStore.read(context);
    }

    /** Called by the app: keeps the day and shows it. An empty text forgets it. */
    public static void write(Context context, String text) throws IOException {
        WidgetStore.write(context, text);
        showAll(context);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        show(context, manager, ids);
        RefreshJob.schedule(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        show(context, manager, new int[] {id});
    }

    static void showAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        // Null on the few devices without widgets.
        if (manager != null) show(context, manager, manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class)));
    }

    private static void show(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        Day day = null;
        String state = WidgetStore.read(context);
        try {
            if (state != null) day = Day.of(new JSONObject(state), Calendar.getInstance());
        } catch (JSONException error) {
            Log.w(TAG, "the day was not read", error);
        }
        for (int id : ids) {
            boolean isWide = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= WIDE;
            manager.updateAppWidget(id, views(context, day, isWide));
        }
    }

    private static RemoteViews views(Context context, Day day, boolean isWide) {
        RemoteViews views = new RemoteViews(context.getPackageName(), resource(context, "layout", "widget_today"));
        int root = id(context, "widget_root");
        int value = id(context, "widget_value");
        int caption = id(context, "widget_caption");
        int bar = id(context, "widget_bar");
        int detail = id(context, "widget_detail");
        int log = id(context, "widget_log");
        views.setOnClickPendingIntent(root, open(context, "yesterlog://today"));
        views.setOnClickPendingIntent(log, open(context, "yesterlog://log"));
        views.setViewVisibility(id(context, "widget_log_label"), isWide ? View.VISIBLE : View.GONE);
        views.setViewVisibility(log, day == null ? View.GONE : View.VISIBLE);
        views.setViewVisibility(bar, day == null ? View.GONE : View.VISIBLE);
        if (day == null) {
            views.setTextViewText(value, "Yesterlog");
            views.setTextViewText(caption, "Open the app to connect Jira");
            views.setTextViewText(detail, "");
            return views;
        }
        String logged = Day.duration(day.logged);
        boolean isOwed = day.isWorkday && day.left() > 0;
        views.setTextViewText(value, isOwed ? Day.duration(day.left()) : day.isWorkday ? "All logged" : "Day off");
        views.setTextViewText(caption, isOwed ? "to log today" : day.isWorkday ? logged + " today" : day.logged > 0 ? logged + " logged" : "Nothing to log");
        views.setProgressBar(bar, Math.max(1, day.target), Math.min(day.logged, day.target), false);
        views.setTextViewText(detail, day.isKnown ? "Updated " + DateFormat.getTimeFormat(context).format(new Date(day.readAt)) : "Not read yet today");
        return views;
    }

    private static PendingIntent open(Context context, String link) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(context.getPackageName());
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static int id(Context context, String name) {
        return resource(context, "id", name);
    }

    /** Native Shell packages resources without an R class. */
    private static int resource(Context context, String type, String name) {
        return context.getResources().getIdentifier(name, type, context.getPackageName());
    }
}
