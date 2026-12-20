package qa.easyexpenses.bankpush;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class ProbeActivity extends Activity {
    static long activeUntil;
    private Button start;
    private TextView status;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        int padding = Math.round(24 * getResources().getDisplayMetrics().density);
        page.setPadding(padding, padding * 2, padding, padding);

        TextView introduction = new TextView(this);
        introduction.setText("Diagnóstico de avisos bancarios\n\n"
            + "Android concede acceso general a las notificaciones. Durante la prueba, la app solo "
            + "comprueba avisos nuevos de Mi Bancolombia, Nu y Nequi. Registra si hay texto, dígitos "
            + "o señal de moneda. No guarda el contenido y no tiene acceso a internet.");
        page.addView(introduction);

        Button settings = new Button(this);
        settings.setText("Abrir acceso de Android");
        settings.setOnClickListener(view -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        page.addView(settings);

        start = new Button(this);
        start.setText("Iniciar prueba de 10 minutos");
        start.setOnClickListener(view -> {
            if (accessGranted()) activeUntil = SystemClock.elapsedRealtime() + 10 * 60 * 1000L;
            updateStatus();
        });
        page.addView(start);

        Button stop = new Button(this);
        stop.setText("Detener prueba");
        stop.setOnClickListener(view -> {
            activeUntil = 0;
            updateStatus();
        });
        page.addView(stop);
        status = new TextView(this);
        page.addView(status);
        setContentView(page);
    }

    @Override protected void onResume() {
        super.onResume();
        updateStatus();
    }

    private boolean accessGranted() {
        return getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(
            new ComponentName(this, ProbeListener.class));
    }

    private void updateStatus() {
        boolean granted = accessGranted();
        if (!granted) activeUntil = 0;
        start.setEnabled(granted);
        status.setText(SystemClock.elapsedRealtime() < activeUntil
            ? "Prueba activa por un máximo de 10 minutos."
            : granted ? "Acceso autorizado. Prueba detenida." : "Acceso no autorizado.");
    }
}
