# Results, 31 December 2026

A story of ten scenes, five seconds each, about Nilo and a fallen star. Every scene went to a fresh Claude Code agent (Claude Opus 5.6) that knew nothing about the other scenes. First try, no repairs by us.

| | Words only | The same words + hero.js |
|---|---|---|
| scenes | 10 | 10 |
| **same hero as in the first scene, all four points** | **0 of the 9 others** | **9 of the 9 others** |
| scarf and bell different | 9 of 9 | 0 of 9 |
| proportions different (judge 1 / judge 2) | 9 / 8 of 9 | 0 / 0 |
| face different | 9 / 6 of 9 | 0 / 0 |
| colours different | 0 / 7 of 9 | 0 / 0 |
| "would a child say it is the same fox?" | 6 / 3 of 9 | 9 / 9 of 9 |
| minutes per scene, average | 8.2 (7.1 to 9.5) | 5.6 (4.7 to 6.8) |
| minutes, all ten added up | 82.0 | 71.3, with 15.0 for the hero |
| lines of code for the scenes | 3,782 | 2,511, plus 573 once for the hero |
| scenes with a code error, repaired by the agent | 2 | 2 |

The four points were fixed before the first run: colours, proportions, face, scarf with bell. Light, pose and mood did not count. hero.js was unchanged after all ten scenes (SHA256 `110575f3b894020bf252ab817b6acabb9054296ea2d0f57cab92ca1c668ea44d`).

## The two messages, tested again for beginners

No Three.js and no other help in the folder. All four worked on the first message.

| message | folder at the start | minutes | result |
|---|---|---|---|
| hero, Nilo's 75 words | empty | 16.3 | hero.js with notes, test.html with six views |
| hero, a robot | empty | 10.9 | the same; he also got fur, small ears and a tail, because the message names them |
| scene, autumn leaves | only that new hero.js | 6.8 | scene.html, 81 KB |
| scene, bath with a soap bubble | only that new hero.js | 6.2 | scene.html, 78 KB |

All four pages open with a double click in Edge. All four need the internet, because they load Three.js from the web. The same words make a **new** Nilo, not the one in this folder.

## Limits

- One hero, one story, one try per scene. The robot was built, but no scenes were counted with him. People, talking and two heroes in one picture were not tested.
- Both judges are Claude agents, not people. That is no independent proof. They disagreed about the colours and about the child question.
- The film scenes had longer messages than the two here. Our agents could also read our own notes on style. Your result may look different.
- The hero.js in this folder was run once with message 2 and nothing else in the folder: it worked, and the page needs internet.
- Only what is in the file stays the same. What is not in a file gets invented again.
- The names in the Claude app come from its help page. We did not film the app.
- Small flaws were left in: half-shut eyes for a moment, ears that disappear in the leaves.
