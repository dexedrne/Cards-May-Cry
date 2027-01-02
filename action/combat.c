// US B8CE only. Offsets follow BtlWork, BtlObj and BtlSoraWork in Pheenoh/khcom.
#include "layout.h"
#define word(p,n) (*(u32*)((p)+(n)))
#define half(p,n) (*(u16*)((p)+(n)))
#define battle (*(u8**)0x02039b84)
enum { Light=1, Rise=8, Counter=CounterMove, Heavy=13, Dive=16, Airborne=0x8000 };

#include "style.h"

enum { Fire=6, Blizzard=7, Thunder=8 };

static int magic(u16 held) {
    return (held&Up)?Thunder:(held&Down)?Blizzard:Fire;
}

// The native animation table has three entries. Repeat the alternating pair
// once before the finisher, without ever indexing a fourth native entry.
static int air_chain(Style *s,int combo,int move,u32 flags) {
    if(!(flags&Airborne) || move!=Light) { s->air=0; return combo; }
    if(s->air>=5) s->air=0;
    return (int[]){0,1,0,1,2}[s->air++];
}

static int connected(u8 *w) {
    return spell_link(word(w,SoraState),half(w,SoraFrame),w[SoraSwing],half(w,SoraHitFlags));
}

static int suspend_cut(Style *s, u8 *w, u32 flags) {
    return s->air>=2 && s->air<5 && word(w,SoraState)==16 &&
           (flags&Airborne) && half(w,SoraFrame)<=14;
}

static int can_weave(u8 *w,Style *s) {
    return weave_window(word(w,SoraState),half(w,SoraFrame),w[SoraSwing],
                        w[SoraMove],w[SoraCombo],s->cooldown);
}

static int blade_contact(u8 *w,Style *s,u16 previous) {
    int impact=impact_frame(w[SoraSwing]);
    if(previous!=impact-1 || half(w,SoraFrame)!=impact) return 0;
    if(word(w,SoraState)!=16 || !(half(w,SoraHitFlags)&2)) {
        if(s->cast==OnContact) s->cast=0;
        return 0;
    }
    unsigned credit=magic_credit(w[SoraMove],w[SoraCombo]);
    s->cooldown=s->cooldown>credit ? s->cooldown-credit : 0;
    score(s,w[SoraMove]);
    return 1;
}

static void cast(u8 *w, Style *s, u32 flags, u32 field) {
    // The native spell waits for ground contact. Let collision choose the floor.
    if(field&Airborne) word(w,SoraVelocity)=1536;
    s->dash=0;
    int tier=connected(w)+(s->drive!=0);
    u8 *p=w+SoraActor;
    word(p,ActorFlags)=(flags&~0x46023)|0x90;
    word(p,OriginX)=word(p,ActorX);
    word(p,OriginY)=word(p,ActorY);
    word(p,OriginZ)=word(p,ActorZ);
    word(w,SoraState)=s->spell;
    word(w,SoraFrame)=0;
    w[SoraVariant]=tier;
    w[SoraAttackType]=tier+1;
    s->input=s->cast=s->air=0;
    s->cooldown=90;
}

static int next_swing(u8 *w, u32 battle_flags) {
    if (w[SoraCombo]!=2) return 14;
    // A connected rising strike can lead into an air string sooner.
    if (w[SoraMove]==Rise && (battle_flags & Airborne)) return 14;
    return 22;
}

static int attack(u16 held, u32 battle_flags) {
    if (!(held & R)) return Light;
    if (battle_flags & Airborne) return (held & Down) ? Dive : Heavy;
    return (held & Up) ? Rise : Heavy;
}

// Low bits store one follow-up for the last five animation frames of a swing.
// Bit 7 tracks the single air step available until landing.
enum { Stepped=128, Chase=64 };

static int casting(unsigned state) { return state>=Fire && state<=Thunder; }

// Queue a command after the effect appears. Let the spell finish its camera work.
static u16 spell_followup(Style *s,unsigned state,u16 frame,u16 held,u16 *press) {
    u16 tap=*press;
    if((held&B) || (tap&(B|4|8)) || (held&(L|R))==(L|R)) s->input&=Stepped;
    else if(casting(state) && frame>=28) {
        if(tap&L) {
            if(s->input==(AfterSpell|Evade)) s->input=AfterSpell|Reversal;
            else {
                s->heading=held&(Left|Right);
                s->input=AfterSpell|Evade;
            }
        } else if(tap&(A|R))
            s->input=AfterSpell | ((tap&R)?((held&Up)?Lift:Strong):Quick);
    } else if(state==1 && (s->input&AfterSpell)) {
        int next=s->input&~AfterSpell;
        s->input=0;
        if(!(tap&(A|R|L))) {
            if(next==Evade || next==Reversal) {
                *press|=L;
                if(next==Reversal) s->input=AfterSpell|Reversal;
                return s->heading|L;
            }
            s->dash=Chase+6;
            return (held&(Left|Right)) | (next==Quick?A:next==Lift?Up|R:R);
        }
    }
    return held;
}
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
    int age=half(w,SoraFrame)-impact_frame(w[SoraSwing]);
    if((s->input&Stepped) || age<0 || age>5 || !(half(w,SoraHitFlags)&2)) return 0;
    // Return to Sora's native air control state after a confirmed hit.
    s->input=Stepped;
    s->dashed=0;
    word(w,SoraActor+ActorFlags)&=~0x90;
    word(w,SoraState)=3;
    word(w,SoraFrame)=0;
    word(w,SoraVelocity)=-960;
    return 1;
}

// An air dash shares the jump state's collision and landing code.
// Commit to the initial direction, then let an attack take over after frame 3.
static int dash_input(u8 *w,Style *s,u16 held,u16 tap) {
    if(!s->dashed && (tap&L) && !(held&R) &&
       (word(w,SoraState)==3 || half(w,SoraFrame)>=6)) {
        u8 *p=w+SoraActor;
        u32 flags=word(p,ActorFlags)&~0x90;
        if(held&Left) flags|=4;
        else if(held&Right) flags&=~4;
        s->heading=held&(Up|Down|Left|Right);
        if(!s->heading) s->heading=(flags&4)?Left:Right;
        word(p,ActorFlags)=flags;
        word(w,SoraState)=3;
        word(w,SoraFrame)=0;
        s->input&=Stepped;
        s->dashed=1;
        s->dash=9;
    }
    if(s->dash && s->dash<=6 && (held&(A|R))) s->dash=0;
    return s->dash!=0;
}

// Close a short gap after a spell. Stay on the ground and stop before
// crossing the target. The normal actor update still resolves collisions.
static void chase(u8 *p,u8 *target) {
    int dx=word(target,ActorX)-word(p,ActorX);
    int dy=word(target,ActorY)-word(p,ActorY);
    if((dx<0)!=!!(word(p,ActorFlags)&4)) return;
    if(dx>24*256 || dx< -24*256) word(p,ActorX)+=dx>0?6*256:-6*256;
    if(dy>2*256 || dy< -2*256) word(p,ActorY)+=dy>0?2*256:-2*256;
}

static void drift(u8 *w,Style *s,u32 flags) {
    if(s->dash&Chase) {
        if(!(flags&Airborne) && word(w,SoraState)==16) {
            u8 *target=*(u8**)(battle+BattleTarget);
            if(target) chase(w+SoraActor,target);
            if(--s->dash==Chase) s->dash=0;
            return;
        }
        s->dash=0;
    }
    if(!(flags&Airborne)) { s->dash=s->dashed=0; return; }
    if(word(w,SoraState)!=3) s->dash=0;
    if(!s->dash) return;
    // The native player update clamps the new point against the battle bounds.
    int speed=768+80*s->dash;
    if((s->heading&(Left|Right)) && (s->heading&(Up|Down))) speed=speed*181>>8;
    if(s->heading&Left) word(w,SoraActor+ActorX)-=speed;
    else if(s->heading&Right) word(w,SoraActor+ActorX)+=speed;
    if(s->heading&Up) word(w,SoraActor+ActorY)-=speed/2;
    else if(s->heading&Down) word(w,SoraActor+ActorY)+=speed/2;
    word(w,SoraVelocity)=0;
    s->dash--;
}

static void mend(Style *s,u8 *p) {
    int hp=(short)half(p,ActorHP), max=(short)half(p,ActorMaxHP);
    if(s->points<8 || s->drive || hp<=0 || hp>=max) return;
    int next=hp+((max+3)>>2);
    half(p,ActorHP)=next>max?max:next;
    s->points-=8;
    s->heal=45;
}

// First frame, last frame, healing in sixteenths of maximum HP.
extern const u8 roll_settings[3];

// Queued counters use the same timing window as manual attacks.
static int roll_attack(u16 frame, u16 tap) {
    if (frame<roll_settings[0] || frame>roll_settings[1]) return 0;
    return (tap & R) ? Counter : (tap & A) ? Light : 0;
}

static void recover(u8 *p) {
    int hp=(short)half(p,ActorHP), max=(short)half(p,ActorMaxHP);
    if (hp<=0 || hp>=max) return;
    int gain=(max*roll_settings[2]+15)>>4;
    half(p,ActorHP)=(hp+gain>max) ? max : hp+gain;
}

static void follow_through(u8 *w, u8 *b, u16 previous) {
    if (word(w,SoraState)!=16 || w[SoraCombo]!=2) return;
    // The native attack sets bit 1 on contact. Wait until the hit has resolved
    // before committing to the vertical follow-up, so a miss stays grounded.
    u16 frame=half(w,SoraFrame);
    // Pay once on the contact edge, even when hit stop repeats frame 8.
    int contact=previous==7 && frame==8 && (half(w,SoraHitFlags)&2);
    if (contact && w[SoraMove]==Counter) recover(w+SoraActor);
    if (w[SoraMove]==Rise && contact && !(word(b,BattleFlags)&Airborne)) {
        word(w,SoraVelocity)=-960;
        word(b,BattleFlags)|=Airborne;
    }
    // The first animation frame resets velocity. Let normal gravity and
    // platform collision finish the descent once the dive starts.
    if (w[SoraMove]==Dive && frame>=1 && frame<=6 && (word(b,BattleFlags)&Airborne))
        word(w,SoraVelocity)=1536;
}

// Humanoid opponents keep their own AI. Preserve link play, Riku and lessons.
int active(void) {
    u8 *b=battle;
    return b && !(*(u32*)(0x02039bb0+GameFlags) & 8) && !(word(b,BattleFlags)&0x4000)
        && !(word(b,BattleFlags+4)&8);
}

// Spell hitboxes resolve in BgFxUpdate, after the player callback returns.
// Give only the matching player effect ownership of its native collision test.
static void spell_effect(int state,void (*update)(void)) {
    u8 *b=battle;
    u8 *p=active()?*(u8**)(b+BattlePlayer):0;
    if(!p || word(p-SoraActor,SoraState)!=(u32)state || style(p-SoraActor)->spell!=state) {
        update();
        return;
    }
    u8 *target=*(u8**)(b+BattleTarget);
    int pending=target && (word(target,ActorFlags)&2);
    const u32 owner=0x20000000;
    u32 old=word(b,BattleFlags)&owner;
    word(b,BattleFlags)|=owner;
    update();
    word(b,BattleFlags)=(word(b,BattleFlags)&~owner)|old;
    if(target && !pending && target==*(u8**)(b+BattleTarget) && (word(target,ActorFlags)&2))
        score(style(p-SoraActor),32+state);
}

void flame(void) { spell_effect(Fire,(void(*)(void))0x08012c09); }
void frost(void) { spell_effect(Blizzard,(void(*)(void))0x08013071); }
void bolt(void) { spell_effect(Thunder,(void(*)(void))0x08015699); }
void storm(void) { spell_effect(Thunder,(void(*)(void))0x08013b01); }

// Show the Style gauge Leon describes while the lesson owns input.
int action_hud(void) {
    return active() || (battle && (word(battle,BattleFlags+4)&8) &&
        !(*(u32*)(0x02039bb0+GameFlags)&8));
}

void control(void) {
    u8 *b=battle, *p=*(u8**)(b+BattlePlayer);
    if (!p || (word(b,BattleFlags)&0x01800000) || (word(b,BattleFlags+4)&0x200000)) return;
    u8 *w=p-SoraActor;
    u32 state=word(w,SoraState), flags=word(p,ActorFlags);
    if (flags&2) return;
    u16 held=*(u16*)0x02034000, tap=*(u16*)0x02034002;
    u16 frame=half(w,SoraFrame);
    Style *s=style(w);
    if(s->cast==OnContact && ((tap&L) || state!=16)) s->cast=0;
    if(casting(state) || state==1) held=spell_followup(s,state,frame,held,&tap);
    else if(state!=30 && (state!=16 || (tap&(B|L)))) s->input&=Stepped;
    if((held&(L|R))==(L|R) && ((held&Down) || s->drive || s->points>=8)) {
        if((tap&(L|R)) && (held&Down) && (state==1 || state==3 || state==16))
            mend(s,p);
        s->input&=Stepped;
        return;
    }
    if((held&(B|R))==(B|R) && (tap&(B|R)) && (!s->cooldown || can_weave(w,s))) {
        s->spell=magic(held);
        s->cast=s->cooldown ? OnContact : 18;
    }
    if(s->cast && !s->cooldown && (s->cast!=OnContact || connected(w)) && !(flags&0x200) &&
       (state==1 || state==3 || (state==16 && frame>impact_frame(w[SoraSwing])))) {
        ((void(*)(void))0x0801d289)();
        u8 *target=*(u8**)(b+BattleTarget);
        if(target) {
            if((int)word(target,ActorX)<(int)word(p,ActorX)) flags|=4;
            else flags&=~4;
        }
        word(b,BattleFlags)&=~0x40000008;
        cast(w,s,flags,word(b,BattleFlags));
        if(target && s->spell==Fire) {
            // Fire aims 200 pixels past its origin. End at the locked target.
            word(p,OriginX)=word(target,ActorX)+((flags&4)?51200:-51200);
            word(p,OriginY)=word(target,ActorY);
        }
        return;
    }
    if((held&(B|R))==(B|R)) return;
    int from_roll=0;
    if (state==30) {
        if(tap&(A|B|R|4|8)) s->input=0;
        if(s->input==(AfterSpell|Reversal)) held=tap=R;
        from_roll=roll_attack(frame,tap);
        if (!from_roll) return;
        s->input=0;
        // End the roll's collision protection before entering an attack.
        ((void(*)(u8*))0x0801dc5d)(w);
        flags&=~0x280;
        word(b,BattleFlags+4)|=0x400;
        if (from_roll==Counter && !(held & (Left|Right))) flags^=4;
    } else if ((flags&0x200) || (state!=1 && state!=3 && state!=16)) return;
    if ((state==3 || state==16) && (word(b,BattleFlags)&Airborne) && dash_input(w,s,held,tap)) return;
    if (state==16 && (tap&B) && (word(b,BattleFlags)&Airborne) && air_step(w,s)) return;
    // Return to neutral on the jump edge so the native B handler runs this frame.
    if (!from_roll && (tap & B) && !(word(b,BattleFlags)&Airborne)) {
        if (state==16 && frame>=9) {
            word(p,ActorFlags)=flags&~0x90;
            word(w,SoraState)=1;
            word(w,SoraFrame)=0;
        }
        return;
    }
    if (!from_roll && (tap & L) && !(word(b,BattleFlags)&Airborne) && (state!=16 || frame>=6)) {
        if (held & Left) flags|=4;
        else if (held & Right) flags&=~4;
        word(p,ActorFlags)=flags&~0x90;
        word(w,SoraState)=30;
        word(w,SoraFrame)=0;
        word(p,OriginX)=word(p,ActorX);
        return;
    }
    if (state==16) {
        int delay=next_swing(w,word(b,BattleFlags));
        if (s->drive && w[SoraMove]!=Heavy && delay==14) delay=10;
        // Tap Heavy on a landed light cut to skip its remaining recovery.
        if((tap&R) && (w[SoraMove]==Light || w[SoraCombo]<2) && connected(w)) delay=frame;
        held=combo_input(s,delay-frame,held,tap);
    }
    if (!(held & (A|R))) return;
    if (held & Left) flags|=4;
    else if (held & Right) flags&=~4;
    else if (!from_roll) {
        u8 *target=*(u8**)(b+BattleTarget);
        if(target) {
            if ((int)word(target,ActorX)<(int)word(p,ActorX)) flags|=4;
            else flags&=~4;
        }
    }
    if(s->cast==OnContact) s->cast=0;
    word(p,ActorFlags)=(flags&~0x46023)|0x90;
    // Refresh the lock after a turn before choosing the grounded or aerial motion.
    ((void(*)(void))0x0801d289)();
    word(p,OriginX)=word(p,ActorX);
    word(p,OriginY)=word(p,ActorY);
    word(p,OriginZ)=word(p,ActorZ);
    word(b,BattleFlags)&=~0x40000008;
    half(w,SoraHitFlags)|=0x80;
    // Use Sora's native target tracking, airborne attacks and hit detection.
    ((void(*)(u8*))0x0801e519)(w);
    int move=from_roll ? from_roll : attack(held,word(b,BattleFlags));
    w[SoraCombo]=air_chain(s,w[SoraCombo],move,word(b,BattleFlags));
    if (move!=Light) w[SoraCombo]=2;
    w[SoraSwing]=(move==Heavy)?2:0;
    w[SoraAttackType]=2;
    // Drive uses a stronger pair of opening attacks from the native table.
    w[SoraMove]=(s->drive && move==Light && w[SoraCombo]<2) ? 16 : move;
}

// Direct attacks don't win a card comparison. Scope collision ownership to Sora's
// update so enemy projectiles continue to target the player on the same frame.
extern int update_sora(u8 *);
int player(u8 *work) {
    if (!active()) return update_sora(work);
    Style *s=style(work);
    if(!(word(battle,BattleFlags)&Airborne)) s->input&=~Stepped;
    if(word(work,SoraState)!=16) s->air=0;
    drift(work,s,word(battle,BattleFlags));
    u32 state=word(work,SoraState);
    if (state!=16 && !casting(state) && !(state==1 && (s->input&AfterSpell)) &&
        !(state==30 && s->input==(AfterSpell|Reversal)))
        s->input&=Stepped;
    if (word(work,SoraActor+ActorFlags)&2) s->input&=Stepped;
    tick(s,half(work,SoraActor+ActorHP),*(u16*)0x02034002,*(u16*)0x02034000,*(u16*)(0x02039bb0+GameCP));
    if(s->cast==OnContact && (state!=16 || (word(work,SoraActor+ActorFlags)&2) ||
       half(work,SoraFrame)>impact_frame(work[SoraSwing])+10)) s->cast=0;
    if (state!=16 && !casting(state)) return update_sora(work);
    u8 *b=battle;
    const u32 owner=0x20000000;
    u32 old=word(b,BattleFlags)&owner;
    word(b,BattleFlags)|=owner;
    u16 previous=half(work,SoraFrame);
    int result=update_sora(work);
    // Resume gravity when the next swing window opens, even on a dropped combo.
    if(suspend_cut(s,work,word(b,BattleFlags)))
        word(work,SoraVelocity)=0;
    if(blade_contact(work,s,previous) && s->drive && (word(b,BattleFlags)&Airborne))
        s->dashed=0;
    follow_through(work,b,previous);
    word(b,BattleFlags)=(word(b,BattleFlags)&~owner)|old;
    return result;
}
