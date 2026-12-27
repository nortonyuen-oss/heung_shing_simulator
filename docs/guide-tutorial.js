// 新手教學 (docs/tutorial.html): a new city in 上水 played step by step, the way the game's own first
// chapter teaches it (campaign-chapters.js CH01 tutorial), then the bus company's 開業清單. Each text is
// T(香港中文, 台灣中文, English, 日本語), so every language keeps the same sections and blocks. Pictures:
// { type: 'figure', shot } = docs/assets/guide/<lang>/<shot>.webp, taken by scripts/site-guide-shots.js
// with red numbered rings; a 'steps' list right after a picture follows its numbers. Drawn by guides.js.
const SITE_TUTORIAL = (() => {
  const T = (hk, tw, en, ja) => ({ 'zh-HK': hk, 'zh-TW': tw, en, ja });
  const p = (text) => ({ type: 'p', text });
  const h3 = (text) => ({ type: 'h3', text });
  const tip = (text) => ({ type: 'tip', text });
  const steps = (...items) => ({ type: 'steps', items });
  const shot = (name, caption) => ({ type: 'figure', shot: name, caption });

  const book = {
    metaTitle: T('新手教學 | 香城模擬器', '新手教學 | 香城模擬器', 'Beginner Tutorial | Heung Shing Simulator', '初心者チュートリアル | 香城模擬器'),
    metaDescription: T(
      '香城模擬器新手教學：由開新城市、起路、發電、劃分區，到管錢、公共服務同開第一條巴士線，一步一步跟住截圖學識玩。',
      '香城模擬器新手教學：從建立新城市、蓋道路、發電、劃設分區，到管理財政、公共服務和開第一條公車路線，跟著截圖一步一步學會玩。',
      'Heung Shing Simulator beginner tutorial: found a city, lay roads, bring in power, zone land, manage the money, add public services and open your first bus route, step by step with screenshots.',
      '香城模擬器の初心者チュートリアル。都市の作成、道路・電力・区画、お金の管理、公共サービス、最初のバス路線まで、画面写真つきで一歩ずつ解説します。'),
    pageTitle: T('新手教學', '新手教學', 'Beginner Tutorial', '初心者チュートリアル'),
    pageIntro: T(
      '第一次玩？跟住呢頁由零開始起一個小鎮：起路、發電、劃分區、等人搬入嚟，再學管錢、加公共服務，最後開第一條巴士線。每張截圖入面嘅紅圈數字，就係下面步驟嘅次序。全程大約 30 分鐘；截圖用瀏覽器版電腦介面影，下載版一樣。',
      '第一次玩？跟著這頁從零開始建一個小鎮：蓋道路、發電、劃設分區、等居民搬進來，再學管理財政、增加公共服務，最後開第一條公車路線。每張截圖裡的紅圈數字，就是下面步驟的順序。全程大約 30 分鐘；截圖取自瀏覽器版的電腦介面，下載版相同。',
      'New to the game? This page takes you from an empty map to a working town: roads, power, zones and the first residents, then the money, public services and your first bus route. The red numbers in each screenshot match the steps under it. It takes about 30 minutes; the pictures come from the browser version on a computer, and the downloaded game is the same.',
      'はじめての方へ。このページでは何もない土地から小さな町を作ります。道路、電力、区画、最初の住民、そしてお金の管理と公共サービス、最後に最初のバス路線まで。画面写真の赤い番号は、その下の手順の番号です。所要時間は約30分。写真はブラウザー版のパソコン画面で、ダウンロード版も同じです。'),
    introLink: { href: 'guide.html', text: T('學識基本功之後，再睇進階遊玩手冊 →', '學會基本操作後，再看進階遊玩手冊 →', 'Once you know the basics, read the Advanced Manual →', '基本を覚えたら、上級マニュアルへ →') },
    toc: T('目錄', '目錄', 'Contents', '目次'),
    footerLink: { href: 'guide.html', text: T('下一步：進階遊玩手冊', '下一步：進階遊玩手冊', 'Next: the Advanced Manual', '次へ：上級マニュアル') },
    sections: [
      {
        id: 'start',
        title: T('1. 開始之前', '1. 開始之前', '1. Before you start', '1. はじめる前に'),
        blocks: [
          p(T('香城模擬器免費玩。可以喺官網下載 Mac、Windows 或者 Android 版，又或者撳頂部「即刻玩」直接喺瀏覽器玩，唔使安裝。瀏覽器版嘅城市存喺嗰個瀏覽器入面，記得間中下載備份（第 14 節）。',
            '香城模擬器免費遊玩。可以在官網下載 Mac、Windows 或 Android 版，或點頂部的「即刻玩」直接在瀏覽器裡玩，不用安裝。瀏覽器版的城市存在該瀏覽器中，記得不時下載備份（第 14 節）。',
            'Heung Shing Simulator is free. Download it for Mac, Windows or Android from this site, or press the red play button at the top to play in your browser with nothing to install. A browser city is saved in that browser, so download a backup now and then (section 14).',
            '香城模擬器は無料です。このサイトから Mac・Windows・Android 版をダウンロードするか、上部の赤いボタンでブラウザーからすぐ遊べます。ブラウザー版の都市はそのブラウザーに保存されるので、ときどきバックアップをダウンロードしてください（14章）。')),
          shot('title', T('標題畫面', '標題畫面', 'The title screen', 'タイトル画面')),
          steps(
            T('**玩轉18區**：故事模式，由北區開始玩勻十八區；第一章有秘書金毛玲逐步教你。', '**玩轉18區**：故事模式，從北區開始玩遍十八區；第一章有秘書金毛玲一步步教你。', '**The 18 Districts**: the story campaign, from the North District through all eighteen; chapter 1 has your secretary Kam Mo-ling teach you step by step.', '**18区をめぐる**：ストーリーモード。北区から香港18区を順に巡ります。第1章では秘書の金毛玲が一歩ずつ教えてくれます。'),
            T('**新城市**：自由模式，自己揀地圖由零開始。呢頁教學用呢個。', '**新城市**：自由模式，自己選地圖從零開始。本教學使用這個。', '**New City**: free play on a map you choose. This tutorial uses it.', '**新都市**：自由モード。好きな地図でゼロから始めます。このチュートリアルはこちらを使います。'),
            T('**載入存檔**：繼續玩之前存低嘅城市。', '**載入存檔**：繼續玩之前存下的城市。', '**Load Save**: carry on with a city you saved.', '**セーブ読込**：保存した都市の続きを遊びます。'),
            T('**匯入城市存檔**：讀返下載咗嘅 .heungshing 備份檔，例如換電腦或者換瀏覽器之後。', '**匯入城市存檔**：讀取下載過的 .heungshing 備份檔，例如換電腦或換瀏覽器之後。', '**Import City**: open a .heungshing backup you downloaded, for example on a new computer or browser.', '**都市を読み込む**：ダウンロードした .heungshing バックアップを開きます。パソコンやブラウザーを変えたときに。')),
          tip(T('想遊戲親自教？揀「玩轉18區」第一章，任務會一步步亮起要撳嘅掣，內容同呢頁頭幾步差唔多。', '想讓遊戲親自教學？選「玩轉18區」第一章，任務會一步步亮起要點的按鈕，內容和本頁前幾步差不多。', 'Rather be taught in the game? Start chapter 1 of The 18 Districts: it lights up each button to press, much like the first steps here.', 'ゲーム内で教わりたいなら「18区をめぐる」の第1章へ。押すボタンが順に光り、このページの最初の手順とほぼ同じ内容を学べます。')),
        ],
      },
      {
        id: 'new-city',
        title: T('2. 開新城市', '2. 建立新城市', '2. Found a new city', '2. 新しい都市を作る'),
        blocks: [
          p(T('撳「新城市」會打開「開新城市」視窗。新手可以咁揀：', '點「新城市」會開啟「開新城市」視窗。新手可以這樣選：', 'New City opens the New City window. For a first city:', '「新都市」で「新しい都市」ウィンドウが開きます。はじめてならこう選びましょう。')),
          shot('new-city', T('開新城市：揀咗上水、開咗公共交通擴充', '開新城市：選了上水、開啟公共交通擴充', 'New City: Sheung Shui picked, public transport turned on', '新しい都市：上水を選び、公共交通拡張をオン')),
          steps(
            T('**地圖來源**：「香港地區」係真實地形（地政總署 5 米數碼地形）；「隨機生成」由電腦砌一張；「我的地圖」係你用地圖編輯器整嘅。', '**地圖來源**：「香港地區」是真實地形（地政總署 5 米數碼地形）；「隨機生成」由電腦產生；「我的地圖」是你用地圖編輯器做的。', '**Map source**: Hong Kong Districts are real terrain (the Lands Department\'s 5 m terrain model); Generated builds one for you; My Maps are your own, from the Map Editor.', '**地図の種類**：「香港の地区」は実際の地形（地政総署の5m地形データ）、「ランダム生成」は自動生成、「マイマップ」はマップエディターで作った地図です。'),
            T('**揀地區**：每區有難度星級，平地多、水少就易玩。新手揀一星嘅**上水**或者**九龍城**。', '**選地區**：每區有難度星級，平地多、水少就容易。新手選一星的**上水**或**九龍城**。', '**Pick a district**: each has a difficulty in stars; flat land and little water make it easier. Start with one-star **Sheung Shui** or **Kowloon City**.', '**地区を選ぶ**：地区ごとに難易度の星があり、平地が多く水が少ないほど簡単です。最初は星1つの**上水**か**九龍城**がおすすめ。'),
            T('**地區資料**：最高點、平地／山地／水域比例同地區特色：綠色係優勢（例如住宅需求 ▲），橙色係代價（例如交通擠塞 ▲）。', '**地區資料**：最高點、平地／山地／水域比例和地區特色：綠色是優勢（例如住宅需求 ▲），橘色是代價（例如交通擁擠 ▲）。', '**About the district**: highest point, flat, hill and water shares, and its traits: green ones help (more housing demand ▲), amber ones cost you (more traffic ▲).', '**地区の情報**：最高地点、平地・山地・水域の割合と地区の特色。緑は長所（住宅需要 ▲ など）、オレンジは短所（交通渋滞 ▲ など）です。'),
            T('**城市名稱**：之後喺遊戲左上角都改得。', '**城市名稱**：之後在遊戲左上角也能修改。', '**City name**: you can change it later at the top left.', '**都市名**：あとから左上で変更できます。'),
            T('**開局年份**：1850 年至「現在」，日曆由嗰年開始計，預設 1900 年。', '**開局年份**：1850 年至「現在」，日曆從那一年開始，預設 1900 年。', '**Start year**: 1850 to "now"; the calendar starts that year. 1900 by default.', '**開始年**：1850年から「現在」まで。カレンダーはその年から始まります。初期値は1900年。'),
            T('**道路套件**：馬路嘅畫法，只影響外觀。', '**道路套件**：道路的畫法，只影響外觀。', '**Road tile set**: how the roads are drawn; looks only.', '**道路タイルセット**：道路の見た目だけが変わります。'),
            T('**啟用公共交通擴充**：建議開。人口到 3,000 就可以經營自己嘅巴士公司，之後仲有渡輪、電車、輕鐵同地鐵。', '**啟用公共交通擴充**：建議開啟。人口達 3,000 就能經營自己的公車公司，之後還有渡輪、電車、輕鐵和地鐵。', '**Enable Public Transport Expansion**: turn it on. At 3,000 people you can run your own bus company, and later ferries, trams, light rail and the metro.', '**公共交通拡張を有効化**：オンがおすすめ。人口3,000で自分のバス会社を経営でき、のちにフェリー・路面電車・ライトレール・地下鉄も。'),
            T('**造景模式**：城市同運輸公司各有 $10 億，咩都起得，啱純粹砌城市；呢個模式唔計勳章。', '**造景模式**：城市和運輸公司各有 $10 億，所有建築都能蓋，適合純粹打造城市；此模式不計勳章。', '**Sandbox mode**: $1 billion each for the city and the transport company and everything unlocked, for building for its own sake; no medals in this mode.', '**箱庭モード**：都市と運輸会社にそれぞれ10億ドル、すべての建物が解放。作ること自体を楽しむモードで、勲章は獲得できません。'),
            T('**建立城市**：揀好就撳。', '**建立城市**：選好就點。', '**Found City** when you are ready.', '準備ができたら**都市を作る**。')),
          tip(T('「附加功能」入面有地圖編輯器，可以改地形再存入「我的地圖」。', '「附加功能」裡有地圖編輯器，可以修改地形再存入「我的地圖」。', 'Extras has the Map Editor: reshape the land and keep it under My Maps.', '「追加機能」にはマップエディターがあり、地形を変えて「マイマップ」に保存できます。')),
        ],
      },
      {
        id: 'screen',
        title: T('3. 認識畫面', '3. 認識畫面', '3. Around the screen', '3. 画面の見かた'),
        blocks: [
          p(T('新城市係一片空地，資金 $10,000。先認識吓畫面每一部分：', '新城市是一片空地，資金 $10,000。先認識畫面的每個部分：', 'A new city is empty land and $10,000. First, the parts of the screen:', '新しい都市は空き地と資金$10,000から。まずは画面の各部分です。')),
          shot('screen', T('遊戲畫面（電腦版）', '遊戲畫面（電腦版）', 'The game screen on a computer', 'ゲーム画面（パソコン）')),
          steps(
            T('**城市名牌**：撳 ✏ 改中英文名。', '**城市名牌**：點 ✏ 修改中英文名。', '**City name plate**: ✏ renames it, in Chinese and English.', '**都市の名札**：✏ で中国語・英語の名前を変更。'),
            T('**城市建設／運輸公司**：兩個模式切換；運輸公司人口 3,000 先開。', '**城市建設／運輸公司**：兩種模式切換；運輸公司在人口 3,000 時開放。', '**City / Transport**: the two modes; the transport company opens at 3,000 people.', '**都市建設／運輸会社**：2つのモードの切り替え。運輸会社は人口3,000から。'),
            T('**日期、時鐘、天氣**：一個日出到下一個日出，就係遊戲入面一個月。', '**日期、時鐘、天氣**：一次日出到下一次日出，就是遊戲裡的一個月。', '**Date, clock, weather**: one sunrise to the next is a month in the game.', '**日付・時計・天気**：日の出から次の日の出までがゲーム内の1か月です。'),
            T('**速度**：Ⅱ 暫停，1x 至 8x 加速；鍵盤 Space 暫停或繼續。', '**速度**：Ⅱ 暫停，1x 至 8x 加速；鍵盤 Space 暫停或繼續。', '**Speed**: Ⅱ pauses, 1x to 8x run; Space pauses and resumes.', '**速度**：Ⅱ で一時停止、1x〜8x で進行。Space キーでも停止・再開。'),
            T('**☰ 選單**：檔案（存檔、載入）、香城討論區、檢視、設定、聲音、說明。', '**☰ 選單**：檔案（存檔、載入）、香城討論區、檢視、設定、聲音、說明。', '**☰ menu**: File (save, load), Heung Shing Forum, View, Settings, Sound, Help.', '**☰ メニュー**：ファイル（保存・読込）、香城討論区、表示、設定、サウンド、ヘルプ。'),
            T('**城市數字**：資金、每月收入、每月支出、人口、城市評級同洋紫荊勳章。', '**城市數字**：資金、每月收入、每月支出、人口、城市評級和洋紫荊勳章。', '**City figures**: funds, monthly income and expenses, population, city rating and Bauhinia Medals.', '**都市の数字**：資金、月間収入・支出、人口、都市評価、洋紫荊勲章。'),
            T('**建設指引**：所有建造工具按部門分好；右邊嘅字母係快捷鍵（例如 U 電力水務、D 拆除推土）。', '**建設指引**：所有建造工具依部門分類；右邊的字母是快捷鍵（例如 U 電力水務、D 拆除推土）。', '**Construction Guide**: every building tool, by department; the letter on the right is its key (U Utilities, D Demolition).', '**建設ガイド**：建設ツールを部署ごとに整理。右の文字はショートカットキー（U 電力水務、D 解体整地 など）。'),
            T('**縮放**：− ／ ＋，或者滑鼠滾輪。', '**縮放**：− ／ ＋，或滑鼠滾輪。', '**Zoom**: − / + or the mouse wheel.', '**ズーム**：− ／ ＋ かマウスホイール。'),
            T('**城市地圖**：撳一下即刻飛去嗰度；兩個角嘅箭咀轉地圖方向。', '**城市地圖**：點一下立刻移到那裡；兩角的箭頭旋轉地圖方向。', '**City map**: click to jump there; the arrows in its corners turn the view.', '**都市マップ**：クリックでその場所へ移動。角の矢印で地図を回転。'),
            T('**需求條**：R 住宅、C 商業、I 工業，條愈長即係愈多人想要。', '**需求條**：R 住宅、C 商業、I 工業，條越長代表越多人想要。', '**Demand bars**: R residential, C commercial, I industrial; a longer bar means more wanted.', '**需要バー**：R 住宅、C 商業、I 工業。バーが長いほど需要があります。'),
            T('**香城討論區**：城市新聞走馬燈，撳開睇全部。', '**香城討論區**：城市新聞跑馬燈，點開看全部。', '**Heung Shing Forum**: the city\'s news ticker; click for the full board.', '**香城討論区**：都市ニュースのテロップ。クリックで全件表示。'),
            T('**城市指數**：居住、經濟、環境、交通同總評。', '**城市指數**：居住、經濟、環境、交通和總評。', '**City indices**: livability, economy, environment, transport and overall.', '**都市指数**：居住・経済・環境・交通・総合。'),
            T('**更多訊息**：打開下面嘅抽屜：地區特色、稅率、部門撥款、貸款同預算視窗。', '**更多訊息**：開啟下方抽屜：地區特色、稅率、部門撥款、貸款和預算視窗。', '**More**: opens the drawer below: district traits, tax rate, department funding, loans and the budget window.', '**更多訊息（MORE）**：下の引き出しを開きます。地区の特色、税率、部門予算、ローン、予算ウィンドウ。')),
          h3(T('移動地圖', '移動地圖', 'Moving around', '地図の操作')),
          {
            type: 'table',
            head: [T('操作', '操作', 'To', '操作'), T('做法', '方法', 'Do this', '方法')],
            rows: [
              [T('移動地圖', '移動地圖', 'Move the map', '地図を動かす'), T('按住滑鼠右鍵拖，或者用方向鍵', '按住滑鼠右鍵拖曳，或用方向鍵', 'Drag with the right mouse button, or use the arrow keys', '右ボタンでドラッグ、または矢印キー')],
              [T('放大縮細', '放大縮小', 'Zoom', 'ズーム'), T('滑鼠滾輪，或者右上角 − ／ ＋', '滑鼠滾輪，或右上角 − ／ ＋', 'Mouse wheel, or − / + at the top right', 'マウスホイール、または右上の − ／ ＋')],
              [T('轉方向', '旋轉方向', 'Turn the view', '向きを変える'), T('城市地圖兩個角嘅 ⟲ ⟳', '城市地圖兩角的 ⟲ ⟳', '⟲ ⟳ on the city map\'s corners', '都市マップの角の ⟲ ⟳')],
              [T('暫停／繼續', '暫停／繼續', 'Pause / resume', '一時停止・再開'), T('Space', 'Space', 'Space', 'Space')],
              [T('放低手上工具', '放下目前工具', 'Put the tool down', 'ツールを解除'), T('Esc', 'Esc', 'Esc', 'Esc')],
            ],
          },
        ],
      },
      {
        id: 'road',
        title: T('4. 第一步：起路', '4. 第一步：蓋道路', '4. Step 1: a road', '4. ステップ1：道路'),
        blocks: [
          p(T('冇路就冇人搬嚟。打開左邊「路政署」，揀「道路」，喺地圖上撳住滑鼠左鍵拖一條路，放手先起；拖嘅時候會見到虛線預覽。', '沒有路就沒有人搬來。開啟左邊「路政署」，選「道路」，在地圖上按住滑鼠左鍵拖一條路，放開才會興建；拖曳時會看到虛線預覽。', 'No road, no residents. Open Highways Department on the left, pick Road and drag a road across the map with the left button; it is built when you let go, and a dashed outline shows it as you drag.', '道路がなければ誰も住みません。左の「道路局」で「道路」を選び、地図上で左ボタンを押したままドラッグ。離すと建設されます。ドラッグ中は点線で予告が表示されます。')),
          shot('road', T('拖一條路', '拖曳一條道路', 'Dragging out a road', '道路をドラッグ')),
          steps(
            T('**路政署**。', '**路政署**。', '**Highways Department**.', '**道路局**。'),
            T('**道路**：每格 $10。上面四個掣揀路款：地面、雙線來回、天橋、懸索橋（進階手冊有講）。', '**道路**：每格 $10。上方四個按鈕選路型：地面、雙線來回、天橋、懸索橋（進階手冊有說明）。', '**Road**: $10 a tile. The four buttons above choose Ground, Dual road, Flyover or Suspension (see the Advanced Manual).', '**道路**：1マス$10。上の4つのボタンで地上・往復4車線・高架橋・吊り橋を選べます（上級マニュアル参照）。')),
          p(T('再拖一條打直嘅路同佢相交，十字路口會自動有交通燈同斑馬線。', '再拖一條垂直的路與它相交，十字路口會自動出現紅綠燈和斑馬線。', 'Drag a second road across it: the crossroads gets its own traffic lights and zebra crossings.', 'もう1本、交差する道路を引きましょう。交差点には信号機と横断歩道が自動で付きます。')),
          tip(T('分區要喺道路 5 格之內先會起樓；道路亦會幫手傳電，下一步就用到。', '分區要在道路 5 格內才會蓋樓；道路也能傳電，下一步就會用到。', 'Zoned land only builds up within 5 tiles of a road, and roads carry power too, which the next step uses.', '区画は道路から5マス以内でしか建物が建ちません。また道路は電気も通します（次のステップで使います）。')),
        ],
      },
      {
        id: 'power',
        title: T('5. 第二步：起發電廠', '5. 第二步：蓋發電廠', '5. Step 2: a power plant', '5. ステップ2：発電所'),
        blocks: [
          p(T('冇電唔會有人搬入嚟。打開「電力水務」，揀一間電廠，喺空地撳一下放落去。', '沒有電就不會有人搬進來。開啟「電力水務」，選一座電廠，在空地點一下放下。', 'Nobody moves in without power. Open Utilities, choose a plant and click on open land to place it.', '電気がなければ人は住みません。「電力水務」で発電所を選び、空き地をクリックして置きます。')),
          shot('plant', T('揀燃煤電廠，地圖上會見到佔地', '選燃煤電廠，地圖上會顯示占地', 'Coal Plant picked: its lot shows on the map', '石炭発電所を選ぶと敷地が表示されます')),
          steps(
            T('**電力水務**。', '**電力水務**。', '**Utilities**.', '**電力水務**。'),
            T('**燃煤電廠**：$3,000，600 MW，每月 $420，用 35 年，污染高。新城市首選，平又夠電。', '**燃煤電廠**：$3,000，600 MW，每月 $420，可用 35 年，污染高。新城市首選，便宜又夠電。', '**Coal Plant**: $3,000, 600 MW, $420 a month, lasts 35 years, polluting. The cheap first choice for a new city.', '**石炭発電所**：$3,000、600MW、月$420、寿命35年、汚染大。安くて電力十分、新しい都市の第一候補。'),
            T('**太陽能電廠**：$6,000，180 MW，每月 $140，用 25 年，污染低，但電少好多。', '**太陽能電廠**：$6,000，180 MW，每月 $140，可用 25 年，污染低，但電力少很多。', '**Solar Plant**: $6,000, 180 MW, $140 a month, 25 years, clean but far less power.', '**太陽光発電所**：$6,000、180MW、月$140、寿命25年。汚染は少ないが電力もずっと少なめ。')),
          p(T('仲有核能電廠：$28,000，2,400 MW，每月 $900，排放極低，城市大咗先用。', '另有核能電廠：$28,000，2,400 MW，每月 $900，排放極低，城市變大後再用。', 'There is also the Nuclear Plant: $28,000, 2,400 MW, $900 a month, almost no emissions, for when the city is big.', 'ほかに原子力発電所もあります：$28,000、2,400MW、月$900、排出はごくわずか。都市が大きくなってから。')),
          tip(T('燃煤電廠會污染附近，放遠住宅少少，貼近工業區最好。', '燃煤電廠會污染附近，離住宅遠一點，靠近工業區最好。', 'A coal plant pollutes its neighbours: keep it away from homes, next to industry.', '石炭発電所は周囲を汚染します。住宅から離し、工業区のそばに。')),
        ],
      },
      {
        id: 'power-line',
        title: T('6. 第三步：拉電線', '6. 第三步：拉電線', '6. Step 3: a power line', '6. ステップ3：送電線'),
        blocks: [
          p(T('電由電廠沿電線、道路同建築傳出去。電廠冇貼住道路，就用「電線」由電廠拉去最近嘅路。', '電從電廠沿電線、道路和建築傳出去。電廠沒有貼著道路的話，就用「電線」從電廠拉到最近的路。', 'Power runs from the plant along power lines, roads and buildings. If the plant does not touch a road, run a Power Line from it to the nearest road.', '電気は発電所から送電線・道路・建物を伝わります。発電所が道路に接していなければ、「送電線」で一番近い道路までつなぎます。')),
          shot('power-line', T('由電廠拉一段短電線去道路', '從電廠拉一段短電線到道路', 'A short line from the plant to the road', '発電所から道路への短い送電線')),
          steps(T('**電線**：每格 $5，拖一條駁去道路。', '**電線**：每格 $5，拖曳一條接到道路。', '**Power Line**: $5 a tile; drag one to the road.', '**送電線**：1マス$5。道路までドラッグ。')),
          tip(T('因為道路同建築都傳電，通常一段短電線就夠；空嘅分區地只要貼住有電嘅格就有電。', '因為道路和建築都能傳電，通常一段短電線就夠；空的分區地只要緊鄰有電的格子就有電。', 'Roads and buildings carry power, so a short line is usually enough; empty zoned land is powered when it touches a powered tile.', '道路と建物も電気を通すので、短い送電線で足ります。空いている区画も、電気の来ているマスに接していれば通電します。')),
        ],
      },
      {
        id: 'zone-res',
        title: T('7. 第四步：劃住宅區', '7. 第四步：劃設住宅區', '7. Step 4: homes', '7. ステップ4：住宅区'),
        blocks: [
          p(T('打開「城規會」，撳「住宅區」：工具揀好，旁邊仲會彈出密度選單（再撳一次收返）：', '開啟「城規會」，點「住宅區」：工具選好，旁邊還會彈出密度選單（再點一次收起）：', 'Open Planning Board and click Residential: the tool is yours, and its density menu opens beside it (click again to close it).', '「都市計画委員会」を開き「住宅区」をクリック。ツールが選ばれ、横に密度メニューが開きます（もう一度クリックで閉じます）。')),
          shot('density', T('住宅區嘅密度同屋宇類型', '住宅區的密度與屋宇類型', 'Residential density and housing type', '住宅区の密度と住宅の種類')),
          steps(
            T('**住宅區（R）**：丙類（低密度）每格 $50（上水地價平，實際 $43）。', '**住宅區（R）**：丙類（低密度）每格 $50（上水地價便宜，實際 $43）。', '**Residential (R)**: $50 a tile at Group C, low density ($43 here: land is cheap in Sheung Shui).', '**住宅区（R）**：丙類（低密度）で1マス$50（上水は地価が安く実際は$43）。'),
            T('**密度同屋宇類型**：丙類、乙類、甲類（低、中、高密度），同私人住宅、公屋區、居屋區（公屋、居屋一律甲類）；喺度揀都會揀埋住宅區工具。新手揀**丙類、私人住宅**，最快起樓。', '**密度與屋宇類型**：丙類、乙類、甲類（低、中、高密度），以及私人住宅、公屋區、居屋區（公屋、居屋一律甲類）；在這裡選也會同時選好住宅區工具。新手選**丙類、私人住宅**，蓋得最快。', '**Density and housing type**: Group C, B or A (low, medium or high density); Private Housing, Public Housing or HOS Housing (public and HOS are always Group A). Picking here takes the Residential tool up too. Start with **Group C, private housing**: it builds fastest.', '**密度と住宅の種類**：丙類・乙類・甲類（低・中・高密度）と、民間住宅・公営住宅区・居屋区（公営住宅と居屋は常に甲類）。ここで選んでも住宅区ツールが選ばれます。最初は**丙類・民間住宅**がいちばん早く建ちます。')),
          p(T('揀好之後，喺道路旁邊撳住拖一個長方形，綠色框就係會劃嘅範圍：', '選好後，在道路旁按住拖出一個長方形，綠框就是會劃設的範圍：', 'Then drag a rectangle beside the road; the green box is the land you are zoning:', '選んだら道路沿いに長方形をドラッグします。緑の枠が区画になる範囲です。')),
          shot('zone-res', T('沿道路劃住宅區', '沿道路劃設住宅區', 'Zoning homes along the road', '道路沿いに住宅区を指定')),
          steps(T('**住宅區**：揀咗嘅工具會亮起。', '**住宅區**：選中的工具會亮起。', '**Residential**: the tool in use is highlighted.', '**住宅区**：選んだツールが強調されます。')),
          tip(T('丙類（低密度）住宅一劃落去就永遠係丙類（村屋、別墅），之後唔可以改劃高樓。想將來起高樓嘅地，就留返畀乙類、甲類。', '丙類（低密度）住宅一經劃設就永遠是丙類（村屋、別墅），之後不能改劃高樓。想將來蓋高樓的地，就留給乙類、甲類。', 'Land zoned for Group C (low-density) homes stays Group C for good (village houses, villas); it can never be rezoned for towers. Keep land you want built high for Group B or A.', '丙類（低密度）住宅に指定した土地はずっと丙類（村屋・別荘）のままで、あとから高層には変えられません。高層にしたい土地は乙類・甲類用に残しましょう。')),
        ],
      },
      {
        id: 'zone-ci',
        title: T('8. 第五步：商業區同工業區', '8. 第五步：商業區和工業區', '8. Step 5: shops and industry', '8. ステップ5：商業区と工業区'),
        blocks: [
          p(T('市民要返工、要買嘢：再劃「商業區」(C) 同「工業區」(I)。有舖頭同工廠，政府先有稅收。', '居民要上班、要購物：再劃設「商業區」(C) 和「工業區」(I)。有商店和工廠，政府才有稅收。', 'People need work and shops: zone Commercial (C) and Industrial (I) as well. Shops and factories are where the taxes come from.', '住民には仕事と買い物が必要です。「商業区」(C)と「工業区」(I)も指定しましょう。お店と工場が税収を生みます。')),
          shot('zone-ci', T('商業區喺住宅對面，工業區貼住電廠', '商業區在住宅對面，工業區靠近電廠', 'Shops across from the homes, industry by the plant', '商業区は住宅の向かい、工業区は発電所のそば')),
          steps(
            T('**商業區（C）**：每格 $60，放喺住宅附近。', '**商業區（C）**：每格 $60，放在住宅附近。', '**Commercial (C)**: $60 a tile, near the homes.', '**商業区（C）**：1マス$60。住宅の近くに。'),
            T('**工業區（I）**：每格 $50，有污染，放喺電廠旁邊、離住宅遠少少。', '**工業區（I）**：每格 $50，有污染，放在電廠旁邊、離住宅遠一點。', '**Industrial (I)**: $50 a tile; it pollutes, so put it by the plant, away from homes.', '**工業区（I）**：1マス$50。汚染があるので発電所のそば、住宅から離して。')),
          tip(T('劃錯咗？用「取消分區」免費清走。在建築唔會被拆。', '劃錯了？用「取消分區」免費清除，現有建築不會被拆。', 'Zoned the wrong land? De-zone clears it for free and leaves buildings standing.', '間違えたら「区画解除」で無料で取り消せます。建っている建物は残ります。')),
        ],
      },
      {
        id: 'grow',
        title: T('9. 第六步：開始計時，等人搬入嚟', '9. 第六步：開始計時，等居民搬進來', '9. Step 6: start the clock', '9. ステップ6：時間を進める'),
        blocks: [
          p(T('準備好就撳 1x（或者按 Space）開始。每過一個月，空嘅分區按需求慢慢起樓，人口同收入跟住升。', '準備好就點 1x（或按 Space）開始。每過一個月，空的分區依需求慢慢蓋樓，人口和收入隨之上升。', 'When you are ready, press 1x (or Space). Month by month, the zones build up as demand allows, and population and income rise.', '準備ができたら 1x（または Space）で開始。月ごとに需要に応じて建物が建ち、人口と収入が増えていきます。')),
          shot('grow', T('十個月後：第一批村屋同唐樓', '十個月後：第一批村屋和唐樓', 'Ten months on: the first village houses and tenements', '10か月後：最初の村屋と唐楼')),
          steps(
            T('**速度**：等得心急可以開到 8x；做大工程之前先暫停。', '**速度**：等不及可以開到 8x；做大工程前先暫停。', '**Speed**: up to 8x if you are impatient; pause before big building work.', '**速度**：待ちきれなければ8xまで。大きな工事の前は一時停止を。'),
            T('**需求條**：邊條長就加劃嗰種分區；條變短甚至變負，就唔好再劃。', '**需求條**：哪條長就多劃設那種分區；變短甚至變負就別再劃。', '**Demand bars**: zone more of whichever bar is long; stop when a bar shrinks or turns negative.', '**需要バー**：長いバーの区画を増やし、短くなったりマイナスになったら止めます。'),
            T('**資金同人口**：每月收入要大過每月支出。', '**資金與人口**：每月收入要大於每月支出。', '**Funds and population**: monthly income must beat monthly expenses.', '**資金と人口**：月間収入が月間支出を上回るように。')),
          tip(T('一塊地唔起樓？通常係 5 格內冇路、冇電，或者需求唔夠。用第 12 節嘅「地籍查詢」撳落去睇原因。', '某塊地不蓋樓？通常是 5 格內沒路、沒電或需求不足。用第 12 節的「地籍查詢」點下去看原因。', 'A lot that will not build? Usually no road within 5 tiles, no power, or not enough demand. Tile Query (section 12) tells you which.', '建物が建たない土地は、5マス以内に道路がない、電気がない、需要不足のどれかです。12章の「地籍照会」で原因がわかります。')),
        ],
      },
      {
        id: 'services',
        title: T('10. 第七步：消防、警察同資訊地圖', '10. 第七步：消防、警察和資訊地圖', '10. Step 7: fire, police and the info maps', '10. ステップ7：消防・警察と情報マップ'),
        blocks: [
          p(T('人多咗就要公共服務。打開「公共設施」→「公共安全及醫療」，揀「消防局」放喺住宅附近。', '人多了就需要公共服務。開啟「公共設施」→「公共安全及醫療」，選「消防局」放在住宅附近。', 'A growing town needs services. Open Public Services, then Safety & Health, and put a Fire Station near the homes.', '人が増えたら公共サービスを。「公共施設」→「安全・医療」で「消防署」を住宅の近くに置きます。')),
          shot('fire-station', T('放消防局', '放置消防局', 'Placing a fire station', '消防署を置く')),
          steps(
            T('**公共設施**。', '**公共設施**。', '**Public Services**.', '**公共施設**。'),
            T('**公共安全及醫療**：消防局、警察局、醫院同社區中心。', '**公共安全及醫療**：消防局、警察局、醫院和社區中心。', '**Safety & Health**: fire station, police station, hospital and community centre.', '**安全・医療**：消防署・警察署・病院・コミュニティセンター。'),
            T('**消防局**：$1,000，每月 $500。', '**消防局**：$1,000，每月 $500。', '**Fire Station**: $1,000, then $500 a month.', '**消防署**：$1,000、月$500。')),
          p(T('警察局 $800（每月 $400），醫院 $7,200（每月 $700）。服務只照顧附近；想睇覆蓋到邊度，用「市政局」→「資訊地圖」：', '警察局 $800（每月 $400），醫院 $7,200（每月 $700）。服務只照顧附近；想看覆蓋範圍，用「市政局」→「資訊地圖」：', 'A Police Station is $800 ($400 a month), a Hospital $7,200 ($700 a month). Each serves only its neighbourhood; to see where, open City Bureau, then Info Maps:', '警察署は$800（月$400）、病院は$7,200（月$700）。サービスは周辺だけに届きます。範囲は「市政局」→「情報マップ」で確認できます。')),
          shot('info-map', T('資訊地圖：火災風險', '資訊地圖：火災風險', 'Info Maps: fire risk', '情報マップ：火災リスク')),
          steps(
            T('**市政局**：資訊地圖、統計圖表同分區路牌。', '**市政局**：資訊地圖、統計圖表和分區路牌。', '**City Bureau**: info maps, charts and district signs.', '**市政局**：情報マップ・統計チャート・地区標識。'),
            T('**揀圖層**：火災風險、罪案、人口、地價、教育、醫療、電力、交通等。', '**選圖層**：火災風險、犯罪、人口、地價、教育、醫療、電力、交通等。', '**Pick a layer**: fire risk, crime, population, land value, education, health, power, traffic and more.', '**レイヤーを選ぶ**：火災リスク・犯罪・人口・地価・教育・医療・電力・交通など。'),
            T('**資訊地圖視窗**：顏色愈深愈要處理，可以縮放同拖動。', '**資訊地圖視窗**：顏色越深越需要處理，可以縮放和拖動。', '**Info map window**: the deeper the colour, the more it needs fixing; zoom and drag it.', '**情報マップのウィンドウ**：色が濃いほど対策が必要。拡大・ドラッグできます。')),
          tip(T('消防局每月 $500，千幾人嘅小鎮收入未必夠。睇住每月收支，唔夠就等多啲人先起，或者加少少稅（下一步）。', '消防局每月 $500，一千多人的小鎮收入未必足夠。留意每月收支，不夠就等人多一點再蓋，或稍微加稅（下一步）。', 'A fire station costs $500 a month, more than a town of a thousand may earn. Watch the monthly books: wait for more people, or raise taxes a little (next step).', '消防署は月$500。人口千人ほどの町には重い出費です。月の収支を見て、人口が増えるまで待つか、少し増税を（次のステップ）。')),
        ],
      },
      {
        id: 'money',
        title: T('11. 第八步：管錢', '11. 第八步：管理財政', '11. Step 8: the money', '11. ステップ8：お金の管理'),
        blocks: [
          p(T('撳右下角「更多訊息」打開抽屜，錢嘅設定全部喺度：', '點右下角「更多訊息」開啟抽屜，財政設定都在這裡：', 'More, at the bottom right, opens the drawer with every money setting:', '右下の「更多訊息（MORE）」で引き出しを開くと、お金の設定がそろっています。')),
          shot('money', T('更多訊息抽屜（小地圖已收起）', '更多訊息抽屜（小地圖已收起）', 'The More drawer (city map folded away)', '「更多訊息」の引き出し（都市マップは折りたたみ）')),
          steps(
            T('**更多訊息**：再撳一次收返。', '**更多訊息**：再點一次收起。', '**More**: press again to close.', '**更多訊息（MORE）**：もう一度押すと閉じます。'),
            T('**稅率**：4% 至 20%，預設 9%。稅高收多啲，但住宅需求同快樂指數會跌。', '**稅率**：4% 至 20%，預設 9%。稅高收入多，但住宅需求和快樂指數會下降。', '**Tax Rate**: 4% to 20%, 9% to begin with. Higher taxes bring in more but cut housing demand and happiness.', '**税率**：4%〜20%、初期値9%。上げると収入は増えますが、住宅需要と幸福度が下がります。'),
            T('**部門撥款**：道路、警察、消防、公園，50% 至 150%。慳錢服務會變差。', '**部門撥款**：道路、警察、消防、公園，50% 至 150%。省錢服務會變差。', '**Department funding**: roads, police, fire and parks, 50% to 150%. Saving here weakens the service.', '**部門予算**：道路・警察・消防・公園を50%〜150%で。削るとサービスが低下します。'),
            T('**貸款**：+$5k／+$10k／+$25k，每月自動還；負債多咗信用評級會跌。', '**貸款**：+$5k／+$10k／+$25k，每月自動償還；負債多了信用評級會下降。', '**Loans**: +$5k, +$10k or +$25k, repaid monthly by themselves; more debt lowers your credit rating.', '**ローン**：+$5k／+$10k／+$25k。毎月自動で返済され、借金が増えると信用格付けが下がります。'),
            T('**預算視窗**：睇詳細收支。', '**預算視窗**：查看詳細收支。', '**Budget Window**: the full accounts.', '**予算ウィンドウ**：詳しい収支を表示。')),
          tip(T('小地圖遮住咗稅率？撳小地圖右上角嘅「−」收埋佢。', '小地圖擋住了稅率？點小地圖右上角的「−」收起。', 'If the city map covers the tax rate, fold it away with the − at its top right.', '都市マップが税率に重なるときは、マップ右上の「−」で折りたたみます。')),
          shot('budget-window', T('預算總覽', '預算總覽', 'Budget Overview', '予算概要')),
          p(T('「預算總覽」分收入、支出同預估：住宅、商業、工業稅收同旅遊收入；道路、消防、電力等開支；仲有預估 12 個月後嘅庫存。預估係負數，就要開源節流。', '「預算總覽」分為收入、支出和預估：住宅、商業、工業稅收和旅遊收入；道路、消防、電力等支出；還有預估 12 個月後的庫存。預估為負數，就要開源節流。', 'The Budget Overview lists income (residential, commercial and industrial taxes, tourism), spending (roads, fire, power and the rest) and a forecast of the funds 12 months from now. If the forecast is negative, earn more or spend less.', '「予算概要」には収入（住宅・商業・工業の税収、観光収入）、支出（道路・消防・電力など）、12か月後の資金見込みが並びます。見込みがマイナスなら、収入を増やすか支出を減らしましょう。')),
        ],
      },
      {
        id: 'more-services',
        title: T('12. 第九步：學校、公園，同地籍查詢', '12. 第九步：學校、公園和地籍查詢', '12. Step 9: schools, parks and Tile Query', '12. ステップ9：学校・公園と地籍照会'),
        blocks: [
          p(T('城市再大啲，市民會要學校、醫院同公園。教育喺「公共設施」→「教育設施」；公園、樹木同文化設施喺「康文署」。', '城市再大一些，居民會需要學校、醫院和公園。教育在「公共設施」→「教育設施」；公園、樹木和文化設施在「康文署」。', 'As the town grows, people want schools, hospitals and parks. Schools are under Public Services, then Education; parks, trees and culture under Leisure Services.', '都市が大きくなると、学校・病院・公園が必要になります。教育は「公共施設」→「教育施設」、公園・木・文化施設は「康文署」です。')),
          shot('services', T('教育設施同康文署', '教育設施和康文署', 'Education and Leisure Services', '教育施設と康文署')),
          steps(
            T('**教育設施**：小學 $1,200、中學 $1,800、社區學院 $3,200、大學 $8,000。教育程度高，商業同科學園先發展得好。', '**教育設施**：小學 $1,200、中學 $1,800、社區學院 $3,200、大學 $8,000。教育程度高，商業和科學園才發展得好。', '**Education**: primary school $1,200, secondary $1,800, community college $3,200, university $8,000. Business and the science park need an educated city.', '**教育施設**：小学$1,200、中学$1,800、コミュニティカレッジ$3,200、大学$8,000。教育水準が高いほど商業とサイエンスパークが伸びます。'),
            T('**康文署**：公園、樹木、運動場、文化同宗教建築。綠化提高地價同快樂指數。', '**康文署**：公園、樹木、運動場、文化與宗教建築。綠化能提高地價和快樂指數。', '**Leisure Services**: parks, trees, sports grounds, culture and places of worship. Greenery raises land value and happiness.', '**康文署**：公園・木・運動場・文化施設・宗教建築。緑は地価と幸福度を上げます。')),
          p(T('想知某座樓點解唔升級？左邊揀「地籍查詢」（快捷鍵 I），撳一座建築：', '想知道某棟樓為何不升級？左邊選「地籍查詢」（快捷鍵 I），點一棟建築：', 'Wondering why a building will not grow? Choose Tile Query on the left (key I) and click it:', '建物が育たない理由は、左の「地籍照会」（キー I）で建物をクリックすればわかります。')),
          shot('inspect', T('地格檢查器', '地格檢查器', 'The Tile Inspector', 'タイル調査')),
          steps(
            T('**地籍查詢**。', '**地籍查詢**。', '**Tile Query**.', '**地籍照会**。'),
            T('**地格檢查器**：地價、幸福感、健康、道路連接、電力、需求，同邊啲服務冇覆蓋（例如「無消防覆蓋」）；仲可以幫建築改名。', '**地格檢查器**：地價、幸福感、健康、道路連接、電力、需求，以及哪些服務沒覆蓋（例如「無消防覆蓋」）；還能替建築命名。', '**Tile Inspector**: land value, happiness, health, road access, power, demand and which services are missing (such as no fire cover); you can name the building here too.', '**タイル調査**：地価・幸福度・健康・道路接続・電力・需要、足りないサービス（「消防の範囲外」など）を表示。建物に名前も付けられます。')),
        ],
      },
      {
        id: 'bus',
        title: T('13. 第十步：開第一條巴士線', '13. 第十步：開第一條公車路線', '13. Step 10: your first bus route', '13. ステップ10：最初のバス路線'),
        blocks: [
          p(T('人口到 3,000，運輸公司就開張。公司有自己嘅錢（開業 $6,000），同政府庫房分開。左上角切換去「運輸公司」：', '人口達 3,000，運輸公司就開張。公司有自己的資金（開業 $6,000），與政府庫房分開。左上角切換到「運輸公司」：', 'At 3,000 people the transport company opens. It has its own money ($6,000 to start), apart from the city treasury. Switch to Transport at the top left:', '人口3,000で運輸会社が開業します。会社の資金（開業時$6,000）は市の財政とは別です。左上で「運輸会社」に切り替えます。')),
          shot('transport', T('運輸公司模式', '運輸公司模式', 'Transport mode', '運輸会社モード')),
          steps(
            T('**運輸公司**：切換模式；地圖同時間一樣。', '**運輸公司**：切換模式；地圖和時間相同。', '**Transport**: the other mode, on the same map and clock.', '**運輸会社**：モード切り替え。地図と時間は共通です。'),
            T('**巴士**：巴士站、車廠同路線工具。', '**公車**：公車站、車廠和路線工具。', '**Bus**: the stop, depot and route tools.', '**バス**：停留所・車庫・路線のツール。'),
            T('**開業清單**：跟住做四步：起兩個巴士站、喺路邊起巴士車廠、開一條巴士線、派巴士出車。', '**開業清單**：照著做四步：起兩個公車站、在路邊蓋公車車庫、開一條公車線、派公車出車。', '**Getting started**: four steps: two bus stops, a depot by a road, a route, and a bus on it.', '**はじめの一歩**：バス停2つ、道路沿いの車庫、路線、そしてバスを走らせる、の4ステップ。'),
            T('**公司數字**：公司現金、每月收入、支出、乘客同可靠度。', '**公司數字**：公司現金、每月收入、支出、乘客和可靠度。', '**Company figures**: cash, monthly income and spending, riders and reliability.', '**会社の数字**：現金・月間収入・支出・乗客数・信頼度。')),
          h3(T('巴士站', '公車站', 'Bus stops', 'バス停')),
          shot('bus-stop', T('喺直路放巴士站', '在直路放置公車站', 'A stop on a straight road', '直線道路にバス停を置く')),
          steps(
            T('**巴士站**：$20，撳直路就放喺近你嗰邊，再撳一次轉去對面。', '**公車站**：$20，點直路就放在靠近你的一側，再點一次換到對面。', '**Bus Stop**: $20. Click a straight road to put it on the near side; click again for the far side.', '**バス停**：$20。直線道路をクリックすると手前側に、もう一度で反対側に。'),
            T('預覽會顯示步行範圍同估計人流。', '預覽會顯示步行範圍和預估人流。', 'The preview shows how far people will walk to it and how many may use it.', 'プレビューに徒歩圏と見込み利用者数が出ます。')),
          h3(T('巴士車廠', '公車車廠', 'The depot', 'バス車庫')),
          shot('bus-depot', T('車廠門口向住馬路', '車廠門口朝向道路', 'A depot with its door on the road', '入口が道路に面した車庫')),
          steps(
            T('**巴士車廠**：$4,000，佔 3×3 格，你撳嘅格係車廠最頂嗰角。', '**公車車廠**：$4,000，占 3×3 格，你點的格子是車廠最上方的角。', '**Bus Depot**: $4,000, 3×3 tiles; the tile you click is its top corner.', '**バス車庫**：$4,000、3×3マス。クリックしたマスが車庫のいちばん上の角になります。'),
            T('**門口要向住馬路**：方向唔啱就再撳車廠轉 90°，直到門口貼住道路。', '**門口要朝向道路**：方向不對就再點車廠旋轉 90°，直到門口貼著道路。', '**Its door must face a road**: click the depot again to turn it 90° until the door meets the road.', '**入口を道路に向ける**：向きが違えば車庫をもう一度クリックして90°回転。入口が道路に接するまで。')),
          h3(T('開路線', '開路線', 'The route', '路線')),
          p(T('撳「開新巴士線」，喺地圖順序撳巴士站，右邊會出「新增巴士線」視窗，可以改線名、顏色同車費（$15–$60）。', '點「開新巴士線」，在地圖上依序點公車站，右邊會出現新增路線的視窗，可以修改路線名稱、顏色和車資（$15–$60）。', 'Press New Bus Route and click the stops in order. A new-route window opens on the right, where you can set the name, colour and fare ($15–$60).', '「新しいバス路線」を押し、地図でバス停を順にクリック。右に路線ウィンドウが開き、名前・色・運賃（$15〜$60）を設定できます。')),
          shot('bus-route', T('順序撳兩個站，再儲存', '依序點兩個站，再儲存', 'Two stops in order, then save', '2つのバス停を順に選んで保存')),
          steps(
            T('第一個站。', '第一個站。', 'The first stop.', '1つ目のバス停。'),
            T('第二個站（再撳一次已揀嘅站就移除）。', '第二個站（再點一次已選的站就移除）。', 'The second stop (click a chosen stop again to drop it).', '2つ目のバス停（選んだ停留所をもう一度クリックすると外れます）。'),
            T('**儲存路線**。', '**儲存路線**。', '**Save route**.', '**路線を保存**。')),
          h3(T('買巴士', '買公車', 'Buying a bus', 'バスを買う')),
          p(T('路線卡撳「＋加車…」打開買巴士清單：二十三款巴士載客、速度、價錢同營運成本都唔同，撳大圖轉方向睇。', '在路線卡點「＋加車…」開啟購車清單：二十三款公車的載客量、速度、價格和營運成本都不同，點大圖可旋轉觀看。', 'Press + Bus… on the route\'s card for the buying list: twenty-three designs, each with its own capacity, speed, price and running cost. Click the big picture to turn the bus round.', '路線カードの「＋増車…」で購入リストが開きます。全23車種で定員・速度・価格・運行費が異なり、大きな画像をクリックすると向きが変わります。')),
          shot('bus-buy', T('買巴士清單', '購車清單', 'The bus list', 'バスの購入リスト')),
          steps(
            T('**巴士款式**：九巴 Enviro500、城巴三叉戟等二十三款，$120 至 $320。', '**公車款式**：九巴 Enviro500、城巴三叉戟等二十三款，$120 至 $320。', '**Designs**: twenty-three, the KMB Enviro500 and the Citybus Dennis Trident among them, $120 to $320.', '**車種**：九巴 エンバイロ500、城巴「デニス・トライデント」など23車種、$120〜$320。'),
            T('**購買並派往**：買咗即刻出車。', '**購買並派往**：買了立即出車。', '**Buy for** the route: it goes straight into service.', '**購入して「…」へ**：買うとすぐ運行します。')),
          tip(T('巴士站放喺人多嘅住宅同商業區之間。路線愈多人搭，附近塞車愈少，地價同快樂指數都會升。', '公車站放在人多的住宅和商業區之間。路線搭的人越多，附近塞車越少，地價和快樂指數都會上升。', 'Link busy housing and shopping areas. The more people ride, the less traffic nearby, and land value and happiness go up.', 'バス停は人の多い住宅地と商業地を結ぶように。利用者が多いほど周辺の渋滞が減り、地価と幸福度が上がります。')),
        ],
      },
      {
        id: 'save',
        title: T('14. 存檔同備份', '14. 存檔與備份', '14. Saving and backups', '14. 保存とバックアップ'),
        blocks: [
          p(T('遊戲每個月會自動存檔。想自己存：右上角「☰」→「檔案」：', '遊戲每個月會自動存檔。想手動存檔：右上角「☰」→「檔案」：', 'The game saves itself every month. To save yourself: ☰ at the top right, then File:', 'ゲームは毎月自動で保存します。手動で保存するには右上の「☰」→「ファイル」。')),
          shot('save', T('檔案選單', '檔案選單', 'The File menu', 'ファイルメニュー')),
          steps(
            T('**☰ 選單**。', '**☰ 選單**。', '**☰ menu**.', '**☰ メニュー**。'),
            T('**檔案**：儲存（Ctrl+S）、另存新檔、下載城市存檔、匯入城市存檔、載入遊戲（Ctrl+O），仲有玩轉18區、洋紫荊勳章同返回主選單。', '**檔案**：儲存（Ctrl+S）、另存新檔、下載城市存檔、匯入城市存檔、載入遊戲（Ctrl+O），還有玩轉18區、洋紫荊勳章和返回主選單。', '**File**: Save (Ctrl+S), Save As, Download City, Import City, Load Game (Ctrl+O), plus The 18 Districts, Bauhinia Medals and Return to Main Menu.', '**ファイル**：保存（Ctrl+S）、名前を付けて保存、都市セーブをダウンロード、都市セーブを読み込む、ゲームを読み込む（Ctrl+O）、さらに18区をめぐる・洋紫荊勲章・メインメニューへ戻る。')),
          tip(T('瀏覽器版嘅城市存喺嗰個瀏覽器：清除網站資料、用無痕模式或者換機都會唔見。間中用「下載城市存檔…」下載 .heungshing 備份，要用時再「匯入城市存檔…」。', '瀏覽器版的城市存在該瀏覽器：清除網站資料、使用無痕模式或換裝置都會消失。不時用「下載城市存檔…」下載 .heungshing 備份，需要時再「匯入城市存檔…」。', 'A browser city lives in that browser: clearing site data, private browsing or a new device loses it. Use Download City… now and then for a .heungshing backup, and Import City… to bring it back.', 'ブラウザー版の都市はそのブラウザーに保存されます。サイトデータの削除・プライベートモード・端末の変更で消えるので、ときどき「都市セーブをダウンロード…」で .heungshing を保存し、必要なら「都市セーブを読み込む…」で戻します。')),
        ],
      },
      {
        id: 'phone',
        title: T('15. 用手機玩', '15. 用手機玩', '15. Playing on a phone', '15. スマホで遊ぶ'),
        blocks: [
          p(T('手機會自動用觸控介面，打直打橫都玩得。一隻手指拖地圖，兩隻手指縮放。最底一排分五頁：', '手機會自動使用觸控介面，直式橫式都能玩。一指拖動地圖，兩指縮放。最底一排分為五頁：', 'On a phone the game switches to its touch layout, upright or sideways. One finger moves the map, two fingers zoom. The bar along the bottom has five pages:', 'スマホでは自動でタッチ用の画面になり、縦でも横でも遊べます。1本指で地図を動かし、2本指でズーム。下のバーに5つのページがあります。')),
          shot('phone-nav', T('手機介面', '手機介面', 'The phone layout', 'スマホの画面')),
          steps(T('**建造、交通、圖層、管理、更多**：建造工具、運輸公司、資訊地圖、預算同統計、存檔同設定。', '**建造、交通、圖層、管理、更多**：建造工具、運輸公司、資訊地圖、預算與統計、存檔與設定。', '**Build, Transport, Layers, Manage, More**: the building tools, the transport company, the info maps, the budget and charts, and saving and settings.', '**建設・交通・レイヤー・管理・その他**：建設ツール、運輸会社、情報マップ、予算と統計、保存と設定。')),
          shot('phone-build', T('建造頁', '建造頁', 'The Build page', '建設ページ')),
          steps(
            T('**建造**。', '**建造**。', '**Build**.', '**建設**。'),
            T('部門清單，分類同電腦版一樣。', '部門清單，分類與電腦版相同。', 'The departments, as on a computer.', 'パソコン版と同じ部署の一覧。')),
          p(T('揀工具之後，撳起點再撳終點，遊戲會先畫預覽同顯示價錢；可以用箭咀微調，滿意先撳確認，取消唔使錢。', '選工具後，點起點再點終點，遊戲會先畫出預覽並顯示價格；可用箭頭微調，滿意再點確認，取消不花錢。', 'Pick a tool, tap the start and then the end: the game draws a preview with the price. Nudge it with the arrows, then confirm; cancelling costs nothing.', 'ツールを選び、始点と終点をタップするとプレビューと価格が出ます。矢印で微調整し、確定を押すと建設。キャンセルは無料です。')),
          shot('phone-road', T('喺手機起路', '在手機上蓋道路', 'A road on a phone', 'スマホで道路を作る')),
          steps(
            T('起點（A）。', '起點（A）。', 'The start (A).', '始点（A）。'),
            T('終點（B）。', '終點（B）。', 'The end (B).', '終点（B）。'),
            T('**確認建造**：旁邊顯示總價。', '**確認建造**：旁邊顯示總價。', '**Confirm build**: the total price is beside it.', '**建設を確定**：横に合計金額。')),
          shot('phone-manage', T('管理頁', '管理頁', 'The Manage page', '管理ページ')),
          steps(
            T('**管理**。', '**管理**。', '**Manage**.', '**管理**。'),
            T('預算、預算總覽、市政會議、股票交易所、城市趨勢圖表同勳章。', '預算、預算總覽、市政會議、股票交易所、城市趨勢圖表和勳章。', 'Budget, Budget Overview, Municipal Meeting, Stock Exchange, city trend charts and medals.', '予算・予算概要・市政会議・証券取引所・都市トレンドグラフ・勲章。')),
        ],
      },
      {
        id: 'next',
        title: T('16. 下一步', '16. 下一步', '16. What next', '16. 次のステップ'),
        blocks: [
          {
            type: 'ul',
            items: [
              T('**玩轉18區**：十八章故事，每章有三粒星目標、限時同劇情；邊玩邊收集洋紫荊勳章。', '**玩轉18區**：十八章故事，每章有三顆星目標、時限和劇情；邊玩邊收集洋紫荊勳章。', '**The 18 Districts**: eighteen story chapters, each with three stars to win, a deadline and its own cast; collect Bauhinia Medals as you go.', '**18区をめぐる**：全18章のストーリー。各章に3つの星の目標・期限・物語があり、遊びながら洋紫荊勲章を集めます。'),
              T('**進階遊玩手冊**：分區密度、經濟、立法會、交通、地標解鎖條件同天氣，全部詳細數字。', '**進階遊玩手冊**：分區密度、經濟、立法會、交通、地標解鎖條件和天氣，所有詳細數字。', '**The Advanced Manual**: density, the economy, the council, transport, landmark unlocks and the weather, with all the figures.', '**上級マニュアル**：密度・経済・立法会・交通・ランドマークの解放条件・天気を、数字つきで詳しく。'),
              T('**香城討論區**同**香城連儂牆**：睇城市新聞，或者留言畀開發者。', '**香城討論區**和**香城連儂牆**：看城市新聞，或留言給開發者。', '**The Heung Shing Forum** and **Lennon Wall**: city news, and notes to the developer.', '**香城討論区**と**香城レノンウォール**：都市のニュースや、開発者へのメッセージ。'),
            ],
          },
        ],
      },
    ],
  };

  const pick = (value, lang) => {
    if (Array.isArray(value)) return value.map((v) => pick(v, lang));
    if (value && typeof value === 'object') {
      if ('zh-HK' in value && 'en' in value && Object.keys(value).length === 4) return value[lang];
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pick(v, lang)]));
    }
    return value;
  };
  return Object.freeze(Object.fromEntries(['zh-HK', 'zh-TW', 'en', 'ja'].map((lang) => [lang, pick(book, lang)])));
})();
