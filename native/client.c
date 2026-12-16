// SPDX-License-Identifier: GPL-3.0-or-later
#include "app_gen.h"
#include "phone.h"
#include "input.h"
#include "circle.h"
#include "skin_preview.h"
#include <stdint.h>
#include <string.h>

// The old phone page callbacks aren't registered. Keep the original player,
// save lifecycle and settings implementation together in one translation unit.
enum {
    EV_DIGAMMA_REFRESH=1, EV_DIGAMMA_PREV, EV_DIGAMMA_NEXT,
    EV_DIGAMMA_CART0, EV_DIGAMMA_CART1, EV_DIGAMMA_CART2, EV_DIGAMMA_CART3, EV_DIGAMMA_CART4,
    EV_DIGAMMA_STYLE, EV_DIGAMMA_ICON, EV_DIGAMMA_THEME, EV_DIGAMMA_SCALING, EV_DIGAMMA_OUTPUT,
    EV_DIGAMMA_BUTTONS, EV_DIGAMMA_SPEED, EV_DIGAMMA_FAST_KEY, EV_DIGAMMA_AUDIO, EV_DIGAMMA_VOLUME
};
static int player_owns_tiles;
static struct skin_art preview;
// apply_skin supplies either static built-in textures or its own static
// decoded PNG buffers. Commands run between renders, never during a read.
static int player_picture(int i, const void *bytes, uint32_t n) {
    if (player_owns_tiles) return phone_picture(i, bytes, n);
    if (i == PIC_LID) preview.lid = n == 65536 ? bytes : NULL;
    if (i >= PIC_SHELL0 && i <= PIC_SHELL8) {
        preview.panel[i - PIC_SHELL0] = n == 16384 ? bytes : NULL;
        if (i == PIC_SHELL8) ++preview.generation;
    }
    return 0;
}
int digamma_rn_preview(uint8_t *rgba) {
    return skin_preview(&preview, rgba);
}
static void player_int(int i, int32_t v) {
    // Only this client owns Circle. Never let a native notice claim it, or
    // a legacy menu switch to RN before the menu pixels have been restored.
    if (i != INT_CIRCLE_APP && (i != 2 || v >= 100)) phone_int(i, v);
}
#define phone_picture player_picture
#define phone_int player_int
#define app_init native_init
#define app_tick native_tick
#define app_event native_event
#include "app.c"
#undef app_init
#undef app_event
#undef app_tick
#undef phone_int
#undef phone_picture

extern int rn_render(const char *, const char *, unsigned char *, char *, int);
extern int rn_circle_back(void);
extern int digamma_rn_command(void);
extern void rn_confirm_tiles(void);

static struct rn_input input;
static struct rn_circle circle;
static int visible, busy, stale, failed, wants_back;
static double busy_since, splash_until;
static const char *pending;
static struct {
    unsigned char pixels[384*640];
    char message[512];
    int result, command, back;
} frame;

// Text is display-only. Keep paths and the (shelf, row) mapping in C. At
// most 256 names of 255 bytes each can expand to twice their size in JSON.
_Static_assert(DIGAMMA_ROM_LIMIT == 256 && DIGAMMA_SECTION_COUNT == 6, "JS command ranges");
static char snapshot[DIGAMMA_ROM_LIMIT*(2*DIGAMMA_ROM_KEY_MAX+8) + 8192];
static char *quoted(char *out, const char *src, int title) {
    if (title) src = digamma_rom_basename(src);
    const char *end = title ? strrchr(src, '.') : NULL;
    *out++ = '"';
    while (*src && src != end) {
        unsigned char c = (unsigned char)*src++;
        if (c == '"' || c == '\\') *out++ = '\\';
        *out++ = (c < 32 || c > 126) ? '?' : (char)c;
    }
    *out++ = '"';
    return out;
}
static void describe(void) {
    const unsigned *s = phone.settings;
    unsigned skin = s[THEME], pin = s[ICON];
    char level[16];
    snprintf(level, sizeof level, "%u%%", volume());
    const char *values[] = {
        styles[s[STYLE]], pin ? styles[pin-1] : "Match theme",
        skin == 16 ? "Pokemon Yellow" : skin < BUILTINS ? skin_names[skin] : ps5_skin_name(skin-BUILTINS),
        setting_labels[SCALE][s[SCALE]], setting_labels[VIDEO][s[VIDEO]],
        setting_labels[BUTTONS][s[BUTTONS]], speed_label(), setting_labels[FAST_KEY][s[FAST_KEY]],
        setting_labels[SPEAKERS][s[MUTE] ? 3 : s[SPEAKERS]], level
    };
    char *p = snapshot;
    p += sprintf(p, "{\"style\":%u,\"icon\":%u,\"skin\":%u,\"skinCount\":%u,"
                 "\"preview\":%u,\"shape\":%d,\"resume\":", s[STYLE], pin, skin,
                 (unsigned)(BUILTINS + ps5_skins_count()), preview.generation, phone.shape);
    p = quoted(p, phone.loaded[0] ? phone.loaded : phone.recent, 1);
    // A failed custom decode leaves the cursor on the bad entry, but the
    // player supplies Pocket Black. Don't label that artwork as the PNG.
    if (skin >= BUILTINS && preview.panel[0] == shells[0][0])
        p += sprintf(p, ",\"invalidSkin\":true");
    p += sprintf(p, ",\"notice\":");
    p = quoted(p, phone.notice, 0);
    p += sprintf(p, ",\"values\":[");
    for (size_t i=0; i<sizeof values/sizeof *values; i++) {
        if (i) *p++ = ',';
        p = quoted(p, values[i], 0);
    }
    p += sprintf(p, "],\"games\":[");
    for (int i=0; i<DIGAMMA_SECTION_COUNT; i++) {
        const struct shelf *shelf = &phone.shelves[i];
        if (i) *p++ = ',';
        *p++ = '[';
        for (size_t j=0; j<shelf->count; j++) {
            if (j) *p++ = ',';
            p = quoted(p, phone.library.names[shelf->items[j]], 1);
        }
        *p++ = ']';
    }
    strcpy(p, "]}");
}

static void menu(void) {
    player_owns_tiles = 0;
    phone.page = HOME;
    rn_input_reset(&input, 1);
    pending = "sync";
}
static void start_player(void) {
    enter_page(PLAY);
    if (!play.armed) {
        menu();
        return;
    }
    player_owns_tiles = 1;
    phone_picture(PIC_DISPLAY, NULL, 0);
    phone_picture(PIC_THUMBNAIL, NULL, 0);
    set_wallpaper();
    apply_skin();
    show_overlay(0);
    phone_int(2, 100+10*phone.shape);
    wants_back = 1;
    pending = NULL;
}

// Keep these commands in step with src/navigation.js. All IO happens here,
// never on the React Native worker or from an arbitrary path supplied by JS.
static void execute(int cmd) {
    static const enum preference fields[] = {
        STYLE, ICON, THEME, SCALE, VIDEO, BUTTONS, SPEED, FAST_KEY, MUTE, VOLUME
    };
    if (play.armed || !cmd) return;
    pending = "sync";
    set_notice("");
    if (cmd == 1) {
        scan_roms();
    } else if (cmd == 2 && (phone.loaded[0] || phone.recent[0])) {
        phone.page = HOME;
        start_player();
    } else if (cmd == 3) {
        refresh_skins(1);
    } else if (cmd >= 100 && cmd < 100+(int)(2*sizeof fields/sizeof *fields)) {
        phone.page = SETTINGS;
        change_preference(fields[(cmd-100)/2], (cmd & 1) ? 1 : -1);
        phone.page = HOME;
    } else if (cmd >= 200 && cmd <= 200+STYLES) {
        phone.settings[ICON] = cmd-200;
        if (store(ICON)) set_notice("Could not save app icon");
    } else if (cmd >= 1000 && cmd < 1000+DIGAMMA_SECTION_COUNT*256) {
        int section = (cmd-1000)/256;
        size_t index = (cmd-1000)%256;
        if (index >= phone.shelves[section].count) {
            set_notice("Refresh the library");
            return;
        }
        phone.page = FIRST_LIBRARY+section;
        phone.section = section;
        phone.shelves[section].first = index;
        phone.focused_row = 0;
        start_player();
    }
}

static void circle_tick(double now) {
    int deliver;
    int ready = visible && !failed && (!busy || now-busy_since <= RN_CIRCLE_STUCK);
    if (rn_circle_step(&circle, now, ready, wants_back, rn_input_circle_held(&input), &deliver))
        phone_int(INT_CIRCLE_APP, circle.owned);
    input.circle = (uint8_t)deliver;
}

static void *render(void *key) {
    frame.result = rn_render(key, snapshot, frame.pixels, frame.message, sizeof frame.message);
    frame.command = frame.result < 0 ? 0 : digamma_rn_command();
    frame.back = rn_circle_back();
    return NULL;
}

static void present(void *result, int status, void *arg) {
    (void)result;
    busy = 0;
    if (stale || !visible || !phone_live_picture_visible() || play.armed) return;
    if (status != PHONE_JOB_DONE || frame.result < 0) {
        failed = 1;
        phone_log("Digamma RN render failed: %s", status == PHONE_JOB_DONE ? frame.message : "cancelled");
        circle_tick(phone_now());
        return;
    }
    wants_back = frame.back;
    if (frame.command) execute(frame.command);
    circle_tick(phone_now());
    if (play.armed || pending) return;
    // The worker can report an unchanged frame even after a game reused the
    // hardware slots. Always restore every menu texture on open or sync.
    if (frame.result == 2 && strcmp(arg, "open") && strcmp(arg, "sync")) return;
    phone_picture(PIC_CANVAS, frame.pixels, 65536);
    for (int i=0; i<11; i++) phone_picture(PIC_HD0+i, frame.pixels+65536+16384*i, 16384);
    phone_int(2, 0);
}

static void hide(double now) {
    if (busy) stale = 1;
    visible = wants_back = 0;
    pending = NULL;
    if (play.armed) suspend_play();
    circle_tick(now);
}
void app_init(void) {
    phone.settings[STYLE] = 7; // Vice Pink Dark until the first saved preference.
    native_init();
    phone_int(2, 90);
}
void app_event(int event) {
    if (event == PHONE_EV_HIDDEN || event == PHONE_EV_GAME) hide(phone_now());
}
void app_tick(double now) {
    if (!phone_live_picture_visible()) {
        if (visible) hide(now);
        return;
    }
    if (!visible) {
        visible = 1;
        failed = 0;
        rn_input_reset(&input, 1);
        if (play.armed) {
            wants_back = 1;
            phone_int(2, 100+10*phone.shape);
        } else {
            phone_picture(PIC_DISPLAY, launch_displays[phone.settings[STYLE]], 65536);
            phone_int(2, 90);
            splash_until = now+1;
            pending = "open";
        }
    }
    circle_tick(now);
    if (play.armed) {
        rn_confirm_tiles();
        // Normally the 5 s battery and 30 s resume writes coincide. If
        // there's a quiet tick just before the checkpoint, use it while
        // the next emulated frame and display transfer are still ahead.
        // Keep the native deadline as a fallback and all save I/O ordered.
        if (play.running && play.audio_requested &&
            play.next_resume > now && play.next_resume - now < 0.050 &&
            play.next_core - now > 0.008 && play.next_send - now > 0.005 &&
            play.next_save > now && play.next_audio_log > now)
            play.next_resume = now;
        native_tick(now);
        if (!play.armed) menu();
        return;
    }
    if (busy || failed || now < splash_until) return;
    if (!pending) {
        uint16_t held=0, edges=0;
        int fresh = phone_pad_state(&held, &edges);
        pending = rn_input_key(&input, now, fresh, held, edges);
        circle_tick(now);
    }
    if (!pending) return;
    if (!strcmp(pending, "open") || !strcmp(pending, "sync")) describe();
    else snapshot[0] = 0;
    if (phone_job(render, (void *)pending, present) > 0) {
        busy = 1;
        busy_since = now;
        stale = 0;
        pending = NULL;
    }
}
