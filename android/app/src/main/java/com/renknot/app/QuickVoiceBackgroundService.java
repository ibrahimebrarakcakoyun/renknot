package com.renknot.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Base64;
import android.widget.Toast;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

public class QuickVoiceBackgroundService extends Service {

    public static final String ACTION_START = "com.renknot.app.action.BG_VOICE_START";
    public static final String ACTION_STOP_AND_SAVE = "com.renknot.app.action.BG_VOICE_STOP_SAVE";
    public static final String ACTION_CANCEL = "com.renknot.app.action.BG_VOICE_CANCEL";
    public static final String ACTION_TOGGLE = "com.renknot.app.action.BG_VOICE_TOGGLE";

    public static final String CHANNEL_ID = "renknot_bg_voice_channel";
    private static final int NOTIFICATION_ID = 44012;
    private static final long MAX_RECORDING_MS = 10 * 60 * 1000L;

    private static final String PREFS_NAME = "renknot_bg_voice_prefs";
    private static final String KEY_QUEUE = "pending_bg_voice_queue";
    private static final String KEY_ACTIVE = "bg_recording_active";

    private static volatile boolean recordingActive = false;

    private MediaRecorder mediaRecorder = null;
    private File currentOutputFile = null;
    private long recordStartMs = 0L;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable maxDurationRunnable = () -> stopRecordingInternal(true);

    public static boolean isRecording(Context context) {
        if (recordingActive) return true;
        if (context == null) return false;
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_ACTIVE, false);
    }

    private static void setRecordingState(Context context, boolean active) {
        recordingActive = active;
        if (context != null) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_ACTIVE, active)
                .apply();
            RenkNotQuickWidget.refreshAllWidgets(context);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                QuickVoiceTileService.requestRefresh(context);
            }
        }
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Arka Plan Ses Kaydı",
                    NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("Uygulamayı açmadan sesli not kaydederken gösterilir.");
                channel.setSound(null, null);
                channel.enableVibration(false);
                nm.createNotificationChannel(channel);
            }
        }
    }

    public static void triggerToggle(Context context) {
        if (isRecording(context)) {
            Intent stopIntent = new Intent(context, QuickVoiceBackgroundService.class);
            stopIntent.setAction(ACTION_STOP_AND_SAVE);
            context.startService(stopIntent);
        } else {
            triggerStart(context);
        }
    }

    public static void triggerStart(Context context) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(context, "Ses kaydı için mikrofon izni gerekli.", Toast.LENGTH_SHORT).show();
            Intent launch = new Intent(context, MainActivity.class);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            launch.putExtra(RenkNotQuickWidget.EXTRA_QUICK_VOICE, true);
            context.startActivity(launch);
            return;
        }
        Intent startIntent = new Intent(context, QuickVoiceBackgroundService.class);
        startIntent.setAction(ACTION_START);
        ContextCompat.startForegroundService(context, startIntent);
    }

    public static String consumePendingQueueAsJson(Context context) {
        if (context == null) return "[]";
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_QUEUE, "[]");
        JSONArray result = new JSONArray();

        try {
            JSONArray stored = new JSONArray(raw != null ? raw : "[]");
            for (int i = 0; i < stored.length(); i++) {
                JSONObject item = stored.optJSONObject(i);
                if (item == null) continue;
                String filePath = item.optString("filePath", "");
                if (filePath.isEmpty()) continue;

                File file = new File(filePath);
                if (!file.exists() || file.length() == 0) continue;

                byte[] audioBytes = readFileBytes(file);
                if (audioBytes == null || audioBytes.length == 0) continue;

                String mimeType = item.optString("mimeType", "audio/mp4");
                String base64 = Base64.encodeToString(audioBytes, Base64.NO_WRAP);

                JSONObject out = new JSONObject();
                out.put("id", item.optString("id", UUID.randomUUID().toString()));
                out.put("mimeType", mimeType);
                out.put("durationSec", item.optInt("durationSec", 1));
                out.put("createdAt", item.optLong("createdAt", System.currentTimeMillis()));
                out.put("dataUrl", "data:" + mimeType + ";base64," + base64);
                result.put(out);

                //noinspection ResultOfMethodCallIgnored
                file.delete();
            }
        } catch (Exception ignored) {
            // ignore corrupted queue
        } finally {
            prefs.edit().putString(KEY_QUEUE, "[]").apply();
        }

        return result.toString();
    }

    private static byte[] readFileBytes(File file) {
        try (FileInputStream fis = new FileInputStream(file);
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = fis.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } catch (Exception ex) {
            return null;
        }
    }

    private void enqueueRecordedClip(File file, int durationSec) {
        if (file == null || !file.exists() || file.length() == 0) return;
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray queue = new JSONArray(prefs.getString(KEY_QUEUE, "[]"));
            JSONObject entry = new JSONObject();
            entry.put("id", "bg_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 6));
            entry.put("filePath", file.getAbsolutePath());
            entry.put("mimeType", "audio/mp4");
            entry.put("durationSec", Math.max(1, durationSec));
            entry.put("createdAt", System.currentTimeMillis());
            queue.put(entry);
            prefs.edit().putString(KEY_QUEUE, queue.toString()).apply();
            MainActivity.notifyBgVoiceQueued();
        } catch (Exception ignored) {
            // ignore queue append failure
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_CANCEL.equals(action)) {
            stopRecordingInternal(false);
            return START_NOT_STICKY;
        }

        if (ACTION_STOP_AND_SAVE.equals(action)) {
            stopRecordingInternal(true);
            return START_NOT_STICKY;
        }

        if (ACTION_TOGGLE.equals(action)) {
            if (mediaRecorder != null || recordingActive) {
                stopRecordingInternal(true);
            } else {
                startRecordingInternal();
            }
            return START_NOT_STICKY;
        }

        startRecordingInternal();
        return START_NOT_STICKY;
    }

    private void startRecordingInternal() {
        ensureChannel(this);

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this, "Mikrofon izni verilmedi.", Toast.LENGTH_SHORT).show();
            stopSelf();
            return;
        }

        if (mediaRecorder != null) {
            return;
        }

        Notification notification = buildRecordingNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                );
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception ex) {
            Toast.makeText(this, "Arka plan ses kaydı başlatılamadı.", Toast.LENGTH_SHORT).show();
            setRecordingState(this, false);
            stopSelf();
            return;
        }

        try {
            File dir = new File(getFilesDir(), "bg_voice");
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            currentOutputFile = new File(
                dir,
                "bg_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 6) + ".m4a"
            );

            MediaRecorder recorder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                ? new MediaRecorder(this)
                : new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioSamplingRate(44100);
            recorder.setAudioEncodingBitRate(64000);
            recorder.setAudioChannels(1);
            recorder.setOutputFile(currentOutputFile.getAbsolutePath());
            recorder.prepare();
            recorder.start();

            mediaRecorder = recorder;
            recordStartMs = System.currentTimeMillis();
            setRecordingState(this, true);

            handler.removeCallbacks(maxDurationRunnable);
            handler.postDelayed(maxDurationRunnable, MAX_RECORDING_MS);

            Toast.makeText(this, "Arka planda ses kaydediliyor...", Toast.LENGTH_SHORT).show();
        } catch (Exception ex) {
            releaseRecorderQuietly();
            if (currentOutputFile != null && currentOutputFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                currentOutputFile.delete();
            }
            currentOutputFile = null;
            setRecordingState(this, false);
            Toast.makeText(this, "Mikrofon açılamadı.", Toast.LENGTH_SHORT).show();
            stopForeground(true);
            stopSelf();
        }
    }

    private void stopRecordingInternal(boolean saveClip) {
        handler.removeCallbacks(maxDurationRunnable);
        int durationSec = recordStartMs > 0
            ? (int) Math.max(1, (System.currentTimeMillis() - recordStartMs) / 1000L)
            : 1;
        File savedFile = currentOutputFile;
        currentOutputFile = null;

        boolean stoppedCleanly = false;
        if (mediaRecorder != null) {
            try {
                mediaRecorder.stop();
                stoppedCleanly = true;
            } catch (Exception ignored) {
                stoppedCleanly = false;
            } finally {
                releaseRecorderQuietly();
            }
        }

        setRecordingState(this, false);
        stopForeground(true);

        if (saveClip && stoppedCleanly && savedFile != null && savedFile.exists() && savedFile.length() > 0) {
            enqueueRecordedClip(savedFile, durationSec);
            Toast.makeText(
                this,
                "Ses kaydı alındı. Uygulama açıldığında yazıya çevrilip kaydedilecek.",
                Toast.LENGTH_LONG
            ).show();
        } else {
            if (savedFile != null && savedFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                savedFile.delete();
            }
            if (!saveClip) {
                Toast.makeText(this, "Ses kaydı iptal edildi.", Toast.LENGTH_SHORT).show();
            }
        }

        stopSelf();
    }

    private void releaseRecorderQuietly() {
        if (mediaRecorder != null) {
            try {
                mediaRecorder.reset();
            } catch (Exception ignored) {
                // ignore
            }
            try {
                mediaRecorder.release();
            } catch (Exception ignored) {
                // ignore
            }
            mediaRecorder = null;
        }
    }

    private Notification buildRecordingNotification() {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }

        Intent stopIntent = new Intent(this, QuickVoiceBackgroundService.class);
        stopIntent.setAction(ACTION_STOP_AND_SAVE);
        PendingIntent stopPi = PendingIntent.getService(this, 441, stopIntent, flags);

        Intent cancelIntent = new Intent(this, QuickVoiceBackgroundService.class);
        cancelIntent.setAction(ACTION_CANCEL);
        PendingIntent cancelPi = PendingIntent.getService(this, 442, cancelIntent, flags);

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(this, 443, openIntent, flags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("RenkNot · Arka Planda Ses Kaydediliyor")
            .setContentText("Bitirmek için 'Durdur ve Kaydet'e dokunun.")
            .setOngoing(true)
            .setUsesChronometer(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(openPi)
            .addAction(android.R.drawable.ic_menu_save, "Durdur ve Kaydet", stopPi)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "İptal", cancelPi)
            .build();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(maxDurationRunnable);
        if (mediaRecorder != null) {
            stopRecordingInternal(true);
        } else {
            setRecordingState(this, false);
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
