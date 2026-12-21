package ch.cep.qcm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (c.getSharedPreferences("qcm", Context.MODE_PRIVATE).getBoolean("enabled", false))
            c.startForegroundService(new Intent(c, ScreenService.class));
    }
}
