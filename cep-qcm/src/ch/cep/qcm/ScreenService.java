package ch.cep.qcm;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.IBinder;

/** Écoute l'allumage de l'écran (impossible depuis le manifeste) et lance le QCM. */
public class ScreenService extends Service {
    private boolean registered;

    private final BroadcastReceiver rx = new Rx();

    private class Rx extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            SharedPreferences p = getSharedPreferences("qcm", MODE_PRIVATE);
            String a = i.getAction();
            if (Intent.ACTION_SCREEN_OFF.equals(a)) {
                p.edit().putBoolean("pending", true).apply();
                return;
            }
            if (!p.getBoolean("pending", true)) return;
            // Écran allumé sans verrouillage (délai de grâce) : rien à déverrouiller.
            if (Intent.ACTION_SCREEN_ON.equals(a) && !getSystemService(KeyguardManager.class).isKeyguardLocked()) return;
            // Appel entrant ou en cours : ne pas recouvrir l'écran d'appel.
            if (getSystemService(AudioManager.class).getMode() != AudioManager.MODE_NORMAL) return;
            startActivity(new Intent(c, QuizActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("qcm", "QCM actif", NotificationManager.IMPORTANCE_MIN));
        Notification n = new Notification.Builder(this, "qcm")
                .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
                .setContentTitle("QCM CEP actif")
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(1, n);
        if (!registered) {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
            f.addAction(Intent.ACTION_SCREEN_OFF);
            f.addAction(Intent.ACTION_USER_PRESENT);
            registerReceiver(rx, f);
            registered = true;
        }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (registered) unregisterReceiver(rx);
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
