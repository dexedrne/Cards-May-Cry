// Exercise title confirmation and Cure hints without a cartridge or save.
#include <assert.h>
#include "Engine.c"

static uint8_t external[0x40000], internal[0x8000];
static void put(uint8_t *ptr, uint32_t value) {
    for (int i=0;i<4;i++) ptr[i]=value>>(i*8);
}

static void test_portraits(void) {
    static uint8_t rom[33554432], sprites[1024], videoRam[0x18000], colors[1024];
    rom[0xb20d6d]=rom[0xb213ee]=0xaa;
    cmc_prepare_portraits(rom,sizeof rom);
    assert(rom[0xb20d6d]==0xaa && rom[0xb213ee]==0xaa);
    assert(!cmc_portrait().expression);
    oam=sprites; vram=videoRam; palette=colors;
    const unsigned tiles[]={0,18,35};
    for(unsigned i=0;i<3;i++){
        const uint8_t *face=rom + 0xb20d6e + tiles[i]*32;
        for(unsigned j=4;j<16*32;j++) assert(face[j]==0);
        unsigned tile=425+i*18;
        memcpy(videoRam+0x10000+tile*32,face,4);
        put(sprites+1016,0x800100f9);
        put(sprites+1020,0xf000|tile);
        put(colors+0x3e2,0x3954);
        memset(pixels,255,sizeof pixels);
        assert(cmc_portrait().expression==i+1 && cmc_portrait().opacity==1);
        put(colors+0x3e2,0x4210);
        assert(cmc_portrait().opacity>0.48 && cmc_portrait().opacity<0.49);
        put(colors+0x3e2,0x7fff);
        assert(!cmc_portrait().expression);
        put(colors+0x3e2,0x0c21);
        put(sprites+1016,0x800102f9);
        assert(!cmc_portrait().expression);
    }
    put(sprites+1016,0x800100f9);
    put(sprites+1020,1023);
    assert(!cmc_portrait().expression);
    oam=vram=palette=NULL;
    memset(pixels,0,sizeof pixels);
}

int main(void) {
    test_portraits();
    assert(!cmc_new_game() && cmc_battle().cure==CureField);
    iwram=internal;
    ewram=external;
    running=true;
    put(internal+0x7488,0x09ef6ac0);
    assert(!cmc_movement());
    put(external+0x34fd4,0x080ea499);
    assert(cmc_movement());
    put(internal+0x7488,0x09ee274c);
    assert(!cmc_movement());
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
    for(int option=2;option<=5;option++) {
        title_input(0);
        put(external+0x34ec2,option);
        assert(cmc_new_game()==(option>=4));
        assert(title_input(256)==(option>=4 ? 0 : 256));
    }

    put(internal+0x7488,0x09eceb40);
    assert(cmc_battle().cure==CureField);
    put(external+0x39b84,0x02001000);
    put(external+0x1000+BattlePlayer,0x0203ffff);
    assert(cmc_battle().cure==CureField);
    put(external+0x1000+BattlePlayer,0x02002000+SoraActor);
    uint8_t *work=external+0x2000, *style=work+NativeSize;
    put(work+SoraActor+ActorHP,80u<<16|80);
    assert(cmc_battle().cure==CureFull);
    put(work+SoraActor+ActorHP,80u<<16|35);
    style[0]=7;
    assert(cmc_battle().cure==CureCharging);
    style[0]=8;
    assert(cmc_battle().cure==CureWait);
    put(work+SoraState,1);
    assert(cmc_battle().cure==CureReady);
    put(external+0x39bb0+GameCP,275);
    assert(cmc_battle().bonusFrames==0);
    put(external+0x39bb0+GameCP,650);
    assert(cmc_battle().bonusFrames==180);
    put(external+0x39bb0+GameCP,300);
    CMCBattle info=cmc_battle();
    assert(info.cp==300 && info.bonusFrames==12);
    assert(info.hp==35 && info.maxHP==80 && info.points==8 && !info.drive);
    put(work+SoraState,13);
    assert(!battle_input(3104));
    for(int i=0;i<25;i++) assert(!battle_input(0));
    put(work+SoraState,1);
    assert(battle_input(0)==3104);
    cmc_clear_commands();
    put(work+SoraState,8);
    style[3]=AfterSpell|Lift;
    assert(cmc_battle().followup==Lift);
    style[3]=AfterSpell|Evade;
    assert(cmc_battle().followup==Evade);
    style[3]=AfterSpell|Reversal;
    put(work+SoraState,1);
    assert(cmc_battle().followup==Reversal);
    put(work+SoraState,30);
    assert(cmc_battle().followup==Reversal);
    put(work+SoraState,8);
    style[3]=0;
    assert(!cmc_battle().followup);
    work[SoraVariant]=1;
    assert(cmc_battle().tier==1);
    work[SoraVariant]=2;
    assert(cmc_battle().tier==2);
    work[SoraVariant]=0;
    style[22]=45;
    assert(cmc_battle().spell==8 && cmc_battle().cooldown==45);
    put(work+SoraState,16);
    put(external+0x1000+BattleFlags,0x8000);
    put(work+SoraFrame,3);
    style[22]=24;
    assert(cmc_battle().weave);
    assert(battle_input(2049|16)==(2049|16));
    assert(!battle_input(2049));
    cmc_clear_commands();
    style[22]=25;
    assert(!cmc_battle().weave && !battle_input(2049));
    cmc_clear_commands();
    style[22]=90;
    work[SoraMove]=CounterMove;
    assert(cmc_battle().weave && battle_input(2049)==2049);
    cmc_clear_commands();
    work[SoraMove]=0;
    style[20]=5;
    assert(cmc_battle().air==5);
    put(external+0x1000+BattleFlags,0);
    assert(!cmc_battle().air);
    put(work+SoraState,1);
    put(work+SoraState,16);
    put(work+SoraFrame,8);
    put(work+SoraHitFlags,2);
    style[22]=0;
    assert(cmc_battle().link && cmc_battle().tier==1);
    put(external+0x1000+BattleFlags,0x8000);
    assert(cmc_battle().airborne && cmc_battle().link);
    style[22]=4;
    assert(!battle_input(2049) && cmc_battle().magicPending);
    style[22]=0;
    assert(battle_input(0)==2049);
    cmc_clear_commands();
    put(external+0x1000+BattleFlags,0);
    style[4]=60;
    assert(cmc_battle().tier==2);
    style[4]=0;
    style[22]=45;
    assert(!cmc_battle().link);
    put(work+SoraFrame,0);
    put(work+SoraHitFlags,0);
    put(work+SoraState,1);
    // A blocked spell must never send Jump to the native handler.
    assert(battle_input(2049|128)==128);
    style[22]=12;
    assert(!battle_input(2049)); // still holding the rejected press
    assert(!battle_input(0));
    style[22]=0;
    assert(!battle_input(0));
    style[22]=6;
    assert(battle_input(2049|32|64)==(32|64));
    assert(battle_input(16)==16);
    style[22]=0;
    assert(battle_input(16|128)==(2049|32|128)); // Blizzard survives steering
    assert(battle_input(16)==16);
    style[22]=3;
    assert(battle_input(2049|16)==16);
    assert(battle_input(256)==256);
    style[22]=0;
    assert(!battle_input(0));
    style[22]=3;
    assert(!battle_input(2049));
    cmc_clear_commands();
    style[22]=0;
    assert(!battle_input(0));
    assert(battle_input(2049)==2049);
    style[22]=89;
    assert(!battle_input(2049));
    style[22]=0;
    assert(!battle_input(2049)); // holding must never repeat a cast
    assert(!battle_input(0));
    style[22]=3;
    assert(!battle_input(2049) && cmc_battle().magicPending);
    put(external+0x1000+0x70,1);
    assert(!battle_input(0) && !bufferedSpell);
    put(external+0x1000+0x70,0);
    style[22]=0;
    assert(!battle_input(0));
    // Tap early, keep steering, then spend only when a hit lands.
    style[0]=5;
    assert(battle_input(3104|64)==64);
    assert(battle_input(128)==128);
    style[0]=8;
    keys=battle_input(16|128);
    assert(keys==(3104|128));
    style[19]=45;
    assert(battle_input(0)==0 && !remaining);
    style[19]=0;
    keys=0;
    // A stopped frame can miss Drive. Retry with a fresh edge, never a hold.
    keys=battle_input(3072);
    assert(keys==3072);
    keys=battle_input(0);
    assert(keys==0);
    keys=battle_input(0);
    assert(keys==3072);
    style[4]=120;
    assert(battle_input(0)==0 && !remaining);
    assert(cmc_battle().cure==CureDrive);
    style[4]=0;
    style[19]=45;
    assert(cmc_battle().cure==CureUsed);
    style[19]=0;
    keys=0;
    style[0]=7;
    assert(!battle_input(3104));
    for (int i=0;i<20;i++) assert(battle_input(0)==0);
    style[0]=8;
    assert(!battle_input(0));
    style[0]=7;
    assert(!battle_input(3072));
    assert(battle_input(256)==256 && !remaining);
    assert(!battle_input(3104));
    cmc_clear_commands();
    assert(!remaining);
    assert(!battle_input(3072));
    external[0x1070]=1;
    assert(!battle_input(0) && !remaining);
    assert(cmc_battle().cure==CureField);

    // Hold a direction across the second tap. Release steering for exactly
    // the turn, and never turn a held roll button into an extra attack.
    external[0x1070]=0;
    cmc_clear_commands();
    keys=0;
    put(work+SoraState,30);
    put(work+SoraFrame,4);
    assert(cmc_battle().roll==RollStarting);
    assert(battle_input(1024|64)==64 && reversal);
    put(work+SoraFrame,10);
    assert(cmc_battle().roll==RollOpen);
    assert(battle_input(1024|64)==2048 && !reversal);
    assert(battle_input(1024|64)==(1024|64));
    assert(battle_input(64)==64);
    put(work+SoraFrame,30);
    assert(battle_input(1024|128)==2048);
    assert(battle_input(0)==0);
    put(work+SoraFrame,31);
    assert(cmc_battle().roll==RollOff && battle_input(1024)==1024);
    put(work+SoraFrame,6);
    assert(battle_input(0)==0);
    assert(!battle_input(1024) && reversal);
    assert(battle_input(256)==256 && !reversal);
    assert(!battle_input(1024) && reversal);
    cmc_clear_commands();
    assert(!reversal);
    assert(!battle_input(1024) && reversal);
    put(work+SoraState,13);
    assert(!battle_input(0) && !reversal);
    put(work+SoraState,30);
    put(work+SoraFrame,15);
    style[0]=8;
    assert(battle_input(3072)==3072 && !reversal);
    cmc_clear_commands();
    assert(battle_input(3104)==0 && wantCure && !reversal);
    cmc_clear_commands();
    assert(battle_input(2048|64)==(2048|64));
    put(work+SoraState,16);
    work[SoraMove]=12;
    put(work+SoraFrame,8);
    assert(cmc_battle().roll==RollOff);
    put(work+SoraHitFlags,2);
    assert(cmc_battle().roll==RollHit);
    work[SoraMove]=1;
    assert(cmc_battle().roll==RollOff);

    int16_t sound[]={12000,-12000}, pair[]={30000,-30000};
    cmc_add_voice(sound,3);
    assert(!count);
    cmc_add_voice(sound,sizeof sound);
    work[SoraSwing]=0;
    put(work+SoraHitFlags,0);
    put(work+SoraFrame,3);
    voice(cmc_battle());
    assert(left==2);
    batch(pair,1);
    voice(cmc_battle());
    assert(left==1 && samples[0][0]==32767 && samples[0][1]==-18000);
    batch(pair,1);
    assert(!left && samples[1][1]==-32768);
    voice(cmc_battle());
    assert(!left); // A held animation frame must not retrigger the clip.
    put(work+SoraFrame,8);
    put(work+SoraHitFlags,2);
    voice(cmc_battle());
    assert(!left); // No second call at impact.
    work[SoraSwing]=2;
    voice(cmc_battle());
    assert(left==2); // Longer windup for the finisher.
    voice((CMCBattle){0});
    assert(!left);
    cmc_add_voice(pair,sizeof pair);
    voice(cmc_battle());
    assert(count==2 && left==2 && nextVoice==1);
    cmc_clear_voices();
    assert(!count && !left && !nextVoice);
    cmc_add_voice(sound,sizeof sound);
    voice(cmc_battle());
    assert(!left); // Reloading during a paused swing cannot replay it.
    voice((CMCBattle){0});
    voice(cmc_battle());
    assert(left==2 && clip==voices[0]);
    cmc_skip_scenes(true);
    assert(!skipping(0x09ee274c));
    put(internal+0x7488,0x09ee274c);
    assert(skipping(0x09ee274c));
    cmc_skip_scenes(false);
    assert(!skipping(0x09ee274c));
}
