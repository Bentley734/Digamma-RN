// SPDX-License-Identifier: GPL-3.0-or-later
// Exercise the registration bridge with a fake picture acknowledgement.
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#define DIGAMMA_REGISTRATION_TEST
#define PH_CAP_PICS_SHOWN 0x10000
enum { APP_NPICS=14, APP_MUTABLE_PICS=13, PIC_DISPLAY=0 };
static int g_reg;
static uint32_t g_caps, g_psentmask, acknowledged;
static uint8_t *g_pdata[APP_NPICS], g_presend[APP_NPICS], PIC0[65536];
static struct { unsigned size; } APP_PICS[APP_NPICS];
static uint32_t pics_shown_mask(void) { return acknowledged; }
#include "../native/registration.c"

int main(void) {
    for (int i=0; i<APP_NPICS; ++i) g_presend[i]=2;
    g_presend[2]=3; // pending first transmission
    g_presend[5]=1;
    g_psentmask=0xffffu ^ (1u << 3);
    acknowledged=0xffffu ^ (1u << 4);
    g_reg=1;
    rn_confirm_tiles();
    assert(g_presend[1]==2);
    g_reg=0;
    g_caps=PH_CAP_PICS_SHOWN;
    rn_confirm_tiles();
    assert(g_presend[1]==2);
    g_reg=1;
    rn_confirm_tiles();
    assert(g_presend[0]==2 && !g_presend[1] && g_presend[2]==3);
    assert(g_presend[3]==2 && g_presend[4]==2 && !g_presend[5]);
    assert(!g_presend[12] && g_presend[13]==2);
    puts("Tiles: only confirmed still retries retired.");
    return 0;
}
