package cn.toside.music.mobile;

import android.app.Activity;
import android.media.AudioManager;
import android.media.AudioDeviceInfo;
import android.os.Build;
import java.util.LinkedHashSet;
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

    @ReactMethod public void audioSnapshot(Promise promise) {
      try {
        AudioManager manager = (AudioManager) getReactApplicationContext()
            .getSystemService(android.content.Context.AUDIO_SERVICE);
        WritableMap data = Arguments.createMap();
        data.putInt("volume", manager.getStreamVolume(AudioManager.STREAM_MUSIC));
        data.putInt("max", manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
        if (Build.VERSION.SDK_INT >= 23) {
          LinkedHashSet<String> outputs = new LinkedHashSet<>();
          for (AudioDeviceInfo device : manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            switch (device.getType()) {
              case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: outputs.add("扬声器"); break;
              case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
              case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
              case AudioDeviceInfo.TYPE_BLE_HEADSET: outputs.add("蓝牙"); break;
              case AudioDeviceInfo.TYPE_WIRED_HEADSET:
              case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: outputs.add("有线耳机"); break;
              case AudioDeviceInfo.TYPE_USB_HEADSET:
              case AudioDeviceInfo.TYPE_USB_DEVICE: outputs.add("外接音频"); break;
              default: break;
            }
          }
          data.putString("outputs", android.text.TextUtils.join("、", outputs));
        }
        promise.resolve(data);
      } catch (RuntimeException e) {
        promise.reject("AUDIO_SNAPSHOT", "无法读取媒体音量");
      }
    }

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
