package ru.bashkir.words;

import static org.junit.Assert.assertEquals;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class DailyGiftBridgeTest {
    @Test public void acceptsAnEpochDayFromJson() throws Exception {
        JSObject data = new JSObject("{\"claimedDay\":20776}");
        PluginCall call = new PluginCall(null, "DailyGift", "1", "sync", data);
        assertEquals(20776L, DailyGiftPlugin.claimedDay(call));
        data.remove("claimedDay");
        assertEquals(-1L, DailyGiftPlugin.claimedDay(call));
    }
}
