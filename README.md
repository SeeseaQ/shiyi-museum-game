# 拾遗 · 黑夫木牍

剧情向博物馆互动游戏。以湖北省博物馆藏云梦睡虎地 4 号墓黑夫木牍（中国现存最早家书，527 字）为核心，讲述闭馆后的一个夜班。

原生 JS/CSS 静态站，无框架、无构建步骤。直接用浏览器打开 `index.html` 即可运行，或起任意静态服务器：

```
python -m http.server 8000
```

## 目录结构

| 路径 | 内容 |
|---|---|
| `index.html` | 入口 |
| `css/main.css` | 全局/剧情/封面/结局/图鉴样式 |
| `css/games.css` | 小游戏与知识卡样式 |
| `js/main.js` | 界面逻辑、流程控制、结局与图鉴 |
| `js/data/scenes.js` | 九幕剧情脚本（台词、旁白、原文卡、词注、出处） |
| `js/data/knowledge.js` | 七张知识卡 |
| `js/data/roles.js` | 角色与头像映射 |
| `js/games/*.js` | 五个小游戏：编钟、研墨、借钱、封缄、灼龟 |
| `js/state.js` | 存档（localStorage `shiyi-v2-save`） |
| `assets/` | 场景图、角色头像、文物图 |

## 调试参数

| 参数 | 作用 |
|---|---|
| `?s=幕号` | 直达某幕 |
| `?s=幕号&p=mini` | 直达该幕小游戏 |
| `?s=幕号&auto=数字` | 自动播放到第几句 |
| `?fast=1` | 小游戏自动完成 |
| `?end=1` | 直达结局页 |

小游戏幕号：1=编钟、2=研墨、4=借钱、5=封缄、7=灼龟。

## 注意事项

- 剧情文字、人物称呼、小游戏玩法逻辑属于内容资产，UI 优化时不要改动。
- 线上版本（须带 sharecode 访问）：https://shiyi-museum-game.app.workbuddy.host/?sharecode=XTCWHIX4MM
