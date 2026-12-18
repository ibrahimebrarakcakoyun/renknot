package com.renknot.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;

public class ReminderAlarmReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "renknot_alarms_channel";
    public static final String EXTRA_NOTE_ID = "extra_alarm_note_id";
    public static final String EXTRA_TITLE = "extra_alarm_title";
    public static final String EXTRA_BODY = "extra_alarm_body";
    public static final String EXTRA_SOUND = "extra_alarm_sound";
    public static final String EXTRA_NOTIFICATION_ID = "extra_alarm_notif_id";

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager manager = (NotificationManager) context.getSystemService(
            Context.NOTIFICATION_SERVICE
        );
        if (manager == null || manager.getNotificationChannel(CHANNEL_ID) != null) {
            return;
        }

        Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "RenkNot Sesli Hatırlatıcılar",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Zamanlanmış sesli not ve kalıcı alarm bildirimleri");
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 350, 180, 350 });
        channel.setSound(soundUri, attrs);
        manager.createNotificationChannel(channel);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        ensureChannel(context);

        String noteId = intent.getStringExtra(EXTRA_NOTE_ID);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        boolean soundEnabled = intent.getBooleanExtra(EXTRA_SOUND, true);
        int notifId = intent.getIntExtra(
            EXTRA_NOTIFICATION_ID,
            (int) (System.currentTimeMillis() % Integer.MAX_VALUE)
        );

        if (title == null || title.trim().isEmpty()) {
            title = "Sesli Hatırlatmanız Var";
        }
        if (body == null || body.trim().isEmpty()) {
            body = "RenkNot hatırlatıcınızı görüntülemek için dokunun.";
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setAction("com.renknot.app.OPEN_NOTE_" + notifId);
        openIntent.setFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK |
            Intent.FLAG_ACTIVITY_CLEAR_TOP |
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        );
        if (noteId != null) {
            openIntent.putExtra(RenkNotQuickWidget.EXTRA_OPEN_NOTE_ID, noteId);
        }

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(
            context,
            notifId,
            openIntent,
            flags
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        if (soundEnabled) {
            builder.setDefaults(NotificationCompat.DEFAULT_ALL);
        } else {
            builder.setSilent(true);
        }

        NotificationManager manager = (NotificationManager) context.getSystemService(
            Context.NOTIFICATION_SERVICE
        );
        if (manager != null) {
            try {
                manager.notify(notifId, builder.build());
            } catch (SecurityException ignored) {
                // Notification permission denied on Android 13+
            }
        }
    }
}
