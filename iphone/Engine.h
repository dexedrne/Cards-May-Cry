#pragma once
#include <stdint.h>
#include <stdbool.h>
#include <stddef.h>
bool cmc_open(const uint8_t *rom, size_t length, const uint8_t *save, size_t saveLength);
void cmc_close(void);
bool cmc_movement(void);
bool cmc_new_game(void);
enum CMCCure { CureField, CureFull, CureDrive, CureCharging, CureWait, CureReady, CureUsed };
enum CMCRoll { RollOff, RollStarting, RollOpen, RollHit };
typedef struct {
    enum CMCCure cure;
    unsigned hp, maxHP, points, drive;
    enum CMCRoll roll;
    bool swingStart;
    unsigned cp, bonusFrames, air, cooldown, spell, tier, followup;
    bool airborne, link, magicPending, commandPending, weave;
} CMCBattle;
CMCBattle cmc_battle(void);
void cmc_clear_commands(void);
void cmc_skip_scenes(bool enabled);
void cmc_clear_voices(void);
void cmc_add_voice(const void *data, size_t bytes);
void cmc_run(uint16_t keys);
void cmc_reset(void);
unsigned cmc_title(void);
typedef struct {
    unsigned expression; // 0 hidden, 1 healthy, 2 hit, 3 low
    double opacity;
} CMCPortrait;
void cmc_prepare_portraits(uint8_t *rom, size_t length);
CMCPortrait cmc_portrait(void);
uint8_t *cmc_pixels(void);
uint8_t *cmc_save(void);
double cmc_rate(void);
unsigned cmc_queued(void);
unsigned cmc_sound(float *left, float *right, unsigned frames);
