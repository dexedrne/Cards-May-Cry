# Cards May Cry · Action

**[Get Action Preview 02](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.2/Cards-May-Cry-Action.zip)** &nbsp; · &nbsp; [BPS patch](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.2/Cards-May-Cry-Action.bps) &nbsp; · &nbsp; [Gameplay captures](screenshots/action) &nbsp; · &nbsp; [Classic card editor](CLASSIC.md)

Fight in real time in **Kingdom Hearts Chain of Memories for Game Boy Advance**. In Sora's regular encounters, swing directly, roll out of an attack and jump into an air combo. The deck HUD stays off and you can keep attacking without stocking cards, winning a card comparison or reloading.

| Ground strike | Air combo |
| --- | --- |
| ![Sora lands a direct strike in Traverse Town](screenshots/action/Strike.png) | ![Aerial combo in mGBA](screenshots/action/Air-combo.png) |
| **Dodge cancel** | **Heavy finisher** |
| ![Rolling through a fire attack](screenshots/action/Dodge.png) | ![Finishing a swing as the enemy fades](screenshots/action/Finisher.png) |

## Play

1. Extract the [Action ZIP](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.2/Cards-May-Cry-Action.zip). Open **Cards-May-Cry-Action.html** in a desktop browser.
2. Choose a clean 32 MiB US copy of the original GBA game (B8CE). The patcher works offline and saves a new file.
3. Open **Cards-May-Cry-Action-02.gba** in mGBA. Back up your original save and use a separate save for this preview.

If you already have a BPS patcher, apply the BPS directly to a clean original instead. Start fresh from the original even if you've played CMC 1.1. Keep full game files and saves private.

## Controls

| GBA | Move |
| --- | --- |
| D-pad | Move or turn into a strike |
| **A** | Tap to swing. Hold to chain light attacks into a finisher and start another string. |
| **R** | Go straight to a heavy finisher, including during a combo. |
| **Up + R** | Rising strike. A hit carries Sora upward. A miss keeps him grounded. |
| **Down + R** | Dive into a finisher while airborne. |
| **L** | Roll on the ground. Press left or right to pick a direction. Cancels a swing from frame 6. |
| **B** | Jump. From frame 9 of a grounded swing, jump out of it and press A in the air. |

Try **Up + R → A → Down + R**. Start close to the target. As the first hit lands, release Up and R and hold A. When the next hit connects, hold Down and R to descend. The rising strike lets you follow up at frame 14 if you connect.

For a jump cancel, try **A → B → A → R**. Jump as the first swing connects, attack on the way up, then hold R until the finisher starts. A held attack checks for a follow-up after 14 frames, or 22 after a regular finisher.

## What still uses cards

The introduction teaches the original controls. Map doors and room rewards still use cards. Deck menus remain in the game. Action bypasses the player deck in regular Sora fights, so card spells, items, sleights and healing cards aren't available there. Enemy AI still runs its own actions. The input change excludes Riku, link battles and special encounters flagged for the original battle controls.

This is an early combat preview. Scripted play in mGBA covered a Traverse Town save load, room synthesis, a full fight, its reward and the return to the map. The rising strike, air follow-up and dive were tested together in mGBA. Preview 01 also passed checks for incoming damage, 31 swings without a reload, roll cancels and air attacks. Story progression, bosses, the full tutorial, Riku and physical hardware are unverified. Keep your main save separate.

**Want the card-based version?** [Classic 1.1](CLASSIC.md) has the original downloadable IPS, combo preview and card editor.

## Build from source

Use Node.js 22.2 or newer, Clang with ARM support and GNU Arm Embedded binutils. No package install is required.

```sh
node src/test_com.js
node action/test.js
clang -O2 action/test_moves.c -o /tmp/cmc-moves && /tmp/cmc-moves
node action/build.js "/path/to/clean.gba"
node action/test.js "/path/to/clean.gba"
```

The build writes an offline HTML patcher and BPS patch to `dist/`. [combat.c](action/combat.c) handles inputs, cancels and hit detection. [hooks.s](action/hooks.s) connects those changes to the US game's input, card display and player update routines. [build.js](action/build.js) compiles the Thumb code, checks the destination space and emits only the differences. [test.js](action/test.js) decodes the patch independently and checks its output against the build.

## Credits

Built from [KHDMC Combat Tools](https://github.com/dexedrne/KHDMC/tree/khdmc-tools-v1.72.0/tools/khdmc/series) by dexedrne. Thanks to [Pheenoh/khcom](https://github.com/Pheenoh/khcom) for the battle data reference and to cristinathegamer056 for GMODHearts. [Upstream credits](UPSTREAM-CREDITS.txt) and [license](LICENSE) are preserved.

Unofficial fan mod. The MIT license covers project code and documentation. Kingdom Hearts and the game imagery shown in screenshots belong to their respective rights holders. This project is unaffiliated with Disney and Square Enix.
