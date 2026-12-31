// Run the move decisions against aligned mock work buffers, without a game.
#include <assert.h>
#include "combat.c"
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
    follow_through(w,b);
    assert(word(w,0x150)==0 && !(word(b,0x68)&Airborne));
    half(w,0x15a)=2;
    follow_through(w,b);
    assert((int)word(w,0x150)<0 && (word(b,0x68)&Airborne));
    assert(next_swing(w,word(b,0x68))==14 && next_swing(w,0)==22);
    // Hit stop can leave the frame counter unchanged.
    word(w,0x150)=-500;
    follow_through(w,b);
    assert((int)word(w,0x150)==-500);
    w[0x192]=Dive;
    half(w,0x154)=1;
    follow_through(w,b);
    assert((int)word(w,0x150)>0);
    word(w,0x150)=0;
    word(b,0x68)=0;
    follow_through(w,b);
    assert(word(w,0x150)==0);
    return 0;
}
