// Per-encounter state lives in a 24-byte extension to Sora's task.
typedef struct {
    u8 points,last,idle,input;
    u16 drive,hp;
    void *tiles,*palette;
    u8 dash,heading,dashed,heal;
    u8 air,cast,cooldown,spell;
} Style;
#if defined(__arm__)
_Static_assert(sizeof(Style)==24, "Task allocation must match the build");
#endif
static Style *style(u8 *w){return (Style*)(w+NativeSize);}

static void score(Style *s,u8 move) {
    if(s->drive) return;
    int points=s->points+(s->last==move ? 2 : 3);
    s->points=points>24?24:points;
    s->last=move;
    s->idle=150;
}
static void tick(Style *s,u16 hp,u16 tap,u16 held,u16 cp) {
    if(hp<s->hp) {
        s->points=s->points>5?s->points-5:0;
        s->last=0;
    }
    s->hp=hp;
    if(s->heal) s->heal--;
    if(s->cooldown) s->cooldown--;
    if(s->cast && s->cast!=OnContact) s->cast--;
    if(s->drive) {
        s->drive--;
    } else if((held&(L|R))==(L|R) && (tap&(L|R)) && !(held&Down) && s->points>=8) {
        s->drive=120+10*s->points+drive_bonus(cp);
        s->last=s->points=s->idle=0;
    } else if(s->idle) s->idle--;
    else {
        s->last=0;
        if(s->points) { s->points--; s->idle=14; }
    }
}

#ifdef __arm__
// Each glyph is a single four-bit OBJ tile. Colors come from the lock-on palette.
#define ROW(n,c) (0xeeeeeeeeu ^ ((((n)&16)>>4|((n)&8)<<1|((n)&4)<<6|((n)&2)<<11|((n)&1)<<16)*((c)^14)<<4))
#define GLYPH(a,b,c,d,e,f,g,k) {ROW(a,k),ROW(b,k),ROW(c,k),ROW(d,k),ROW(e,k),ROW(f,k),ROW(g,k),ROW(0,k)}
static const u32 letters[][8]={
    GLYPH(30,17,17,17,17,17,30,15), // D
    GLYPH(15,16,16,16,16,16,15,7),  // C
    GLYPH(30,17,17,30,17,17,30,4),  // B
    GLYPH(14,17,17,31,17,17,17,11), // A
    GLYPH(15,16,16,14,1,1,30,10),   // S
    GLYPH(30,17,17,30,20,18,17,11), // R
    GLYPH(31,4,4,4,4,4,31,11),      // I
    GLYPH(17,17,17,17,17,10,4,11),  // V
    GLYPH(31,16,16,30,16,16,31,11), // E
    GLYPH(0,0,31,31,31,31,0,1),
    GLYPH(0,0,31,31,31,31,0,7),
    GLYPH(0,0,31,31,31,31,0,11),
    GLYPH(0,0,31,31,31,31,0,10),
    GLYPH(0,4,4,31,4,4,0,4), // heal
    GLYPH(0,4,2,31,2,4,0,7), // dash
    // Transparent overlays use the same palette as the rank meter.
    {0x00044000,0x00044000,0x00044000,0x444ff444,0x444ff444,0x00044000,0x00044000,0x00044000},
    {0,0x00044000,0x00044000,0x044ff440,0x044ff440,0x00044000,0x00044000,0},
    {0x000b0000,0x000c0000,0x00bfc000,0xbcfffcb0,0x00cfb000,0x000c0000,0x000b0000,0},
    {0,0,0x000b0000,0x00bfc000,0x000c0000,0,0,0},
};
#define CELL(n) {1,0,0,n,0}
static const u16 cells[][5]={CELL(0),CELL(1),CELL(2),CELL(3),CELL(4),CELL(5),CELL(6),
    CELL(7),CELL(8),CELL(9),CELL(10),CELL(11),CELL(12),CELL(13),CELL(14),CELL(15),CELL(16),CELL(17),CELL(18)};
static void glyph(Style *s,int x,int y,int id) {
    ((void(*)(int,int,const void*,void*,void*,int,int,int))0x080023e1)
        (x,y,cells[id],s->tiles,s->palette,0,0,1);
}
void style_init(u8 *work,void *args) {
    ((void(*)(u8*,void*))0x0801e099)(work,args);
    Style *s=style(work);
    s->points=s->last=s->idle=s->input=0;
    s->drive=s->hp=0;
    s->tiles=s->palette=0;
    s->dash=s->heading=s->dashed=s->heal=0;
    s->air=s->cast=s->cooldown=s->spell=0;
}
void style_exit(u8 *work) {
    Style *s=style(work);
    if(s->tiles) ((void(*)(void*))0x080028c1)(s->tiles);
    if(s->palette) ((void(*)(void*))0x08002c11)(s->palette);
    ((void(*)(u8*))0x080273b9)(work);
}
// Follow the player during normal battle camera pans and zooms. Suppress
// particles during rotated transitions and when the actor is hidden.
static void aura(Style *s,u8 *p) {
    u8 *b=battle;
    if(!(s->heal || s->drive) || b[0x18] || (half(p-SoraActor,SoraHitFlags)&4)) return;
    int scale=word(b,0x24);
    int x=(((int)word(p,ActorX)>>8)-((int)word(b,0)>>8))*scale;
    int y=(((int)word(p,ActorY)>>8)+((int)word(p,ActorZ)>>8)-((int)word(b,4)>>8))*scale;
    for(int i=0;i<4;i++) {
        int age=(i*16-(s->heal?s->heal*2:s->drive))&63;
        int offset=(i&1?1:-1)*(10+((age>>2)&7));
        int px=116+(x>>8)+offset,py=76+(y>>8)-age*3/4;
        if(px>=0 && px<233 && py>=0 && py<153)
            glyph(s,px,py,(s->heal?15:17)+(age<10 || age>40));
    }
}
void style_draw(void) {
    u8 *p=*(u8**)(battle+BattlePlayer);
    if(!p || word(battle,BattlePhase)>2) return;
    Style *s=style(p-SoraActor);
    if(!s->tiles) s->tiles=((void*(*)(const void*,int))0x080026a5)(letters,sizeof letters);
    if(!s->palette) s->palette=((void*(*)(const void*,int))0x08002a15)((void*)0x08f69ba4,32);
    if(!s->tiles || !s->palette) return;
    aura(s,p);
    int rank=s->points>>2;
    if(s->heal) glyph(s,46,136,13);
    if(s->input==(AfterSpell|Evade)) glyph(s,54,136,5);
    else if(s->input==(AfterSpell|Reversal)) glyph(s,54,136,1);
    else if(s->dash) glyph(s,54,136,14);
    if(s->cast==OnContact) glyph(s,62,136,17);
    else if(!s->cooldown) glyph(s,62,136,18);
    if(s->drive) {
        glyph(s,6,136,0);
        for(int i=1;i<=4;i++) glyph(s,6+8*i,136,4+i);
    } else {
        glyph(s,6,136,rank<4?rank:4);
        if(rank>=5) glyph(s,14,136,4);
        if(rank>=6) glyph(s,22,136,4);
    }
    for(int i=0;i<6;i++) {
        int lit=s->drive ? s->drive>90*i : s->points>=4*(i+1);
        glyph(s,6+8*i,144,lit?(s->drive?12:rank>=2?11:10):9);
    }
}
#endif
