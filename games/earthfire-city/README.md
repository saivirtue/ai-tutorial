# 地火城

直式單手玩的 3D 小遊戲。一座快熄火的地底城，往下、往左右、往地面上都能蓋。你點燈、決定蓋什麼，也親手煮東西、排戲、請人喝茶、連星星、寄信；居民自己決定要去哪裡、做什麼、跟誰說話。沒有輸，一座城大約 15 分鐘，走得到結局。

## 跟餘燼地城學到的
- 居民照自己的喜好行動，玩家不拖他們、不按時機（老闆給過最高分的是「角色像真的人」）
- 手放在有後果的決定上：先點哪一間、蓋什麼、送給誰、要不要留下從底下上來的人
- 故事在手上發生，不是打完才看
- 每個人一眼認得出來，每個房間不是只換顏色；七個人和所有房間都是新做的

## 每蓋一間，就多一件能做的事
等火的時候要有事做，這是第一版玩過以後最大的回饋。所以房間分成三種手感：馬上拿得到的（摘香菇、砍樹、抓發條老鼠）、要選人的（煮給誰、誰演、誰跟誰喝茶）、會留下來的（星座、衣服顏色、工具、好朋友）。居民也會開口拜託你，左上角會出現頭像。舊存檔讀進來會自動補上新的房間。

## 檔案
| 檔案 | 內容 |
|---|---|
| `data.js` | 所有台詞、房間、人物喜好、組合。改字改這裡 |
| `play-data.js` `play.js` | 你能動手做的事：字和資料、演出 |
| `sim.js` | 規則，沒有畫面，可以在背景跑 |
| `view.js` `main.js` `audio.js` | 畫面、流程與操作、即時合成的聲音 |
| `assets/` | Blender 產生的模型；房間的光影已經烤進貼圖 |
| `tools/chars.py` `tools/rooms.py` | 產生模型的 Blender 程式 |
| `tools/simulate.mjs` | 背景試玩 200 趟，看節奏（加 `0`＝什麼都不幫忙的玩法） |

```bash
python3 -m http.server 8000        # 在 repo 根目錄，開 /games/earthfire-city/
node tools/simulate.mjs            # 調數字以後跑一次
pip install bpy opencv-python-headless
python tools/chars.py assets/chars.glb
python tools/rooms.py assets 1024 72 kitchen   # 不寫房間名稱＝全部重烤（約 30 分鐘）
python tools/pack.py assets        # 最後一定要跑：把模型包成公開連結也拿得到的格式
```
網址加 `?speed=3` 會加快。存檔在瀏覽器裡。three.js 授權見 `vendor/THREE-LICENSE`。
