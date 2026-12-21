package ch.cep.qcm;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/** Une question, quatre choix. Bonne réponse : déverrouillage. Mauvaise : la correction, puis une autre question. */
public class QuizActivity extends Activity {
    static final int GREEN = Color.rgb(47, 125, 50), RED = Color.rgb(192, 57, 43);
    private static JSONArray questions;

    private final Random rnd = new Random();
    private final Button[] choices = new Button[4];
    private TextView tag, question, feedback;
    private Button next;
    private int correct;
    private boolean answered;

    @Override protected void onCreate(Bundle b) {
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        super.onCreate(b);
        setShowWhenLocked(true);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(22);
        box.setPadding(pad, dp(48), pad, pad);
        tag = text(box, 13, Color.rgb(10, 124, 140));
        question = text(box, 21, 0);
        question.setPadding(0, dp(10), 0, dp(18));
        for (int i = 0; i < 4; i++) {
            final int k = i;
            Button btn = new Button(this);
            btn.setAllCaps(false);
            btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            btn.setOnClickListener(v -> answer(k));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
            lp.bottomMargin = dp(8);
            box.addView(btn, lp);
            choices[i] = btn;
        }
        feedback = text(box, 15, 0);
        next = new Button(this);
        next.setAllCaps(false);
        next.setText("Autre question");
        next.setOnClickListener(v -> show());
        box.addView(next);

        ScrollView sv = new ScrollView(this);
        sv.addView(box);
        setContentView(sv);
        show();
    }

    private void show() {
        try {
            JSONArray all = load(this);
            SharedPreferences p = getSharedPreferences("qcm", MODE_PRIVATE);
            int last = p.getInt("last", -1), n = all.length();
            int idx = rnd.nextInt(n);
            if (idx == last && n > 1) idx = (idx + 1) % n;
            p.edit().putInt("last", idx).apply();

            JSONObject q = all.getJSONObject(idx);
            tag.setText(q.getString("c") + (q.optString("s").isEmpty() ? "" : " · " + q.getString("s")));
            question.setText(q.getString("q"));
            JSONArray o = q.getJSONArray("o"); // o[0] = bonne réponse
            List<Integer> order = new ArrayList<>(Arrays.asList(0, 1, 2, 3));
            Collections.shuffle(order, rnd);
            for (int i = 0; i < 4; i++) {
                choices[i].setText(o.getString(order.get(i)));
                choices[i].setBackgroundTintList(null);
                choices[i].setTextColor(question.getCurrentTextColor());
            }
            correct = order.indexOf(0);
            answered = false;
            feedback.setText("");
            next.setVisibility(View.GONE);
        } catch (Exception e) {
            // Fichier de questions illisible : ne jamais bloquer le téléphone.
            question.setText("Questions introuvables : " + e.getMessage());
            unlock();
        }
    }

    private void answer(int k) {
        if (answered) return;
        answered = true;
        paint(choices[correct], GREEN);
        if (k == correct) {
            getSharedPreferences("qcm", MODE_PRIVATE).edit().putBoolean("pending", false).apply();
            question.postDelayed(this::unlock, 500);
        } else {
            paint(choices[k], RED);
            feedback.setText("Raté. Une autre question pour déverrouiller.");
            next.setVisibility(View.VISIBLE);
        }
    }

    private void unlock() {
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (!km.isKeyguardLocked()) { finish(); return; }
        // Affiche le code / l'empreinte du système (ou retire le simple balayage).
        km.requestDismissKeyguard(this, new Done());
    }

    private class Done extends KeyguardManager.KeyguardDismissCallback {
        @Override public void onDismissSucceeded() { finish(); }
        @Override public void onDismissCancelled() { finish(); }
        @Override public void onDismissError() { finish(); }
    }

    // Retour désactivé : il faut répondre. Le bouton Accueil reste libre (Android ne permet pas de le bloquer).
    @Override public void onBackPressed() { }

    static JSONArray load(Context c) throws Exception {
        if (questions == null) {
            try (InputStream in = c.getAssets().open("questions.json")) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                for (int r; (r = in.read(buf)) > 0; ) out.write(buf, 0, r);
                questions = new JSONArray(out.toString("UTF-8"));
            }
        }
        return questions;
    }

    private void paint(Button b, int color) {
        b.setBackgroundTintList(ColorStateList.valueOf(color));
        b.setTextColor(Color.WHITE);
    }

    private TextView text(LinearLayout parent, int sp, int color) {
        TextView t = new TextView(this);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        if (color != 0) t.setTextColor(color);
        parent.addView(t);
        return t;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
