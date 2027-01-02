# Cards May Cry for iPhone

Play Action Preview 14 on **iOS 16 or later**. The app includes the patch and an embedded GBA emulator. Bring your own unzipped US game. No account or server is needed in the app.

1. Download [Cards-May-Cry.ipa](https://github.com/dexedrne/Cards-May-Cry/releases/download/iphone-build-57/Cards-May-Cry.ipa). It's unsigned. Use a signing tool such as [Sideloadly](https://sideloadly.io/) on Mac or Windows to sign and install it on your iPhone. Follow the tool's device and renewal instructions.
2. Put the clean US **Chain of Memories** file (.gba, B8CE, 32 MiB) in Files. Standard Preview 04 through 14 outputs also work. Custom timing patches, older versions and ZIP archives won’t load.
3. Open **Cards May Cry → Open game** and choose the file. The app verifies the game and applies the patch locally. Next time it loads its private copy automatically.
4. Press **A** to advance through the opening lesson and Leon’s combat tips. In a fight, press **↑ + R**, hold **A**, then **↓ + R**. At B rank, tap **DRIVE** for faster attacks or **CURE** for health. Tap **L** in midair to dash. An air step restores your dash. During Drive, each aerial hit restores it too. Rotate the phone for landscape controls. See the [move list](../README.md#controls).

<img src="../screenshots/action/iPhone.png" width="270" alt="Cards May Cry game import screen in the iPhone simulator">

[Preview 07 simulator launch check](https://github.com/dexedrne/Cards-May-Cry/actions/runs/53100945494) · The app launched to this screen without a game. Emulator gameplay was tested separately on Linux. The screenshot shows the earlier import screen.

## Choose a fighter

Roxas starts by default. His title screen shows a high-resolution pixel portrait against the Twilight Town sunset. Sora keeps his original title screen. Choose **Pause → Switch to Sora** to play with the original sprites. The same command switches back. Save at a save point first because changing characters returns to the title. Both fighters use the same save, story, and moves. Story dialogue and Jiminy’s Journal use the selected name. [Roxas’s dialogue portraits](../#dialogue-portraits) follow the original blink and speech timing. The [three HP portraits](../#hp-portraits) use 64 × 64 pixel art and follow the active battle sprite through flashes and spell effects. Some menus and movies still show Sora.

Choose **Load** and press **A** on your file to continue from a save point. **Resume** in the pause menu returns to the current screen. When the title defaults to Load, hold **A** or **Start** for about 0.6 seconds on **New Game** to start over. This also applies to both character choices after unlocking Riku.

Turn on **Pause → Skip story cutscenes** to skip supported scenes and fast-forward movies silently at up to 8×. Lessons, map doors and menus still need input. Leave the option off and hold Start during a story event to skip just that scene.

## Roxas artwork and voice

In Files, open **On My iPhone → Cards May Cry**. Put your own artwork or clips beside the save. While playing as Roxas, open **Pause → Roxas artwork and voice** and tap **Reload from Files**. The preview shows the active artwork and the number of attack clips loaded. Resume the same fight. The next title screen will use the selected art.

| File | Format |
| --- | --- |
| `RoxasFloat.png` | Transparent PNG, 540 × 768 or 1060 × 1484. Roxas floats over Twilight Town every 4.4 seconds. Reduce Motion holds him still. |
| `RoxasTitle.png` | PNG, 1040 × 1600. Used when no floating sprite is available. |
| `RoxasHit1.pcm` through `RoxasHit6.pcm` | Up to six raw mono 16-bit signed little-endian clips at 32768 Hz. Each clip can be up to one second long. |

The floating sprite takes priority over the still portrait. For each filename, a valid file in Files takes priority over a bundled copy. Remove your overrides and reload to use the built-in assets again. Calls rotate as Roxas swings, including on misses. Swings stay quiet while a previous clip is playing. The public app includes the still portrait and no attack clips.

### Recover files from a private IPA

With Python 3 on your computer, list your own installers newest first. The output folder must be new. This reads only the optional floating sprite and six attack clip slots. It skips game data, saves, signing files and the app itself.

```sh
python3 iphone/extras.py my-extras current.ipa previous.ipa
```

Copy the recovered files to the app folder in Files, or into your own extracted app before signing. Add `--complete` to require all seven files. Keep the folder and any personalized builds private.

## In battle

Tap **Magic** for Fire. In the air, your fighter dives and casts on landing. Hold up for Thunder or down for Blizzard. On a controller, press **Jump + Heavy** together. During Drive, these become Fira, Thundara and Blizzara. The Magic button shows its cooldown. In the last 0.2 seconds, a tap saves the selected spell until it’s ready. You can keep steering. A new attack or a pause cancels that tap. Release and tap again to cast another spell.

**Fire → Attack → Thundara** · Cast Fire and hold Attack. As the sword swings, hold ↑ and tap Magic when the button turns purple. **MAGIC ON HIT** means that landing this swing will finish the recharge. The spell goes off only if you connect. On GameSir, use B + RT for Magic.

Each normal hit removes 24 frames from the cooldown. A finisher, Heavy, launcher or dive removes 45. Land a roll counter to refill Magic instantly.

Tap **Heavy** as a light strike lands to skip recovery. When **MAGIC +** or **AIR MAGIC +** appears, tap **Magic** to cast a spell one level higher. With Drive active, that gives you Firaga, Blizzaga or Thundaga. A spell that damages your locked target builds Style outside Drive.

**Fire → launcher → air combo** · Tap Magic on the ground. Once the spell appears, tap Up + Heavy and release. Look for **NEXT · LAUNCH**, then hold Attack as the launcher connects. You can also queue Attack or Heavy. The latest tap wins. Jump clears the queue.

**Spell → roll → counter** · During Fire, Thunder or Blizzard, aim left or right and tap **L** on touch or **Y** on your controller. **NEXT · ROLL** means the roll will start when the spell ends. Tap the same button again during the spell for **ROLL → COUNTER**. The first tap sets your direction. The counter swings back toward the enemy even if you keep holding the stick.

Jump and hold **A** to chain five aerial swings. Cure sends green crosses up around your fighter. Gold sparks follow you during Drive.

Pause during combat to see your Style points, how much health Cure can restore and how much time CP adds to Drive. Below B rank the panel previews Drive at B. Once charged, the Drive button shows the duration you would get by spending your current points.

Style is a combo grade. The first hit and a switch of attacks earn 3 points. Repeating an attack earns 2. Taking damage costs 5. Each 4 points advances one rank through D, C, B, A, S, SS and SSS. At B you can use Cure or Drive. Each +25 CP upgrade adds 0.2 seconds of Drive, up to +3 seconds at 650 CP.

![Roxas at full health, taking a hit and low on health](../screenshots/iphone/Roxas-HP.png)

These previews show the iPhone portraits over mGBA battle frames. The battle meter also shows HP, Style rank and time left in Drive. If you have 74 of 80 HP, Cure can restore six HP. Drive would spend the same two bars to boost your attacks instead.

### Roll through an enemy and counter

Tap **L** to roll, then tap **L** again while the button is blue. On a controller, tap **Y** (top face button) twice. The second tap turns you back toward the path you just rolled through, even if you keep holding the stick. Hold L once for a normal roll.

![Roxas rolls, lands a counter and follows through in the final battle](../screenshots/iphone/Reversal.png)

A hit restores up to 1/16 of maximum HP without spending Style. A miss gives no HP. To aim the swing yourself, tap **R** partway through the roll instead. The shortcut only applies to ground rolls in Action battles. Your air dash and menu controls stay the same.

## Touch and Flex

Use **Pause → Landscape size** to scale the centered 3:2 picture from 60% to 100%. It starts at 75% of the space inside a thin silver and indigo frame. Translucent controls overlay the sides and Pause sits between Select and Start. Buttons turn gold while held. The buttons sit in level pairs. A bright arc shows your direction.

- **Match iOS orientation** follows the window as you turn the phone. For a manual 180° flip, turn this setting off in **Pause**. Portrait and landscape remember separate flips.
- In landscape the left thumb controls movement. **Auto** shows four arrows on the title screen, in menus, during Room Synthesis and when battle is paused. Tap an arrow or slide between arrows. The gold arrow shows the active direction.
- Exploring and fighting use the eight-way stick. Tap the rim for an immediate direction or start on the crown and drag. The stick follows longer drags so a short movement back changes direction. Lift and press again when the control changes.
- Open **Pause** to keep the **D-pad** or **Stick** in every scene. Choose **Auto** to switch again. This setting affects touch only and survives restarts.
- Hold **A** to chain attacks. Press **Up + R** for a rising hit or **Down + R** in the air to dive. Tap **DRIVE** at B rank to boost attacks.
- Alternate **A** and **R** hits to build Style. The strip below the game shows HP and rank. Two gold bars mean B rank (8 points). Getting hit costs five points.
- **CURE** turns green and shows how much HP you can recover for 8 points, up to ¼ of maximum HP. **DRIVE** turns amber when ready. It spends all your Style, boosts attacks and blocks healing with Cure until the countdown ends.
- Tap either command as a hit lands. The app remembers the press for up to a third of a second. During knockback, Cure waits up to three quarters of a second. If you’re within three points of B, the next hit can pay for that tap. A new attack, a pause or leaving battle cancels a pending command.
- On iPhone Duo with iOS 27.1 or later, fold the display across the middle in portrait to put gameplay above the controls. Flex stays off in landscape, even when folded.
- Tap **Flex** in portrait to keep the stacked layout while flat. Tap **Flat** to switch back. You can also change this preference in Pause.

## Physical controllers

Connect an extended gamepad before or during play. Open **Pause** to see the first compatible controller and try the buttons. The panel shows the mapped command without advancing the game. Release the controls before resuming. The name comes from iOS and can differ from the name printed on your controller.

Use a stick or button during play to hide the landscape controls. The game centers a 3:2 picture with equal clearance on both sides of the landscape display. The toolbar disappears and the frame stays visible. In battle, a compact meter shows HP, Style and the Drive timer. Tap the picture to pause. Disconnect the controller to bring touch controls back, or turn off **Pause → Hide touch controls with controller** to use touch and controller together. Portrait and Flex keep touch controls.

| Button position | Action |
| --- | --- |
| Left stick or D-pad | Move |
| Right stick up / down | Launch / slam in battle |
| Left stick click / right stick click | Cure / Drive in battle at B rank or higher |
| A (bottom) / B (right) | Attack / jump or air step |
| X (left) / Y (top) | Heavy / roll or air dash. Tap Y again during a roll to counter. |
| Left / right shoulder | Roll / heavy. Press both for Drive or hold Down and press both for Cure. |
| LT / RT | Same as L / R. Hold Up with RT to launch or Down with RT in the air to slam. |
| Menu / Options | Start / Select |

Try **Up + RT → A → B → A → Down + RT**. Press the right face button as the air attack connects. Tap the game picture in full-screen mode to return to the app menu.

## Upgrading and saves

Back up your save before updating. Updating a standard Preview 04 through 13 installation with the same app identity lets the app upgrade the standard cached game on launch. It checks the result before replacing its private copy. If your signing tool creates a separate app, import your game and move a copy of your save manually.

Use the game's save points. Pause and switching apps stop play and flush battery memory. Returning to the title, closing the app or losing power can discard progress since your last save point.

In Files, back up **On My iPhone → Cards May Cry → CardsMayCry.srm** before deleting or reinstalling. To move a save from another emulator, fully close the app first and back up both saves. Copy your 32 KiB battery save into that folder using the exact filename. Emulator save states won't work. If the file changes during play, writing pauses to protect the replacement.

## Build

For automatic fold detection use Xcode 27.1 or later with its iOS SDK. On a Mac, install CMake and XcodeGen. Run from the repository root.

```sh
brew install cmake xcodegen
bash iphone/prepare.sh
open iphone/CardsMayCry.xcodeproj
```

Choose your signing team, use an available bundle identifier and run on an iPhone. For the unsigned package run `bash iphone/build.sh`. It writes `iphone/build/Cards-May-Cry.ipa`. The checked-in BPS is the standard release patch. To update it after rebuilding the [GBA patch](../README.md#build-from-source), copy the matching outputs together and regenerate the Roxas patch from the standard game.

```sh
cp dist/Cards-May-Cry-Action.bps iphone/Action.bps
cp dist/Upgrade*.bps dist/target.sha256 iphone/
```

For a private install, you can add your own verified `Action.gba` and optional 32 KiB `Starter.srm` to the app bundle before signing. The player uses these on first launch only. A cached game or existing save takes priority. Never distribute that build.

Never commit a game, voice clip or save.

The player uses [mGBA](https://github.com/mgba-emu/mgba/tree/d93e4449b8b2ed334e70bd1eb629d3a4484851cb) under MPL 2.0. [core.sh](core.sh) verifies the source download, sets the deployment target, drains the full audio buffer each frame to handle sample rate changes and builds its GBA libretro port as a static library. The app includes Notices.txt with the licenses, source link and libretro header notice.

## Test the core on Linux

Run from `iphone/` with CMake, a C compiler and your own patched game. The test drives 1,800 display ticks with an in-memory save, skipping two ticks each second while audio keeps playing. It checks video, audio, reset and save retention.

```sh
bash core.sh build
cc -O2 -Ibuild/mg/src/platform/libretro Engine.c test_engine.c build/out/mgba_libretro.a -lm -o build/test_engine
build/test_engine /path/to/Cards-May-Cry-Action-14.gba
cc -O2 -Ibuild/mg/src/platform/libretro test_controls.c build/out/mgba_libretro.a -lm -o build/test_controls
build/test_controls
```
