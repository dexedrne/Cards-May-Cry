// B8CE mode_title_1. Keep the two title planes separate through Press Start.
void floating_title(void) {
    volatile unsigned *state = (volatile unsigned *)0x02034e98;
    unsigned before = *state;
    ((void (*)(void))0x080d5d41)();
    unsigned now = *state;
    if (now < 3 || now > 8 || (*(volatile unsigned *)0x02039bb8 & 0x200))
        return; // The alternate title has its own maps.

    void (*enable_bg)(int) = (void (*)(int))0x08004fc9;
    if (now == 3) enable_bg(1);
    if (now == 4 || now == 5) *(volatile unsigned short *)0x03007554 = 0;
    if (before < 5 && now == 5)
        ((void (*)(int, const void *, int))0x0800510d)(0, (void *)0x0983e398, 0x800);
    if (now == 6 && before == 5) enable_bg(0);

    // A four-pixel arc over 256 VBlanks, rounded to whole pixels.
    static const signed char wave[32] = {
        0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 0,
        0,-1,-1,-1,-2,-2,-2,-2,-2,-2,-2,-2,-1,-1,-1, 0
    };
    unsigned frame = *(volatile unsigned char *)0x03007480;
    ((void (*)(int, int, int))0x080054ed)(0, 0, wave[frame >> 3]);
}
