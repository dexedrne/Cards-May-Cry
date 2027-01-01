// Exercise title confirmation and Cure hints without a cartridge or save.
#include <assert.h>
#include "Engine.c"

static uint8_t external[0x40000], internal[0x8000];
static void put(uint8_t *ptr, uint32_t value) {
    for (int i=0;i<4;i++) ptr[i]=value>>(i*8);
}

int main(void) {
    assert(!cmc_new_game() && cmc_cure()==CureField);
    iwram=internal;
    ewram=external;
    running=true;
    put(internal+0x7488,0x09ef4e50);
    put(external+0x34e98,8);
    assert(title_input(256)==256); // fresh cartridge
    put(external+0x34e98,6);
    put(external+0x34ec2,1);
    title_input(0);
    put(external+0x34e98,8);
    assert(title_input(256)==256); // Load
    put(external+0x34ec2,0);
    assert(cmc_new_game());
    for (int i=0;i<35;i++) assert(!title_input(8));
    assert(!title_input(0));
    for (int i=0;i<35;i++) assert(!title_input(256));
    assert(title_input(256)==256);

    put(internal+0x7488,0x09eceb40);
    assert(cmc_cure()==CureField);
    put(external+0x39b84,0x02001000);
    put(external+0x1000+BattlePlayer,0x0203ffff);
    assert(cmc_cure()==CureField);
    put(external+0x1000+BattlePlayer,0x02002000+SoraActor);
    uint8_t *work=external+0x2000, *style=work+NativeSize;
    put(work+SoraActor+ActorHP,80u<<16|80);
    assert(cmc_cure()==CureFull);
    put(work+SoraActor+ActorHP,80u<<16|35);
    style[0]=7;
    assert(cmc_cure()==CureCharging);
    style[0]=8;
    assert(cmc_cure()==CureWait);
    put(work+SoraState,1);
    assert(cmc_cure()==CureReady);
    style[4]=120;
    assert(cmc_cure()==CureDrive);
    style[4]=0;
    style[19]=45;
    assert(cmc_cure()==CureUsed);
    external[0x1070]=1;
    assert(cmc_cure()==CureField);
}
