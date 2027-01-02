// Use the US decomp's types when available. Standalone builds use the same
// checked offsets without needing a source checkout or a copy of its headers.
#ifdef KHCOM
#pragma pack(push,4)
#include "btl.h"
#include "key.h"
#pragma pack(pop)
#define FIELD(id,type,member,expected) \
    enum { id=__builtin_offsetof(type,member) }; \
    _Static_assert(id==expected,#type "." #member)
enum { NativeSize=sizeof(BtlSoraWork) };
enum { A=A_BUTTON, B=B_BUTTON, Right=DPAD_RIGHT, Left=DPAD_LEFT,
       Up=DPAD_UP, Down=DPAD_DOWN, R=R_BUTTON, L=L_BUTTON };
_Static_assert(NativeSize==0x1ac, "Style must begin after the native task");
#else
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define FIELD(id,type,member,expected) enum { id=expected }
enum { NativeSize=0x1ac };
enum { A=1, B=2, Right=16, Left=32, Up=64, Down=128, R=256, L=512 };
#endif

FIELD(SoraState,BtlSoraWork,unk_038,0x38);
FIELD(SoraActor,BtlSoraWork,actor,0x40);
FIELD(SoraVelocity,BtlSoraWork,unk_150,0x150);
FIELD(SoraFrame,BtlSoraWork,unk_154,0x154);
FIELD(SoraSubframe,BtlSoraWork,unk_156,0x156);
FIELD(SoraHitFlags,BtlSoraWork,unk_15A,0x15a);
FIELD(SoraCombo,BtlSoraWork,unk_161,0x161);
enum { SoraVariant=0x162 };
FIELD(SoraSwing,BtlSoraWork,unk_190,0x190);
FIELD(SoraAttackType,BtlSoraWork,unk_191[0],0x191);
FIELD(SoraMove,BtlSoraWork,unk_191[1],0x192);
FIELD(ActorX,BtlObj,x,4);
FIELD(ActorY,BtlObj,y,8);
FIELD(ActorZ,BtlObj,z,12);
FIELD(OriginX,BtlObj,unk_014,0x14);
FIELD(OriginY,BtlObj,unk_018,0x18);
FIELD(OriginZ,BtlObj,unk_01C,0x1c);
FIELD(ActorHP,BtlObj,unk_02C,0x2c);
FIELD(ActorMaxHP,BtlObj,unk_02E,0x2e);
FIELD(ActorFlags,BtlObj,flags,0x34);
FIELD(BattleFlags,BtlWork,flags,0x68);
FIELD(BattleTarget,BtlWork,actor2,0x78);
FIELD(BattlePlayer,BtlWork,actor,0x7c);
FIELD(BattlePhase,BtlWork,unk_0A0,0xa0);
FIELD(GameCP,GameState,progression.cp,0xfa);
FIELD(GameFlags,GameState,flags,8);
#undef FIELD

// Bit 6 in Style.input marks a command waiting for a spell to finish.
enum { AfterSpell=64, Quick=1, Strong=2, Lift=3, Drop=4, Evade=5, Reversal=6 };

static inline int impact_frame(unsigned swing) { return swing==2?13:8; }

// A cast queued before impact needs a confirmed hit, even if the clock
// reaches zero before the blade connects.
enum { OnContact=128, CounterMove=12 };
static inline unsigned magic_credit(unsigned move, unsigned combo) {
    return move==CounterMove ? 90 : combo==2 ? 45 : 24;
}
static inline int weave_window(unsigned state, int frame, unsigned swing, unsigned move,
                               unsigned combo, unsigned cooldown) {
    int until=impact_frame(swing)-frame;
    return state==16 && until>0 && until<=5 && cooldown>0 &&
           cooldown<=magic_credit(move,combo);
}

static inline int spell_link(unsigned state,int frame,unsigned swing,unsigned hits) {
    int age=frame-impact_frame(swing);
    return state==16 && age>=0 && age<=10 && (hits&2);
}

// Each CP choice adds twelve frames, up to three extra seconds.
static inline unsigned drive_bonus(unsigned cp) {
    volatile unsigned bonus=0; // Keep Thumb builds independent of a division runtime.
    while(cp>=300 && bonus<180) { cp-=25; bonus+=12; }
    return bonus;
}
