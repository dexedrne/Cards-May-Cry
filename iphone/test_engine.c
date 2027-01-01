// Run with a local patched game and an in-memory save. No files are written.
#include "Engine.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc,char **argv) {
    assert(argc==2);
    size_t size=32*1024*1024;
    uint8_t *rom=malloc(size), save[32768];
    FILE *file=fopen(argv[1],"rb");
    assert(file && rom && fread(rom,1,size,file)==size && fgetc(file)==EOF);
    fclose(file);
    memset(save,0xff,sizeof save);
    assert(!cmc_open(rom,size-1,NULL,0));
    assert(!cmc_open(rom,size,save,1));
    assert(cmc_open(rom,size,save,sizeof save));
    free(rom);
    assert(!cmc_movement());
    assert(!memcmp(save,cmc_save(),sizeof save));
    float left[555],right[555];
    bool video=false,audio=false;
    assert(cmc_rate()==32768);
    // Simulate 60 Hz, skipping two display ticks each second while the
    // audio device keeps requesting 32768 stereo samples per second.
    int steps=0;
    for(int i=0;i<1800;i++){
        if(i%60<58){
            for(int j=0;j<5 && cmc_queued()<2048;j++){cmc_run(0);steps++;}
            assert(cmc_queued()>=2048 && cmc_queued()<2700);
        }
        unsigned count=(i+1)*32768/60-i*32768/60;
        assert(cmc_sound(left,right,count)==count);
        for(unsigned k=0;k<count;k++){
            assert(left[k]>=-1 && right[k]>=-1 && left[k]<=1 && right[k]<=1);
            if(left[k] || right[k]) audio=true;
        }
        assert(!cmc_movement()); // Idle title and intro use the D-pad.
        uint8_t *pixels=cmc_pixels();
        for(int k=0;k<160*240*4;k+=400){
            if(pixels[k]>10) video=true;
            assert(pixels[k+3]==255);
        }
    }
    printf("30 s, %d GBA frames, no short audio reads\n",steps);
    assert(steps>=1790 && steps<=1800);
    assert(video && audio);
    memcpy(save,cmc_save(),sizeof save);
    cmc_reset();
    assert(!cmc_queued());
    cmc_run(0);
    assert(!memcmp(save,cmc_save(),sizeof save));
    cmc_close();
    assert(!cmc_save() && !cmc_movement());
    puts("Core video, audio, reset and save checks passed");
}
