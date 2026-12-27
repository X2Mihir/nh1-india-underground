package com.nh1.indiaunderground;

import android.os.SystemClock;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import android.util.Log;
import android.view.MotionEvent;
import java.io.InputStream;
import java.util.ArrayList;
import org.json.JSONObject;
import org.json.JSONArray;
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

    private static final String CANVAS = "document.querySelector('canvas')";

    private void pedal(ActivityScenario<MainActivity> scenario, int action, long start, float x, float y) {
        scenario.onActivity(activity -> {
            WebView web = activity.getBridge().getWebView();
            MotionEvent event = MotionEvent.obtain(start, SystemClock.uptimeMillis(), action,
                x * web.getWidth(), y * web.getHeight(), 0);
            try {
                web.dispatchTouchEvent(event);
            } finally {
                event.recycle();
            }
        });
    }

    private void setPreset(ActivityScenario<MainActivity> scenario, String preset) throws Exception {
        assertTrue(preset.matches("low|medium|high|ultra"));
        evaluate(scenario, "document.querySelector('[aria-label=\"Settings\"]').click()");
        check(scenario, "document.body.innerText.includes('GRAPHICS QUALITY')");
        evaluate(scenario, "Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim().toLowerCase()==='" + preset + "').click()");
        check(scenario, CANVAS + ".dataset.quality === '" + preset + "'");
        evaluate(scenario, "Array.from(document.querySelectorAll('button')).find(b=>b.querySelector('svg.lucide-x')).click()");
        check(scenario, "document.body.innerText.includes('15 CARS')");
    }

    @Test
    public void garageAndRoad() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            check(scenario, "document.body.innerText.includes('15 CARS') && document.querySelector('canvas') !== null");
            check(scenario, "performance.getEntriesByName('car-ready:swyft-rs').length > 0");
            check(scenario, "!!document.querySelector('canvas').getContext('webgl2')");
            String buttons = "Array.from(document.querySelectorAll('button'))";
            String originalQuality = evaluate(scenario, CANVAS + ".dataset.quality").replace("\"", "");
            String target = androidx.test.platform.app.InstrumentationRegistry
                .getArguments().getString("quality", originalQuality);
            if (!target.equals(originalQuality)) setPreset(scenario, target);
            evaluate(scenario, buttons + ".find(b => b.innerText.includes('GARAGE')).click()");
            check(scenario, buttons + ".some(b => b.innerText.includes('CARS (15)'))");
            JSONArray ids;
            try (InputStream file = androidx.test.platform.app.InstrumentationRegistry
                    .getInstrumentation().getTargetContext().getAssets().open("public/models/cars/manifest.json")) {
                String manifest = new java.util.Scanner(file, "UTF-8").useDelimiter("\\A").next();
                ids = new JSONObject(manifest).getJSONObject("aliases").names();
            }
            assertEquals(15, ids.length());
            check(scenario, "document.querySelectorAll('[data-vehicle-id]').length === 15");
            for (int i = 0; i < ids.length(); i++) {
                String id = ids.getString(i);
                evaluate(scenario, "document.querySelector('[data-vehicle-id=\"" + id + "\"]').click()");
                check(scenario, "performance.getEntriesByName('car-ready:" + id + "').length > 0");
                SystemClock.sleep(330);
                check(scenario, "!" + CANVAS + ".getContext('webgl2').isContextLost()");
            }
            Log.i("NH1-satin", "Imported and previewed " + ids.length() + " vehicles");
            evaluate(scenario, "document.querySelector('[aria-label=\"Close Garage\"]').click()");
            check(scenario, buttons + ".some(b => b.innerText.includes('DRIVE'))");
            evaluate(scenario, buttons + ".find(b => b.innerText.includes('DRIVE')).click()");
            check(scenario, buttons + ".some(b => b.innerText.trim() === 'GAS')");
            check(scenario, CANVAS + ".dataset.fps !== undefined");
            SystemClock.sleep(2400);
            JSONArray gas = new JSONArray(evaluate(scenario,
                "(() => {const r = " + buttons + ".find(b=>b.innerText.trim()==='GAS').getBoundingClientRect();" +
                "return [(r.x+r.width/2)/innerWidth,(r.y+r.height/2)/innerHeight]})()"));
            float x = (float) gas.getDouble(0), y = (float) gas.getDouble(1);
            long start = SystemClock.uptimeMillis();
            pedal(scenario, MotionEvent.ACTION_DOWN, start, x, y);
            ArrayList<Integer> frames = new ArrayList<>();
            int fastest = 0;
            try {
                for (int n = 0; n < 20; n++) {
                    SystemClock.sleep(500);
                    JSONArray sample = new JSONArray(evaluate(scenario,
                        "[Number(" + CANVAS + ".dataset.fps), Number((document.body.innerText.match(/(\\d{1,3})\\s*KM\\/H/i)||[])[1]||0)]"));
                    frames.add(sample.getInt(0));
                    fastest = Math.max(fastest, sample.getInt(1));
                }
            } finally {
                pedal(scenario, MotionEvent.ACTION_UP, start, x, y);
            }
            Log.i("NH1-satin", "10s drive " + frames + " peak km/h " + fastest + " preset " +
                evaluate(scenario, "[" + CANVAS + ".dataset.quality," + CANVAS + ".width," + CANVAS + ".height]"));
            assertTrue("Accelerator did not move vehicle", fastest > 0);
            check(scenario, "!" + CANVAS + ".getContext('webgl2').isContextLost()");
            if (!target.equals(originalQuality)) {
                evaluate(scenario, "document.querySelector('[title=\"Home\"]').click()");
                check(scenario, "document.body.innerText.includes('15 CARS')");
                setPreset(scenario, originalQuality);
            }
        }
    }
}
