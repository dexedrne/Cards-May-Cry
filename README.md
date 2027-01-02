# Cards May Cry

**Action Preview 14 · iPhone build 57** &nbsp; [Download for GBA](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-57/Cards-May-Cry-Action.zip) · [Download for iPhone](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-57/Cards-May-Cry.ipa) · [Release notes](https://github.com/dexedrne/Cards-May-Cry/releases/tag/iphone-build-57)

Play **Kingdom Hearts Chain of Memories** as Roxas or Sora with real-time combat. Launch an enemy, chase it through the air and finish with lightning. In regular fights and solo duels you can attack, dodge and cast directly, without drawing or reloading cards.

![Roxas holding four cards above Twilight Town on the iPhone title screen](screenshots/iphone/Title.png)

[Play](#play) · [Controls](#controls) · [Combos](#try-a-spell-combo) · [Style, Cure and Drive](#style-and-drive) · [Build from source](#build-from-source) · [Classic card editor](CLASSIC.md)

**Build 57** · Roxas has softer, swept-back hair in all three [iPhone HP portraits](#hp-portraits). Open [Jiminy’s Journal](#jiminys-journal) to read Roxas’ Tale. At level up, CP Boost shows how much time it adds to Drive and when the bonus stops.

**New in Preview 14** · Cast Fire and tap Roll twice while the fireball travels. When the spell ends, you’ll roll through the enemy and swing back. Land the counter to restore HP and recharge Magic.

**iPhone title and sound** · [Load your own Roxas artwork and attack calls](iphone/#roxas-artwork-and-voice) from Files. The pause menu previews the title and shows how many clips loaded. You can change them without leaving a fight.

**Magic** · Sword hits recharge Magic. Try Fire → Attack → Thunder. As your blade comes down, hold ↑ and tap Magic. Land the hit to cast Thundara. Miss and you keep swinging.

## Play

You need your own clean US GBA copy of *Chain of Memories* (32 MiB, game code **B8CE**). The patcher and iPhone app run locally. Back up your battery save before updating.

### GBA and desktop

1. Extract the [Action ZIP](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-57/Cards-May-Cry-Action.zip). Open **Cards-May-Cry-Action.html** in a desktop browser and select your clean game.
2. Choose **Save local game**. Open **Cards-May-Cry-Action-14.gba** in mGBA to play as Sora. If you already use a BPS patcher, you can apply the [standalone Action patch](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-57/Cards-May-Cry-Action.bps) to the clean game instead.
3. **For Roxas**, apply **Roxas.bps** from the ZIP to the **standard Preview 14 output** from step 2. Keep the original, both patched games and your saves separate. When updating from an older preview, start again with the clean game.

### iPhone

1. [Sign and install the unsigned IPA](iphone/) on iOS 16 or later. In **Open game**, select your unzipped US game in Files. The app patches its private copy and starts with Roxas.
2. Tap the game picture to pause. Choose **Switch to Sora** to change fighters. Both share a save. **Save at a save point first** because switching returns you to the title.
3. To continue from a save, choose **Load** on the title screen and press **A** on your slot. **Resume** closes the pause menu. [Upgrades and save backups](iphone/#upgrading-and-saves)

Pause also lets you adjust the landscape frame, skip story cutscenes and test a connected controller. **Auto** uses a D-pad in menus and a thumbstick in the field and in battle. [Touch and Flex](iphone/#touch-and-flex) · [Controller setup](iphone/#physical-controllers)

## Controls

Use the **GBA** column for emulator bindings. The **GameSir / Xbox** column uses the iPhone app’s controller layout. **+** means press together. **→** means press in sequence.

| Move | GBA | iPhone touch | GameSir / Xbox |
| --- | --- | --- | --- |
| Attack · hold to chain | A | A | A |
| Jump · tap on an aerial hit to air step | B | B | B |
| Heavy finisher | R | R | X or RT |
| Launch on hit | ↑ + R | ↑ + R | ↑ + RT |
| Dive while airborne | ↓ + R | ↓ + R | ↓ + RT |
| Roll · dash in the air | L | L | Y or LT |
| Roll into a counter | L → R | L → L | Y → Y |
| Magic | B + R | Magic | B + RT |
| Cure | ↓ + L + R | Cure | Click left stick |
| Drive | L + R | Drive | Click right stick |

**Fire** uses no direction. Hold **↑** for **Thunder** or **↓** for **Blizzard**. Magic takes 90 battle frames to recharge. A sword hit cuts 24 frames off that wait. A finisher, Heavy, launcher or dive cuts 45. A roll counter refills Magic on contact.

If the hit would finish recharging Magic, tap the spell up to five frames before impact. On iPhone, look for **MAGIC ON HIT**. On GBA, a spark beside Style shows the queued spell and a small star means Magic is ready. You can also wait until you see the hit and cast within ten frames for the same upgrade.

### Try a spell combo

**Spell → roll → counter** · Once you see Fire, Blizzard or Thunder, aim left or right and tap **L** on GBA or touch, or **Y** on a controller. The roll keeps that direction even if you move the stick. Tap the same button again before the spell ends to turn back and counter at the first opening. On GBA, **R** by the Style meter means roll and **C** means counter. Jump clears the queue. A new sword attack replaces it.

**Launch → Thundara → Heavy** · Get close. Hit with **↑ + R**, release R and hold **A**. When **AIR MAGIC +** appears, hold **↑** and cast. Tap **R** while the lightning strikes to queue a finisher.

- **Touch** · ↑ + R → hold A → ↑ + Magic → R
- **GameSir** · ↑ + RT → hold A → ↑ + B + RT → RT
- **GBA** · ↑ + R → hold A → ↑ + B + R → R

**Fire → launcher → air combo** · Cast Fire from the ground. While the fireball travels, tap **↑ + R** and release. Hold **A** as the launcher connects.

**Heavy → Blizzara** · Tap **R** as a light strike lands. When **MAGIC +** appears, hold **↓** and cast. A timed cast during Drive gives you Blizzaga.

### Try an air step

Tap Jump on an air hit or within the next five attack frames. You get one air step per flight. It restores your air dash. During Drive, each aerial hit restores the dash too. You can still take damage during a dash.

**Up + R → A → B → A → Down + R**. Get close, launch, then switch to A. Tap B when the aerial slash connects. Steer during the bounce, start another air string with A, then press Down + R to dive. A miss gives no bounce.

If you tap A or R within five frames of the next swing, Sora remembers the press. The latest attack wins. Release Down + R early and the buffered dive still comes out if you're in the air. Roll follow-ups keep their own timing.

For a shorter combo try **Up + R → A → Down + R**. Start close to the target. As the first hit lands, release Up and R and hold A. When the next hit connects, hold Down and R to descend. The rising strike lets you follow up at frame 14 if you connect.

For a jump cancel, try **A → B → A → R**. Jump as the first swing connects, attack on the way up, then hold R until the finisher starts. A held attack checks for a follow-up after 14 frames, or 22 after a regular finisher.

## Style and Drive

**B rank unlocks Cure and Drive.** At eight Style points, choose how to spend them.

- **Cure** spends eight points to recover up to a quarter of maximum HP, rounded up. At full health it costs nothing. Look for the green crosses.
- **Drive** spends all your points for faster, stronger attacks. Gold sparks and orange bars mark the boost. You can use Cure again when Drive ends.

The first hit earns three points. Switch moves to earn three more on contact. Repeating a move earns two points per hit. Each four points advances a rank through **D → C → B → A → S → SS → SSS**. The meter turns gold at B. Damage costs five points. After about 2.5 seconds without scoring, the meter starts falling.

Drive lasts about 3.4 to 6 seconds depending on rank at the initial 275 CP. Every 25 CP gained adds 12 frames (about 0.2 seconds), up to 3 extra seconds at 650 CP. Existing saves get the same bonus. The opening pair of light attacks use a stronger strike and can chain after 10 frames. The orange bars count down. Style starts over when Drive ends.

## Tune the roll

Roll from frame 6 of a swing or jump from frame 9 of a grounded swing. Tap **A** during a roll to strike forward or **R** to turn back and counter. A roll follow-up takes a **new press**. Hold left or right to aim either attack. If you press outside the window, Sora finishes rolling. Holding A or R can still start a normal attack afterward.

| Timing | Accepted roll frames |
| --- | --- |
| Standard | 10–30 |
| Wide | 8–35 |
| Tight | 15–23 |

The default counter restores 1/16 of maximum HP, rounded up, once per connected counter. You can double the reward or turn it off. At 80 maximum HP, a counter from 73 restores 5 HP with the default settings. Another hit caps you at 80. Missing gives no HP.

Change either setting in the offline patcher, then click **Save BPS patch** to share your version. The standalone BPS on the release page uses Standard timing and 1/16 recovery.

## What still uses cards

Map doors, room rewards and deck menus still use cards. Fire, Blizzard and Thunder cast directly. Items, sleights and healing cards stay disabled in Action fights. Enemies still use their own moves and may display attack cards. Riku and link play keep the original controls.

## Roxas and Sora

The iPhone title above shows the optional floating artwork. [Add your own title portrait](iphone/#roxas-artwork-and-voice). The [standard GBA title](screenshots/action/Roxas-Title.png) uses a still portrait.

The Roxas patch changes the title illustration, field and battle sprites, HP portraits, dialogue portraits and story name. Both fighters have the same moves. Some menus and movies can still show Sora.

| Traverse Town | Roll counter |
| --- | --- |
| <img src="screenshots/action/Roxas-Field.png" width="420" alt="Roxas running through Traverse Town"> | <img src="screenshots/action/Roxas-Battle.png" width="420" alt="Roxas countering after a roll"> |

[Watch the final battle in mGBA](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-56/Roxas-Combat.mp4) (10 seconds, silent, boss spoilers).

### Jiminy’s Journal

| Story list | Character entry |
| --- | --- |
| <img src="screenshots/action/Roxas-Journal.png" width="420" alt="The four chapters of Roxas’ Tale in Jiminy’s Journal"> | <img src="screenshots/action/Roxas-Index.png" width="420" alt="Roxas with his journal portrait and field sprite"> |

### Field movement

<img src="screenshots/action/Roxas-Motion.gif" width="480" alt="Roxas running and jumping inside Castle Oblivion in mGBA">

The field sprites now keep the coat connected through the shoulders and elbows. On steps where the top tile narrows, the hair shifts by a pixel or two to keep the tips visible.

### Dialogue portraits

Roxas folds his arms, leans forward in surprise and looks down when he’s worried. His blinks and speech follow the game’s original timing. These two clips come from the opening castle conversation in mGBA.

![Roxas speaks from both sides of the text box in Castle Oblivion](screenshots/action/Roxas-Talk.gif)

[View the 36 dialogue frames](art/RoxasDialogue.png) · [Battle portraits](#hp-portraits)

### HP portraits

**iPhone** · These previews show the new 64 × 64 pixel portraits over mGBA frames. The silver rim comes from the game. From top to bottom, Roxas is healthy, taking damage and low on HP.

![Roxas grinning, flinching and looking exhausted beside the HP gauge](screenshots/iphone/Roxas-HP.png)

<details>
<summary>Standalone GBA portraits</summary>

![Native GBA portraits for normal, hit and low HP](screenshots/action/Roxas-HP.png)

</details>

<details>
<summary>Rebuild the costume or add a floating title sprite</summary>

To rebuild the costume with Node and ImageMagick, run `node action/costume.js Action-14.gba art/Roxas.png local.bps` with your patched file. The converter uses the US sprite layouts from [Pheenoh/khcom](https://github.com/Pheenoh/khcom/tree/5dc49b75068bfe24e07bdaf365570d64682680c3/config/assets).

**Edit the dialogue sprites** · Each cell in `art/RoxasDialogue.png` is 64 × 88 pixels. Read left to right across six columns. The six groups contain 10, 5, 5, 5, 3 and 8 frames in the order of the US message tables. Keep the hair and clothing consistent within each group. The game swaps small eye and mouth tiles over a shared base. The converter renders the packed tiles back into pixels and checks every frame for clipping, conflicts and duplicates.

**Floating GBA title** · Use a transparent 540 × 768 or 1060 × 1484 PNG with the character on its own. With Clang and GNU Arm Embedded binutils installed, run `node action/costume.js Action-14.gba art/Roxas.png float.bps RoxasFloat.png`. Apply `float.bps` directly to Action 14 in place of `Roxas.bps`. The character floats two pixels each way over Twilight Town while the logo and menus stay put. Omit the PNG for the still title. The iPhone app handles its own title animation.

</details>

<details>
<summary>Combat screenshots and Leon’s lesson</summary>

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

</details>

## Test coverage

Build 57 checks 99 references to the old name and measures the new lines against the journal’s 120-pixel text width. An mGBA replay opened all four story entries and the character page. A temporary level-up in emulator memory confirmed that CP Boost raised CP from 275 to 300.

Build 56 changed 202 battle poses. The converter checked 224 poses for clipped heads and verified the Keyblade highlights on 12 short or angled swings. Three dash afterimages reuse existing tiles. In an automated mGBA replay, position, HP, action state, swing timing, hit flags and spell state matched build 55 across 1,411 active battle frames with each HUD mode.

A final-battle replay with the iPhone mGBA core checked 5,202 frames with a visible HP sprite. Build 49 missed three frames during a damage flash. Build 50 detected all of them and matched the other expression changes. The replay included pause, resume and the fade after defeat. A separate check opened both load slots and the save prompt. Testing the two New Game choices used a temporary unlock flag in emulator memory.

In build 54, the opening castle replay matched all five frames of the surprised pose on the right and all five frames of the smiling pose on the left. The converter verified the remaining frames against the sprite sheet.

In build 55, the converter checked all 115 walk, run and jump poses for clipped hair and disconnected sleeves. A final battle replay switched from the healthy portrait at 560 HP to the hit portrait at 520 HP. At 39 HP the low-health expression appeared after the hit animation.

In Preview 14, 48 automated mGBA replays of the final battle covered all three spells, both roll directions, a second roll tap, Jump cancellation and an Attack override with GBA and iPhone input handling. A separate close-range replay confirmed the counter hit.

In Preview 13, an automated mGBA replay took Roxas into the final battle. After Fire, the next strike triggered Fira, Blizzara or Thundara according to the direction at the tap. Turning away canceled all three on a miss. The offline patcher in Chromium produced the same standard game and BPS as the command-line build.

In automated mGBA battles, Fire, Blizzard and Thunder landed from a jump. Each boosted aerial cast chained into Heavy. Releasing Attack after each of the five swings let the fighter land. On iPhone, build 43 launched and upgraded a standard Preview 10 game to Preview 12 while preserving the battery save.

In mGBA, a new game with scene skipping enabled reached Traverse Town. A separate replay entered Leon’s lesson directly and advanced through all six messages to the following story event with **A**. At eight Style points, Drive lasted 200, 212 and 380 frames at 275, 300 and 650 CP respectively.

The [Preview 07 fight](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.7/Cards-May-Cry-Air-Step.mp4) shows two dashes on the same jump. The replay matched desktop mGBA at six checkpoints using the iPhone player’s core on Linux. Watch the blue arrow reappear after the upward hit.

The [Preview 06 fight](https://github.com/dexedrne/Cards-May-Cry/releases/download/v2.0.0-preview.6/Cards-May-Cry-Dash.mp4) runs from the opening air dash through Mend, the room reward and the return to Traverse Town. Scripted play in desktop mGBA and the player’s core on Linux produced matching frames at the dash, heal, victory, reward and map. Earlier encounter tests selected Guard Armor, Leon, Cloud, Hook, Axel, Vexen and a Riku opponent directly. Full story progression, every boss, Riku, link play and original GBA hardware remain unverified. Keep your main save separate.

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

The build writes an offline HTML patcher, the standard BPS, iPhone upgrade patches and the target digest to `dist/`. Upgrades use the [previous patches](action/fixtures) to reconstruct each standard build in memory. [combat.c](action/combat.c) handles inputs, cancels and hit detection. [hooks.s](action/hooks.s) connects those changes to the US game's input, card display and player update routines. [build.js](action/build.js) compiles the Thumb code, checks the destination space and emits only the differences. [test.js](action/test.js) decodes the patch independently and checks its output against the build.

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
