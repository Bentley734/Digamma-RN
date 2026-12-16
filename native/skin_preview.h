// SPDX-License-Identifier: GPL-3.0-or-later
#pragma once
#include <stdint.h>
#include <string.h>

// The menu owns all the player's display slots. Read the artwork in RAM
// instead. One averaged pixel per 4x4 BC7 block makes a 96px control panel.
// This matches the mode-6 encoder in Digamma's frame.c and the texture
// order in FruitBasket's phonekit/picture.py.
enum { PREVIEW_W = 96, PREVIEW_H = 171 };
struct skin_art {
    const uint8_t *lid, *panel[9];
    unsigned generation;
};

static void preview_pixel(uint8_t *dst, const uint8_t *texture, int side, int x, int y)
{
    // Each 16x16 tile stores blocks in y0 y1 x0 x1 y2 x2 y3 x3 order.
    unsigned tile = (y / 16) * (side / 16) + x / 16;
    unsigned pos = (y & 3) | ((x & 3) << 2) | ((y & 4) << 2) |
                   ((x & 4) << 3) | ((y & 8) << 3) | ((x & 8) << 4);
    const uint8_t *block = texture + 16 * (256 * tile + pos);
    uint64_t color, indices;
    memcpy(&color, block, 8);
    memcpy(&indices, block + 8, 8);
    // The anchor uses 3 bits, the other indices use 4 each. Sum their
    // weights once, then interpolate the RGB endpoints for the whole block.
    static const unsigned char weights[] = {0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64};
    unsigned t = weights[(indices >> 1) & 7];
    for (int i = 1; i < 16; ++i) t += weights[(indices >> (4*i)) & 15];
    for (int k = 0; k < 3; ++k) {
        unsigned a = ((color >> (6 + k*14)) & 254) | (color >> 63);
        unsigned b = ((color >> (13 + k*14)) & 254) | (indices & 1);
        dst[k] = ((1024-t)*a + t*b + 512) >> 10;
    }
    dst[3] = 255;
}

static inline int skin_preview(const struct skin_art *skin, uint8_t *out)
{
    for (int i = 0; i < 9; ++i) if (!skin->panel[i]) return 0;
    // Same hinge as the player. The lid covers y=0..696, the lower
    // panel starts at 672 of 1536. Only the SP has an illustrated lid.
    for (int y = 0; y < PREVIEW_H; ++y) {
        int row = y - (PREVIEW_H - PREVIEW_W);
        for (int x = 0; x < PREVIEW_W; ++x, out += 4) {
            if (row >= 0)
                preview_pixel(out, skin->panel[3*(row/32)+x/32], 32, x%32, row%32);
            else if (skin->lid)
                preview_pixel(out, skin->lid, 64, (2*x+1)/3, (2*y+1)*288/696);
            else {
                out[0] = out[1] = out[2] = 0;
                out[3] = 255;
            }
        }
    }
    return 1;
}
