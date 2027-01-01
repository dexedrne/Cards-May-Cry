.syntax unified
.cpu arm7tdmi
.thumb
.section .text.gates,"ax"
.global input, hud
.thumb_func
input:
    push {r4,r5,r6,r7,lr}
    bl active
    cmp r0, #0
    beq original
    bl control
    pop {r4,r5,r6,r7,pc}
original:
    ldr r0, =0x02039b84
    ldr r5, [r0]
    ldr r3, [r5,#104]
    ldr r0, =0x08019359
    bx r0
.thumb_func
hud:
    push {r4,r5,lr}
    movs r5,r0
    bl action_hud
    cmp r0,#0
    beq draw
    bl style_draw
    pop {r4,r5,pc}
draw:
    sub sp,#16
    ldr r4,=0x02039dd4
    ldr r0,=0x08077e19
    bx r0
.ltorg
.global update_sora
.thumb_func
update_sora:
    push {r4,r5,r6,r7,lr}
    mov r7,r10
    mov r6,r9
    mov r5,r8
    ldr r3,=0x0801e85d
    bx r3
.ltorg
@ The offline patcher edits only these three tuning bytes after applying the BPS.
.global roll_settings
roll_settings:
    .byte 10,30,1
.section .note.GNU-stack,"",%progbits
