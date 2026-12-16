// SPDX-License-Identifier: GPL-3.0-or-later
// Exercise the app's real library, command dispatcher and native player. Replace
// only the phone, the JS renderer and the audio device with in-process doubles.
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../native/client.c"

static const char *test_dir;
static double clock_s;
static int shown, mixing, batches, frames, renders, level;
static int next_command, current_command;
static int32_t fields[PHONE_INTS];
static uint16_t held, pressed;
static int restart;
static unsigned shell_mask, menu_mask;
static const unsigned char *rn_pixels;
static phone_job_fn job;
static phone_job_done_fn finish;
static void *argument;

const char *phone_dir(void) { return test_dir; }
void rn_confirm_tiles(void) {}
double phone_now(void) { return clock_s; }
void phone_log(const char *fmt, ...) { (void)fmt; }
void phone_page(int i) { assert(i == 0); }
void phone_text(int i, const char *value) { assert(i >= 0 && i < PHONE_TEXTS && value); }
void phone_int(int i, int32_t value)
{
    assert(i >= 0 && i < PHONE_INTS);
    if (i == INT_CIRCLE_APP) assert(value == 0 || value == 1);
    fields[i] = value;
}
uint32_t phone_host_caps(void)
{
    return PH_CAP_EXT | PH_CAP_SHOWN | PH_CAP_LIVE_PAGE | PH_CAP_PAD | PH_CAP_AUDIO | PH_CAP_OPTIONS;
}
int phone_live_picture_supported(void) { return 1; }
int phone_live_picture_visible(void) { return shown; }
int phone_pad_state(uint16_t *buttons, uint16_t *edges)
{
    *buttons = held;
    *edges = pressed;
    pressed = 0;
    return shown;
}
int phone_picture(int i, const void *data, uint32_t size)
{
    assert(i >= 0 && i <= PIC_LID);
    if (!data) return 0;
    assert(size == (i == PIC_DISPLAY || i == PIC_LID ? 65536 : 16384));
    if (rn_pixels && i <= PIC_HD10 && data == rn_pixels + (i ? 65536 + (i-1)*16384 : 0)) {
        menu_mask |= 1u << i;
        return 0;
    }
    if (i == PIC_DISPLAY) ++frames;
    if (i >= PIC_SHELL0 && i <= PIC_SHELL8) shell_mask |= 1u << (i - PIC_SHELL0);
    return 0;
}
int phone_job(phone_job_fn work, void *arg, phone_job_done_fn done)
{
    assert(!job && work && done);
    job = work;
    finish = done;
    argument = arg;
    return 1;
}

void digamma_startup_art(const uint8_t *icon, const uint8_t *splash)
{
    assert(!memcmp(icon, launcher_icons[restart ? 5 : 7], 65536));
    assert(!memcmp(splash, launch_displays[restart ? 0 : 7], 65536));
}
void digamma_audio_volume(unsigned value) { assert(value <= 100); level = value; }
int digamma_audio_active(int active) { mixing = active; return 0; }
void digamma_audio_tick(double now) { assert(now == clock_s); }
int digamma_audio_set_output(enum digamma_output route, enum digamma_speakers where)
{
    assert(!mixing && route == OUTPUT_PHONE && where == SPEAKERS_BOTH);
    return 0;
}
void digamma_audio_feed(const int16_t *samples, size_t count, unsigned rate, unsigned channels)
{
    assert(mixing && samples && count && rate && channels);
    ++batches;
}
const char *digamma_audio_status(void) { return "Test"; }
void digamma_audio_stats(struct digamma_audio_stats *out) { *out = (struct digamma_audio_stats){0}; }
void digamma_audio_shutdown(void) { assert(!mixing); }

int rn_render(const char *key, const char *text, unsigned char *pixels, char *message, int size)
{
    (void)message; (void)size;
    current_command = 0;
    if (!strcmp(key, "open")) {
        assert(strstr(text, "\"games\":[[],[\"Demo\"]"));
        if (restart) assert(strstr(text, "\"resume\":\"Demo\""));
    }
    if (!strcmp(key, "cross")) {
        current_command = next_command;
        next_command = 0;
    }
    // Exercise the SDK's "unchanged" result when returning from gameplay.
    if (!strcmp(key, "sync")) return 2;
    rn_pixels = pixels;
    memset(pixels, ++renders, 384 * 640);
    return 0;
}
int digamma_rn_command(void) { return current_command; }
int rn_frame_soon(void) { return 0; }
int rn_circle_back(void) { return 0; }

// Complete render jobs one tick after submission, never reentering app_tick.
static void step(int ticks)
{
    while (ticks-- > 0) {
        clock_s += .004;
        if (job) {
            void *result = job(argument);
            job = NULL;
            finish(result, PHONE_JOB_DONE, argument);
        }
        app_tick(clock_s);
    }
}
static void tap(uint16_t key)
{
    held = pressed = key;
    step(2);
    held = 0;
    step(6);
}

static void test_previews(void)
{
    static uint8_t image[PREVIEW_W * PREVIEW_H * 4];
    unsigned previous = preview.generation;
    execute(3);
    assert(preview.generation != previous);
    for (unsigned i = 0; i < BUILTINS; ++i) {
        assert(phone.settings[THEME] == i);
        assert(preview.lid == (i == 7 ? sp_lid : NULL));
        for (int j=0; j<9; ++j) assert(preview.panel[j] == shells[i][j]);
        assert(digamma_rn_preview(image));
        int top = 0, bottom = 0;
        for (int p = 0; p < PREVIEW_W * PREVIEW_H; ++p) {
            assert(image[4*p+3] == 255);
            if (image[4*p] + image[4*p+1] + image[4*p+2] < 12) continue;
            if (p < 75 * PREVIEW_W) ++top;
            else ++bottom;
        }
        assert((top > 0) == (i == 7));
        assert((bottom > 0) == (i != 2));
        previous = preview.generation;
        execute(105);
        assert(preview.generation != previous);
    }
    // The fixture includes a real, independently decoded PNG.
    assert(phone.settings[THEME] == BUILTINS && !strcmp(phone.custom, "RN"));
    assert(digamma_rn_preview(image) && !preview.lid);
    assert(preview.panel[0] != shells[0][0]);
    describe();
    assert(strstr(snapshot, "\"skin\":17,\"skinCount\":18,") && strstr(snapshot, "\"RN\""));
    assert(!strstr(snapshot, "invalidSkin"));
    // A file can disappear after opening Settings but before selecting it.
    execute(104);
    char path[DIGAMMA_PATH_CAP];
    snprintf(path, sizeof path, "%s/skins/RN.png", test_dir);
    char temp[DIGAMMA_PATH_CAP];
    snprintf(temp, sizeof temp, "%s/skins/RN.tmp", test_dir);
    assert(!rename(path, temp));
    execute(105);
    describe();
    assert(strstr(snapshot, "\"invalidSkin\":true"));
    assert(!rename(temp, path));
    execute(105);
    assert(phone.settings[THEME] == 0 && !phone.custom[0]);
    describe();
    assert(!strstr(snapshot, "invalidSkin"));
    assert(!shell_mask && !player_owns_tiles);
    puts("Host: all 17 controller previews and a custom PNG without menu texture writes passed.");
}

int main(int argc, char **argv)
{
    assert(argc == 2 || argc == 3);
    restart = argc == 3;
    test_dir = argv[1];
    assert(!strcmp(APP_NAME, "Digamma") && !strcmp(APP_SLUG, "digammarn"));
    app_init();
    assert(phone.library.count == 1);
    assert(restart ? !strcmp(phone.recent, "GBC/Demo.gbc") : !phone.recent[0]);
    assert(ps5_skin_find("RN") >= 0);
    assert(level == (restart ? 55 : 50));
    shown = 1;
    app_event(PHONE_EV_SHOWN);
    app_event(PHONE_EV_PAGE(0));
    step(10);
    assert(fields[2] == 90);
    step(320);
    assert(fields[2] == 0 && renders && !mixing && menu_mask == 0xfff);
    if (restart) {
        execute(2);
        step(100);
        assert(fields[2] >= 100 && mixing && batches && ps5_state_exists(1));
        puts("Host: settings, artwork, save slot and Quick Resume survived restart.");
        return 0;
    }

    // A delayed job must not execute its command after the phone closes.
    next_command = 119;
    held = pressed = PHONE_PAD_CROSS;
    step(1);
    assert(job);
    shown = held = 0;
    app_event(PHONE_EV_HIDDEN);
    step(4);
    assert(!next_command && level == 50 && !fields[INT_CIRCLE_APP]);
    shown = 1;
    step(320);

    test_previews();
    execute(1);     // refresh
    execute(101);   // change theme
    execute(119);   // raise volume
    execute(206);   // pin Vice Pink
    step(20);
    assert(level == 55 && phone.settings[ICON] == 6 && phone.settings[STYLE] == 0);
    execute(1000);  // empty Game Boy shelf
    step(20);
    assert(fields[2] == 0 && !mixing);
    shell_mask = 0;
    int before = frames;
    next_command = 1256;  // Cross on GBC row 0, via the RN worker.
    tap(PHONE_PAD_CROSS);
    step(100);
    assert(!next_command);
    assert(shell_mask == 0x1ff && fields[2] >= 100 && fields[INT_CIRCLE_APP]);
    assert(frames > before + 1 && mixing && batches);
    held = pressed = PHONE_PAD_CROSS;
    step(50);
    held = 0;
    step(12);
    tap(PHONE_PAD_CIRCLE);
    assert(fields[2] >= 100 && mixing);
    tap(PHONE_PAD_R3);
    assert(fields[6] == 2 && !mixing);
    tap(PHONE_PAD_SQUARE);
    assert(ps5_state_exists(1));
    tap(PHONE_PAD_R3);
    menu_mask = 0;
    tap(PHONE_PAD_L1 | PHONE_PAD_R3);
    step(150);
    assert(fields[2] == 0 && !mixing && menu_mask == 0xfff);
    execute(2);     // Quick Resume
    step(100);
    assert(fields[2] >= 100 && mixing);
    shown = 0;      // A temporary gap in visibility must keep the in-memory game.
    step(10);
    assert(!mixing && play.armed && phone.loaded[0]);
    shown = 1;
    step(50);
    assert(mixing && play.armed);
    shown = 0;
    app_event(PHONE_EV_HIDDEN);
    step(20);
    assert(!mixing && !fields[INT_CIRCLE_APP]);
    assert(play.armed && phone.loaded[0]);
    shown = 1;
    app_event(PHONE_EV_SHOWN);
    step(100);
    assert(mixing && ps5_state_exists(1));
    shown = 0;
    app_event(PHONE_EV_GAME);
    step(10);
    assert(!mixing && play.armed && phone.loaded[0]);
    puts("Host: splash, library, settings, GBC, audio, tools, save and resume passed.");
    return 0;
}
