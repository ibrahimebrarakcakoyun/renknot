package com.renknot.app;

import android.app.Activity;
import android.os.Bundle;

public class QuickVoiceTrampolineActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        QuickVoiceBackgroundService.triggerToggle(this);
        finish();
        overridePendingTransition(0, 0);
    }
}
