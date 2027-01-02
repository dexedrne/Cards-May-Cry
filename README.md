<h1><img src="art/Logo.png" width="480" alt="Cards May Cry"></h1>

**[Get Action Preview 12](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-43/Cards-May-Cry-Action.zip)** &nbsp; · &nbsp; [BPS patch](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-43/Cards-May-Cry-Action.bps) &nbsp; · &nbsp; [Combat video](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.7/Cards-May-Cry-Air-Step.mp4) &nbsp; · &nbsp; [iPhone app](iphone/) &nbsp; · &nbsp; [Classic card editor](CLASSIC.md)

Fight in real time in **Kingdom Hearts Chain of Memories for Game Boy Advance**. In Sora's regular encounters and solo duels, swing directly, roll out of an attack and jump into an air combo. Sora’s deck HUD stays off and you can keep attacking without stocking cards, winning a card comparison or reloading.

**New in Preview 12** · Cast from a jump or an air combo. Your fighter dives and releases the spell on landing. Cast as an aerial slash connects to raise the spell one tier. Release Attack mid-combo to fall normally.

<img src="screenshots/action/Leon.png" width="420" alt="Leon explaining how to earn Style points in the new Action lesson"> <img src="screenshots/action/Roxas-Dialogue.png" width="420" alt="Leon addressing Roxas by name after the lesson">

| Dash toward a target | Mend during a dive |
| --- | --- |
| ![Sora dashes toward a flying enemy](screenshots/action/Dash.png) | ![A green plus confirms recovery](screenshots/action/Mend.png) |

| Air step | Dive after the second air string |
| --- | --- |
| ![Sora springs up on contact](screenshots/action/Air-Step.png) | ![A downward strike lands](screenshots/action/Dive.png) |

| S rank after a counter | Drive active |
| --- | --- |
| ![Style meter at S rank](screenshots/action/Style.png) | ![Sora attacks during Drive](screenshots/action/Drive.png) |

| Ground strike | Air combo |
| --- | --- |
| ![Sora lands a direct strike in Traverse Town](screenshots/action/Strike.png) | ![Aerial combo in mGBA](screenshots/action/Air-combo.png) |
| **Dodge cancel** | **Heavy finisher** |
| ![Rolling through a fire attack](screenshots/action/Dodge.png) | ![Finishing a swing as the enemy fades](screenshots/action/Finisher.png) |

## Play

**iPhone** · [Download the unsigned IPA](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-43/Cards-May-Cry.ipa) and [follow the signing and import steps](iphone/). The app patches the game locally. The landscape picture is centered and framed. Adjust its size in Pause. Tap the picture to pause and check your Style points, Cure recovery and Drive duration. LT and RT work like L and R. Turn on **Skip story cutscenes** in Pause to skip story events and speed through movies. Auto switches from a four-way D-pad in menus to an eight-way thumbstick in the field and in battle. Choose Auto, D-pad or Stick in Pause. In Pause you can switch back to Sora. Save at a save point first.

<img src="screenshots/action/Roxas-Title.png" width="480" alt="Roxas looking back at the Cards May Cry logo with the clock tower behind him">

**Roxas on GBA** · Apply [Roxas.bps](iphone/Roxas.bps) to the standard Action Preview 12 output. It replaces the Sora title illustration with Roxas and changes the field and combat sprites, HP portraits and dialogue portraits. Characters address him as Roxas in the story. The costume includes a closer forward gaze and revised three-quarter eyes for movement and attacks. Journal entries, some menus and movies can still show Sora. Keep your base game, patched game and saves separate. The iPhone app includes both options.

<img src="screenshots/action/Roxas-Battle.png" width="420" alt="Roxas recovering after a counter in Traverse Town"> <img src="screenshots/action/Roxas.png" width="420" alt="Roxas speaking in Castle Oblivion in the patched GBA game">

<img src="screenshots/action/Roxas-Field.png" width="420" alt="Roxas running through Traverse Town"> <img src="screenshots/action/Roxas-HP.png" width="395" alt="Normal, hit and low HP portraits from the Roxas patch">

To rebuild the costume with Node and ImageMagick, run `node action/costume.js Action-12.gba art/Roxas.png local.bps` with your patched file. The converter uses the US sprite layouts from [Pheenoh/khcom](https://github.com/Pheenoh/khcom/tree/5dc49b75068bfe24e07bdaf365570d64682680c3/config/assets).

**Floating GBA title** · Use a transparent 540 × 768 or 1060 × 1484 PNG with the character on its own. With Clang and GNU Arm Embedded binutils installed, run `node action/costume.js Action-12.gba art/Roxas.png float.bps RoxasFloat.png`. Apply `float.bps` directly to Action 12 in place of `Roxas.bps`. The character floats two pixels each way over Twilight Town while the logo and menus stay put. Omit the PNG for the still title. The iPhone app handles its own title animation.

**Desktop patcher**

1. Extract the [Action ZIP](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-43/Cards-May-Cry-Action.zip). Open **Cards-May-Cry-Action.html** in a desktop browser.
2. Choose a clean 32 MiB US copy of the original GBA game (B8CE). The patcher works offline and saves a new file.
3. Click **Save local game**. Open **Cards-May-Cry-Action-12.gba** in mGBA. Custom settings add a suffix to the filename. Back up your original save and use a separate save for this preview.

If you already have a BPS patcher, apply the BPS directly to a clean original instead. Start fresh from the original even if you've played an earlier version. Keep full game files and saves private.

## Controls

| GBA | Move |
| --- | --- |
| D-pad | Move or turn into a strike |
| **A** | Tap to swing. Hold to chain light attacks into a finisher and start another string. |
| **B + R** | Cast Fire. In the air, dive and cast on landing. Hold Up for Thunder or Down for Blizzard. Spells recharge in 90 battle frames. |
| **R** | Go straight to a heavy finisher, including during a combo. |
| **Up + R** | Rising strike. A hit carries Sora upward. A miss keeps him grounded. |
| **Down + R** | Dive into a finisher while airborne. |
| **L** | Roll on the ground. Press left or right to pick a direction. Cancels a swing from frame 6. |
| **L in midair** | Start each flight with one dash. An air step or an aerial hit during Drive recharges it. Use the D-pad or go straight ahead. You can still take damage. |
| **Down + L + R** | Cure. Spend eight Style points to recover a quarter of maximum HP, rounded up. No cost at full health. On iPhone, tap CURE. |
| **L → A** | Tap A during the roll to start a light string in the direction of travel. |
| **L → R** | Tap R during the roll to turn back and counter. A hit can restore HP. |
| **L + R** | Spend B rank or higher on Drive. On iPhone, tap DRIVE. |
| **B** | Jump. From frame 9 of a grounded swing, jump out of it and press A in the air. |
| **B on an air hit** | Air step. Tap on contact or within the next five attack frames. Once per flight, refreshed on landing. |

### Try a spell combo

**Launch → Thundara → Heavy** · Land **Up + R**, hold **A** to follow, then press **Up + B + R** as a slash connects. Tap **R** while the lightning strikes to queue Heavy. On iPhone, hold Up and tap **Magic** during **AIR MAGIC +**.

**Fire → launcher → air combo** · Cast Fire from the ground. While the fireball travels, tap **Up + R** and release. Hold **A** as the launcher connects to follow the enemy into the air.

Land a light hit, tap **R** for Heavy, then press **Down + B + R** as Heavy connects. You should see Blizzara. Try Up for Thundara or release the pad for Fira. On iPhone, tap **Magic** during **MAGIC +**.

### Try an air step

**Up + R → A → B → A → Down + R**. Get close, launch, then switch to A. Tap B when the aerial slash connects. Steer during the bounce, start another air string with A, then press Down + R to dive. A miss gives no bounce.

If you tap A or R within five frames of the next swing, Sora remembers the press. The latest attack wins. Release Down + R early and the buffered dive still comes out if you're in the air. Roll follow-ups keep their own timing.

For a shorter combo try **Up + R → A → Down + R**. Start close to the target. As the first hit lands, release Up and R and hold A. When the next hit connects, hold Down and R to descend. The rising strike lets you follow up at frame 14 if you connect.

For a jump cancel, try **A → B → A → R**. Jump as the first swing connects, attack on the way up, then hold R until the finisher starts. A held attack checks for a follow-up after 14 frames, or 22 after a regular finisher.

## Style and Drive

The first hit earns three points. Switch moves to earn three more on contact. Repeating a move earns two points per hit. Each four points advances a rank through **D → C → B → A → S → SS → SSS**. The meter turns gold at B. Damage costs five points. After about 2.5 seconds without scoring, the meter starts falling.

Press both shoulders without Down at B or higher to spend your points. Drive lasts about 3.4 to 6 seconds depending on rank at the initial 275 CP. Every 25 CP gained adds 12 frames (about 0.2 seconds), up to 3 extra seconds at 650 CP. Existing saves get the same bonus. The opening pair of light attacks use a stronger strike and can chain after 10 frames. The orange bars count down. Style starts over when Drive ends.

## Tune the roll

A roll follow-up takes a **new press**. Hold left or right to aim either attack. If you press outside the window, Sora finishes rolling. Holding A or R can still start a normal attack afterward.

| Timing | Accepted roll frames |
| --- | --- |
| Standard | 10–30 |
| Wide | 8–35 |
| Tight | 15–23 |

The default counter restores 1/16 of maximum HP, rounded up, once per connected counter. You can double the reward or turn it off. At 80 maximum HP, a counter from 73 restores 5 HP with the default settings. Another hit caps you at 80. Missing gives no HP.

Change either setting in the offline patcher, then click **Save BPS patch** to share your version. The standalone BPS on the release page uses Standard timing and 1/16 recovery.

## What still uses cards

Map doors, room rewards and deck menus still use cards. Fire, Blizzard and Thunder cast directly. Items, sleights and healing cards stay disabled in Action fights. Enemies still use their own moves and may display attack cards. Riku and link play keep the original controls.

## Test coverage

In mGBA, a new game with scene skipping enabled reached Traverse Town. A separate replay entered Leon’s lesson directly and advanced through all six messages to the following story event with **A**. At eight Style points, Drive lasted 200, 212 and 380 frames at 275, 300 and 650 CP respectively.

The [Preview 07 fight](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.7/Cards-May-Cry-Air-Step.mp4) shows two dashes on the same jump. The replay matched desktop mGBA at six checkpoints using the iPhone player’s core on Linux. Watch the blue arrow reappear after the upward hit.

The [Preview 06 fight](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.6/Cards-May-Cry-Dash.mp4) runs from the opening air dash through Mend, the room reward and the return to Traverse Town. Scripted play in desktop mGBA and the player’s core on Linux produced matching frames at the dash, heal, victory, reward and map. Earlier encounter tests selected Guard Armor, Leon, Cloud, Hook, Axel, Vexen and a Riku opponent directly. Full story progression, every boss, Riku, link play and physical hardware remain unverified. Keep your main save separate.

**Want the card-based version?** [Classic 1.1](CLASSIC.md) has the original downloadable IPS, combo preview and card editor.

## Build from source

Use Node.js 22.2 or newer, Clang with ARM support and GNU Arm Embedded binutils. No package install is required.

```sh
node src/test_com.js
node action/test.js
mkdir -p dist
clang -O2 action/test_moves.c -o dist/test_moves && dist/test_moves
node action/build.js "/path/to/clean.gba"
node action/test.js "/path/to/clean.gba"
```

The build writes an offline HTML patcher, the standard BPS, six iPhone upgrade patches and the target digest to `dist/`. Upgrades use the [previous patches](action/fixtures) to reconstruct each standard build in memory. [combat.c](action/combat.c) handles inputs, cancels and hit detection. [hooks.s](action/hooks.s) connects those changes to the US game's input, card display and player update routines. [build.js](action/build.js) compiles the Thumb code, checks the destination space and emits only the differences. [test.js](action/test.js) decodes the patch independently and checks its output against the build.

### Build with the khcom decompilation

With a configured US checkout and your own clean game in `roms/B8CE.gba`, rebuild the game and patch together. The script compares the rebuild against your original before compiling Action and testing both builds. The output in `dist/` contains the patch and local patcher. The original stays in the checkout.

```sh
KHCOM_DIR=/path/to/khcom bash action/from-decomp.sh -j4
```

If you have [Pheenoh/khcom](https://github.com/Pheenoh/khcom) with its agbcc headers, set `KHCOM_DIR` to its root to use the original Sora task, battle, actor and input definitions.

```sh
KHCOM_DIR=/path/to/khcom node action/build.js /path/to/clean.gba
```

[layout.h](action/layout.h) derives field offsets and the native task size from the US headers while compiling the actual combat and HUD code. The build checks the Sora callbacks and rejects incompatible layouts. The standalone build uses the same offsets without the headers. With `KHCOM_DIR` set, the test below compares both builds byte for byte.

```sh
KHCOM_DIR=/path/to/khcom node action/test.js /path/to/clean.gba
```

### Preview Sora beside the title

With an extracted US `assets/us/sprites_sora/sor1ff00.png` in your khcom checkout, run

```sh
KHCOM_DIR=/path/to/khcom node art/preview.js
```

Open `dist/Cards-May-Cry-Sora.html` locally. Choose one of 19 poses and click the title to hide the controls. Click again to bring them back. The HTML embeds your local sprite sheet, so keep that file private. The tool leaves the source checkout and game untouched.

## Credits

Built from [KHDMC Combat Tools](https://github.com/dexedrne/KHDMC/tree/khdmc-tools-v1.72.0/tools/khdmc/series) by dexedrne. Thanks to [Pheenoh/khcom](https://github.com/Pheenoh/khcom) for the battle data reference and to cristinathegamer056 for GMODHearts. [Upstream credits](UPSTREAM-CREDITS.txt) and [license](LICENSE) are preserved.

Unofficial fan mod. The MIT license covers project code and documentation. Kingdom Hearts and the game imagery shown in screenshots belong to their respective rights holders. This project is unaffiliated with Disney and Square Enix.
