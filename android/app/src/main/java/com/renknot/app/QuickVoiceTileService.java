package com.renknot.app;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;
import androidx.annotation.RequiresApi;
import androidx.core.content.ContextCompat;

@RequiresApi(Build.VERSION_CODES.N)
public class QuickVoiceTileService extends TileService {

    public static void requestRefresh(Context context) {
        try {
            requestListeningState(
                context,
                new ComponentName(context, QuickVoiceTileService.class)
            );
        } catch (Exception ignored) {
            // ignore tile refresh error
        }
    }

    @Override
    public void onStartListening() {
        super.onStartListening();
        updateTileState();
    }

    @Override
    public void onClick() {
        super.onClick();
        boolean recording = QuickVoiceBackgroundService.isRecording(this);
        if (recording) {
            QuickVoiceBackgroundService.triggerToggle(this);
            updateTileState();
            return;
        }

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            Intent launch = new Intent(this, MainActivity.class);
            launch.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK |
                Intent.FLAG_ACTIVITY_CLEAR_TOP |
                Intent.FLAG_ACTIVITY_SINGLE_TOP
            );
            launch.putExtra(RenkNotQuickWidget.EXTRA_QUICK_VOICE, true);
            if (Build.VERSION.SDK_INT >= 34) {
                startActivityAndCollapse(
                    android.app.PendingIntent.getActivity(
                        this,
                        448,
                        launch,
                        android.app.PendingIntent.FLAG_UPDATE_CURRENT |
                        android.app.PendingIntent.FLAG_IMMUTABLE
                    )
                );
            } else {
                startActivityAndCollapse(launch);
            }
            return;
        }

        QuickVoiceBackgroundService.triggerStart(this);
        updateTileState();
    }

    private void updateTileState() {
        Tile tile = getQsTile();
        if (tile == null) return;
        boolean recording = QuickVoiceBackgroundService.isRecording(this);
        tile.setState(recording ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        tile.setLabel(recording ? "Kaydı Durdur" : "Ses Kaydet");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.setSubtitle(recording ? "Arka planda kaydediliyor" : "RenkNot");
        }
        tile.updateTile();
    }
}
