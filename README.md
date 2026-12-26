# 四季の覇王 — Seasons of Supremacy / 四季霸王

横長画面で遊べる、中国戦国時代を舞台にしたドット絵の歴史シミュレーションゲームです。**中国大陸マップで国を運営する戦略（国政）**と**地域ごとの戦場で兵を動かす戦術（戦闘）**を別々の画面として実装しています。

A landscape pixel-art historical strategy game set in China's Warring States era for PC and smartphones. **Statecraft across Mainland China** and **tactical grid battles** are separate game layers.

是一款以中国战国时代为背景、可横屏游玩的像素历史策略游戏。**中国大陆战略地图（国政）**与**网格战术战斗**采用独立界面。

---

## 日本語

### 遊び方

1. `index.html` をブラウザで開くか、フォルダをローカルサーバーで配信します。
   - PC：Chrome / Edge / Firefox / Safari
   - スマホ：iOS Safari / Android Chrome（端末を横向きにしてください）
2. タイトルで戦国七雄の **秦・楚・斉・燕・韓・趙・魏** から一国を選び、「新しくはじめる」を押します。
3. 中国大陸マップ上の都市を選び、内政・徴兵・隣接都市への出兵を行います。「季節を終える」で収入を得て、他国も行動します。
4. 敵都市へ攻めると、別の**戦術画面**でグリッド戦闘が始まります。全10都市を自国の支配下に置けば勝利です。

### 国政レイヤー（戦略）

- 黄河・長江・山東半島・渤海・万里の長城を配した**中国大陸風ドット絵マップ**上で、秦・楚・斉・燕・韓・趙・魏の七国と周の王都・洛陽（計10都市）を季節ごとに運営します。
- 季節（春・夏・秋・冬）に応じて大陸の色合いや情景が変化します。各国には異なる初期資源ボーナスがあります。
- 毎季節 **内政点2**。田畑・市街・城壁・徴兵・練兵に使えます。
- 自都市から隣接都市へ兵を移動できます。敵都市への出兵は戦術レイヤーへ移行します。
- 季節終了時には収入、AI勢力の補充や侵攻、豊作・凶作などの事件が起こります。

### 戦術レイヤー（戦闘）

- 12×8のグリッドで、歩兵・弓兵・騎兵・槍兵を操作します。攻撃対象の地域に応じて4種類の戦場地形（関中・中原・北方・江南）が選ばれます。
- 部隊を選び、**緑のマスへ移動**し、**赤い対象を攻撃**します。移動と攻撃はそれぞれ1回までです。
- 竹林・森林や集落は防御補正、山は高防御かつ移動コスト増、河は通行不可、朱欄の木橋は渡れます。騎兵は山へ進入できません。
- 兵種相克があります（騎兵＞歩兵＞弓兵＞槍兵＞騎兵）。練度や城壁が高い都市ほど部隊や本営が強固になります。
- **敵本営の耐久を0にする**か、**敵部隊を全滅**させれば勝利です。退却すると残存兵が本拠へ戻ります。
- ターン終了で敵AIが移動・攻撃します。

### 操作

| 操作 | PC | スマホ / タッチ |
| --- | --- | --- |
| 都市・部隊を選ぶ | クリック | タップ |
| 移動・攻撃 | マスをクリック | マスをタップ |
| 季節・ターン終了 | `N` / ボタン | ボタン |
| 保存 | `S` / 保存ボタン | 保存ボタン |
| 窓を閉じる・選択解除 | `Esc` | 閉じるボタン / 空白をタップ |

### 画面・音響・言語・セーブ

- **横長16:9**に固定し、PC・スマホの画面サイズに合わせて拡大縮小します。縦持ちでは回転を促す案内を表示します。
- 絵はすべてCanvasで描いた**中国戦国風のドット絵**（飛檐城郭・宮殿・万里の長城・山水画風連峰・中国大陸マップ）です。外部画像やフォントは不要です。
- **五声調式（宮調・羽調）**の中国風BGM（タイトル・国政・戦術の3曲、季節による音色変化あり）と、古箏・笛子・琵琶・編鐘・戦鼓・銅鑼・拍板をイメージした効果音を **Web Audio** でリアルタイム合成します。最初の操作後に再生され、**音響 入／切** を切り替えられます。
- **日本語・英語・中国語（簡体字）** に対応。ブラウザ言語から自動選択し、ゲーム中の言語切替でも即座に再翻訳されます。
- 進行はブラウザのローカル保存領域に自動保存されます。保存キーは `seasonsOfSupremacy.save.v1`、設定は `seasonsOfSupremacy.profile.v1` です。サーバーへデータは送信しません。

### ファイル

```text
seasons-of-supremacy/
├── index.html        # 画面のHTML
├── style.css         # 中国風ピクセルUI・レスポンシブスタイル
├── i18n.js           # 日本語・英語・簡体字中国語
├── game.js           # 国政・中国大陸マップ・戦闘・AI・中国風音響・セーブ
└── tests/validate.js # 翻訳キーと整合性の検証
```

外部ライブラリ・ビルド・ネットワーク接続は不要です。歴史はゲーム用に簡略化した架空の設定です。

### 確認コマンド

```text
node --check game.js
node --check i18n.js
node tests/validate.js
```

---

## English

### How to play

1. Open `index.html` in a modern browser, or serve this folder with a local web server.
   - Desktop: Chrome, Edge, Firefox, or Safari
   - Phone: iOS Safari or Android Chrome; rotate the device to landscape
2. Choose one of the **Seven Warring States** — Qin, Chu, Qi, Yan, Han, Zhao, or Wei — and select **New campaign**.
3. Select a city on the Mainland China map to develop it, recruit troops, or march to an adjacent city. Select **End season** to collect income and let rival kingdoms act.
4. Attacking an enemy city opens a separate **tactical battle**. Control all ten cities to win.

### Statecraft layer (strategy)

- Govern a **Mainland China pixel-art map** featuring the Yellow River, Yangtze River, Shandong Peninsula, Bohai Sea, East Sea, and the northern Great Wall across **ten historic cities**: Qin, Chu, Qi, Yan, Han, Zhao, Wei, and neutral Zhou (Luoyang).
- The map shifts visually across all four seasons (Spring, Summer, Autumn, Winter), and each state starts with a distinct resource bonus.
- You receive **2 orders per season** for farms, markets, walls, recruitment, and drilling.
- Move troops between adjacent friendly cities; marching on another faction enters the tactical layer.
- At the end of each season, income, AI recruitment and attacks, and seasonal events occur.

### Tactics layer (battle)

- Fight on a **12×8 grid** with infantry, archers, cavalry, and spearmen across four regional battlefields (Guanzhong, Central Plains, Northern Frontier, and Southern Riverlands).
- Select a unit, move to a **green tile**, and attack a **red target**. Each unit can move and attack once per turn.
- Forests and villages provide defense bonuses, mountains grant high defense at extra movement cost, rivers are impassable, and red-railed wooden bridges can be crossed. Cavalry cannot enter mountains.
- Unit advantages follow cavalry > infantry > archers > spearmen > cavalry. City walls reinforce the defender's camp, and higher drill boosts unit attack.
- **Reduce the enemy camp to 0 HP or defeat every enemy unit** to win. Retreating returns surviving troops to your staging city.
- Ending your turn lets the enemy AI move and attack.

### Controls

| Action | PC | Phone / touch |
| --- | --- | --- |
| Select a city or unit | Click | Tap |
| Move or attack | Click a tile | Tap a tile |
| End season / turn | `N` or button | Button |
| Save | `S` or Save button | Save button |
| Close / deselect | `Esc` | Close button / tap empty space |

### Display, sound, languages, and saves

- Uses a fixed **16:9 landscape** layout that scales cleanly to desktop and mobile screens. Portrait phones display a rotate-device prompt.
- All visuals are **Chinese Warring States pixel art rendered with Canvas** — curved-eave citadels, imperial lacquer UI, mountain-water scenery, and a Mainland China map. No external images or fonts are required.
- Synthesizes **Chinese pentatonic music** (separate themes for title, statecraft with seasonal nuances, and tactical battle) and sound effects modeled on guzheng, dizi flute, pipa, bronze bells (bianzhong), war drums, woodblocks, and bronze gongs via **Web Audio**. Starts after the first interaction and can be toggled **On/Off**.
- Supports **Japanese, English, and Simplified Chinese**. Browser language is detected automatically and can be switched at any time with live re-translation of chronicles.
- Progress is saved automatically in browser local storage (`seasonsOfSupremacy.save.v1` and `seasonsOfSupremacy.profile.v1`). No data is sent to any server.

### Files

```text
seasons-of-supremacy/
├── index.html        # HTML screens
├── style.css         # Chinese imperial pixel UI and responsive layout
├── i18n.js           # Japanese / English / Simplified Chinese
├── game.js           # Strategy, Mainland China map, battles, AI, audio, saves
└── tests/validate.js # Translation and data validation
```

No external library, build step, or network connection is required. The historical setting is a simplified game scenario.

### Validation commands

```text
node --check game.js
node --check i18n.js
node tests/validate.js
```

---

## 简体中文

### 玩法

1. 用现代浏览器打开 `index.html`，或用本地服务器访问此文件夹。
   - 电脑：Chrome、Edge、Firefox 或 Safari
   - 手机：iOS Safari 或 Android Chrome，请将设备横放
2. 在标题界面选择战国七雄之一：**秦、楚、齐、燕、韩、赵、魏**，点击“开始新游戏”。
3. 在中国大陆战略地图上选择城市，进行发展、征兵或向相邻城市出兵。点击“结束季节”可获得收入，其他诸侯国也会行动。
4. 进攻敌方城市会进入独立的**战术战斗**界面。控制全部10座城池即可获胜。

### 国政层（战略）

- 在绘制有黄河、长江、山东半岛、渤海、东海与北方长城的**中国大陆风格像素地图**上，逐季经营由 **秦、楚、齐、燕、韩、赵、魏七国及周王室都城洛阳** 组成的10城版图。
- 地图风貌会随春、夏、秋、冬四季变换，各国拥有不同的初始资源优势。
- 每个季节有 **2点内政**，可用于农田、市集、城墙、征兵和操练。
- 可在己方相邻城市间调兵；进攻他国城池将进入战术层。
- 季节结束时会结算收入、AI势力补兵与进攻，以及丰收、灾荒等季节事件。

### 战术层（战斗）

- 在 **12×8 网格**中指挥步兵、弓兵、骑兵和枪兵，根据攻打城池所在地域切换四种战场地形（关中、中原、北方、江南）。
- 选择部队，移动到**绿色格子**，再攻击**红色目标**。每回合每支部队可移动和攻击各一次。
- 竹林、树林与村落提供防御加成，山地防御更高但移动消耗增加，河流不可通行，朱栏木桥可以渡河，骑兵无法进入山地。
- 兵种存在相克关系（骑兵＞步兵＞弓兵＞枪兵＞骑兵）。城墙等级越高，守军大营越坚固；操练度越高，部队攻击越强。
- **将敌方大营生命降至0，或全歼敌方部队**即可获胜；选择撤退时，残余兵力将返回出发城池。
- 结束回合后，敌方AI会移动和攻击。

### 操作

| 操作 | 电脑 | 手机 / 触屏 |
| --- | --- | --- |
| 选择城市或部队 | 点击 | 轻点 |
| 移动或攻击 | 点击格子 | 轻点格子 |
| 结束季节 / 回合 | `N` 或按钮 | 按钮 |
| 保存 | `S` 或保存按钮 | 保存按钮 |
| 关闭 / 取消选择 | `Esc` | 关闭按钮 / 点击空白处 |

### 画面、声音、语言与存档

- 采用固定的 **16:9 横屏**布局，并根据屏幕尺寸等比缩放。竖屏手机会显示横屏提示。
- 所有画面均为 **Canvas 绘制的中国战国风像素美术**（飞檐城楼、朱漆金纹界面、山水长城标题画、中国大陆地图），无需外部图片或字体。
- 通过 **Web Audio** 实时合成**中国五声调式**配乐（标题、国政与战术三套独立主题，国政音乐随季节微调）以及古筝、笛子、琵琶、编钟、战鼓、大锣、拍板风格音效。首次交互后开始播放，并可随时切换**声音开/关**。
- 支持**日语、英语和简体中文**。会自动识别浏览器语言，也可随时切换并即时重新翻译纪事。
- 进度自动保存至浏览器本地存储（存档键为 `seasonsOfSupremacy.save.v1`，设置键为 `seasonsOfSupremacy.profile.v1`），不会向服务器发送任何数据。

### 文件

```text
seasons-of-supremacy/
├── index.html        # 游戏界面HTML
├── style.css         # 中国风像素界面与响应式样式
├── i18n.js           # 日语 / 英语 / 简体中文
├── game.js           # 国政、中国大陆地图、战斗、AI、中国风音频与存档
└── tests/validate.js # 翻译键与数据完整性检查
```

无需外部库、构建步骤或网络连接。历史背景为游戏简化后的虚构设定。

### 检查命令

```text
node --check game.js
node --check i18n.js
node tests/validate.js
```
