package cn.toside.music.mobile;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.view.View;
import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.*;
import com.facebook.react.uimanager.ViewManager;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

public final class ChengyinPackage implements ReactPackage {
  @Override public List<NativeModule> createNativeModules(ReactApplicationContext context) {
    return Collections.<NativeModule>singletonList(new Artwork(context));
  }

  @Override public List<ViewManager> createViewManagers(ReactApplicationContext context) {
    return Collections.emptyList();
  }

  public static final class Artwork extends ReactContextBaseJavaModule {
    Artwork(ReactApplicationContext context) { super(context); }
    @Override public String getName() { return "ChengyinArtwork"; }

    @ReactMethod public void sample(int tag, Promise promise) {
      UiThreadUtil.runOnUiThread(() -> {
        Activity activity = getCurrentActivity();
        View view = activity == null ? null : activity.findViewById(tag);
        if (view == null || view.getWidth() == 0 || view.getHeight() == 0) {
          promise.resolve(null);
          return;
        }
        Bitmap sample = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888);
        try {
          Canvas canvas = new Canvas(sample);
          canvas.scale(16f / view.getWidth(), 16f / view.getHeight());
          view.draw(canvas);
          int red = 0, green = 0, blue = 0, weight = 0;
          for (int y = 1; y < 15; y++) {
            for (int x = 1; x < 15; x++) {
              int pixel = sample.getPixel(x, y);
              if (Color.alpha(pixel) < 120) continue;
              int r = Color.red(pixel), g = Color.green(pixel), b = Color.blue(pixel);
              int w = 12 + Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b));
              red += r * w;
              green += g * w;
              blue += b * w;
              weight += w;
            }
          }
          promise.resolve(weight == 0 ? null : String.format(Locale.ROOT, "#%02x%02x%02x",
            red / weight, green / weight, blue / weight));
        } catch (RuntimeException unavailable) {
          promise.resolve(null);
        } finally {
          sample.recycle();
        }
      });
    }
  }
}
