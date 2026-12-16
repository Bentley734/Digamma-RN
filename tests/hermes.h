// SPDX-License-Identifier: GPL-3.0-or-later
// FruitBasket's desktop RN_TEST_DRIVER. Use the same bytecode, C++ adapter,
// Yoga layout, image slots and BC7 encoder used to build the console client.
#include "ps5_art.h"
static int previewCount;
extern "C" int digamma_rn_preview(uint8_t *out) {
    skin_art art{};
    for (int i=0; i<9; ++i) art.panel[i] = shells[0][i];
    ++previewCount;
    return skin_preview(&art, out);
}
static unsigned char rendered[frameBytes];
static void press(const char *key, int command=0, const char *snapshot="") {
    char error[512] = {};
    if (rn_render(key, snapshot, rendered, error, sizeof error) < 0 ||
        digamma_rn_command() != command) {
        fprintf(stderr, "Input %s expected %d, got %d. %s\n", key, command, digamma_rn_command(), error);
        exit(1);
    }
}
static void capture(const char *name) {
    auto file = fopen((std::string("build/") + name + ".bc7").c_str(), "wb");
    if (!file || fwrite(rendered,1,sizeof rendered,file) != sizeof rendered || fclose(file)) exit(2);
}
int main() {
    for (auto key : {"open", "down", "right", "left"}) {
        press(key);
        capture(key);
    }
    press("cross");
    if (!rn_circle_back()) return 3;
    capture("games");
    press("r1");
    press("cross", 1006);
    press("circle");
    if (rn_circle_back()) return 4;
    press("up");
    press("cross", 2);
    press("up");
    press("cross", 3);
    if (!previewCount) return 6;
    capture("settings");
    press("right", 101);
    press("down");
    press("cross");
    capture("icons");
    press("down");
    press("cross", 203);
    if (previewCount < 2) return 7;
    press("down");
    press("right", 105);
    press("left", 104);
    press("circle");
    if (rn_circle_back()) return 5;
    // Stand-in for a cold start with the player's real snapshot format.
    press("open", 0, R"({"games":[[],[],[],[],[],["Blue"]],"style":0,"icon":0,"resume":"","notice":"","values":[]})");
    press("cross");
    press("cross", 1);
    press("circle");
    for (int i=0; i<5; ++i) press("down");
    press("cross");
    press("cross", 2280);
    puts("Hermes: menu, commands, back navigation, icons and live snapshots passed.");
}
