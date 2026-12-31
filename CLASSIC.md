[![Cards May Cry • Keyblade, Card Break and Blizzard in Traverse Town](screenshots/Cards-May-Cry.png)](https://github.com/dexedrne/Cards-May-Cry/releases/tag/v1.1.0)

# Cards May Cry Classic · 1.1

**[Get the mod + offline editor](https://github.com/dexedrne/Cards-May-Cry/releases/download/v1.1.0/Cards-May-Cry-GBA-1.1.0.zip)** &nbsp; · &nbsp; [IPS only](https://github.com/dexedrne/Cards-May-Cry/releases/download/v1.1.0/CMC.ips) &nbsp; · &nbsp; [Screenshot pack](https://github.com/dexedrne/Cards-May-Cry/releases/download/v1.1.0/Cards-May-Cry-Screenshots.zip)

Cards May Cry changes the way you build a combo in **Kingdom Hearts Chain of Memories for Game Boy Advance**. A low card can give you a quick opener. Three different Keyblades can now stack into Sliding Dash. Play the same hand one card at a time and you get a different fight.

## Play on GBA

1. Extract the [player kit](https://github.com/dexedrne/Cards-May-Cry/releases/download/v1.1.0/Cards-May-Cry-GBA-1.1.0.zip) and open **Cards May Cry.html** in a desktop browser. It runs offline.
2. Choose **Open clean .gba** and select your original US copy (32 MiB, B8CE). The editor verifies the file locally.
3. Click **Save CMC .gba**. Open the new file in mGBA. Keep a separate save and back up your original.

Already use an IPS patcher? Apply **CMC.ips** once to a clean copy instead. The editor and the IPS produce the same game. The kit contains no ROM or save.

## Three hands to try

| Cards | How to play | What happens |
| --- | --- | --- |
| **1 → 2 → 3** | Any Keyblades, one at a time | Swing like Three Wishes, Diamond Dust, then One-Winged Angel. |
| **4 + 5 + 6** | Stack Kingdom Key, Three Wishes and Crabclaw | Total 15. Sliding Dash takes priority if learned. If you only know Blitz, the different printed types can still trigger it. |
| **7 → 8 → 9** | Three Kingdom Keys, one at a time | Chain Oblivion, Oathkeeper and Olympia attacks. |

Try the three example buttons in the editor. Compare each swing with the original, then check the sleight below the preview. Uncheck abilities you haven't learned to see how the result changes. The preview doesn't unlock anything in your save.

### Combat tuning

- Sora and Riku make contact three frames earlier on normal attacks.
- The first two hits keep enemies close with 55% of the original pushback and 35% of the original hit stop.
- Finishers get 15% more power and 35% more launch. Friend attacks get 20% more power.
- The default preset keeps printed values, base CP and zero-card actions intact. The game rounds attack parameters to whole units.

## Make your own patch

Edit base CP for 380 card entries. For Keyblades, set **Use attack from** and **Match sleights as** independently. Place a card in each slot to compare timing, raw power and total CP. The editor suggests low-cost third cards for eight attack sleights.

Save your JSON before switching presets. Share JSON to let someone tune your settings, or IPS to share the finished mod. Keep full game files private.

<details>
<summary>See the offline card editor</summary>

![The editor comparing a mixed 4, 5, 6 stack against the original game](screenshots/Editor.png)

</details>

## Traverse Town

| Keyblade | Card Break | Blizzard |
| --- | --- | --- |
| ![Opening strike](screenshots/01-Keyblade.png) | ![Breaking a Shadow's card](screenshots/02-Card-Break.png) | ![Casting Blizzard](screenshots/03-Blizzard.png) |
| **Donald** | **Exploration** | **Battle reward** |
| ![Donald attacks](screenshots/04-Donald.png) | ![Smashing a barrel](screenshots/05-Traverse-Town.png) | ![Tranquil Darkness](screenshots/06-Victory.png) |

Captured in mGBA with the default CMC patch. The opening, first Heartless fight and save reload were tested by scripted emulator input. Later floors, Riku's campaign and physical hardware remain unverified.

## Build and test

Use Node.js 22 or newer and Python 3.10 or newer. No package install is needed. Open [src/com.html](src/com.html) locally to use the editor directly from source.

```sh
# Settings and invalid-input checks without a game
node src/test_com.js

# Verify IPS output, card behavior and combat changes with your own copy
node src/test_com.js "/path/to/clean.gba"

# Package the offline editor, IPS, settings, instructions and notices in dist/
python3 build.py "/path/to/clean.gba"

# Build only an IPS from your custom settings in a new directory
node src/com.js "/path/to/clean.gba" my-patch my-settings.json
```

[Combat logic](src/com.js) · [Editor](src/com-editor.js) · [Tests](src/test_com.js) · [Player guide](PLAY.txt)

## Credits

Built from [KHDMC Combat Tools](https://github.com/dexedrne/KHDMC/tree/khdmc-tools-v1.72.0/tools/khdmc/series) by dexedrne. Thanks to [Pheenoh/khcom](https://github.com/Pheenoh/khcom) for the battle data reference and to cristinathegamer056 for GMODHearts. [Upstream credits](UPSTREAM-CREDITS.txt) and [license](LICENSE) are preserved.

Unofficial fan mod. The MIT license covers project code and documentation. Kingdom Hearts and the game imagery shown in screenshots belong to their respective rights holders. This project is unaffiliated with Disney and Square Enix.
