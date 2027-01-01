// US B8CE only. Offsets follow BtlWork, BtlObj and BtlSoraWork in Pheenoh/khcom.
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define word(p,n) (*(u32*)((p)+(n)))
#define half(p,n) (*(u16*)((p)+(n)))
#define battle (*(u8**)0x02039b84)
enum { A=1, B=2, Right=16, Left=32, Up=64, Down=128, R=256, L=512 };
enum { Light=1, Rise=8, Counter=12, Heavy=13, Dive=16, Airborne=0x8000 };

#include "style.h"

static int next_swing(u8 *w, u32 battle_flags) {
    if (w[0x161]!=2) return 14;
    // A connected rising strike can lead into an air string sooner.
    if (w[0x192]==Rise && (battle_flags & Airborne)) return 14;
    return 22;
}

static int attack(u16 held, u32 battle_flags) {
    if (!(held & R)) return Light;
    if (battle_flags & Airborne) return (held & Down) ? Dive : Heavy;
    return (held & Up) ? Rise : Heavy;
}

// Low bits store one follow-up for the last five animation frames of a swing.
// Bit 7 tracks the single air step available until landing.
enum { Stepped=128, Quick=1, Strong=2, Lift=3, Drop=4 };
static u16 combo_input(Style *s,int remaining,u16 held,u16 tap) {
    if(remaining>5) { s->input&=Stepped; return 0; }
    if(tap&(A|R)) {
        int key=!(tap&R)?Quick:(held&Up)?Lift:(held&Down)?Drop:Strong;
        s->input=(s->input&Stepped)|key;
    }
    if(remaining>0) return 0;
    int key=s->input & ~Stepped;
    s->input&=Stepped;
    if(!key) return held;
    // Keep the direction of a released command. A held R can still be steered.
    if(key!=Quick && (held&R)) return held;
    return (held&(Left|Right)) | (key==Quick?A:key==Lift?Up|R:key==Drop?Down|R:R);
}

static int air_step(u8 *w,Style *s) {
    int age=half(w,0x154)-(w[0x190]==2?13:8);
    if((s->input&Stepped) || age<0 || age>5 || !(half(w,0x15a)&2)) return 0;
    // Return to Sora's native air control state after a confirmed hit.
    s->input=Stepped;
    word(w,0x74)&=~0x90;
    word(w,0x38)=3;
    word(w,0x154)=0;
    word(w,0x150)=-960;
    return 1;
}

// First frame, last frame, healing in sixteenths of maximum HP.
extern const u8 roll_settings[3];

// Only a fresh press during the middle of the roll can interrupt it.
static int roll_attack(u16 frame, u16 tap) {
    if (frame<roll_settings[0] || frame>roll_settings[1]) return 0;
    return (tap & R) ? Counter : (tap & A) ? Light : 0;
}

static void recover(u8 *p) {
    int hp=(short)half(p,0x2c), max=(short)half(p,0x2e);
    if (hp<=0 || hp>=max) return;
    int gain=(max*roll_settings[2]+15)>>4;
    half(p,0x2c)=(hp+gain>max) ? max : hp+gain;
}

static void follow_through(u8 *w, u8 *b, u16 previous) {
    if (word(w,0x38)!=16 || w[0x161]!=2) return;
    // The native attack sets bit 1 on contact. Wait until the hit has resolved
    // before committing to the vertical follow-up, so a miss stays grounded.
    u16 frame=half(w,0x154);
    // Pay once on the contact edge, even when hit stop repeats frame 8.
    int contact=previous==7 && frame==8 && (half(w,0x15a)&2);
    if (contact && w[0x192]==Counter) recover(w+0x40);
    if (w[0x192]==Rise && contact && !(word(b,0x68)&Airborne)) {
        word(w,0x150)=-960;
        word(b,0x68)|=Airborne;
    }
    // The first animation frame resets velocity. Let normal gravity and
    // platform collision finish the descent once the dive starts.
    if (w[0x192]==Dive && frame>=1 && frame<=6 && (word(b,0x68)&Airborne))
        word(w,0x150)=1536;
}

// Humanoid opponents keep their own AI. Preserve link play, Riku and lessons.
int active(void) {
    u8 *b=battle;
    return b && !(*(u32*)0x02039bb8 & 8) && !(word(b,0x68)&0x4000)
        && !(word(b,0x6c)&8);
}

void control(void) {
    u8 *b=battle, *p=*(u8**)(b+0x7c);
    if (!p || (word(b,0x68)&0x01800000) || (word(b,0x6c)&0x200000)) return;
    u8 *w=p-0x40;
    u32 state=word(w,0x38), flags=word(p,0x34);
    if (flags&2) return;
    u16 held=*(u16*)0x02034000, tap=*(u16*)0x02034002;
    u16 frame=half(w,0x154);
    Style *s=style(w);
    if(state!=16 || (tap&(B|L))) s->input&=Stepped;
    if((held&(L|R))==(L|R) && (s->drive || s->points>=8)) {
        s->input&=Stepped;
        return;
    }
    int from_roll=0;
    if (state==30) {
        from_roll=roll_attack(frame,tap);
        if (!from_roll) return;
        // End the roll's collision protection before entering an attack.
        ((void(*)(u8*))0x0801dc5d)(w);
        flags&=~0x280;
        word(b,0x6c)|=0x400;
        if (from_roll==Counter && !(held & (Left|Right))) flags^=4;
    } else if ((flags&0x200) || (state!=1 && state!=3 && state!=16)) return;
    if (state==16 && (tap&B) && (word(b,0x68)&Airborne) && air_step(w,s)) return;
    // Return to neutral on the jump edge so the native B handler runs this frame.
    if (!from_roll && (tap & B) && !(word(b,0x68)&Airborne)) {
        if (state==16 && frame>=9) {
            word(p,0x34)=flags&~0x90;
            word(w,0x38)=1;
            word(w,0x154)=0;
        }
        return;
    }
    if (!from_roll && (tap & L) && !(word(b,0x68)&Airborne) && (state!=16 || frame>=6)) {
        if (held & Left) flags|=4;
        else if (held & Right) flags&=~4;
        word(p,0x34)=flags&~0x90;
        word(w,0x38)=30;
        word(w,0x154)=0;
        word(p,0x14)=word(p,4);
        return;
    }
    if (state==16) {
        int delay=next_swing(w,word(b,0x68));
        if (s->drive && w[0x192]!=Heavy && delay==14) delay=10;
        held=combo_input(s,delay-frame,held,tap);
    }
    if (!(held & (A|R))) return;
    if (held & Left) flags|=4;
    else if (held & Right) flags&=~4;
    else if (!from_roll) {
        u8 *target=*(u8**)(b+0x78);
        if(target) {
            if ((int)word(target,4)<(int)word(p,4)) flags|=4;
            else flags&=~4;
        }
    }
    word(p,0x34)=(flags&~0x46023)|0x90;
    // Refresh the lock after a turn before choosing the grounded or aerial motion.
    ((void(*)(void))0x0801d289)();
    word(p,0x14)=word(p,4);
    word(p,0x18)=word(p,8);
    word(p,0x1c)=word(p,12);
    word(b,0x68)&=~0x40000008;
    half(w,0x15a)|=0x80;
    // Use Sora's native target tracking, airborne attacks and hit detection.
    ((void(*)(u8*))0x0801e519)(w);
    int move=from_roll ? from_roll : attack(held,word(b,0x68));
    if (move!=Light) w[0x161]=2;
    w[0x190]=(move==Heavy)?2:0;
    w[0x191]=2;
    // Drive uses a stronger pair of opening attacks from the native table.
    w[0x192]=(s->drive && move==Light && w[0x161]<2) ? 16 : move;
}

// Direct attacks don't win a card comparison. Scope collision ownership to Sora's
// update so enemy projectiles continue to target the player on the same frame.
extern int update_sora(u8 *);
int player(u8 *work) {
    if (!active()) return update_sora(work);
    Style *s=style(work);
    if(!(word(battle,0x68)&Airborne)) s->input&=~Stepped;
    if(word(work,0x38)!=16) s->input&=Stepped;
    tick(s,half(work,0x6c),*(u16*)0x02034002,*(u16*)0x02034000);
    if (word(work,0x38)!=16) return update_sora(work);
    u8 *b=battle;
    const u32 owner=0x20000000;
    u32 old=word(b,0x68)&owner;
    word(b,0x68)|=owner;
    u16 previous=half(work,0x154);
    int result=update_sora(work);
    int contact=work[0x190]==2?12:7;
    if (word(work,0x38)==16 && previous==contact && half(work,0x154)==contact+1 &&
        (half(work,0x15a)&2)) score(s,work[0x192]);
    follow_through(work,b,previous);
    word(b,0x68)=(word(b,0x68)&~owner)|old;
    return result;
}
