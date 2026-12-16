// SPDX-License-Identifier: GPL-3.0-or-later
// Included by FruitBasket's runtime.cpp. This value never crosses threads:
// the render job reads it before it hands control back to the phone loop.
static int request;
extern "C" int digamma_rn_command(void) { return request; }
#include "skin_preview.h"
extern "C" int digamma_rn_preview(uint8_t *);

struct Adapter {
    void install(jsi::Runtime &rt) {
        // Image assigns and releases the slot just like a bundled PNG. The
        // native preview never reaches into another screen's image cache.
        static_assert(PREVIEW_W <= Thumbnail::edge && PREVIEW_H <= Thumbnail::edge);
        auto load = [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t n) -> jsi::Value {
            if (n != 1 || !args[0].isNumber()) return false;
            double slot = args[0].getNumber();
            if (!(slot >= 0 && slot < std::size(thumbnails)) || slot != int(slot)) return false;
            auto &thumb = thumbnails[int(slot)];
            if (!digamma_rn_preview(thumb.rgba)) return false;
            thumb.width = PREVIEW_W;
            thumb.height = PREVIEW_H;
            return double(PREVIEW_W) / PREVIEW_H;
        };
        rt.global().setProperty(rt, "digammaPreview", jsi::Function::createFromHostFunction(
            rt, jsi::PropNameID::forAscii(rt, "digammaPreview"), 1, load));
    }
    const char *action(jsi::Runtime &rt, const char *key, int &offset) {
        offset = request = 0;
        if (!*key) return key;
        // Same two phases as FruitBasket's default renderer. Drain the local
        // image promises before laying out the final tree. Deliver input once.
        auto global = rt.global();
        global.setProperty(rt, "digammaCommand", 0);
        auto frame = global.getPropertyAsFunction(rt, "frame");
        frame.call(rt, jsi::String::createFromAscii(rt, key));
        rt.drainMicrotasks();
        auto v = global.getProperty(rt, "digammaCommand");
        if (v.isNumber() && v.asNumber() > 0 && v.asNumber() < 2536)
            request = static_cast<int>(v.asNumber());
        return "paint";
    }
    int position(jsi::Runtime &) { return 0; }
};
