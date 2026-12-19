package cn.toside.music.mobile;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.os.Build;
import android.view.PixelCopy;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;

// RN modals use a separate window. Sample only the underlying activity once,
// never the modal itself. No full-size bitmap, disk writes or per-frame copies.
final class FrostManager extends SimpleViewManager<View> {
  @Override public String getName() { return "ChengyinFrost"; }

  @Override protected View createViewInstance(ThemedReactContext context) {
    return new View(context) {
      private Bitmap backdrop;
      private final Paint filter = new Paint(Paint.FILTER_BITMAP_FLAG);
      private final int[] origin = new int[2];
      private final Rect bounds = new Rect();
      private int generation;

      @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        if (Build.VERSION.SDK_INT < 26) return;
        Activity activity = context.getCurrentActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        Window window = activity.getWindow();
        if ((window.getAttributes().flags & WindowManager.LayoutParams.FLAG_SECURE) != 0) return;
        View root = window.getDecorView();
        int w = root.getWidth(), h = root.getHeight();
        if (w <= 0 || h <= 0 || root == getRootView()) return;
        float step = 8f * getResources().getDisplayMetrics().density;
        Bitmap small = Bitmap.createBitmap(Math.max(1, Math.round(w/step)),
            Math.max(1, Math.round(h/step)), Bitmap.Config.ARGB_8888);
        int request = ++generation;
        root.getLocationOnScreen(origin);
        try {
          PixelCopy.request(window, small, result -> {
            if (result != PixelCopy.SUCCESS || request != generation || !isAttachedToWindow()) return;
            backdrop = Bitmap.createScaledBitmap(small, Math.max(1, small.getWidth()/2),
                Math.max(1, small.getHeight()/2), true);
            bounds.set(origin[0], origin[1], origin[0]+w, origin[1]+h);
            invalidate();
          }, getHandler());
        } catch (IllegalArgumentException ignored) {
          // Activity surface not ready. Keep the translucent gradient fallback.
        }
      }

      @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (backdrop == null) return;
        getLocationOnScreen(origin);
        canvas.save();
        canvas.translate(-origin[0], -origin[1]);
        canvas.drawBitmap(backdrop, null, bounds, filter);
        canvas.restore();
      }

      @Override protected void onDetachedFromWindow() {
        generation++;
        backdrop = null;
        super.onDetachedFromWindow();
      }
    };
  }
}
