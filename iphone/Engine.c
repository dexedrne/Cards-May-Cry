#include "Engine.h"
#include "../action/layout.h"
#include "libretro.h"
#include <stdatomic.h>
#include <string.h>

static bool running;
static const uint8_t *iwram, *ewram, *oam, *vram, *palette;

// B8CE mode manager, MapFldMain and BtlWork.paused. Both fighters use the
// same callbacks. Menus can run inside a field or a paused battle.
static uint32_t word(const uint8_t *p) {
    return p[0] | (uint32_t)p[1]<<8 | (uint32_t)p[2]<<16 | (uint32_t)p[3]<<24;
}
bool cmc_movement(void) {
    if (!running || !iwram || !ewram) return false;
    switch (word(iwram+0x7488)) {
    case 0x09ef6aa0: {
        uint32_t field=word(ewram+0x34fb0);
        return field==0x080e9b7d || field==0x080e9d95; // Main or StartBattle
    }
    case 0x09ef6ac0: // Fixed rooms, including the last door on 13F.
        return word(ewram+0x34fd4)==0x080ea499; // MapFixMain
    case 0x09eceb40: {
        uint32_t battle=word(ewram+0x39b84)-0x02000000u;
        return battle<0x40000-0x70 && !ewram[battle+0x70];
    }
    case 0x09ef3c88: return true; // Hundred Acre Wood
    default: return false;
    }
}
// The US title menu defaults to Load when it finds a regular save.
// Require a deliberate hold only when moving from there to New Game.
static bool hasLoad;
static unsigned confirm;
bool cmc_new_game(void) {
    if (!hasLoad || !running || !iwram || !ewram || word(iwram+0x7488)!=0x09ef4e50 ||
        word(ewram+0x34e98)!=8) return false;
    unsigned option=word(ewram+0x34ec2)&0xffff;
    return option==0 || option==4 || option==5;
}
static uint16_t title_input(uint16_t mask) {
    if (!iwram || !ewram || word(iwram+0x7488)!=0x09ef4e50) {
        hasLoad=false;
    } else if (word(ewram+0x34e98)==6) {
        hasLoad=(word(ewram+0x34ec2)&0xffff)==1;
    }
    const unsigned accept=(1u<<8)|(1u<<3); // libretro A and Start
    if (!cmc_new_game() || !(mask&accept) || (mask&0xf0)) confirm=0;
    else if (confirm<36) confirm++;
    return cmc_new_game() && confirm<36 ? mask & ~accept : mask;
}

// Read only the verified Action task's live battle values. Style follows
// BtlSoraWork in the patched cartridge, with 32-bit pointers on GBA.
static unsigned remaining;
static uint16_t bufferedSpell;
CMCBattle cmc_battle(void) {
    if (!running || !iwram || !ewram || word(iwram+0x7488)!=0x09eceb40) return (CMCBattle){0};
    uint32_t b=word(ewram+0x39b84)-0x02000000u;
    if (b>0x40000-BattlePhase-4 || ewram[b+0x70] || word(ewram+b+BattlePhase)>2 ||
        (word(ewram+0x39bb0+GameFlags)&8) || (word(ewram+b+BattleFlags)&0x4000) ||
        (word(ewram+b+BattleFlags+4)&8)) return (CMCBattle){0};
    uint32_t w=word(ewram+b+BattlePlayer)-0x02000000u-SoraActor;
    if (w>0x40000-NativeSize-24) return (CMCBattle){0};
    const uint8_t *actor=ewram+w+SoraActor, *style=ewram+w+NativeSize;
    uint32_t hp=word(actor+ActorHP);
    unsigned cp=word(ewram+0x39bb0+GameCP)&0xffff;
    CMCBattle info={CureReady,hp&0xffff,hp>>16,style[0],word(style+4)&0xffff,RollOff,false,
                    cp,drive_bonus(cp),style[20],style[22],0,0,0,(word(ewram+b+BattleFlags)&0x8000)!=0,
                    false,bufferedSpell!=0 || style[21]!=0,remaining!=0,false};
    if (!info.maxHP || info.hp>info.maxHP || info.points>24 || info.drive>540) return (CMCBattle){0};
    uint32_t state=word(ewram+w+SoraState);
    if (state!=16 || !info.airborne || info.air>5) info.air=0;
    // The iPhone importer accepts only the standard 10–30 frame roll window.
    unsigned frame=word(ewram+w+SoraFrame)&0xffff;
    unsigned swing=ewram[w+SoraSwing], hits=word(ewram+w+SoraHitFlags);
    // Anticipate the blade by five frames, even on a miss.
    info.swingStart=state==16 && frame+5==(unsigned)impact_frame(swing);
    info.weave=weave_window(state,frame,swing,ewram[w+SoraMove],ewram[w+SoraCombo],info.cooldown);
    info.link=!info.cooldown && spell_link(state,frame,swing,hits);
    info.tier=(info.drive!=0)+info.link;
    if (state>=6 && state<=8) {
        info.spell=state;
        info.tier=ewram[w+SoraVariant];
    }
    if ((info.spell || state==1) && (style[3]&AfterSpell)) info.followup=style[3]&~AfterSpell;
    if (state==30 && info.hp && frame<=30 && !(word(actor+ActorFlags)&2) &&
        !(word(ewram+b+BattleFlags)&0x01800000) && !(word(ewram+b+BattleFlags+4)&0x200000))
        info.roll=frame<10 ? RollStarting : RollOpen;
    if (info.roll && style[3]==(AfterSpell|Reversal)) info.followup=Reversal;
    if (state==16 && ewram[w+SoraMove]==12 && frame>=8 && (word(ewram+w+SoraHitFlags)&2))
        info.roll=RollHit;
    if (style[19]) info.cure=CureUsed;
    else if (info.drive) info.cure=CureDrive;
    else if (info.hp==info.maxHP) info.cure=CureFull;
    else if (info.points<8) info.cure=CureCharging;
    else if (!info.hp || (word(actor+ActorFlags)&2) || (word(ewram+b+BattleFlags)&0x01800000) ||
             (word(ewram+b+BattleFlags+4)&0x200000) || (state!=1 && state!=3 && state!=16)) info.cure=CureWait;
    return info;
}

static uint16_t keys, lastInput;
static bool wantCure, reversal;
void cmc_clear_commands(void) {
    remaining=lastInput=bufferedSpell=0;
    reversal=false;
}

// A hit can award the last three points just after a tap. During hit stop
// the player task can also miss a fresh shoulder press. Retry only until the
// game acknowledges it, with a release frame between attempts.
static uint16_t battle_input(uint16_t mask) {
    enum { Roll=1024, HeavyKey=2048, Magic=2049, Shoulders=3072, South=32, Vertical=48, Actions=256|1|8|4 };
    bool chord=(mask&Shoulders)==Shoulders;
    bool magic=!chord && (mask&Magic)==Magic;
    bool pressed=chord && (lastInput&Shoulders)!=Shoulders;
    uint16_t fresh=mask&~lastInput;
    lastInput=mask;
    if (!remaining && !bufferedSpell && !magic && !chord && !reversal && !(fresh&Roll)) return mask;
    CMCBattle info=cmc_battle();
    if (info.cure==CureField) { remaining=bufferedSpell=0; reversal=false; return mask; }

    // During cooldown the native B handler can turn Magic into a jump.
    // Keep the element from the tap, even if the stick moves before casting.
    if (chord || (mask&12) || (fresh&(Actions|Shoulders)) || !info.hp)
        bufferedSpell=0;
    // Let the cartridge arm a cast that must land a hit to pay for itself.
    if (magic && info.weave && (fresh&Magic) && info.hp && !(mask&12)) {
        remaining=0;
        reversal=false;
        return mask;
    }
    if (magic && (info.cooldown || (!(fresh&Magic) && !bufferedSpell))) {
        remaining=0;
        reversal=false;
        if ((fresh&Magic) && info.cooldown<=12 && info.hp && !(mask&12))
            bufferedSpell=mask&(Magic|Vertical);
        return mask&~Magic;
    }
    if (bufferedSpell && !info.cooldown) {
        mask=(mask&~Vertical)|bufferedSpell;
        bufferedSpell=0;
    }

    // A second roll tap requests the native counter. Neutralize steering
    // on that frame so the counter turns back even with the stick held.
    if (chord || (mask&HeavyKey) || (fresh&Actions) ||
        (info.roll!=RollStarting && info.roll!=RollOpen)) reversal=false;
    else if (fresh&Roll) { reversal=true; remaining=0; }
    if (reversal) {
        if (info.roll==RollStarting || (keys&HeavyKey)) return mask&~Roll;
        reversal=false;
        return HeavyKey;
    }
    if (pressed) {
        wantCure=(mask&South)!=0;
        // A knockback can take longer than the normal hit-stop window.
        remaining=wantCure && info.cure==CureWait ? 45 : 20;
    } else if ((fresh&Actions) || (!chord && (mask&Shoulders))) remaining=0;
    if (!info.hp || info.drive || info.points<5 ||
        (wantCure && (info.cure==CureFull || info.cure==CureUsed))) remaining=0;
    if (chord) mask&=~(Shoulders|Vertical);
    if (!remaining) return mask;
    remaining--;
    if ((keys&Shoulders)==Shoulders || info.points<8 || (wantCure && info.cure!=CureReady)) return mask;
    return (mask&~Vertical)|Shoulders|(wantCure?South:0);
}
static uint8_t pixels[160][240][4];
enum { OutputRate=32768 };
static unsigned ratio=1, phase;
static int sumL, sumR;
enum { Capacity=8192, Mask=Capacity-1, SaveSize=32768 };
static int16_t samples[Capacity][2];
static atomic_uint inPos, outPos;

// Optional mono signed PCM at the output rate. All mixing runs on the producer.
enum { VoiceCount=6 };
static int16_t voices[VoiceCount][OutputRate];
static unsigned count, length[VoiceCount], nextVoice, left;
static const int16_t *clip;
static bool swingStart, skipScenes, discard, silent;
void cmc_skip_scenes(bool enabled) {skipScenes=enabled;}
void cmc_clear_voices(void) { count=nextVoice=left=0; }
void cmc_add_voice(const void *data,size_t bytes) {
    if (!data || !bytes || bytes%2 || bytes>sizeof voices[0] || count>=VoiceCount) return;
    memcpy(voices[count],data,bytes);
    length[count++]=(unsigned)(bytes/2);
}
static void voice(CMCBattle info) {
    if (info.cure==CureField) left=0;
    if (info.swingStart && !swingStart && !left && count) {
        clip=voices[nextVoice];
        left=length[nextVoice];
        nextVoice=(nextVoice+1)%count;
    }
    swingStart=info.swingStart;
}
static int16_t limit(int v) {
    return v>32767?32767:v< -32768?-32768:v;
}
static bool environment(unsigned cmd,void *p) {
    if(cmd==RETRO_ENVIRONMENT_SET_MEMORY_MAPS && p) {
        const struct retro_memory_map *map=p;
        iwram=ewram=oam=vram=palette=NULL;
        for(unsigned i=0;i<map->num_descriptors;i++) {
            const struct retro_memory_descriptor *d=&map->descriptors[i];
            if(!d->ptr || d->offset) continue;
            if(d->start==0x03000000 && d->len>=0x8000) iwram=d->ptr;
            if(d->start==0x02000000 && d->len>=0x40000) ewram=d->ptr;
            if(d->start==0x05000000 && d->len>=0x400) palette=d->ptr;
            if(d->start==0x06000000 && d->len>=0x18000) vram=d->ptr;
            if(d->start==0x07000000 && d->len>=0x400) oam=d->ptr;
        }
        return true;
    }
    if(cmd==RETRO_ENVIRONMENT_SET_SYSTEM_AV_INFO) {
        double hz=((struct retro_system_av_info*)p)->timing.sample_rate;
        if(hz!=(double)OutputRate && hz!=2*OutputRate && hz!=4*OutputRate && hz!=8*OutputRate) return false;
        ratio=(unsigned)hz/OutputRate;
        phase=sumL=sumR=0;
        return true;
    }
    if(cmd==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT) return *(unsigned *)p==RETRO_PIXEL_FORMAT_RGB565;
    if(cmd==RETRO_ENVIRONMENT_GET_CAN_DUPE) { *(bool *)p=true; return true; }
    return cmd==RETRO_ENVIRONMENT_GET_INPUT_BITMASKS;
}
static void video(const void *v,unsigned w,unsigned h,size_t pitch) {
    if(!v || w!=240 || h!=160) return;
    for(unsigned y=0;y<h;y++) {
        const uint16_t *row=(const uint16_t*)((const uint8_t*)v+pitch*y);
        for(unsigned x=0;x<w;x++) {
            unsigned c=row[x];
            uint8_t *p=pixels[y][x];
            p[0]=(c>>11)*255/31;
            p[1]=((c>>5)&63)*255/63;
            p[2]=(c&31)*255/31;
            p[3]=255;
        }
    }
}
static void poll(void) {}
static int16_t input(unsigned port,unsigned device,unsigned index,unsigned id) {
    if(port || device!=RETRO_DEVICE_JOYPAD || index) return 0;
    return id==RETRO_DEVICE_ID_JOYPAD_MASK ? keys : id<16 && (keys&(1u<<id));
}
static size_t batch(const int16_t *data,size_t frames) {
    if(discard) return frames;
    unsigned i=inPos, freeFrames=Capacity-(i-outPos);
    for(size_t n=0;n<frames;n++) {
        if(!silent) {sumL+=data[n*2]; sumR+=data[n*2+1];}
        if(++phase<ratio) continue;
        int call=0;
        if(left) {call=*clip++; left--;}
        if(freeFrames) {
            samples[i&Mask][0]=limit(sumL/(int)ratio+call);
            samples[i&Mask][1]=limit(sumR/(int)ratio+call);
            ++i;
            --freeFrames;
        }
        phase=sumL=sumR=0;
    }
    inPos=i;
    return frames;
}
static void audio(int16_t l,int16_t r) { int16_t pair[]={l,r}; batch(pair,1); }
unsigned cmc_queued(void) {return inPos-outPos;}
unsigned cmc_sound(float *left,float *right,unsigned frames) {
    unsigned start=outPos, o=start, end=inPos;
    for(unsigned n=0;n<frames;n++) {
        if(o==end) {left[n]=right[n]=0;continue;}
        left[n]=samples[o&Mask][0]/32768.f;
        right[n]=samples[o&Mask][1]/32768.f;
        o++;
    }
    outPos=o;
    return o-start;
}
// The corner tracks the cyan key through the title fade. Keep every
// foreground pixel, including the animated Press Start bar.
unsigned cmc_title(void) {
    if (!running || !iwram || word(iwram+0x7488)!=0x09ef4e50) return 0;
    const uint8_t *key=pixels[0][239];
    if (key[2]<=key[0] || key[1]<=key[0]) return 0;
    for (unsigned y=0;y<160;y++)
        for (unsigned x=136;x<240;x++)
            if (!memcmp(pixels[y][x],key,3)) pixels[y][x][3]=0;
    return (key[0]<<8) | key[2];
}
// The 32x32 face starts at (1,-7). Tag its first offscreen row so
// hit flashes, spells and backgrounds cannot change the expression.
void cmc_prepare_portraits(uint8_t *rom, size_t length) {
    if (!rom || length!=33554432) return;
    const int start[]={0,18,35};
    uint8_t *tiles=rom+0xb20d6e;
    memset(tiles,0,52*32);
    for (unsigned i=0;i<3;i++)
        memcpy(tiles+start[i]*32,(uint8_t[]){'C','M','C',i+1},4);
}
CMCPortrait cmc_portrait(void) {
    if (!oam || !vram || !palette) return (CMCPortrait){0};
    for (unsigned i=0;i<0x400;i+=8) {
        // Regular 4bpp square sprite, no flips, at the HUD anchor.
        if (word(oam+i)!=0x800100f9) continue;
        unsigned attr=word(oam+i+4)&0xffff;
        const uint8_t *tag=vram+0x10000+(attr&1023)*32;
        if (memcmp(tag,"CMC",3) || tag[3]<1 || tag[3]>3) continue;
        // During the white fade after defeat the dark outline turns gray.
        const uint8_t *bank=palette+0x200+(attr>>12)*32;
        unsigned shade=word(bank+2)&0x7fff, red=shade&31;
        if (shade==0x7fff) break;
        double opacity=shade==red*0x421 ? 1-red/31.0 : 1;
        return (CMCPortrait){tag[3],opacity};
    }
    return (CMCPortrait){0};
}
uint8_t *cmc_pixels(void) {return &pixels[0][0][0];}
uint8_t *cmc_save(void) {
    if(!running || retro_get_memory_size(RETRO_MEMORY_SAVE_RAM)<SaveSize) return NULL;
    return retro_get_memory_data(RETRO_MEMORY_SAVE_RAM);
}
double cmc_rate(void) {return OutputRate;}
static bool skipping(uint32_t mode) {
    return skipScenes && iwram && word(iwram+0x7488)==mode;
}
void cmc_run(uint16_t mask) {
    if (!running) return;
    // Event sequences have a native hold-Start skip. The movie chord
    // resets the game, so run extra silent frames only while in Movie.
    for(int i=0;i<7 && skipping(0x09ede4d0);i++) {
        keys=0;
        discard=true;
        retro_run();
        discard=false;
    }
    silent=skipping(0x09ede4d0);
    keys=skipping(0x09ee274c) ? (mask&~4u)|8u : title_input(battle_input(mask));
    retro_run();
    silent=false;
    if(count) voice(cmc_battle());
}
void cmc_reset(void) {if(running) {cmc_clear_commands();keys=confirm=left=0;swingStart=hasLoad=false;retro_reset();outPos=inPos;}}
void cmc_close(void) {
    if(running) {retro_unload_game();retro_deinit();running=false;}
    cmc_clear_voices();
    swingStart=false;
    iwram=ewram=oam=vram=palette=NULL;
    cmc_clear_commands();
    hasLoad=false;
    confirm=0;
}
bool cmc_open(const uint8_t *rom,size_t length,const uint8_t *save,size_t saveLength) {
    if (!rom || length!=33554432 || memcmp(rom+0xac,"B8CE",4) ||
        (saveLength && (saveLength!=SaveSize || !save))) return false;
    cmc_close();
    inPos=outPos=keys=0;
    retro_set_environment(environment);
    retro_set_video_refresh(video);
    retro_set_audio_sample(audio);
    retro_set_audio_sample_batch(batch);
    retro_set_input_poll(poll);
    retro_set_input_state(input);
    retro_init();
    struct retro_game_info game={.path="Cards-May-Cry.gba",.data=rom,.size=length};
    if (!retro_load_game(&game)) {retro_deinit();return false;}
    running=true;
    struct retro_system_av_info av;
    retro_get_system_av_info(&av);
    if(!environment(RETRO_ENVIRONMENT_SET_SYSTEM_AV_INFO,&av)) {cmc_close();return false;}
    if(saveLength) {
        uint8_t *dest=cmc_save();
        if(!dest) {cmc_close();return false;}
        memcpy(dest,save,saveLength);
    }
    return true;
}
