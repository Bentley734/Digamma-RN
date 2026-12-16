// SPDX-License-Identifier: GPL-3.0-or-later
// Included by FruitBasket's runtime.cpp. This value never crosses threads:
// the render job reads it before it hands control back to the phone loop.
static int request;
extern "C" int digamma_rn_command(void) { return request; }

struct Adapter {
    void install(jsi::Runtime &) {}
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
