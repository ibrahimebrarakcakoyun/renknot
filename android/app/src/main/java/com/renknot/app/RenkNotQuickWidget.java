package com.renknot.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;

public class RenkNotQuickWidget extends AppWidgetProvider {

    public static final String EXTRA_QUICK_VOICE = "extra_quick_voice";
    public static final String EXTRA_QUICK_PRESET = "extra_quick_preset";
    public static final String EXTRA_OPEN_NOTE_ID = "extra_open_note_id";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void refreshAllWidgets(Context context) {
        if (context == null) return;
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, RenkNotQuickWidget.class));
            if (ids != null && ids.length > 0) {
                for (int id : ids) {
                    updateAppWidget(context, manager, id);
                }
            }
        } catch (Exception ignored) {
            // ignore widget refresh failure
        }
    }

    private static PendingIntent buildLaunchIntent(
        Context context,
        int requestCode,
        boolean quickVoice,
        String preset
    ) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("com.renknot.app.WIDGET_LAUNCH_" + requestCode);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra(EXTRA_QUICK_VOICE, quickVoice);
        if (preset != null) {
            intent.putExtra(EXTRA_QUICK_PRESET, preset);
        }
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, requestCode, intent, flags);
    }

    private static PendingIntent buildBgVoiceToggleIntent(Context context) {
        Intent intent = new Intent(context, QuickVoiceTrampolineActivity.class);
        intent.setAction(QuickVoiceBackgroundService.ACTION_TOGGLE);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, 108, intent, flags);
    }

    public static void updateAppWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.renknot_quick_widget);
        boolean bgRecording = QuickVoiceBackgroundService.isRecording(context);

        views.setTextViewText(
            R.id.widget_btn_bg_voice,
            bgRecording ? "Durdur ve Kaydet" : "Arka Plan Kaydı"
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_bg_voice,
            buildBgVoiceToggleIntent(context)
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_open_app,
            buildLaunchIntent(context, 101, false, null)
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_quick_voice,
            buildLaunchIntent(context, 102, true, "none")
        );
        views.setOnClickPendingIntent(
            R.id.widget_chip_plus1h,
            buildLaunchIntent(context, 103, true, "plus1h")
        );
        views.setOnClickPendingIntent(
            R.id.widget_chip_plus3h,
            buildLaunchIntent(context, 104, true, "plus3h")
        );
        views.setOnClickPendingIntent(
            R.id.widget_chip_morning,
            buildLaunchIntent(context, 105, true, "morning")
        );
        views.setOnClickPendingIntent(
            R.id.widget_chip_evening,
            buildLaunchIntent(context, 106, true, "evening")
        );
        views.setOnClickPendingIntent(
            R.id.widget_chip_tomorrow,
            buildLaunchIntent(context, 107, true, "tomorrowSame")
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
