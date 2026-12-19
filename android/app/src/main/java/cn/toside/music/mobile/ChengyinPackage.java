package cn.toside.music.mobile;

import android.app.Activity;
import android.media.AudioManager;
import android.media.AudioDeviceInfo;
import android.os.Build;
import java.util.LinkedHashSet;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.LinearGradient;
import com.facebook.react.uimanager.annotations.ReactProp;
import android.graphics.SweepGradient;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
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
    return java.util.Arrays.<ViewManager>asList(new FrostManager(), new AccentManager(), new SimpleViewManager<View>() {
      @Override public String getName() { return "ChengyinGrooves"; }
      @Override protected View createViewInstance(ThemedReactContext ctx) {
        return new View(ctx) {
          private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
          private Shader reflection, edge;
          @Override protected void onSizeChanged(int w, int h, int oldW, int oldH) {
            float x = w/2f, y = h/2f;
            if (x<=0 || y<=0) return;
            reflection = new SweepGradient(x,y,new int[] {
              0x16000000,0x09ffffff,0x76ffffff,0x08ffffff,0x22000000,
              0x16000000,0x09ffffff,0x66ffffff,0x08ffffff,0x22000000,0x16000000
            }, null);
            edge = new RadialGradient(x,y,Math.min(x,y),
              new int[]{0x00000000,0x34000000,0x28ffffff,0x00ffffff,0x10000000,0x70ffffff,0x38000000},
              new float[]{0f,.61f,.63f,.66f,.97f,.99f,1f},Shader.TileMode.CLAMP);
          }
          @Override protected void onDraw(Canvas canvas) {
            float x=getWidth()/2f, y=getHeight()/2f, r=Math.min(x,y);
            if (r<=0) return;
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.WHITE);
            paint.setShader(reflection);
            canvas.drawCircle(x,y,r,paint);
            paint.setShader(edge);
            canvas.drawCircle(x,y,r,paint);
            paint.setShader(null);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(Math.max(0.6f,r/540f));
            for(int i=0;i<42;i++){
              paint.setColor(i%2==0 ? 0x22ffffff : 0x10000000);
              canvas.drawCircle(x,y,r*(.64f+i*.0078f),paint);
            }
          }
        };
      }
    });
  }

  public static final class AccentView extends View {
    final Paint brush = new Paint(Paint.ANTI_ALIAS_FLAG);
    int tint = Color.WHITE;
    float progress = -1;
    AccentView(ThemedReactContext ctx) { super(ctx); }
    @Override protected void onDraw(Canvas canvas) {
      float w = getWidth(), h = getHeight();
      if (w == 0 || h == 0) return;
      brush.setShader(null);
      brush.setColor(tint);
      if (progress < 0) {
        brush.setStyle(Paint.Style.FILL);
        brush.setShader(new LinearGradient(0,h*.24f,0,h,tint & 0xffffff,tint,Shader.TileMode.CLAMP));
        canvas.drawRect(0,0,w,h,brush);
      } else {
        float stroke = Math.max(1f,w/22f);
        brush.setStrokeWidth(stroke);
        brush.setStyle(Paint.Style.STROKE);
        brush.setStrokeCap(Paint.Cap.ROUND);
        brush.setAlpha(40);
        canvas.drawCircle(w/2,h/2,(w-stroke)/2,brush);
        brush.setAlpha(255);
        canvas.drawArc(stroke/2,stroke/2,w-stroke/2,h-stroke/2,-90,360*progress,false,brush);
      }
    }
  }

  public static final class AccentManager extends SimpleViewManager<AccentView> {
    @Override public String getName() { return "ChengyinAccent"; }
    @Override protected AccentView createViewInstance(ThemedReactContext context) { return new AccentView(context); }
    @ReactProp(name="ink", customType="Color")
    public void setInk(AccentView view,int color) { view.tint=color; view.invalidate(); }
    @ReactProp(name="fraction", defaultFloat=-1f)
    public void setFraction(AccentView view,float value) { view.progress=value; view.invalidate(); }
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
