package ch.cep.qcm;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Réglages : activer, puis donner les autorisations que Xiaomi exige pour s'afficher sur l'écran de verrouillage. */
public class MainActivity extends Activity {
    private SharedPreferences p;
    private Button toggle;
    private TextView status;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        p = getSharedPreferences("qcm", MODE_PRIVATE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = Math.round(20 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad, pad, pad);

        TextView intro = new TextView(this);
        intro.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        intro.setText("Quand tu allumes l'écran, une question CEP s'affiche. Bonne réponse : ton code ou ton empreinte "
                + "habituels déverrouillent. Mauvaise : la correction, puis une autre question.\n\n"
                + "Fais les étapes 1 à 4 une fois, puis active.");
        box.addView(intro);
        status = new TextView(this);
        status.setPadding(0, pad / 2, 0, pad / 2);
        box.addView(status);

        add(box, "1. Superposition aux autres applis", v -> open(new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))));
        add(box, "2. Xiaomi : « Afficher sur l'écran de verrouillage » et « Fenêtres pop-up en arrière-plan »", v -> {
            Intent i = new Intent("miui.intent.action.APP_PERM_EDITOR")
                    .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
                    .putExtra("extra_pkgname", getPackageName());
            open(i);
        });
        add(box, "3. Xiaomi : démarrage automatique", v -> open(new Intent().setClassName(
                "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")));
        add(box, "4. Batterie : « Aucune restriction »", v -> open(null));
        toggle = add(box, "", v -> {
            boolean on = !p.getBoolean("enabled", false);
            p.edit().putBoolean("enabled", on).apply();
            Intent s = new Intent(this, ScreenService.class);
            if (on) startForegroundService(s); else stopService(s);
            refresh();
        });
        add(box, "Tester une question", v -> startActivity(new Intent(this, QuizActivity.class)));

        ScrollView sv = new ScrollView(this);
        sv.addView(box);
        setContentView(sv);
    }

    @Override protected void onResume() {
        super.onResume();
        if (p.getBoolean("enabled", false)) startForegroundService(new Intent(this, ScreenService.class));
        refresh();
    }

    private void refresh() {
        boolean on = p.getBoolean("enabled", false);
        toggle.setText(on ? "Désactiver le QCM" : "Activer le QCM");
        status.setText("Superposition : " + (Settings.canDrawOverlays(this) ? "✓ autorisée" : "✗ à autoriser (étape 1)")
                + "\nQCM : " + (on ? "✓ actif" : "inactif"));
    }

    /** Ouvre l'écran demandé ; s'il n'existe pas sur ce téléphone, la fiche de l'appli dans les réglages. */
    private void open(Intent i) {
        try {
            if (i == null) throw new IllegalStateException();
            startActivity(i);
        } catch (Exception e) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }
    }

    private Button add(LinearLayout box, String label, View.OnClickListener l) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setText(label);
        b.setOnClickListener(l);
        box.addView(b);
        return b;
    }
}
