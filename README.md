# Nilo, a 3D hero in one file

A little fox cub for **Claude animation** with Three.js, and the two messages that make a hero like him and put him into a new scene. You write no code, Claude does.

Video: https://youtu.be/jtdftqwJX4c

| File | What it is |
|---|---|
| [hero.js](hero.js) | Nilo himself, exactly the file from our film. Notes on all 36 handles stand at the top |
| [message_1_hero.txt](message_1_hero.txt) | first message: build only the hero |
| [message_2_scene.txt](message_2_scene.txt) | second message: one scene with him |
| [example_leaves.html](example_leaves.html) | a finished 5 second scene. Download it and double-click it. Works offline |
| [RESULTS.md](RESULTS.md) | our counted test and its limits |

## Use Nilo (for beginners)

You need the Claude desktop app with the **Code** tab, which needs a paid plan (Pro is $20 a month plus tax, claude.com/pricing, read on 31 December 2026).

1. Click [hero.js](hero.js), then the download button. Put the file into a new, empty folder.
2. In the Claude app: **Code** tab, **Local**, **Open folder...**, choose that folder.
3. Send [message 2](message_2_scene.txt). For your own scene, change only the part after "The scene:".
4. Double-click the `scene.html` that you get. **Stay online:** the page may load Three.js from the web.
5. Next scene: a new folder, a copy of the same hero.js, a new session.

## Make your own hero

1. Open a new, empty folder in the Code tab and send [message 1](message_1_hero.txt). Put your hero into its second paragraph. Strike out words that do not fit him, such as fur, ears, tail or scarf.
2. Open `test.html` and look at him from all sides. Let Claude repair him now, not later.
3. Keep a safe copy of his hero.js. From now on, every message says: load him from hero.js, and do not change him.

## The test in three lines

- Ten scenes from words only: 0 of the 9 other foxes matched the first one.
- Ten scenes with the same words and this file: 9 of 9 matched. The judges were two Claude agents, not people.
- One hero, one story, one try per scene. Read the [limits](RESULTS.md#limits).

This is not a project of Anthropic or of the Three.js authors. Made with Claude.

## Licence

MIT, see [LICENSE](LICENSE): use Nilo, change him, share him. `example_leaves.html` contains Three.js, which has its own MIT licence: [THREEJS_LICENSE.txt](THREEJS_LICENSE.txt).
