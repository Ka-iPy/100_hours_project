package org.charactervault.app;

import static org.junit.Assert.assertTrue;

import android.os.SystemClock;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class VaultStartupTest {
    @Test
    public void opensOfflineLibraryAndReconnects() throws InterruptedException {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitLibrary(scenario);
            scenario.recreate();
            awaitLibrary(scenario);
        }
    }

    private void awaitLibrary(ActivityScenario<MainActivity> scenario) throws InterruptedException {
        CountDownLatch loaded = new CountDownLatch(1);
        long deadline = SystemClock.elapsedRealtime() + 60000;
        while (SystemClock.elapsedRealtime() < deadline) {
            scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(
                "location.hostname === '127.0.0.1' && !!document.querySelector('.profiles, .hall-bar')",
                value -> { if ("true".equals(value)) loaded.countDown(); }));
            if (loaded.await(250, TimeUnit.MILLISECONDS)) break;
        }
        assertTrue("Capacitor did not open the local profile screen", loaded.getCount() == 0);
    }
}
