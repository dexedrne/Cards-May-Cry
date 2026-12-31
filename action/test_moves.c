// Run the move decisions against aligned mock work buffers, without a game.
#include <assert.h>
#include "combat.c"
const u8 roll_settings[3]={10,30,1};
int update_sora(u8 *w) { (void)w; assert(0); return 0; }

int main(void) {
    u32 player_data[0x200/4]={0}, battle_data[0x80/4]={0};
    u8 *w=(u8*)player_data, *b=(u8*)battle_data;
    assert(attack(A|Up,0)==Light);
    assert(attack(R|Up,0)==Rise);
    assert(attack(R|Down,0)==Heavy);
    assert(attack(R|Up,Airborne)==Heavy);
    assert(attack(R|Down,Airborne)==Dive);

    word(w,0x38)=16;
    w[0x161]=2;
    w[0x192]=Rise;
    half(w,0x154)=8;
    follow_through(w,b,7);
    assert(word(w,0x150)==0 && !(word(b,0x68)&Airborne));
    half(w,0x15a)=2;
    follow_through(w,b,7);
    assert((int)word(w,0x150)<0 && (word(b,0x68)&Airborne));
    assert(next_swing(w,word(b,0x68))==14 && next_swing(w,0)==22);
    // Hit stop can leave the frame counter unchanged.
    word(w,0x150)=-500;
    follow_through(w,b,7);
    assert((int)word(w,0x150)==-500);
    w[0x192]=Dive;
    half(w,0x154)=1;
    follow_through(w,b,7);
    assert((int)word(w,0x150)>0);
    word(w,0x150)=0;
    word(b,0x68)=0;
    follow_through(w,b,7);
    assert(word(w,0x150)==0);
    assert(!roll_attack(9,R) && !roll_attack(31,A));
    assert(!roll_attack(12,0) && !roll_attack(12,B));
    assert(roll_attack(10,A)==Light && roll_attack(30,R)==Counter);
    assert(roll_attack(20,A|R)==Counter);

    u8 *p=w+0x40;
    half(p,0x2c)=67;
    half(p,0x2e)=80;
    half(w,0x154)=8;
    w[0x192]=Counter;
    half(w,0x15a)=0;
    follow_through(w,b,7);
    assert(half(p,0x2c)==67);
    half(w,0x15a)=2;
    follow_through(w,b,7);
    assert(half(p,0x2c)==72);
    follow_through(w,b,8);
    assert(half(p,0x2c)==72);
    half(p,0x2c)=79;
    recover(p);
    assert(half(p,0x2c)==80);
    half(p,0x2c)=0;
    recover(p);
    assert(half(p,0x2c)==0);
    return 0;
}
