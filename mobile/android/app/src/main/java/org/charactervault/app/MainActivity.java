package org.charactervault.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.BridgeActivity;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends BridgeActivity {
    private String exportUrl;
    private final ActivityResultLauncher<String> export = registerForActivityResult(
        new ActivityResultContracts.CreateDocument("text/markdown"), this::writeMarkdown);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(VaultPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (bridge == null) return;
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView view = bridge.getWebView();
                // Use the creator's existing exit action so it can protect unsaved work.
                view.evaluateJavascript(
                    "(() => {" +
                    "const modal = document.querySelector('dialog[open]');" +
                    "if (modal) { modal.close(); return true; }" +
                    "const exit = document.querySelector('#creator-exit, .hall-link, form[action=\"/profiles\"] button');" +
                    "if (exit) { exit.click(); return true; }" +
                    "return false; })()",
                    result -> { if (!"true".equals(result)) finish(); });
            }
        });
    }

    void saveMarkdown(String url) {
        exportUrl = url;
        export.launch("character.md");
    }

    private void writeMarkdown(Uri destination) {
        String url = exportUrl;
        exportUrl = null;
        if (destination == null || url == null) return;
        String cookie = CookieManager.getInstance().getCookie(url);
        new Thread(() -> {
            HttpURLConnection request = null;
            try {
                request = (HttpURLConnection) new URL(url).openConnection();
                request.setInstanceFollowRedirects(false);
                request.setConnectTimeout(5000);
                request.setReadTimeout(15000);
                request.setRequestProperty("Cookie", cookie);
                if (request.getResponseCode() != 200) throw new IOException("Cannot export sheet");
                try (InputStream input = request.getInputStream();
                     OutputStream output = getContentResolver().openOutputStream(destination)) {
                    if (output == null) throw new IOException("Cannot write to destination");
                    byte[] buffer = new byte[8192];
                    int length;
                    while ((length = input.read(buffer)) != -1) output.write(buffer, 0, length);
                }
            } catch (IOException | SecurityException error) {
                runOnUiThread(() -> Toast.makeText(this, "Could not save character", Toast.LENGTH_LONG).show());
            } finally {
                if (request != null) request.disconnect();
            }
        }, "vault-export").start();
    }
}
