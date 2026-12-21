package org.charactervault.app;

import android.net.Uri;
import android.webkit.CookieManager;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Vault")
public class VaultPlugin extends Plugin {
    private String authority;

    @Override
    public void load() {
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) {
                if (authority == null || view.getUrl() == null) return;
                Uri uri = Uri.parse(view.getUrl());
                if (authority.equals(uri.getAuthority()) && ("/".equals(uri.getPath()) || "/hall".equals(uri.getPath()))) {
                    view.clearHistory();
                }
            }
        });
    }

    @PluginMethod
    public void open(PluginCall call) {
        Integer port = call.getInt("port");
        String token = call.getString("token");
        if (port == null || port < 1 || port > 65535 || token == null || !token.matches("[a-f0-9-]{36}")) {
            call.reject("Invalid vault connection");
            return;
        }
        getActivity().runOnUiThread(() -> {
            authority = "127.0.0.1:" + port;
            String home = "http://" + authority + "/";
            // The secret stays out of URLs, history and the rendered character sheets.
            CookieManager.getInstance().setCookie(home, "vault=" + token + "; Path=/; HttpOnly; SameSite=Lax", ok -> {
                if (!ok) {
                    call.reject("Unable to authorize this device");
                    return;
                }
                call.resolve();
                bridge.getWebView().loadUrl(home);
            });
        });
    }

    @Override
    public Boolean shouldOverrideLoad(Uri uri) {
        // Only the bundled bootstrap page has native bridge access. The local
        // Express origin is a navigation destination, never a bridge allowlist.
        if (authority == null) return null;
        if (!"http".equals(uri.getScheme()) || !authority.equals(uri.getAuthority())) return true;
        if (uri.getPath() != null && uri.getPath().matches("/character/[a-zA-Z0-9_-]+/markdown")) {
            ((MainActivity) getActivity()).saveMarkdown(uri.toString());
            return true;
        }
        return false;
    }
}
