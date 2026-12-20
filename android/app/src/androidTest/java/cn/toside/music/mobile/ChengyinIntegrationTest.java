package cn.toside.music.mobile;

import android.content.Context;
import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;
import java.util.HashSet;
import java.util.Set;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class ChengyinIntegrationTest {
  @Test public void launcherAndNativePlayerViewsAreRegistered() {
    Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
    Intent launcher = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
    assertNotNull(launcher);
    assertEquals(MainActivity.class.getName(), launcher.getComponent().getClassName());
    ReactApplicationContext bridge = new ReactApplicationContext(context);
    ChengyinPackage app = new ChengyinPackage();
    assertEquals("ChengyinArtwork", app.createNativeModules(bridge).get(0).getName());
    Set<String> names = new HashSet<>();
    for (ViewManager view : app.createViewManagers(bridge)) assertTrue(names.add(view.getName()));
    assertTrue(names.contains("ChengyinGrooves"));
    assertTrue(names.contains("ChengyinAccent"));
    assertTrue(names.size() >= 3);
  }
}
