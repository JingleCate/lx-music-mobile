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

  // Three separable box filters at 8 dp/sample approximate a 28 dp Gaussian.
  // Work only on the downsampled copy, never on a full-resolution screen.
  private static final int RADIUS = 3;
  private static final int KERNEL = RADIUS * 2 + 1;
  private static void soften(Bitmap image) {
    int w = image.getWidth(), h = image.getHeight();
    int[] pixels = new int[w*h], tmp = new int[w*h];
    image.getPixels(pixels, 0, w, 0, 0, w, h);
    for (int pass = 0; pass < 6; pass++) {
      int[] src = pass % 2 == 0 ? pixels : tmp;
      int[] dst = pass % 2 == 0 ? tmp : pixels;
      for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
          int r = 0, g = 0, b = 0;
          for (int d = -RADIUS; d <= RADIUS; d++) {
            int pos = pass % 2 == 0 ? y*w + Math.max(0, Math.min(w-1, x+d))
                : Math.max(0, Math.min(h-1, y+d))*w + x;
            int c = src[pos];
            r += (c >> 16) & 255;
            g += (c >> 8) & 255;
            b += c & 255;
          }
          dst[y*w+x] = android.graphics.Color.rgb((r+RADIUS)/KERNEL, (g+RADIUS)/KERNEL, (b+RADIUS)/KERNEL);
        }
      }
    }
    image.setPixels(pixels, 0, w, 0, 0, w, h);
  }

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
            soften(small);
            backdrop = Bitmap.createScaledBitmap(small, Math.max(1, small.getWidth()/2),
                Math.max(1, small.getHeight()/2), true);
            bounds.set(origin[0], origin[1], origin[0]+w, origin[1]+h);
            invalidate();
          }, getHandler());
        } catch (IllegalArgumentException ignored) {
          // Activity surface not ready. Keep the neutral glass fallback.
        }
      }

      @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (backdrop == null) return;
        getLocationOnScreen(origin);
        canvas.save();
        // The first draw can happen mid-slide. Keep the entire surface covered.
        int x = Math.max(bounds.left, Math.min(origin[0], bounds.right - getWidth()));
        int y = Math.max(bounds.top, Math.min(origin[1], bounds.bottom - getHeight()));
        canvas.translate(-x, -y);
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
