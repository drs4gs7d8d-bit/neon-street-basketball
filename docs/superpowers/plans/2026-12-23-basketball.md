# 霓虹街头 1v1 篮球 Implementation Plan
**Goal:** 两台手机联网对打的网页篮球游戏。
**Architecture:** 房主运行 `src/game.js`（纯逻辑），客机发输入、收状态；PeerJS 直连。
**Tech Stack:** Canvas、原生 ES modules、PeerJS、node:test
**Spec:** docs/superpowers/specs/2026-12-23-basketball-design.md
## Global Constraints
- 横屏手机；一局 120 秒，平分金球；三分线外 3 分，线内 2 分；连进 3 球火热
## Review Focus
- 快速点按不能丢 · 房间号错误要有提示 · 一方断线要结束并提示 · 时间到时球在空中要算完 · 切后台不能卡死
## Tasks
- [x] 1 比赛逻辑 `createGame(rng)` / `step(state,[in0,in1],dt)`，测试 test/game.test.js
- [x] 2 画面与特效 `src/render.js`、音效 `src/audio.js`
- [x] 3 触屏与键盘 `src/input.js`
- [x] 4 联网与开房界面 `src/net.js`、`src/main.js`、`index.html`
- [x] 5 本地配对服务下用两个浏览器页面打通
