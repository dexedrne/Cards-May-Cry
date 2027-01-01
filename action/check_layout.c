// Compile against the US khcom headers with the GBA's four-byte alignment.
#include "btl.h"
#define FIELD(type,member,offset) \
    _Static_assert(__builtin_offsetof(type,member)==offset, #type "." #member)

_Static_assert(sizeof(BtlSoraWork)==0x1ac, "Style must begin after the native task");
FIELD(BtlSoraWork,unk_038,0x38);
FIELD(BtlSoraWork,actor,0x40);
FIELD(BtlSoraWork,actor.unk_02C,0x6c);
FIELD(BtlSoraWork,actor.flags,0x74);
FIELD(BtlSoraWork,unk_150,0x150);
FIELD(BtlSoraWork,unk_154,0x154);
FIELD(BtlSoraWork,unk_156,0x156);
FIELD(BtlSoraWork,unk_15A,0x15a);
FIELD(BtlSoraWork,unk_161,0x161);
FIELD(BtlSoraWork,unk_190,0x190);
FIELD(BtlSoraWork,unk_191[1],0x192);
FIELD(BtlObj,x,4);
FIELD(BtlObj,y,8);
FIELD(BtlObj,z,12);
FIELD(BtlObj,unk_014,0x14);
FIELD(BtlObj,unk_018,0x18);
FIELD(BtlObj,unk_01C,0x1c);
FIELD(BtlObj,unk_02C,0x2c);
FIELD(BtlObj,unk_02E,0x2e);
FIELD(BtlObj,flags,0x34);
FIELD(BtlWork,flags,0x68);
FIELD(BtlWork,actor2,0x78);
FIELD(BtlWork,actor,0x7c);
FIELD(BtlWork,unk_0A0,0xa0);
FIELD(GameState,flags,8);
