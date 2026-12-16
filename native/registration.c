// SPDX-License-Identifier: GPL-3.0-or-later
// The pinned Digamma unit includes FruitBasket's runtime client and installs
// our saved icon and splash during registration. Never link a second client.
#include "ps5_runtime.c"

// The pinned SDK retries every changed still twice, including tiles already
// displayed. A nine-tile skin costs 36 paced transfers per retry. Retire only
// acknowledged generations. Keep registration, live video and icon retries.
void rn_confirm_tiles(void) {
    if (!g_reg || !(g_caps & PH_CAP_PICS_SHOWN)) return;
    uint32_t shown = pics_shown_mask() & g_psentmask;
    for (int i = 1; i < APP_MUTABLE_PICS; ++i)
        if ((shown & (1u << i)) && g_presend[i] && g_presend[i] < 3)
            g_presend[i] = 0;
}
