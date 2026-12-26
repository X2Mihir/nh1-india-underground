package com.nh1.indiaunderground;

import android.os.SystemClock;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class GarageSmokeTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String expression) throws Exception {
        ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
        scenario.onActivity(activity -> {
            WebView web = activity.getBridge().getWebView();
            web.evaluateJavascript(expression, result::offer);
        });
        String response = result.poll(10, TimeUnit.SECONDS);
        assertNotNull("WebView did not respond", response);
        return response;
    }

    private void check(ActivityScenario<MainActivity> scenario, String condition) throws Exception {
        long deadline = SystemClock.uptimeMillis() + 35000;
        do {
            if ("true".equals(evaluate(scenario, condition))) return;
            SystemClock.sleep(250);
        } while (SystemClock.uptimeMillis() < deadline);
        fail("Timed out on " + condition + " at " + evaluate(scenario,
            "document.body.innerText.slice(0,160) + JSON.stringify(performance.getEntriesByType('resource').filter(e=>e.name.includes('/models/cars/')).map(e=>[e.name,e.responseStatus]))"));
    }

    @Test
    public void garageAndRoad() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            check(scenario, "document.body.innerText.includes('15 CARS') && document.querySelector('canvas') !== null");
            check(scenario, "performance.getEntriesByName('car-ready:swyft-rs').length > 0");
            check(scenario, "!!document.querySelector('canvas').getContext('webgl2')");
            String buttons = "Array.from(document.querySelectorAll('button'))";
            evaluate(scenario, buttons + ".find(b => b.innerText.includes('GARAGE')).click()");
            check(scenario, buttons + ".some(b => b.innerText.includes('CARS (15)'))");
            evaluate(scenario, buttons + ".find(b => b.innerText.includes('Hyundai i20')).click()");
            check(scenario, "performance.getEntriesByName('car-ready:i20-nline').length > 0");
            evaluate(scenario, "document.querySelector('[aria-label=\"Close Garage\"]').click()");
            check(scenario, buttons + ".some(b => b.innerText.includes('DRIVE'))");
            evaluate(scenario, buttons + ".find(b => b.innerText.includes('DRIVE')).click()");
            check(scenario, buttons + ".some(b => b.innerText.trim() === 'GAS')");
            check(scenario, "!!document.querySelector('canvas') && !document.querySelector('canvas').getContext('webgl2').isContextLost()");
        }
    }
}
