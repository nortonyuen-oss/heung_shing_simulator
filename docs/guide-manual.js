// 進階遊玩手冊 (docs/guide.html): the game's systems by subject, in five parts. Each text is
// T(香港中文, 台灣中文, English, 日本語), so every language keeps the same sections and blocks. Pictures:
// { type: 'figure', src } is a gallery picture (docs/assets/gameplay); { type: 'figure', shot } is that
// language's own screenshot, docs/assets/guide/<lang>/<shot>.webp (scripts/site-guide-shots.js). The
// section ids are the old guide's, so links such as guide.html#landmarks still land. Drawn by guides.js.
const SITE_MANUAL = (() => {
  const T = (hk, tw, en, ja) => ({ 'zh-HK': hk, 'zh-TW': tw, en, ja });
  // a text the site's own data (i18n.js SITE_TEXT) holds in every language
  const fromSite = (read) => T(...['zh-HK', 'zh-TW', 'en', 'ja'].map((lang) => read(SITE_TEXT[lang])));
  const book = {
    metaTitle: T("進階遊玩手冊 | 香城模擬器", "進階遊玩手冊 | 香城模擬器", "Advanced Manual | Heung Shing Simulator", "上級マニュアル | 香城模擬器"),
    metaDescription: T("香城模擬器進階遊玩手冊：分區密度、建築等級、電力、道路天橋、經濟稅收、立法會、運輸公司同鐵路、地標解鎖、天氣颱風、玩轉18區同節日，詳細數字一次睇晒。", "香城模擬器進階遊玩手冊：分區密度、建築等級、電力、道路天橋、經濟稅收、立法會、運輸公司與鐵路、地標解鎖、天氣颱風、玩轉18區和節日，詳細數字一次看完。", "The Heung Shing Simulator advanced manual: density and building grades, power, roads and flyovers, taxes and the economy, the Legislative Council, the transport company and railways, landmark unlocks, weather and typhoons, The 18 Districts and the festivals, with all the figures.", "香城模擬器の上級マニュアル：区画の密度と建物のグレード、電力、道路と高架橋、税と経済、立法会、運輸会社と鉄道、ランドマークの解放条件、天気と台風、18区をめぐる、祭りまで、数字つきで詳しく。"),
    pageTitle: T("進階遊玩手冊", "進階遊玩手冊", "Advanced Manual", "上級マニュアル"),
    pageIntro: T("識咗基本玩法？呢本手冊按功能分五部分，講晒每個系統點運作同所有數字：由分區密度、電力同天橋，到經濟、立法會、運輸公司、地標解鎖條件、天氣、玩轉18區同節日。", "學會基本玩法了？本手冊依功能分為五部分，說明每個系統的運作和所有數字：從分區密度、電力和天橋，到經濟、立法會、運輸公司、地標解鎖條件、天氣、玩轉18區和節日。", "Know the basics? This manual, in five parts by subject, explains how each system works, with every figure: density, power and flyovers; the economy, the council, the transport company and landmark unlocks; the weather, The 18 Districts and the festivals.", "基本は覚えましたか？このマニュアルは分野ごとに5部に分け、各システムの仕組みと数字をすべて解説します。区画の密度・電力・高架橋から、経済・立法会・運輸会社・ランドマークの解放条件・天気・18区をめぐる・祭りまで。"),
    introLink: {
      href: "tutorial.html",
      text: T("第一次玩？先睇新手教學 →", "第一次玩？先看新手教學 →", "New to the game? Start with the Beginner Tutorial →", "はじめての方は初心者チュートリアルへ →"),
    },
    toc: T("目錄", "目錄", "Contents", "目次"),
    parts: [
      {
        title: T("一、規劃同建設", "一、規劃與建設", "1. Planning and building", "1. 計画と建設"),
        ids: [
          "zoning",
          "growth",
          "environment",
          "power",
          "roads",
        ],
      },
      {
        title: T("二、錢同管治", "二、財政與治理", "2. Money and government", "2. お金と政治"),
        ids: [
          "economy",
          "council",
          "population",
        ],
      },
      {
        title: T("三、交通", "三、交通", "3. Transport", "3. 交通"),
        ids: [
          "transport",
        ],
      },
      {
        title: T("四、地標同天氣", "四、地標與天氣", "4. Landmarks and weather", "4. ランドマークと天気"),
        ids: [
          "landmarks",
          "weather",
        ],
      },
      {
        title: T("五、故事、節日同其他", "五、故事、節日與其他", "5. Story, festivals and more", "5. ストーリー・祭り・その他"),
        ids: [
          "campaign",
          "festivals",
          "ai-news",
          "districts",
          "save",
        ],
      },
    ],
    sections: [
      {
        id: "zoning",
        title: T("分區基礎", "分區基礎", "Zoning Basics", "区画の基本"),
        blocks: [
          {
            type: "p",
            text: T("香城分三種分區：住宅（Residential）、商業（Commercial）、工業（Industrial）。喺空地上用分區工具塗色，就會將嗰格地劃為對應用途；起樓、加人口、加就業全部由遊戲自動喺已劃分區度自然生成，玩家唔使逐座手動起。", "香城分三種分區：住宅（Residential）、商業（Commercial）、工業（Industrial）。在空地上用分區工具塗色，就會將那格地劃為對應用途；蓋房、增加人口、增加就業全部由遊戲自動在已劃分區裡自然生成，玩家不需要一棟一棟手動蓋。", "Heung Shing has three zone types: Residential, Commercial and Industrial. Painting the zoning tool over empty land assigns that tile to a use; buildings, population and jobs all spawn automatically within zoned land as the game runs - you never place individual buildings by hand.", "香城には3種類の区画があります：住宅（Residential）、商業（Commercial）、工業（Industrial）。空き地に区画ツールで色を塗ると、そのマスが該当する用途に指定されます。建物・人口・雇用はすべて区画指定された土地の上でゲームが自動的に生成し、プレイヤーが1棟ずつ手動で建てる必要はありません。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/minimap.webp",
            caption: T("分區 overlay 同小地圖：住宅、商業、工業分區喺地圖上一目了然，劃地時揀好密度就交畀城市自己發展。", "分區 overlay 與小地圖：住宅、商業、工業分區在地圖上一目了然，劃地時選好密度就交給城市自己發展。", "Zone overlay and minimap: residential, commercial and industrial zones at a glance — pick a density, then let the city grow into it.", "区画オーバーレイとミニマップ：住宅・商業・工業の区画が一目でわかる。密度を選んだら、あとは街の成長に任せよう。"),
          },
          {
            type: "h3",
            text: T("密度：丙類／乙類／甲類", "密度：丙類／乙類／甲類", "Density: Group C / B / A", "密度：丙類・乙類・甲類"),
          },
          {
            type: "p",
            text: T("每種分區劃地嗰陣都要揀密度。住宅同商業用港式叫法：甲類＝高密度、乙類＝中密度、丙類＝低密度；工業照叫低／中／高密度；公屋、居屋唔使揀，一律甲類。密度會影響三樣嘢——起樓成本、發展速度，同每座樓最終容納幾多人／幾多間舖：", "每種分區劃地時都要選擇密度。住宅和商業用港式叫法：甲類＝高密度、乙類＝中密度、丙類＝低密度；工業仍叫低／中／高密度；公屋、居屋不用選，一律甲類。密度會影響三件事——劃地成本、發展速度，以及每棟建築最終容納多少人口／規模：", "Every zone is painted at a chosen density. Residential and commercial land use Hong Kong's planning names: Group A = high, Group B = medium, Group C = low density; industrial keeps low/medium/high; public and HOS housing have no choice - always Group A. Density affects three things: the cost to zone, how fast it develops, and how many people/how much scale each finished building eventually holds:", "区画指定の際には密度を選びます。住宅と商業は香港式に甲類＝高密度、乙類＝中密度、丙類＝低密度と呼び、工業は低・中・高密度のまま。公営住宅と居屋は選べず常に甲類です。密度は3つの要素に影響します——区画コスト、発展速度、そして最終的に各建物が収容する人口・規模です。"),
          },
          {
            type: "table",
            head: [
              T("密度", "密度", "Density", "密度"),
              T("劃地成本倍數", "劃地成本倍數", "Zoning cost multiplier", "区画コスト倍率"),
              T("發展速度倍數", "發展速度倍數", "Growth-speed multiplier", "発展速度倍率"),
              T("人口／規模倍數", "人口／規模倍數", "Population/scale multiplier", "人口・規模倍率"),
            ],
            rows: [
              [
                T("丙類（低密度）", "丙類（低密度）", "Group C (low)", "丙類（低密度）"),
                T("×1.0", "×1.0", "×1.0", "×1.0"),
                T("×1.0（最快起）", "×1.0（最快發展）", "×1.0 (fastest to grow)", "×1.0（最も速く発展）"),
                T("×1.0", "×1.0", "×1.0", "×1.0"),
              ],
              [
                T("乙類（中密度）", "乙類（中密度）", "Group B (medium)", "乙類（中密度）"),
                T("×1.5", "×1.5", "×1.5", "×1.5"),
                T("×0.65", "×0.65", "×0.65", "×0.65"),
                T("×2.5", "×2.5", "×2.5", "×2.5"),
              ],
              [
                T("甲類（高密度）", "甲類（高密度）", "Group A (high)", "甲類（高密度）"),
                T("×2.5", "×2.5", "×2.5", "×2.5"),
                T("×0.40（最慢起）", "×0.40（最慢發展）", "×0.40 (slowest to grow)", "×0.40（最も遅く発展）"),
                T("×6.0", "×6.0", "×6.0", "×6.0"),
              ],
            ],
          },
          {
            type: "p",
            text: T("留意密度愈高，起樓速度反而愈慢——但一旦起成，一座樓可以容納嘅人口／規模會大幅拋離低密度。呢個設計令高密度區起樓有種「慢慢等,起成就係地標」嘅感覺。", "注意密度越高，發展速度反而越慢——但一旦蓋成，一棟建築能容納的人口／規模會大幅超越低密度。這個設計讓高密度區蓋房有種「慢慢等，蓋成就是地標」的感覺。", "Note that higher density actually grows more slowly - but once a high-density building finally appears, it holds far more people/scale than a low-density one ever could. That gives high-density zones a “slow build-up, then a landmark” feel.", "密度が高いほど発展速度はかえって遅くなる点に注意してください。しかし一度建物が完成すれば、その収容人口・規模は低密度をはるかに上回ります。この設計により、高密度区画には「じっくり待って、完成すればランドマークになる」という感覚があります。"),
          },
          {
            type: "h3",
            text: T("低密度規劃永久鎖定", "低密度規劃永久鎖定", "Permanent Low-Density Planning Lock", "低密度計画の永久ロック"),
          },
          {
            type: "p",
            text: T("呢個係 v3.9.0 新增嘅規則：一幅地一經玩家劃為丙類（低密度）住宅，就會被永久記錄低密度身份——之後無論你點樣剷平重劃、轉做其他用途，呢幅地都唔可以再改劃做乙類／甲類住宅。呢個限制淨係單向生效（低密度唔可以升，但中密度同高密度之間冇呢個限制），亦唔影響商業或工業分區。", "這是 v3.9.0 新增的規則：一塊地一旦被玩家劃為丙類（低密度）住宅，就會被永久記錄低密度身分——之後無論你怎麼剷平重劃、改為其他用途，這塊地都不能再改劃為乙類／甲類住宅。這個限制只單向生效（低密度不能升級，但中密度和高密度之間沒有這個限制），也不影響商業或工業分區。", "This is a new rule as of v3.9.0: the first time a tile is zoned Group C (low-density) residential, it's permanently recorded as low-density land - no matter how you later bulldoze, re-zone or repurpose it, that tile can never be rezoned Group B or A residential again. The restriction is one-directional (low density can never be raised, but there's no such restriction between medium and high), and it doesn't affect commercial or industrial zoning.", "v3.9.0で追加された新ルールです：一度丙類（低密度）住宅として区画指定された土地は、永久に「低密度」として記録されます——その後どのように取り壊し・再区画・用途変更をしても、その土地を乙類・甲類住宅に変更することは二度とできません。この制限は一方向のみ有効（低密度から引き上げることはできないが、中密度と高密度の間にはこの制限はない）で、商業区画・工業区画には影響しません。"),
          },
          {
            type: "p",
            text: T("設計原因：低密度住宅刻意只用 1×1 嘅村屋、祠堂、別墅呢類建築（唔會好似中高密度咁起返成座屋邨），永久鎖定就係要保證呢啲低層社區永遠唔會被起樓起到變返屋邨。", "設計原因：低密度住宅刻意只使用 1×1 的透天厝、宗祠、別墅這類建築（不會像中高密度那樣蓋成整棟大樓），永久鎖定就是要保證這些低層社區永遠不會被改建成大樓。", "Why: low-density residential is deliberately limited to 1×1 buildings - village houses, ancestral halls, villas - rather than the towers that fill in medium/high density. The permanent lock guarantees those low-rise neighbourhoods can never later be redeveloped into a housing estate.", "理由：低密度住宅はあえて1×1の村家・祠堂・別荘といった建物のみに限定されており（中高密度のようなタワー型の集合住宅にはなりません）、永久ロックによってこれらの低層な街並みが後からタワーマンションに建て替えられることのないよう保証しています。"),
          },
          {
            type: "h3",
            text: T("自然合併大 footprint", "自然合併大 footprint", "Buildings Merging Into Larger Footprints", "大きなフットプリントへの自然な統合"),
          },
          {
            type: "p",
            text: T("分區起樓唔一定係 1×1。當條件夾埋（密度、地皮質素、附近有冇同類建築），幾格相鄰嘅同區地皮有機會自然合併成 2×2、3×3，甚至 4×4／5×5 嘅大型建築——呢個係遊戲自動判斷，唔使玩家手動操作。", "分區蓋房不一定是 1×1。當條件配合（密度、地皮品質、附近有無同類建築），幾塊相鄰的同區地皮有機會自然合併成 2×2、3×3，甚至 4×4／5×5 的大型建築——這是遊戲自動判斷，玩家不需要手動操作。", "New buildings aren't always 1×1. When conditions line up (density, land quality, nearby buildings of the same type), several adjacent same-zone tiles can naturally merge into a 2×2, 3×3, or even a 4×4/5×5 building - this happens automatically; no player action is needed.", "新しい建物は常に1×1とは限りません。条件（密度・土地の質・周辺の同種建物の有無）が揃うと、隣接する複数の同一区画マスが自然に2×2、3×3、さらには4×4／5×5の大型建築へと統合されることがあります——これはゲームが自動的に判定するもので、プレイヤーの操作は不要です。"),
          },
          {
            type: "h3",
            text: T("公屋區同居屋區", "公屋區與居屋區", "Public housing and HOS estates", "公営住宅区と居屋区"),
          },
          {
            type: "p",
            text: T("撳「住宅區」彈出嘅選單仲可以揀屋宇類型。私人住宅起乜樓跟地價同貧富區；公屋區同居屋區唔分類別，一律甲類（高密度），拖一塊地就係一個屋邨，遊戲會規劃好樓宇、公園、街市同社區中心等設施。公屋一座要 2×2 或以上空地，住戶當低收入；居屋一座要 3×3 或以上，住戶當中等收入。拖地時會顯示可以起幾多座、大約幾多人，同每人有幾多休憩用地（香港標準係每人 1 平方米）。", "點「住宅區」彈出的選單還可以選屋宇類型。私人住宅蓋什麼樓依地價和貧富區而定；公屋區和居屋區不分類別，一律甲類（高密度），拖一塊地就是一個屋邨，遊戲會規劃好樓宇、公園、街市和社區中心等設施。公屋一棟要 2×2 以上空地，住戶算低收入；居屋一棟要 3×3 以上，住戶算中等收入。拖地時會顯示可蓋幾棟、大約多少人，以及每人有多少休憩用地（香港標準是每人 1 平方公尺）。", "The menu that opens from Residential also sets the housing type. Private housing builds whatever the land value and neighbourhood call for. Public and HOS housing are not zoned by group - always Group A (high density) - and one dragged lot becomes a whole estate, planned by the game with its blocks, parks, market and community centre. A public block needs a lot of 2×2 or more and its tenants count as low income; an HOS block needs 3×3 or more and middle-income owners. While you drag, the game shows how many blocks fit, roughly how many people, and the open space per person (Hong Kong's standard is 1 m² each).", "「住宅区」から開くメニューでは住宅の種類も選べます。民間住宅は地価と地域の豊かさで建物が決まります。公営住宅区と居屋区は類別なしで常に甲類（高密度）、ドラッグした土地がひとつの団地になり、住棟・公園・市場・コミュニティセンターをゲームが配置します。公営住宅は1棟に2×2以上、住民は低所得層。居屋は3×3以上、住民は中所得層です。ドラッグ中に棟数・おおよその人口・1人あたりの休憩用地（香港の基準は1人1㎡）が表示されます。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/publicHousingEstate.webp",
            caption: T("公屋屋邨：遊戲按地盤規劃樓宇、球場同休憩用地", "公屋屋邨：遊戲依地塊規劃樓宇、球場和休憩用地", "A public housing estate, laid out by the game: blocks, courts and open space", "公営住宅の団地：住棟・コート・休憩用地をゲームが配置"),
          },
        ],
      },
      {
        id: "growth",
        title: T("城市發展與建築等級", "城市發展與建築等級", "City Growth and Building Levels", "都市の発展と建物のレベル"),
        blocks: [
          {
            type: "p",
            text: T("每個遊戲 tick，未起樓嘅已劃分區地皮都有機會按需求自動起樓；已經起咗嘅樓亦會按情況升級（1→2→3 級）或者衰落。", "每個遊戲 tick，尚未蓋房的已劃分區地皮都有機會依需求自動蓋房；已經蓋好的建築也會依情況升級（1→2→3 級）或衰退。", "Every simulation tick, empty zoned tiles have a chance to spawn a new building based on demand; existing buildings likewise have a chance to upgrade (level 1→2→3) or decline depending on conditions.", "シミュレーションの各ティックごとに、まだ建物のない区画指定済みマスは需要に応じて新規建設が発生する可能性があり、既存の建物も条件に応じてレベルアップ（1→2→3）または衰退する可能性があります。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/hillside.webp",
            caption: T("山邊嘅低密度住宅：只會起 1×1 村屋、別墅同宗祠，永遠唔會變成大樓。", "山邊的低密度住宅：只會蓋 1×1 的透天厝、別墅與宗祠，永遠不會變成大樓。", "Low-density housing on the hillside: only 1×1 village houses, villas and ancestral halls ever appear here.", "山あいの低密度住宅：1×1 の村屋・別荘・祠堂だけが建ち、高層化することはない。"),
          },
          {
            type: "h3",
            text: T("需求（Demand）點計", "需求（Demand）怎麼算", "How Demand Is Calculated", "需要（Demand）の計算方法"),
          },
          {
            type: "p",
            text: T("住宅、商業、工業各自有一條 -1 至 +1 嘅需求線，數值愈高、起樓／升級機會愈大：", "住宅、商業、工業各自有一條 -1 到 +1 的需求線，數值越高，蓋房／升級機會越大：", "Residential, commercial and industrial each track a demand value from -1 to +1 - the higher it is, the better the odds of growth or upgrades:", "住宅・商業・工業はそれぞれ -1 から +1 の需要値を持ち、値が高いほど発展・レベルアップの確率が上がります。"),
          },
          {
            type: "ul",
            items: [
              T("住宅需求：主要睇「就業拉力」（附近職位夠唔夠住嘅人做），會被失業率、疫情、醫院爆滿、交通擠塞（大於四成先計）、電力短缺同高於 9% 嘅稅率拖低；快樂指數、綠化公園同修路政策會加分。", "住宅需求：主要看「就業拉力」（附近職缺夠不夠住在這裡的人做），會被失業率、疫情、醫院爆滿、交通壅塞（超過四成才計入）、電力短缺和高於 9% 的稅率拉低；快樂指數、綠化公園和道路修繕政策會加分。", "Residential demand: driven mainly by “employment pull” (are there enough nearby jobs for residents), pulled down by unemployment, epidemics, hospital overcapacity, heavy traffic (only above ~40% congestion), power shortages and a tax rate above 9%; boosted by happiness, green-park policy and road-repair policy.", "住宅需要：主に「雇用の吸引力」（近隣に住民向けの十分な雇用があるか）で決まり、失業率・疫病・病院の過負荷・交通渋滞（混雑率約40%超で影響）・電力不足・9%を超える税率によって押し下げられます。幸福度、緑化公園政策、道路修繕政策はプラスに働きます。"),
              T("商業需求：睇「消費缺口」（住咗幾多人但舖頭夠唔夠），加埋高學歷勞動力供過於求、人口規模、教育水平、法治指數，同小商戶／外資／旅遊推廣等政策加分；股票交易所存在仲會額外加分。", "商業需求：看「消費缺口」（住了多少人但商店夠不夠），加上高學歷勞動力供過於求、人口規模、教育水準、法治指數，以及小商戶／外資／觀光推廣等政策加分；證券交易所存在還會額外加分。", "Commercial demand: driven by the “consumption gap” (residents vs. shop capacity), plus a surplus of highly-educated workers, population scale, education level, rule of law, and policies like small-business support, foreign investment incentives and tourism promotion; a working stock exchange adds a further bonus.", "商業需要：「消費のギャップ」（住民数に対して店舗が十分か）で決まり、高学歴労働力の供給過剰、人口規模、教育水準、法治指数、そして中小企業支援・海外投資誘致・観光振興などの政策がプラスに働きます。稼働中の証券取引所があればさらにボーナスが加わります。"),
              T("工業需求：分傳統工業同科學園兩條軌，分別睇低學歷、高學歷勞動力供過於求，會被污染拖低，被科研發展、活化工廈、強國製造等政策加分。", "工業需求：分傳統工業和科學園兩條軌道，分別看低學歷、高學歷勞動力供過於求，會被污染拉低，被科研發展、工業大樓活化、強國製造等政策加分。", "Industrial demand: split into a traditional track and a science-park track, driven by a surplus of low-/high-education workers respectively, pulled down by pollution, and boosted by science-development, industrial-building-revitalisation and manufacturing policies.", "工業需要：従来型工業とサイエンスパークの2系統に分かれ、それぞれ低学歴・高学歴労働力の供給過剰で決まります。汚染によって押し下げられ、科学研究発展・工業ビル再活性化・製造業振興などの政策で押し上げられます。"),
            ],
          },
          {
            type: "h3",
            text: T("起樓機率", "蓋房機率", "The Growth Roll", "発展の判定"),
          },
          {
            type: "p",
            text: T("每格空置已劃分區地皮，每 tick 嘅起樓機率大約係：需求 × 基礎起樓率(0.4) × 供電倍數 × 密度發展倍數 × 地皮質素倍數。冇電嘅地皮發展會慢好多；地皮質素（受地價、景觀、環境等影響）愈高，發展愈快。起樓仲需要附近有路（大約 3 格範圍內）先得。", "每格空置的已劃分區地皮，每 tick 的蓋房機率大約是：需求 × 基礎蓋房率(0.4) × 供電倍數 × 密度發展倍數 × 地皮品質倍數。沒電的地皮發展會慢很多；地皮品質（受地價、景觀、環境等影響）越高，發展越快。蓋房還需要附近有路（大約 3 格範圍內）才行。", "For each empty zoned tile, the per-tick spawn chance is roughly: demand × a base growth rate (0.4) × a power-supply multiplier × the density growth multiplier × a land-quality multiplier. Unpowered land develops much more slowly; higher land quality (driven by land value, scenery, environment, etc.) grows faster. Growth also requires a road within roughly 3 tiles.", "空いている区画指定済みマスでは、各ティックの建設確率はおおよそ「需要 × 基礎発展率（0.4）× 電力供給倍率 × 密度発展倍率 × 土地品質倍率」で決まります。電力のない土地は発展が大幅に遅くなり、土地品質（地価・景観・環境などに影響される）が高いほど早く発展します。発展には近く（おおよそ3マス以内）に道路があることも必要です。"),
          },
          {
            type: "h3",
            text: T("升級同衰落", "升級與衰退", "Upgrades and Decline", "レベルアップと衰退"),
          },
          {
            type: "p",
            text: T("已經起咗嘅樓可以由 1 級升到 3 級，升級機率同上面類似，但商業升級主要睇地皮質素（唔一定要商業需求好），住宅同工業就仲需要有返一定需求先會升級。", "已經蓋好的建築可以從 1 級升到 3 級，升級機率跟上面類似，但商業升級主要看地皮品質（不一定要商業需求好），住宅和工業則還需要有一定需求才會升級。", "Existing buildings can level up from 1 to 3. The roll is similar to spawning, but commercial upgrades are driven mainly by land quality (not necessarily strong commercial demand), while residential and industrial still need reasonably positive demand to level up.", "既存の建物は1から3レベルまで成長できます。判定方法は新規建設と似ていますが、商業のレベルアップは主に土地品質で決まり（商業需要自体が高い必要は必ずしもありません）、住宅と工業はレベルアップにある程度の需要が必要です。"),
          },
          {
            type: "p",
            text: T("相反，冇連接道路，或者所屬分區需求跌到好低（低於 -0.5）嘅樓，就有機會衰落甚至消失。呢個評估係每個遊戲月先做一次（唔係每 tick），並且每個月最多影響有限數量嘅建築，避免一次停電就整個城市「清袋」。", "相反，沒有連接道路，或所屬分區需求跌到很低（低於 -0.5）的建築，就有機會衰退甚至消失。這個評估是每個遊戲月才做一次（不是每 tick），並且每個月最多影響有限數量的建築，避免一次停電就把整個城市「清空」。", "Conversely, a building with no road access, or whose zone's demand has fallen very low (below -0.5), can decline and eventually disappear. This check only runs once per game month (not every tick), and is capped to a limited number of buildings per month, so a single power outage can never wipe out the whole city at once.", "逆に、道路に接続していない、または所属区画の需要が非常に低い（-0.5未満）建物は衰退し、最終的に消滅することがあります。この判定はティックごとではなくゲーム月に1回のみ実行され、1ヶ月あたりに影響を受ける建物数にも上限があるため、一度の停電で都市全体が壊滅することはありません。"),
          },
          {
            type: "h3",
            text: T("L／M／H／UH 財富等級", "L／M／H／UH 財富等級", "L/M/H/UH Wealth Tiers", "L／M／H／UH 富裕度グレード"),
          },
          {
            type: "p",
            text: T("住宅同商業建築各自有四級「財富」外觀：L（大眾／公共）、M（一般私人）、H（高級）、UH（頂級地標）。住宅邊格地起邊個等級，睇嗰格地嘅「綜合質素」（地價、景觀、環境、經濟、健康等加權），質素愈高，抽中 M／H 嘅機會愈大，但 L 喺任何質素區間都維持大宗——即使地皮質素滿分，都仲有一半機會出 L，向香港以公共／大眾房屋為主嘅真實房屋分佈睇齊。商業區就按「地段評級」起樓（見下面）。", "住宅和商業建築各自有四級「財富」外觀：L（大眾／公共）、M（一般私人）、H（高級）、UH（頂級地標）。住宅哪塊地蓋哪個等級，取決於那塊地的「綜合品質」（地價、景觀、環境、經濟、健康等加權），品質越高，抽中 M／H 的機會越大，但 L 在任何品質區間都維持多數——即使地皮品質滿分，仍有一半機會出現 L，向香港以公共／大眾住宅為主的真實住宅分佈看齊。商業區則按「地段評級」蓋樓（見下方）。", "Residential and commercial buildings each come in four “wealth” tiers: L (mass/public), M (ordinary private), H (premium), and UH (top-tier landmark). For homes, which tier spawns on a given plot depends on that plot's overall “quality” score (a weighted mix of land value, scenery, environment, economy, health, etc.) - the higher the quality, the better the odds of M/H, but L stays the majority across every quality band. Even on a plot with maximum quality, there's still roughly a 50% chance of L, matching Hong Kong's real housing mix, which is dominated by public/mass housing. Commercial land grows by its land grade instead (see below).", "住宅・商業建築にはそれぞれ4段階の「富裕度」グレードがあります：L（大衆・公共）、M（一般民間）、H（高級）、UH（最上級ランドマーク）。住宅では、どの区画にどのグレードが建つかは、その土地の「総合品質」スコア（地価・景観・環境・経済・健康などの加重平均）によって決まります。品質が高いほどM／Hが出やすくなりますが、Lはどの品質帯でも多数派を維持します——土地品質が満点であっても、Lが出る確率はなお約5割あり、公共・大衆住宅が主流である香港の実際の住宅事情に合わせています。商業地は「土地ランク」で決まります（下記）。"),
          },
          {
            type: "p",
            text: T("UH 級極度罕見：住宅 UH 淨係喺低密度嘅特殊 3×3 莊園地皮先有機會出現（代表歐式大宅），商業 UH 要 UH 級地段：甲類用地，城市同時有股票交易所同機場，再加上高質素、地價、景觀同環境（代表匯豐總行、中銀大廈呢類地標，冇數量上限）。", "UH 級極度罕見：住宅 UH 只在低密度的特殊 3×3 莊園地皮才有機會出現（代表歐式大宅），商業 UH 要 UH 級地段：甲類用地，城市同時擁有證券交易所和機場，再加上高品質、地價、景觀和環境（代表匯豐總行、中銀大廈這類地標，沒有數量上限）。", "UH is extremely rare: residential UH can only appear on a special low-density 3×3 estate-lot site (representing a European-style mansion); commercial UH needs grade UH land: Group A, a city with both a stock exchange and an airport, and high quality, land value, scenery and environment (landmarks like HSBC HQ or the Bank of China Tower, uncapped in count).", "UHグレードは極めてまれです。住宅UHは低密度の特殊な3×3邸宅区画（ヨーロッパ風の大邸宅を表現）でのみ出現可能。商業UHにはUHランクの土地が必要です：甲類で、都市に証券取引所と空港の両方があり、品質・地価・景観・環境も高いこと（匯豐（HSBC）本店ビルや中銀大廈のようなランドマークで、棟数に上限はありません）。"),
          },
          {
            type: "h3",
            text: T("商業區地段評級", "商業區地段評級", "Commercial land grades", "商業地の土地ランク"),
          },
          {
            type: "p",
            text: T("商業區每個地段先評一個級：L、M、H 或 UH，取過到門檻嘅最高一級；之後就按呢級嘅機會起樓，附近有幾多高樓都唔影響。丙類用地最高 M 級，H 級要乙類或甲類，UH 級只限甲類。H 樓要 2×2 或以上地盤、UH 樓要 3×3 或以上；H／UH 級地段唔再起 1×1 細舖，舊細舖會慢慢合併，起唔到樓嘅卡位空置 6 個月就變小公園。樓宇唔啱地段等級（例如地段升咗級），每月有 5% 機會按地段重揀。撳地塊可以睇到佢嘅評級同機會。", "商業區每個地段先評一個級：L、M、H 或 UH，取符合門檻的最高一級；之後就按這級的機率蓋樓，附近有多少高樓都不影響。丙類用地最高 M 級，H 級要乙類或甲類，UH 級只限甲類。H 大樓要 2×2 以上地段、UH 大樓要 3×3 以上；H／UH 級地段不再蓋 1×1 小店，舊小店會慢慢合併，蓋不了樓的空格空置 6 個月就變成小公園。建築與地段等級不符（例如地段升級了），每月有 5% 機率依地段重選。點選地塊可以看到它的評級和機率。", "Each commercial site gets one grade - L, M, H or UH, the highest whose thresholds it passes - and then builds by that grade's odds, however many towers stand nearby. Group C land stops at grade M, grade H needs Group B or A, grade UH Group A only. H towers need a 2×2 or larger lot and UH towers 3×3; grade H/UH land grows no 1×1 shops - old shops merge over time, and a stuck tile that stays empty 6 months becomes a small park. A building that no longer fits its land's grade re-picks by the land's odds at 5% a month. Click a tile to see its grade and odds.", "商業地の各敷地にはまずL・M・H・UHのランクが付きます（条件を満たす最高ランク）。その後はそのランクの確率で建ち、周辺の高層ビルの数は影響しません。丙類の土地はMランクまで、Hランクは乙類か甲類、UHランクは甲類のみ。Hタワーは2×2以上、UHタワーは3×3以上の区画が必要です。H／UHランクの土地には1×1の店舗は建たず、古い店舗は徐々に統合され、建物が建たない隙間は6か月空くと小公園になります。土地のランクに合わない建物は毎月5%の確率で建て替えられます。マスをクリックするとランクと確率が見られます。"),
          },
          {
            type: "table",
            head: [
              T("地段級別", "地段級別", "Land grade", "土地ランク"),
              T("門檻", "門檻", "Thresholds", "条件"),
              T("起樓機會", "蓋樓機率", "Building odds", "建物の確率"),
            ],
            rows: [
              [T("UH 級", "UH 級", "Grade UH", "UHランク"), T("甲類；質素 ≥0.75、地價 ≥0.70、景觀 ≥0.35、環境 ≥0.55、經濟 ≥0.72、污染 ≤0.25；有股票交易所及機場", "甲類；品質 ≥0.75、地價 ≥0.70、景觀 ≥0.35、環境 ≥0.55、經濟 ≥0.72、汙染 ≤0.25；有證券交易所及機場", "Group A; quality ≥0.75, land ≥0.70, scenery ≥0.35, environment ≥0.55, economy ≥0.72, pollution ≤0.25; stock exchange and airport", "甲類。品質0.75以上、地価0.70以上、景観0.35以上、環境0.55以上、経済0.72以上、汚染0.25以下。証券取引所と空港"), T("H 40%、UH 60%", "H 40%、UH 60%", "H 40%, UH 60%", "H 40%・UH 60%")],
              [T("H 級", "H 級", "Grade H", "Hランク"), T("乙類或甲類；質素 ≥0.60、地價 ≥0.50、環境 ≥0.40、經濟 ≥0.52", "乙類或甲類；品質 ≥0.60、地價 ≥0.50、環境 ≥0.40、經濟 ≥0.52", "Group B or A; quality ≥0.60, land ≥0.50, environment ≥0.40, economy ≥0.52", "乙類か甲類。品質0.60以上、地価0.50以上、環境0.40以上、経済0.52以上"), T("M 30%、H 70%", "M 30%、H 70%", "M 30%, H 70%", "M 30%・H 70%")],
              [T("M 級", "M 級", "Grade M", "Mランク"), T("質素 ≥0.40、地價 ≥0.30", "品質 ≥0.40、地價 ≥0.30", "quality ≥0.40, land ≥0.30", "品質0.40以上、地価0.30以上"), T("L 50%、M 50%", "L 50%、M 50%", "L 50%, M 50%", "L 50%・M 50%")],
              [T("L 級", "L 級", "Grade L", "Lランク"), T("其餘", "其餘", "the rest", "その他"), T("L 100%", "L 100%", "L 100%", "L 100%")],
            ],
          },
          {
            type: "figure",
            src: "assets/gameplay/newWaterfront.webp",
            caption: T("海濱住宅區慢慢升級：地價、景觀同服務覆蓋到位，建築等級就會一級級升上去。", "海濱住宅區慢慢升級：地價、景觀與服務覆蓋到位，建築等級就會一級級提升。", "A waterfront district levelling up: once land value, views and services are in place, buildings climb the grades one step at a time.", "海辺の住宅区が少しずつ成長：地価・眺望・公共サービスが揃うと、建物のグレードが段階的に上がる。"),
          },
        ],
      },
      {
        id: "environment",
        title: T("地價、污染、環境、健康、教育", "地價、污染、環境、健康、教育", "Land Value, Pollution, Environment, Health, Education", "地価、汚染、環境、健康、教育"),
        blocks: [
          {
            type: "p",
            text: T("呢幾個指標互相牽連，一齊決定地皮質素同市民生活水平：", "這幾個指標互相牽連，一起決定地皮品質和市民生活水準：", "These stats are deeply interlinked and together determine land quality and quality of life:", "これらの指標は互いに密接に関連し合い、土地の品質と市民の生活水準を決定します。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/sparklingWaterfront.webp",
            caption: T("黃昏嘅海面：臨海、公園同景觀會推高地價；工業同交通就會帶嚟污染。", "黃昏的海面：臨海、公園與景觀會推高地價；工業與交通則會帶來污染。", "The harbour at dusk: waterfront, parks and views push land value up, while industry and traffic bring pollution.", "夕暮れの海：水辺・公園・眺望は地価を押し上げ、工業と交通は汚染をもたらす。"),
          },
          {
            type: "ul",
            items: [
              T("地價：受警力／消防覆蓋、供電、公園、樹木、景觀加分，被污染同煤廠／機場／碼頭呢類滋擾設施拖低。", "地價：受警力／消防覆蓋、供電、公園、樹木、景觀加分，被污染以及燃煤電廠／機場／港口這類干擾設施拉低。", "Land value: boosted by police/fire coverage, power, parks, trees and scenery; pulled down by pollution and nuisance facilities like coal plants, the airport or the container port.", "地価：警察・消防のカバー率、電力、公園、樹木、景観によってプラスされ、汚染や石炭発電所・空港・港湾といった迷惑施設によってマイナスされます。"),
              T("污染：燃煤電廠、工業建築係主要來源（核電廠污染極低），成熟樹木可以減最多兩成半污染，落雨都會沖走部份污染。", "污染：燃煤電廠、工業建築是主要來源（核能電廠污染極低），成熟樹木可以減少最多兩成五污染，降雨也會沖掉部分污染。", "Pollution: coal plants and industrial buildings are the main sources (nuclear power pollutes almost nothing); mature trees cut up to about a quarter of total pollution, and rainfall washes some of it away too.", "汚染：石炭発電所と工業建築が主な発生源です（原子力発電はほぼ汚染しません）。成熟した樹木は汚染を最大約4分の1削減でき、降雨も一部を洗い流します。"),
              T("健康指數：睇醫院覆蓋、污染程度、公園康樂、供電、治安、教育水平綜合評估，醫院使用率過高會扣分；預期壽命同健康指數直接掛鈎。", "健康指數：依醫院覆蓋、污染程度、公園休閒、供電、治安、教育水準綜合評估，醫院使用率過高會扣分；平均壽命與健康指數直接掛鉤。", "Health index: a combined assessment of hospital coverage, pollution level, park/recreation access, power, public safety and education level, with a penalty once hospital utilisation runs too high; life expectancy is tied directly to the health index.", "健康指数：病院のカバー率、汚染度、公園・レクリエーション、電力、治安、教育水準を総合的に評価します。病院の利用率が高すぎるとマイナス評価になり、平均寿命は健康指数に直結します。"),
              T("疫情：人口密度、污染、醫療容量壓力會提高爆發風險，各種醫療／衛生政策可以降低風險同加快康復。", "疫情：人口密度、污染、醫療容量壓力會提高爆發風險，各種醫療／衛生政策可以降低風險和加快恢復。", "Epidemics: population density, pollution and strained healthcare capacity raise outbreak risk; various healthcare/public-health policies reduce that risk and speed up recovery.", "疫病：人口密度、汚染、医療キャパシティの逼迫が発生リスクを高めます。各種医療・公衆衛生政策はリスクを下げ、回復を早めます。"),
              T("教育：分基礎（小學中學＋圖書館覆蓋）同高等（社區學院＋大學覆蓋）兩條獨立指數，會慢慢向覆蓋率決定嘅目標值靠近。", "教育：分基礎（國小國中＋圖書館覆蓋）和高等（社區學院＋大學覆蓋）兩條獨立指數，會慢慢向覆蓋率決定的目標值靠近。", "Education: tracked as two independent indices - basic (primary/secondary schools plus library coverage) and higher (community colleges plus universities) - each gradually drifting toward a target set by local coverage.", "教育：基礎教育（小中学校＋図書館のカバー率）と高等教育（コミュニティカレッジ＋大学のカバー率）という2つの独立した指数があり、それぞれカバー率が決める目標値に向かって徐々に近づいていきます。"),
            ],
          },
        ],
      },
      {
        id: "power",
        title: T("電力", "電力", "Power", "電力"),
        blocks: [
          {
            type: "p",
            text: T("電由電廠出發，沿電線、道路同建築物傳出去；空嘅分區地只要貼住有電嘅格就有電。用電多過發電嘅話，新樓唔起、需求下降。", "電從電廠出發，沿電線、道路和建築傳出去；空的分區地只要緊鄰有電的格子就有電。用電超過發電量的話，新樓不會蓋、需求下降。", "Power leaves the plant along power lines, roads and buildings; empty zoned land is powered when it touches a powered tile. When the city uses more than it generates, new buildings stop and demand falls.", "電気は発電所から送電線・道路・建物を伝わり、空いている区画も通電しているマスに接していれば電気が来ます。使用量が発電量を上回ると新しい建物が建たず、需要も下がります。"),
          },
          {
            type: "table",
            head: [
              T("電廠", "電廠", "Plant", "発電所"),
              T("價錢", "價格", "Cost", "費用"),
              T("發電", "發電", "Output", "出力"),
              T("每月", "每月", "Monthly", "月額"),
              T("壽命", "壽命", "Life", "寿命"),
              T("污染", "污染", "Pollution", "汚染"),
            ],
            rows: [
              [
                T("燃煤電廠", "燃煤電廠", "Coal Plant", "石炭発電所"),
                T("$3,000", "$3,000", "$3,000", "$3,000"),
                T("600 MW", "600 MW", "600 MW", "600 MW"),
                T("$420", "$420", "$420", "$420"),
                T("35 年", "35 年", "35 years", "35年"),
                T("高", "高", "High", "多い"),
              ],
              [
                T("太陽能電廠", "太陽能電廠", "Solar Plant", "太陽光発電所"),
                T("$6,000", "$6,000", "$6,000", "$6,000"),
                T("180 MW", "180 MW", "180 MW", "180 MW"),
                T("$140", "$140", "$140", "$140"),
                T("25 年", "25 年", "25 years", "25年"),
                T("低", "低", "Low", "少ない"),
              ],
              [
                T("核能電廠", "核能電廠", "Nuclear Plant", "原子力発電所"),
                T("$28,000", "$28,000", "$28,000", "$28,000"),
                T("2,400 MW", "2,400 MW", "2,400 MW", "2,400 MW"),
                T("$900", "$900", "$900", "$900"),
                T("60 年", "60 年", "60 years", "60年"),
                T("極低排放", "極低排放", "Almost none", "ごくわずか"),
              ],
            ],
          },
          {
            type: "p",
            text: T("電廠用得耐會老化：過咗一段時間之後發電慢慢減少，到壽命就停產。「☰ → 設定」入面可以開「自動更換老化發電廠」。核能電廠佔 12×12 格，係大城市嘅選擇。", "電廠用久了會老化：過一段時間後發電量逐漸減少，到壽命就停產。「☰ → 設定」裡可以開啟「自動更換老化發電廠」。核能電廠占 12×12 格，是大城市的選擇。", "Plants age: after some years their output falls, and at the end of their life they stop. Settings (under ☰) has Auto-replace aged power plants. The nuclear plant takes 12×12 tiles, a choice for a big city.", "発電所は年数とともに老朽化し、出力が少しずつ下がって寿命で停止します。「☰ → 設定」の「老朽化した発電所を自動交換」で自動更新できます。原子力発電所は12×12マスで、大都市向けです。"),
          },
          {
            type: "figure",
            shot: "plant",
            caption: T("電力水務：三款電廠同電線", "電力水務：三種電廠和電線", "Utilities: the three plants and the power line", "電力水務：3種類の発電所と送電線"),
          },
          {
            type: "tip",
            text: T("燃煤電廠會污染附近，拖低地價、健康同環境；放遠住宅，或者錢夠就轉用太陽能同核能。", "燃煤電廠會污染附近，拉低地價、健康和環境；離住宅遠一點，或資金足夠時改用太陽能和核能。", "A coal plant pollutes its surroundings, pulling down land value, health and the environment: keep it away from homes, and move to solar and nuclear when you can afford them.", "石炭発電所は周囲を汚染し、地価・健康・環境を下げます。住宅から離し、資金ができたら太陽光や原子力へ。"),
          },
        ],
      },
      {
        id: "roads",
        title: T("道路、天橋同區外連線", "道路、天橋與區外連線", "Roads, flyovers and links beyond the map", "道路・高架橋と地区外への接続"),
        blocks: [
          {
            type: "p",
            text: T("道路每格 $10，跨水嘅橋每格 $75。「路政署」→「道路」上面有四款路：", "道路每格 $10，跨水的橋每格 $75。「路政署」→「道路」上方有四種路型：", "Roads are $10 a tile, bridges over water $75. Above Road in the Highways Department are four kinds:", "道路は1マス$10、水上の橋は$75。「道路局」の「道路」の上に4種類あります。"),
          },
          {
            type: "ul",
            items: [
              {
                label: T("地面", "地面", "Ground", "地上"),
                text: T("普通馬路。兩條路並排會自動合成一條擴闊咗嘅路。", "一般道路。兩條路並排會自動合併成一條拓寬的路。", "An ordinary road. Two laid side by side become one wider road.", "普通の道路。2本並べると自動で拡幅された道路になります。"),
              },
              {
                label: T("雙線來回", "雙線來回", "Dual road", "往復4車線"),
                text: T("一次拖出兩邊各自行車、中間有分隔帶嘅雙程路（靠左行）；分隔帶按附近環境種棕櫚樹、花槽或者樹。", "一次拖出兩側分向行駛、中間有分隔帶的雙向道路（靠左行駛）；分隔帶依附近環境種棕櫚樹、花槽或樹木。", "One drag lays a two-way road with a central median (traffic keeps left); the median gets palms, flower beds or trees to suit the street.", "1回のドラッグで中央分離帯つきの往復道路（左側通行）。分離帯には周囲に合わせてヤシ・花壇・樹木が植わります。"),
              },
              {
                label: T("天橋", "天橋", "Flyover", "高架橋"),
                text: T("離地四層高嘅高架路，兩頭各有四格斜路，最少 9 格長；可以跨過馬路做立交，下面照行車。", "離地四層高的高架道路，兩端各有四格坡道，最少 9 格長；可跨越道路形成立體交叉，下方照常通車。", "A road four levels up, with four ramp tiles at each end and nine tiles at least; it can cross another road as an interchange, with traffic still running underneath.", "地上4層分の高さの高架道路。両端に4マスのスロープ、全長9マス以上。道路の上を越えて立体交差にでき、下も通行できます。"),
              },
              {
                label: T("懸索橋", "懸索橋", "Suspension", "吊り橋"),
                text: T("跨海大橋，最少要 10 格海；有橋塔同吊索，夜晚亮燈。", "跨海大橋，至少要 10 格海面；有橋塔和吊索，夜間亮燈。", "A bridge across the sea, over 10 tiles of water at least, with towers and cables that light up at night.", "海を渡る大橋。海が10マス以上必要で、主塔とケーブルが夜にライトアップされます。"),
              },
            ],
          },
          {
            type: "figure",
            shot: "road",
            caption: T("路政署：四款路同海底隧道", "路政署：四種路型和海底隧道", "Highways Department: the four kinds of road and the undersea tunnel", "道路局：4種類の道路と海底トンネル"),
          },
          {
            type: "figure",
            src: "assets/gameplay/flyover.webp",
            caption: T("天橋跨過馬路做立交", "天橋跨越道路形成立體交叉", "A flyover crossing a road as an interchange", "道路を越える高架橋の立体交差"),
          },
          {
            type: "h3",
            text: T("海底隧道", "海底隧道", "Undersea tunnel", "海底トンネル"),
          },
          {
            type: "p",
            text: T("由一邊岸拖過海去對岸，兩邊各起一個隧道口：$30,000，每格海另加 $150；按車流收隧道費，收入喺預算總覽嘅「隧道費」。", "從一側岸邊拖過海到對岸，兩邊各蓋一個隧道口：$30,000，每格海面另加 $150；依車流收取隧道費，收入列在預算總覽的「隧道費」。", "Drag from one shore across the water to the other; a portal goes up on each side. $30,000 plus $150 for each tile of sea; it earns tolls by traffic, shown as tunnel tolls in the Budget Overview.", "岸から対岸までドラッグすると、両側にトンネル口ができます。$30,000に海1マスごと$150。交通量に応じて通行料が入り、予算概要に表示されます。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/suspensionBridgeDusk.webp",
            caption: T("黃昏嘅懸索橋", "黃昏的懸索橋", "A suspension bridge at dusk", "夕暮れの吊り橋"),
          },
          {
            type: "h3",
            text: T("區外連線", "區外連線", "Links to the neighbouring districts", "地区外への接続"),
          },
          {
            type: "p",
            text: T("將路起到地圖邊，就同鄰區連通：市民可以出區返工，鄰區嘅人亦會入嚟返工，旅客多咗，貨物可以經公路運出去。冇對外道路又冇貨櫃碼頭，工業需求會下降。「更多訊息」抽屜嘅「區外連線」顯示每條路去邊區、幾多線同使用率；巴士、渡輪同地鐵線都可以開出地圖邊，去到鄰區嘅一個站。", "把道路蓋到地圖邊緣，就會與鄰區連通：居民可以跨區上班，鄰區的人也會進來上班，旅客增加，貨物可經公路運出。沒有對外道路又沒有貨櫃碼頭，工業需求會下降。「更多訊息」抽屜的「區外連線」會顯示每條路通往哪區、幾線道和使用率；公車、渡輪和地鐵路線也能開出地圖邊緣，通往鄰區的一個站。", "Build a road to the edge of the map and it joins the next district: residents can commute out, neighbours commute in, more visitors come, and goods can leave by road. With no road out and no container port, industrial demand falls. Region links, in the More drawer, show where each road leads, its lanes and how busy it is. Bus, ferry and metro lines can run off the edge of the map to a stop in the next district too.", "道路を地図の端まで延ばすと隣の地区とつながります。住民の地区外への通勤、隣の地区からの通勤、観光客の増加、道路による貨物輸送が始まります。外への道路もコンテナ港もないと工業需要が下がります。「更多訊息（MORE）」の「地区外接続」で、各道路の行き先・車線数・利用率がわかります。バス・フェリー・地下鉄の路線も地図の端から隣の地区の駅へ延ばせます。"),
          },
          {
            type: "tip",
            text: T("輕鐵路軌打直過馬路會變平交路，車同輕鐵輪流過。", "輕鐵軌道垂直穿過道路會變成平交道，汽車和輕鐵輪流通過。", "A light rail track laid straight across a road becomes a level crossing, and cars and trains take turns.", "ライトレールの線路が道路を直角に横切ると踏切になり、車と電車が交互に通ります。"),
          },
        ],
      },
      {
        id: "economy",
        title: T("經濟：稅收、預算、貸款、股市", "經濟：稅收、預算、貸款、股市", "Economy: Taxes, Budget, Loans, Stock Market", "経済：税制、予算、ローン、株式市場"),
        blocks: [
          {
            type: "h3",
            text: T("稅率同收入", "稅率與收入", "Tax Rate and Income", "税率と収入"),
          },
          {
            type: "figure",
            src: "assets/gameplay/containerPort.webp",
            caption: T("貨櫃碼頭同工業區夜晚照常運作：工業同商業稅係城市收入嘅骨幹。", "貨櫃碼頭與工業區夜間照常運作：工業與商業稅是城市收入的骨幹。", "The container port and industrial zones keep working through the night — industrial and commercial tax are the backbone of city income.", "夜も稼働するコンテナ港と工業区：工業税と商業税が都市収入の柱になる。"),
          },
          {
            type: "p",
            text: T("稅率可以喺 4% 至 20% 之間調整，預設 9%。每個住宅居民、每座商業／工業建築都會按稅率貢獻月收入，稅率愈高抽得愈多，但都會拖低住宅需求同快樂指數，要自己搵平衡。", "稅率可以在 4% 到 20% 之間調整，預設 9%。每個住宅居民、每棟商業／工業建築都會依稅率貢獻月收入，稅率越高徵得越多，但也會拉低住宅需求和快樂指數，要自己拿捏平衡。", "The tax rate can be set anywhere from 4% to 20%, defaulting to 9%. Every resident and every commercial/industrial building contributes monthly income scaled to the tax rate - a higher rate collects more, but also drags down residential demand and happiness, so it's a balancing act.", "税率は4%から20%の範囲で調整でき、デフォルトは9%です。すべての住民、すべての商業・工業建築が税率に応じて月収に貢献します。税率が高いほど徴収額は増えますが、住宅需要と幸福度を押し下げるため、バランスを取る必要があります。"),
          },
          {
            type: "h3",
            text: T("部門撥款", "部門撥款", "Department Funding", "部門予算"),
          },
          {
            type: "p",
            text: T("道路、警察、消防、公園四個部門各自有 50% 至 150% 嘅撥款滑桿，直接影響嗰個部門嘅維修／服務開支，同埋間接影響治安、消防覆蓋等城市指標。", "道路、警察、消防、公園四個部門各自有 50% 到 150% 的撥款滑桿，直接影響該部門的維護／服務支出，也間接影響治安、消防覆蓋等城市指標。", "Roads, police, fire and parks each have their own funding slider from 50% to 150%, directly scaling that department's upkeep/service spending and indirectly affecting city stats like public safety and fire coverage.", "道路・警察・消防・公園の4部門にはそれぞれ50%から150%の予算スライダーがあり、その部門の維持・サービス支出に直接影響するほか、治安や消防カバー率などの都市指標にも間接的に影響します。"),
          },
          {
            type: "h3",
            text: T("貸款同信貸評級", "貸款與信用評等", "Loans and Credit Rating", "ローンと信用格付け"),
          },
          {
            type: "p",
            text: T("資金唔夠可以借貸款，有三種固定方案（$5,000／36 個月／8% 年利率、$10,000／48 個月／10%、$25,000／60 個月／12%），每月自動還款，還清會自動消失。信貸評級 A／B／C／D 按總負債同月收入嘅比例計算，評級會影響玩家對城市財政狀況嘅判斷。", "資金不夠可以貸款，有三種固定方案（$5,000／36 個月／年利率 8%、$10,000／48 個月／10%、$25,000／60 個月／12%），每月自動還款，還清會自動消失。信用評等 A／B／C／D 依總負債與月收入的比例計算，評等會影響玩家對城市財政狀況的判斷。", "Short on cash? Take out a loan - three fixed options exist ($5,000 over 36 months at 8% APR, $10,000 over 48 months at 10%, $25,000 over 60 months at 12%), auto-repaid monthly and cleared automatically once paid off. Credit rating (A/B/C/D) is calculated from the ratio of total debt to monthly income, and shapes how sound the city's finances look.", "資金が足りない場合はローンを組めます。固定の3プランがあります（$5,000／36ヶ月／年利8%、$10,000／48ヶ月／10%、$25,000／60ヶ月／12%）。毎月自動返済され、完済すると自動的に消滅します。信用格付け（A／B／C／D）は総負債と月収の比率で計算され、都市の財政状態を測る指標になります。"),
          },
          {
            type: "p",
            text: T("如果預算跌穿 $0，城市會被標記為「破產」狀態並彈出警告，但呢個淨係狀態提示，唔係遊戲直接結束——預算返回正數就會自動解除。", "如果預算跌破 $0，城市會被標記為「破產」狀態並跳出警告，但這只是狀態提示，不是遊戲直接結束——預算回到正數就會自動解除。", "If the budget drops below $0, the city is flagged “bankrupt” and shows a warning - but this is just a status indicator, not an instant game-over; it clears automatically once the budget returns positive.", "予算が$0を下回ると、都市は「財政破綻」状態としてマークされ警告が表示されますが、これは状態表示に過ぎず即座にゲームオーバーになるわけではありません。予算がプラスに戻れば自動的に解除されます。"),
          },
          {
            type: "h3",
            text: T("股票交易所", "證券交易所", "Stock Exchange", "証券取引所"),
          },
          {
            type: "p",
            text: T("起咗股票交易所（見下面特殊建築表）先會有運作中嘅股市：35 隻股票入面 10 隻組成「恒生指數」，任何時候得 20 隻上市，表現最差嘅非指數股會定期被非上市股頂替。股市有牛市／橫行／熊市三種週期，會隨機轉換；股價受城市表現（快樂、法治、商業需求、污染、盈餘）影響，仲有機會股災——一次過全部股票跌 3 至 5 成，之後維持一段熊市先慢慢恢復。", "蓋了證券交易所（見下方特殊建築表）才會有運作中的股市：35 檔股票中 10 檔組成「恒生指數」，任何時候只有 20 檔上市，表現最差的非指數股會定期被未上市股取代。股市有多頭／盤整／空頭三種週期，會隨機轉換；股價受城市表現（快樂度、法治、商業需求、污染、盈餘）影響，還有機會發生股災——一次性所有股票下跌 3 到 5 成，之後維持一段空頭期才慢慢恢復。", "A working stock market only exists once the Stock Exchange building is built (see the special-buildings table below): 10 of 35 catalogued companies form the Hang Seng-style Index, with only 20 stocks listed at any time - the worst-performing non-index stock periodically gets swapped for one that isn't yet listed. The market cycles through bull/range/bear regimes at random; prices are driven by overall city performance (happiness, rule of law, commercial demand, pollution, treasury surplus), and crashes can occur - dropping every listed stock 30-50% at once, followed by an extended bear period before it slowly recovers.", "証券取引所（下記の特殊建築表を参照）を建設して初めて株式市場が稼働します：カタログ上の35社のうち10社が「ハンセン指数」を構成し、常時上場しているのは20銘柄のみです。パフォーマンスが最も悪い非指数銘柄は定期的に未上場銘柄と入れ替わります。市場は強気・レンジ・弱気の3局面をランダムに循環し、株価は都市のパフォーマンス（幸福度・法治・商業需要・汚染・財政黒字）の影響を受けます。暴落が発生することもあり、上場銘柄が一斉に3〜5割下落した後、しばらく弱気相場が続いてから徐々に回復します。"),
          },
        ],
      },
      {
        id: "council",
        title: T("立法會與政策", "立法會與政策", "The Legislative Council and Policies", "立法会と政策"),
        blocks: [
          {
            type: "p",
            text: T("人口達 10,000 就可以起立法會，之後就會有十位有名有姓嘅官員議員：行政長官（主持，唔投票）、四位無投票權嘅部門首長（財政、警務、天文台、文化），同五位有投票權嘅議員（民主、自由、商界、旅遊、宗教派系）。", "人口達到 10,000 就可以蓋立法會，之後就會有十位有名有姓的官員議員：行政長官（主席，不投票）、四位無投票權的部門首長（財政、警務、天文台、文化），以及五位有投票權的議員（民主、自由、商界、旅遊、宗教派系）。", "Once population reaches 10,000, you can build the Legislative Council, unlocking ten named officials and members: the Chief Executive (chair, non-voting), four non-voting department heads (Treasury, Police, Observatory, Culture), and five voting councillors (representing Democracy, Liberty, Business, Tourism and Religion factions).", "人口が10,000に達すると立法会を建設でき、実名を持つ官僚・議員10人が登場します：行政長官（議長、投票権なし）、投票権のない4人の部門トップ（財政・警務・天文台・文化）、そして投票権を持つ5人の議員（民主派・自由派・商界・観光業界・宗教団体）です。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/legislativeCouncil.webp",
            caption: T("立法會會議：議員有自己嘅立場同派系，法案通過與否會直接改變城市規則。", "立法會會議：議員有自己的立場與派系，法案通過與否會直接改變城市規則。", "A Legislative Council session: councillors have their own stances and factions, and whether a bill passes changes the city's rules.", "立法会の審議：議員にはそれぞれ立場と派閥があり、法案の可否が都市のルールを直接変える。"),
          },
          {
            type: "h3",
            text: T("法案同決議", "法案與決議", "Bills and Resolutions", "法案と決議"),
          },
          {
            type: "p",
            text: T("法案／條例係長期生效嘅政策，每月有固定開支，部份要人口達標先解鎖；決議就係一次性項目（例如撥款、活動），要預先畀一筆錢，仲有冷卻時間唔可以連續提出。", "法案／條例是長期生效的政策，每月有固定支出，部分要人口達標才會解鎖；決議則是一次性項目（例如撥款、活動），要預先支付一筆費用，還有冷卻時間不能連續提出。", "Bills/ordinances are standing policies with an ongoing monthly cost, some gated behind a population threshold; resolutions are one-off items (funding, events) that cost an upfront payment and have a cooldown before they can be proposed again.", "法案・条例は継続的に効力を持つ政策で毎月固定の支出があり、一部は人口条件を満たさないと解禁されません。決議は一回限りの案件（補助金・イベントなど）で、事前に費用を支払う必要があり、連続して提案できないクールダウン期間があります。"),
          },
          {
            type: "p",
            text: T("有兩條決議特別重要：「海洋公園發展計劃」（要人口 35,000、月收入 $6,000、月盈餘 $1,000、經濟指數 50 先可以支付 $10,000 提出）同「我愛玫瑰園計劃」（人口 80,000、月收入 $12,000、月盈餘 $2,000、經濟指數 65，支付 $25,000）——分別解鎖海洋公園同機場嘅建造權，呢兩條決議一旦議會通過就實會成功（唔似其他決議仲要再抽一次成功率）。", "有兩項決議特別重要：「海洋公園發展計畫」（要人口 35,000、月收入 $6,000、月盈餘 $1,000、經濟指數 50 才能支付 $10,000 提出）和「玫瑰園計畫」（人口 80,000、月收入 $12,000、月盈餘 $2,000、經濟指數 65，支付 $25,000）——分別解鎖海洋公園和機場的建造權，這兩項決議一旦議會通過就一定會成功（不像其他決議還要再抽一次成功率）。", "Two resolutions matter more than most: the “Ocean Park Development Project” (requires population 35,000, monthly income $6,000, monthly surplus $1,000, economy index 50, and a $10,000 payment to submit) and the “I Love Rose Garden Project” (population 80,000, income $12,000, surplus $2,000, economy index 65, a $25,000 payment) - these unlock the right to build Ocean Park and the Airport respectively. Both are guaranteed to succeed once approved by council, unlike ordinary event-style resolutions which still roll for a success chance afterward.", "特に重要な決議が2つあります：「オーシャンパーク発展計画」（人口35,000、月収$6,000、月間黒字$1,000、経済指数50を満たし、$10,000を支払って提出）と「ローズガーデン計画」（人口80,000、月収$12,000、月間黒字$2,000、経済指数65、$25,000を支払う）です。それぞれオーシャンパークと空港の建設権を解禁します。この2つの決議は議会で可決されれば必ず成功します（他の決議のように可決後に改めて成功率の判定があるわけではありません）。"),
          },
          {
            type: "h3",
            text: T("點樣投票", "如何投票", "How Voting Works", "投票の仕組み"),
          },
          {
            type: "p",
            text: T("五位議員嘅立場由議題取態、城市迫切需要、財政壓力、對行政長官嘅信任，同同其他官員嘅關係綜合計算，唔係隨機。動議要拎到至少 3 票先算通過議會，之後仲要玩家以行政長官身份做最後嘅批准／否決——否決一條已經通過嘅動議，會扣減所有投贊成票議員對你嘅信任。", "五位議員的立場由議題傾向、城市迫切需求、財政壓力、對行政長官的信任，和與其他官員的關係綜合計算，不是隨機。動議要拿到至少 3 票才算通過議會，之後還要玩家以行政長官身分做最後的批准／否決——否決一項已經通過的動議，會扣減所有投贊成票議員對你的信任。", "Each councillor's stance is computed deterministically from their ideology on the issue, how urgently the city currently needs it, fiscal pressure relative to the budget, their trust in the Chief Executive, and their relationship with the sponsoring official(s) - never random. A motion needs at least 3 “yes” votes to pass the council, after which the player, as Chief Executive, makes the final approve/veto call - vetoing a passed motion costs trust with every councillor who voted for it.", "5人の議員の立場は、議題に対するイデオロギー、都市が現在どれだけ切実にそれを必要としているか、予算に対する財政的プレッシャー、行政長官への信頼度、提案した官僚との関係性から総合的に計算されます（ランダムではありません）。動議は少なくとも3票の賛成を得れば議会を通過し、その後プレイヤーが行政長官として最終的な承認・拒否権を行使します——可決された動議を拒否すると、賛成票を投じたすべての議員からの信頼を失います。"),
          },
        ],
      },
      {
        id: "population",
        title: T("人口、快樂指數、失業率", "人口、快樂指數、失業率", "Population, Happiness, Unemployment", "人口、幸福度、失業率"),
        blocks: [
          {
            type: "p",
            text: T("快樂指數由供電覆蓋、消防／警力覆蓋、公園覆蓋、樹木景觀、道路撥款、各種政策、法治、健康指數同地標嘅快樂加成組成，再減去稅率過高、污染、失業、疫情同「城市黑點」（負面話題）嘅扣分。", "快樂指數由供電覆蓋、消防／警力覆蓋、公園覆蓋、樹木景觀、道路撥款、各種政策、法治、健康指數和地標的快樂加成組成，再減去稅率過高、污染、失業、疫情和「城市負面話題」的扣分。", "Happiness combines power coverage, fire/police coverage, park coverage, trees/scenery, road funding, various policies, rule of law, the health index and landmark happiness bonuses - minus penalties for too-high tax, pollution, unemployment, epidemics and negative city “viral” moments.", "幸福度は、電力カバー率、消防・警察カバー率、公園カバー率、樹木・景観、道路予算、各種政策、法治、健康指数、ランドマークによる幸福度ボーナスを合算し、そこから税率過多、汚染、失業、疫病、都市の「炎上」的な負の話題によるマイナス分を差し引いて算出されます。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/citySence.webp",
            caption: T("一座有香港氣息嘅城市：人口、快樂指數同失業率互相牽動，決定城市會唔會繼續增長。", "一座有香港氣息的城市：人口、快樂指數與失業率互相牽動，決定城市會不會繼續成長。", "A city with a Hong Kong feel: population, happiness and unemployment pull on each other and decide whether the city keeps growing.", "香港らしい街並み：人口・幸福度・失業率が互いに影響し、都市が成長し続けるかを決める。"),
          },
          {
            type: "p",
            text: T("失業率 = 1 − 總職位容量 ÷ 勞動人口（勞動人口約為總人口六成）。職位由商業、科學園同一般工業建築提供；高學歷勞動力另外獨立計算「高學歷失業率」，睇佢哋搵唔搵到商業或科學園職位。", "失業率 = 1 − 總職缺容量 ÷ 勞動人口（勞動人口約為總人口六成）。職缺由商業、科學園和一般工業建築提供；高學歷勞動力另外獨立計算「高學歷失業率」，看他們找不找得到商業或科學園職缺。", "Unemployment rate = 1 − total job capacity ÷ labour force (labour force is roughly 60% of total population). Jobs come from commercial, science-park and ordinary industrial buildings; highly-educated workers track a separate “higher-education unemployment rate” based on whether they can find commercial or science-park jobs specifically.", "失業率 = 1 − 総雇用キャパシティ ÷ 労働力人口（労働力人口はおおよそ総人口の6割）。雇用は商業建築、サイエンスパーク、一般工業建築から提供されます。高学歴労働者については、商業またはサイエンスパークの雇用を見つけられているかを基準に「高学歴失業率」が別途計算されます。"),
          },
          {
            type: "p",
            text: T("犯罪率主要睇警力覆蓋：有覆蓋嘅地方基本犯罪率好低，冇覆蓋就明顯偏高，仲會被失業率進一步推高；廟宇教堂呢類「社區關懷」建築可以輕微降低犯罪率。", "犯罪率主要看警力覆蓋：有覆蓋的地方基本犯罪率很低，沒覆蓋就明顯偏高，還會被失業率進一步推高；廟宇教堂這類「社區關懷」建築可以輕微降低犯罪率。", "Crime rate is driven mainly by police coverage: covered areas have a low base crime rate, uncovered ones a noticeably higher one, further amplified by unemployment; “community support” buildings like temples and churches slightly reduce crime.", "犯罪率は主に警察のカバー率で決まります：カバーされているエリアは基礎犯罪率が低く、カバーされていないエリアは明らかに高くなり、失業率によってさらに増幅されます。寺院や教会などの「地域支援」建築は犯罪率をわずかに下げます。"),
          },
        ],
      },
      {
        id: "transport",
        title: T("交通：運輸公司、鐵路同交通門戶", "交通：運輸公司、鐵路與交通門戶", "Transport: the company, the railways and the gateways", "交通：運輸会社・鉄道・交通拠点"),
        blocks: [
          {
            type: "p",
            text: T("路上嘅小巴、的士、私家車同貨車係背景車流，唔使安排；塞車會拖低快樂指數同需求，八號風球或以上會停駛。巴士、渡輪、電車、輕鐵同地鐵就由你經營嘅運輸公司負責。", "路上的小巴、計程車、私家車和貨車是背景車流，不需安排；塞車會拉低快樂指數和需求，八號風球以上會停駛。公車、渡輪、電車、輕鐵和地鐵則由你經營的運輸公司負責。", "Minibuses, taxis, cars and lorries are background traffic that runs itself; congestion pulls down happiness and demand, and it all stops at Signal No. 8 or above. Buses, ferries, trams, light rail and the metro belong to the transport company you run.", "道路のミニバス・タクシー・自家用車・トラックは背景の交通で、手配は不要です。渋滞は幸福度と需要を下げ、シグナル8以上では運休します。バス・フェリー・路面電車・ライトレール・地下鉄は、あなたが経営する運輸会社の担当です。"),
          },
          {
            type: "table",
            head: [
              T("交通", "交通", "Mode", "交通"),
              T("幾時開", "開放條件", "Opens", "開放条件"),
              T("主要價錢", "主要價格", "Main costs", "主な費用"),
            ],
            rows: [
              [
                T("巴士", "公車", "Bus", "バス"),
                T("人口 3,000", "人口 3,000", "3,000 people", "人口3,000"),
                T("巴士站 $20、車廠 $4,000、巴士 $150–$320", "公車站 $20、車廠 $4,000、公車 $150–$320", "Stop $20, depot $4,000, buses $150–$320", "停留所$20、車庫$4,000、バス$150〜$320"),
              ],
              [
                T("渡輪", "渡輪", "Ferry", "フェリー"),
                T("人口 3,000", "人口 3,000", "3,000 people", "人口3,000"),
                T("碼頭 $2,500、新航線連第一隻船 $900", "碼頭 $2,500、新航線含第一艘船 $900", "Pier $2,500, a new route with its first boat $900", "埠頭$2,500、新航路（最初の船つき）$900"),
              ],
              [
                T("電車", "電車", "Tram", "路面電車"),
                T("人口 3,000", "人口 3,000", "3,000 people", "人口3,000"),
                T("路軌每格 $120、電車站 $150、路線 $250", "軌道每格 $120、電車站 $150、路線 $250", "Track $120 a tile, stop $150, line $250", "線路1マス$120、電停$150、路線$250"),
              ],
              [
                T("輕鐵", "輕鐵", "Light rail", "ライトレール"),
                T("人口 15,000，加立法會通過「輕便鐵路撥款」", "人口 15,000，並由立法會通過「輕便鐵路撥款」", "15,000 people and the council's Light Rail Funding", "人口15,000と議会の「ライトレール建設出資」可決"),
                T("路軌每格 $150 起、輕鐵站 $2,000、路線 $400、每卡 $400–$520", "軌道每格 $150 起、輕鐵站 $2,000、路線 $400、每節 $400–$520", "Track from $150 a tile, station $2,000, line $400, cars $400–$520", "線路1マス$150〜、駅$2,000、路線$400、車両1両$400〜$520"),
              ],
              [
                T("地鐵", "地鐵", "Metro", "地下鉄"),
                T("人口 30,000", "人口 30,000", "30,000 people", "人口30,000"),
                T("地鐵站 $15,000、地面或高架站 $8,000 起、路軌每格 $500 起、路線 $5,000", "地鐵站 $15,000、地面或高架站 $8,000 起、軌道每格 $500 起、路線 $5,000", "Underground station $15,000, surface or elevated station from $8,000, track from $500 a tile, line $5,000", "地下駅$15,000、地上・高架駅$8,000〜、線路1マス$500〜、路線$5,000"),
              ],
            ],
          },
          {
            type: "h3",
            text: T("運輸公司", "運輸公司", "The transport company", "運輸会社"),
          },
          {
            type: "p",
            text: T("運輸公司有自己嘅現金，開業有 $6,000，同政府庫房分開：車費收入同營運成本都入公司數，市政府嘅稅收同貸款唔會幫到佢。頂部有路線、車隊、乘客、財務同地底幾個視窗。月尾公司現金連續三個月係負數，所有路線會自動暫停，要賣車或者改路線先慢慢翻身。地鐵開放嗰陣，公司會收到一筆 $80,000 開辦資助。", "運輸公司有自己的現金，開業時有 $6,000，與政府庫房分開：車資收入和營運成本都記在公司帳上，市政府的稅收和貸款幫不上忙。頂部有路線、車隊、乘客、財務和地底幾個視窗。月底公司現金連續三個月為負數，所有路線會自動暫停，要賣車或調整路線才能慢慢翻身。地鐵開放時，公司會收到一筆 $80,000 的開辦補助。", "The company has its own cash, $6,000 to start, separate from the city treasury: fares and running costs go through its books, and the city's taxes and loans cannot help it. The top bar opens its Routes, Fleet, Passengers, Finance and Underground windows. If its cash ends three months in a row below zero, every route is suspended until you sell vehicles or rework the routes. When the metro opens, the company receives a one-off $80,000 grant.", "運輸会社には市の財政とは別の資金があり、開業時は$6,000。運賃と運行費は会社の勘定で、市の税収やローンでは補えません。上部から路線・車両・乗客・財務・地下の各ウィンドウを開けます。月末の資金が3か月続けてマイナスになると全路線が運休し、車両の売却や路線の見直しで立て直すことになります。地下鉄の開業時には$80,000の開業補助金が入ります。"),
          },
          {
            type: "h3",
            text: T("巴士", "公車", "Buses", "バス"),
          },
          {
            type: "p",
            text: T("巴士站放喺直路邊；車廠佔 3×3，門口要向馬路，每個車廠泊 12 架。開線時順序撳站，再定車費。路線卡「＋加車…」打開買巴士清單：二十三款巴士各有載客量、速度、價錢同營運成本，路上用返自己嘅樣，夜晚有車頭燈同車尾燈。巴士線做得好，附近塞車減少、商業地價上升、工業多人返工，住宅快樂指數都會升（豪宅住戶唔搭巴士，唔計）。", "公車站設在直路旁；車廠占 3×3，門口要朝向道路，每個車廠停 12 輛。開線時依序點站，再設定車資。路線卡「＋加車…」開啟購車清單：二十款公車各有載客量、速度、價格和營運成本，路上以自己的樣子出現，晚上有頭燈和尾燈。公車路線經營得好，附近塞車減少、商業地價上升、工業更多人上班，住宅快樂指數也會上升（豪宅住戶不搭公車，不計）。", "Bus stops go on straight roads; a depot takes 3×3 tiles with its door on a road and holds 12 buses. Click stops in order to make a route, then set the fare. A route card's + Bus… opens the buying list: twenty designs, each with its own capacity, speed, price and running cost, drawn as itself on the road with head and tail lamps at night. A good route eases traffic nearby, raises commercial land value, brings workers to industry and lifts residential happiness (except in the luxury homes, whose residents never ride the bus).", "バス停は直線道路沿いに。車庫は3×3で入口を道路に向け、1か所に12台。路線はバス停を順にクリックして作り、運賃を決めます。路線カードの「＋増車…」で購入リストが開き、全20車種が定員・速度・価格・運行費それぞれ異なり、道路でもその姿で走り、夜はライトが点きます。よい路線は周辺の渋滞を減らし、商業地価を上げ、工業に働き手を運び、住宅の幸福度を上げます（高級住宅の住民はバスに乗らないので対象外）。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/busTycoon.webp",
            caption: T("運輸公司模式：路線、車隊同財務", "運輸公司模式：路線、車隊和財務", "Transport mode: routes, fleet and finances", "運輸会社モード：路線・車両・財務"),
          },
          {
            type: "h3",
            text: T("渡輪同電車", "渡輪與電車", "Ferries and trams", "フェリーと路面電車"),
          },
          {
            type: "p",
            text: T("渡輪碼頭佔 2×2，貼岸放喺水上，3 格內要有路；開航線撳一個碼頭再撳另一個，會買埋第一隻船。電車路軌沿馬路拖：窄路每條行車線一條路軌，雙線路就喺中間鋪電車專用路。電車站撳喺直路軌上；開路線就沿路軌一個站一個站撳，再撳最後一個站完成。", "渡輪碼頭占 2×2，貼著岸邊放在水上，3 格內要有路；開航線時點一個碼頭再點另一個，會一併買下第一艘船。電車軌道沿道路拖曳：窄路每條車道一條軌道，雙向道路則在中間鋪電車專用道。電車站放在直軌上；開路線就沿軌道逐站點選，再點最後一站完成。", "A ferry pier takes 2×2 tiles of water against the shore, with a road within 3 tiles; click one pier and then another to open a route, which buys its first boat. Tram track is dragged along roads: one track per lane on a narrow road, a tram reserve down the middle of a dual road. Tram stops go on straight track; make a line by clicking the stops along the track in order, then the last one again to finish.", "フェリー埠頭は岸に接した水上に2×2、3マス以内に道路が必要です。埠頭を2つ順にクリックすると航路ができ、最初の船も購入されます。路面電車の線路は道路沿いにドラッグ：狭い道路は車線ごとに1本、往復4車線は中央に専用軌道。電停は直線の線路上に置き、路線は線路に沿って電停を順にクリックし、最後の電停をもう一度押して完成です。"),
          },
          {
            type: "figure",
            shot: "tram-ferry-tools",
            caption: T("電車工具：路軌、車站同路線", "電車工具：軌道、車站和路線", "The tram tools: track, stops and lines", "路面電車のツール：線路・電停・路線"),
          },
          {
            type: "h3",
            text: T("輕鐵", "輕鐵", "Light rail", "ライトレール"),
          },
          {
            type: "p",
            text: T("輕鐵路軌沿馬路拖係路面路軌，喺空地拖係專用路軌，打直過馬路就變平交路；揀「高架」就起高架橋同上落橋。輕鐵站要撳喺空地三格直路軌嘅中間，月台兩格長。路線卡「加輕鐵…」打開車款清單：七款由 1988 年原裝橙色到港鐵色嘅輕鐵；兩卡連掛時第二卡鏡像反轉，車門一律向住路邊。", "輕鐵軌道沿道路拖曳是路面軌道，在空地拖曳是專用軌道，垂直穿越道路就成為平交道；選「高架」則蓋高架橋和上下坡道。輕鐵站要點在空地上三格直軌的中間，月台兩格長。路線卡「加輕鐵…」開啟車款清單：七款從 1988 年原廠橘色到港鐵塗裝的輕鐵；兩節連掛時第二節鏡像翻轉，車門一律朝向路邊。", "Light rail track dragged along a road runs on the street; across open land it gets its own track, and straight across a road it makes a level crossing. Choose Elevated for viaducts with their ramps. A station goes in the middle of three straight tiles of track on open land, its platforms two tiles long. A line card's Add car… opens the list of seven designs, from the 1988 cars in the original orange to MTR livery; a pair's second car is mirrored so the doors always face the kerb.", "ライトレールの線路は道路沿いにドラッグすると併用軌道、空き地では専用軌道、道路を直角に横切ると踏切になります。「高架」を選ぶと高架橋とスロープを建設。駅は空き地の直線3マスの中央に置き、ホームは2マス。路線カードの「車両追加…」で、1988年の登場時の橙から港鉄塗装まで全7車種のリストが開きます。2両編成では2両目を左右反転して、ドアは常に歩道側を向きます。"),
          },
          {
            type: "figure",
            shot: "lightrail-tools",
            caption: T("輕鐵工具：地面、高架、車站同路線", "輕鐵工具：地面、高架、車站和路線", "The light rail tools: ground, elevated, stations and lines", "ライトレールのツール：地上・高架・駅・路線"),
          },
          {
            type: "h3",
            text: T("地鐵", "地鐵", "The metro", "地下鉄"),
          },
          {
            type: "p",
            text: T("地鐵路軌喺工具上面揀高度（地底、地面、高架）再拖，高架橋、隧道、上落橋同隧道口會自動起好。地底站係路邊一個 1×1 出入口，覆蓋周圍 10 格；地面站或者高架站就撳喺五格直路軌嘅中間。轉車站、道岔同鐵路上蓋物業都有；車站附近人愈多，搭嘅人愈多。", "地鐵軌道先在工具上方選高度（地底、地面、高架）再拖曳，高架橋、隧道、上下坡道和隧道口會自動蓋好。地底站是路邊一個 1×1 出入口，覆蓋周圍 10 格；地面站或高架站則點在五格直軌的中間。也有轉乘站、道岔和車站上蓋物業；車站附近人越多，搭乘的人越多。", "Pick a height for metro track (underground, ground or elevated) and drag; viaducts, tunnels, ramps and portals build themselves. An underground station is a 1×1 entrance beside a road serving 10 tiles around; a ground or elevated station goes in the middle of five straight tiles of track. There are interchanges, points and property over the stations, and the more people live near a station, the more ride.", "地下鉄の線路は、ツール上部で高さ（地下・地上・高架）を選んでドラッグ。高架橋・トンネル・スロープ・トンネル口は自動で建設されます。地下駅は道路沿いの1×1の出入口で周囲10マスをカバー。地上駅・高架駅は直線5マスの線路の中央に置きます。乗換駅・分岐器・駅上の物件開発もあり、駅の周りに人が多いほど利用者が増えます。"),
          },
          {
            type: "figure",
            shot: "metro-tools",
            caption: T("地鐵工具：路線同揀高度嘅路軌", "地鐵工具：路線和可選高度的軌道", "The metro tools: lines, and track at the height you choose", "地下鉄のツール：路線と高さを選べる線路"),
          },
          {
            type: "figure",
            src: "assets/gameplay/elevatedStationDay.webp",
            caption: T("高架站同列車", "高架站和列車", "An elevated station and its trains", "高架駅と列車"),
          },
          {
            type: "h3",
            text: T("交通門戶", "交通門戶", "Gateways", "交通拠点"),
          },
          {
            type: "p",
            text: T("「公共設施」→「交通門戶」有貨櫃碼頭（人口 15,000，$12,000）、郵輪碼頭（人口 40,000，$40,000，要起喺海邊、附近要有交通）同機場（$150,000，要立法會先通過「我愛玫瑰園計劃」）。飛機沿航線升降、貨船同郵輪入港靠泊，帶嚟貨運同旅客；八號風球或以上全部暫停。", "「公共設施」→「交通門戶」有貨櫃碼頭（人口 15,000，$12,000）、郵輪碼頭（人口 40,000，$40,000，要蓋在海邊、附近要有交通）和機場（$150,000，須先由立法會通過「我愛玫瑰園計劃」）。飛機沿航線起降、貨船和郵輪進港靠泊，帶來貨運和旅客；八號風球以上全部暫停。", "Public Services, then Transport Gateways, has the container port (15,000 people, $12,000), the cruise terminal (40,000 people, $40,000, on the shore with transport nearby) and the airport ($150,000, once the council has passed the I Love Rose Garden Project). Planes fly their routes in and out and ships berth, bringing freight and visitors; everything stops at Signal No. 8 or above.", "「公共施設」→「交通拠点」にコンテナ港（人口15,000、$12,000）、クルーズターミナル（人口40,000、$40,000、海沿いで近くに交通が必要）、空港（$150,000、議会で「ローズガーデン計画」の可決が必要）があります。飛行機は航路を発着し、貨物船やクルーズ船が入港して貨物と観光客をもたらします。シグナル8以上ではすべて停止します。"),
          },
          {
            type: "p",
            text: T("起機場同擴建都係先規劃：揀機場區工具會彈出規劃窗，揀幾多條跑道（1–3 條）同幾多座客運大樓，再拖地。要擴建就喺機場邊劃加建地：兩條長邊任何一邊加跑道，跑道尾兩頭拖長加客運大樓。地上嘅樓、路同電線會收地賠償，畫落海就填海；地大起大型客運大樓，位唔夠會自動加長跑道（最長 36 格），機場逐個月自己起好。", "蓋機場和擴建都是先規劃：選擇機場區工具會彈出規劃視窗，選擇幾條跑道（1–3 條）與幾座航廈，再拖曳土地。要擴建就在機場旁劃出擴建用地：兩條長邊任何一邊加跑道，跑道尾端兩頭拉長加航廈。地上的建築、道路和電線會徵收並補償，劃到海上就填海；土地大就蓋大型航廈，空間不夠會自動延長跑道（最長 36 格），機場逐月自己完工。", "Building or growing the airport starts with a plan: the airport zone tool opens a planning window where you pick 1 to 3 runways and the number of terminals, then drag the land. To grow it, mark new land beside it: a runway on either long side, longer runways at either end for more terminals. Buildings, roads and power lines on the land are resumed with compensation and land over the sea is reclaimed; big land gets large terminals, the runways lengthen by themselves (up to 36 tiles) when the terminals need room, and the airport builds itself a phase a month.", "空港の建設も拡張もまず計画から：空港エリアツールで計画ウィンドウが開き、滑走路（1〜3本）とターミナルの数を選んでから土地をドラッグします。拡張するときは空港の隣に拡張用地を描きます。長辺のどちら側にも滑走路を追加でき、滑走路の両端を延ばしてターミナルを増やせます。用地の建物・道路・電線は収用・補償され、海は埋め立てられます。広い土地には大型ターミナル、足りなければ滑走路が自動で延び（最長36マス）、空港は毎月1期ずつ完成します。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/airport.webp",
            caption: T("機場：飛機沿校準航線升降", "機場：飛機沿校準航線起降", "The airport: planes on their calibrated routes", "空港：調整された航路で発着する飛行機"),
          },
        ],
      },
      {
        id: "landmarks",
        title: T("特殊建築解鎖規格", "特殊建築解鎖規格", "Special Building Unlock Specs", "特殊建築の解禁条件一覧"),
        blocks: [
          // (the unlock table, its notes and headings come straight from the site's manual data in i18n.js,
          // SITE_MANUAL_ROWS / SITE_MANUAL_NOTES, kept in step with docs/user-manual.md)
          { type: "p", text: fromSite((t) => t.manual.intro) },
          {
            type: "figure",
            src: "assets/gameplay/buddhaAtNight.webp",
            caption: T("夜訪大佛：人口達 12,000 就可以起，係最早解鎖嘅大型地標之一。", "夜訪大佛：人口達 12,000 即可興建，是最早解鎖的大型地標之一。", "The Big Buddha at night: unlocked at 12,000 population, one of the earliest large landmarks.", "夜の大仏：人口 12,000 で解禁される、最も早い大型ランドマークのひとつ。"),
          },
          { type: "table", head: fromSite((t) => t.manual.tableHeaders), rows: SITE_MANUAL_ROWS },
          { type: "h3", text: fromSite((t) => t.manual.notesTitle) },
          { type: "ul", items: SITE_MANUAL_NOTES },
          { type: "link", href: "https://github.com/nortonyuen-oss/heung_shing_simulator/blob/main/docs/user-manual.md", text: fromSite((t) => t.manual.sourceLink) },
          {
            type: "figure",
            src: "assets/gameplay/sportAndAttraction.webp",
            caption: T("凌晨嘅海洋公園同大球場：兩者都要立法會決議或人口門檻先可以起。", "凌晨的海洋公園與大球場：兩者都需要立法會決議或人口門檻才能興建。", "Ocean Park and the stadium after midnight: both need a council resolution or a population threshold before they can be built.", "深夜の海洋公園とスタジアム：どちらも立法会の決議か人口条件を満たさないと建てられない。"),
          },
        ],
      },
      {
        id: "weather",
        title: T("天氣同颱風信號", "天氣與颱風信號", "Weather and Typhoon Signals", "天候と台風シグナル"),
        blocks: [
          {
            type: "p",
            text: T("香城嘅天氣系統參照真實天文台做法：颱風淨係喺 4 月至 11 月形成，用真實西北太平洋命名清單（中日對照），風力由弱到強再減弱，形成自然嘅信號升跌曲線。", "香城的天氣系統參照真實天文台做法：颱風只在 4 月到 11 月形成，使用真實西北太平洋命名清單（中日對照），風力由弱到強再減弱，形成自然的信號升降曲線。", "Heung Shing's weather system follows real Hong Kong Observatory practice: typhoons only form between April and November, drawing from a real Northwest Pacific naming list (with Chinese/Japanese translations), with wind strength rising to a peak and then falling away, producing a natural signal-rise-and-fall arc.", "香城の天候システムは実際の香港天文台の運用方式を参考にしています：台風は4月から11月にのみ発生し、実際の北西太平洋命名リスト（中日対訳）を使用します。風力は最大値に向けて上昇した後に低下し、自然なシグナルの上昇・下降カーブを描きます。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/rainyNight.webp",
            caption: T("落雨嘅晚上：天氣系統會影響交通、建築同市民心情。", "下雨的晚上：天氣系統會影響交通、建築與市民心情。", "A rainy night: the weather system affects traffic, buildings and how citizens feel.", "雨の夜：天候システムは交通・建物・市民の気分に影響する。"),
          },
          {
            type: "table",
            head: [
              T("信號", "信號", "Signal", "シグナル"),
              T("大約風速門檻", "大約風速門檻", "Approximate wind threshold", "おおよその風速基準"),
            ],
            rows: [
              [
                T("一號戒備信號", "一號戒備信號", "Standby Signal No. 1", "1号（戒備信号）"),
                T("≥30 km/h", "≥30 km/h", "≥30 km/h", "≥30 km/h"),
              ],
              [
                T("三號強風信號", "三號強風信號", "Strong Wind Signal No. 3", "3号（強風信号）"),
                T("≥41 km/h", "≥41 km/h", "≥41 km/h", "≥41 km/h"),
              ],
              [
                T("八號烈風或暴風信號", "八號烈風或暴風信號", "Gale or Storm Signal No. 8", "8号（烈風または暴風信号）"),
                T("≥63 km/h", "≥63 km/h", "≥63 km/h", "≥63 km/h"),
              ],
              [
                T("九號烈風或暴風風力增強信號", "九號烈風或暴風風力增強信號", "Increasing Gale or Storm Signal No. 9", "9号（烈風または暴風・風力増強信号）"),
                T("風力仍在增強、預計會達 10 號", "風力仍在增強、預計會達 10 號", "still strengthening, expected to reach No. 10", "風力が引き続き増強中で10号到達が見込まれる"),
              ],
              [
                T("十號颶風信號", "十號颶風信號", "Hurricane Signal No. 10", "10号（ハリケーン信号）"),
                T("≥118 km/h", "≥118 km/h", "≥118 km/h", "≥118 km/h"),
              ],
            ],
          },
          {
            type: "p",
            text: T("八號或以上信號生效嗰陣：巴士同小巴會即時停駛從路面消失（的士、私家車、貨車、客貨車照常行駛）；整體車速下降；機場停止新航班（已經喺半空嘅航班會安全完成當前航段，泊咗喺閘口嘅飛機會留喺原地）；貨櫃碼頭嘅船隻運作同樣暫停；畫面會變暗，配合落雨／打雷效果。", "八號或以上信號生效時：公車和小巴會立即停駛從路面消失（計程車、私家車、貨車、客貨車照常行駛）；整體車速下降；機場停止新航班（已經在半空的航班會安全完成當前航段，停在閘口的飛機會留在原地）；貨櫃碼頭的船隻運作同樣暫停；畫面會變暗，配合降雨／打雷效果。", "Once Signal 8 or above is in effect: buses and minibuses stop immediately and vanish from the roads (taxis, cars, trucks and vans keep running); overall traffic speed drops; the airport stops new flights (planes already airborne safely complete their current leg, and those parked at a gate stay put); container-port vessel operations similarly pause; the screen darkens, paired with rain/thunder effects.", "シグナル8号以上が発令されると：バス・ミニバスは即座に運行を停止し道路から姿を消します（タクシー・自家用車・トラック・バンは通常通り運行）。全体的な走行速度が低下します。空港は新規便を停止します（すでに上空にいる便は現在の区間を安全に完了し、ゲートに駐機中の機体はその場に留まります）。コンテナ港の船舶運航も同様に一時停止します。画面が暗くなり、雨や雷の演出が加わります。"),
          },
          {
            type: "p",
            text: T("另外仲有獨立於颱風嘅暴雨警告（黃色 ≥30mm/小時、紅色 ≥50mm、黑色 ≥70mm），同埋跟住季節轉變嘅天氣（夏天炎熱多驟雨、冬天涼爽清朗、換季溫和）。", "另外還有獨立於颱風的暴雨警告（黃色 ≥30mm/小時、紅色 ≥50mm、黑色 ≥70mm），以及跟著季節變化的天氣（夏天炎熱多陣雨、冬天涼爽晴朗、換季溫和）。", "There's also a rainstorm warning system independent of typhoons (Amber ≥30mm/hr, Red ≥50mm, Black ≥70mm), plus seasonal weather that shifts through the year (hot and shower-heavy in summer, cool and clear in winter, mild in the shoulder seasons).", "台風とは独立した暴風雨警報もあります（黄色 ≥30mm/時、赤色 ≥50mm、黒色 ≥70mm）。また季節に応じて天候が変化します（夏は高温で驟雨が多く、冬は涼しく晴天が多く、季節の変わり目は穏やかです）。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/cloudy.webp",
            caption: T("雲層飄過城市：颱風季前後，留意天文台嘅風球信號。", "雲層飄過城市：颱風季前後，留意天文台的風球信號。", "Clouds drifting over the city: around typhoon season, keep an eye on the Observatory's signals.", "街の上を流れる雲：台風シーズンには天文台のシグナルに注意。"),
          },
        ],
      },
      {
        id: "campaign",
        title: T("玩轉18區同洋紫荊勳章", "玩轉18區與洋紫荊勳章", "The 18 Districts and the Bauhinia Medals", "18区をめぐる・洋紫荊勲章"),
        blocks: [
          {
            type: "p",
            text: T("「玩轉18區」係故事模式：你係新任市長，由北區開始，一章一個地區，玩勻香港十八區。每章有自己嘅地圖、開局城市同劇情人物，例如秘書金毛玲同 Robinson 督察；第一章有逐步教學。", "「玩轉18區」是故事模式：你是新任市長，從北區開始，一章一個地區，玩遍香港十八區。每章有自己的地圖、開局城市和劇情人物，例如秘書金毛玲和 Robinson 督察；第一章有逐步教學。", "The 18 Districts is the story campaign: you are the new mayor, starting in the North District and taking one district per chapter until you have run all eighteen. Each chapter has its own map, starting town and cast, such as your secretary Kam Mo-ling and Inspector Robinson; chapter 1 teaches you step by step.", "「18区をめぐる」はストーリーモードです。新任市長として北区から始め、1章に1地区ずつ香港18区を巡ります。各章に固有の地図・開始時の街・登場人物（秘書の金毛玲やロビンソン警部など）があり、第1章では一歩ずつ教えてくれます。"),
          },
          {
            type: "ul",
            items: [
              T("每章有三粒星目標。第一粒星有限時：大部分 12 個月，要等龍舟、地鐵或者輕鐵嘅章節有 24 個月。", "每章有三顆星目標。第一顆星有時限：大多 12 個月，需要等龍舟、地鐵或輕鐵的章節則有 24 個月。", "Each chapter has three stars to win. The first has a deadline: 12 months in most chapters, 24 where you need the dragon boats, the metro or the light rail.", "各章に3つの星の目標があります。1つ目には期限があり、多くは12か月、ドラゴンボート・地下鉄・ライトレールが必要な章は24か月です。"),
              T("第一粒星做唔到，可以重新開始，或者轉做自由玩繼續起。", "第一顆星沒達成，可以重新開始，或轉為自由模式繼續建設。", "Miss the first star and you can start the chapter again or carry on in free play.", "1つ目の星を逃しても、章をやり直すか自由プレイで続けられます。"),
              T("「☰ → 檔案 → 玩轉18區…」打開章節地圖，揀章同睇進度。", "「☰ → 檔案 → 玩轉18區…」開啟章節地圖，選章節和查看進度。", "File (under ☰), then The 18 Districts…, opens the chapter map, where you choose a chapter and see your progress.", "「☰ → ファイル → 18区をめぐる…」で章の地図を開き、章を選んだり進み具合を見たりできます。"),
            ],
          },
          {
            type: "figure",
            src: "assets/gameplay/campaignChapterMap.webp",
            caption: T("章節地圖", "章節地圖", "The chapter map", "章の地図"),
          },
          {
            type: "figure",
            src: "assets/gameplay/campaignObjectives.webp",
            caption: T("每章嘅星級目標", "每章的星級目標", "A chapter's star objectives", "章ごとの星の目標"),
          },
          {
            type: "h3",
            text: T("洋紫荊勳章", "洋紫荊勳章", "Bauhinia Medals", "洋紫荊勲章"),
          },
          {
            type: "p",
            text: T("勳章跟玩家，唔跟城市：所有城市（自由模式同故事模式）一齊累積，攞到就永久保留。共 36 枚，分早期核心系列 19 枚、精選系列 14 枚同特殊榮譽 3 枚，有銅、銀、金紫荊。撳頂部「洋紫荊勳章」打開勳章櫃，睇每枚嘅授勳條件同喺邊個城市攞到。造景模式唔計勳章。", "勳章跟著玩家，不跟城市：所有城市（自由模式和故事模式）一起累積，取得就永久保留。共 36 枚，分為早期核心系列 19 枚、精選系列 14 枚和特殊榮譽 3 枚，有銅、銀、金紫荊。點頂部「洋紫荊勳章」開啟勳章櫃，查看每枚的授勳條件和在哪個城市取得。造景模式不計勳章。", "Medals belong to you, not to a city: every city, free play or story, adds to the same collection, and a medal once won is yours for good. There are 36, in the early core series (19), the select series (14) and special honours (3), in bronze, silver and gold. Bauhinia Medals in the top bar opens the cabinet, with what each medal asks and the city where you won it. Sandbox mode earns no medals.", "勲章は都市ではなくプレイヤーのものです。自由プレイもストーリーもすべての都市で共通に集まり、一度得た勲章は消えません。全36枚で、初期コア19枚・セレクト14枚・特別栄誉3枚、銅・銀・金があります。上部の「洋紫荊勲章」で勲章棚を開くと、授与条件と獲得した都市が見られます。箱庭モードでは獲得できません。"),
          },
          {
            type: "figure",
            shot: "medals",
            caption: T("勳章櫃", "勳章櫃", "The medal cabinet", "勲章棚"),
          },
        ],
      },
      {
        id: "festivals",
        title: T("節日同活動", "節日與活動", "Festivals and events", "祭りとイベント"),
        blocks: [
          {
            type: "p",
            text: T("香城一年四季有節日，按農曆月份舉行，日頭佈置、夜晚最熱鬧：新春維園年宵、端午海濱龍舟同搶包山、盂蘭節街頭燒街衣、中秋舞火龍、聖誕海濱同商場燈飾，仲有罕見嘅 UFO 事件。「☰ → 設定 → 節慶活動（此城市）」可以每個城市自己開關。", "香城一年四季都有節日，依農曆月份舉行，白天布置、晚上最熱鬧：新春維園年宵、端午海濱龍舟和搶包山、盂蘭節街頭燒街衣、中秋舞火龍、聖誕節海濱和商場燈飾，還有罕見的 UFO 事件。「☰ → 設定 → 節慶活動（此城市）」可以每個城市各自開關。", "The year in Heung Shing has its festivals, each in its lunar month, set up by day and liveliest at night: the Lunar New Year fair in Victoria Park, dragon boats and the bun scramble on the waterfront, the Hungry Ghost Festival's street offerings, the Mid-Autumn fire dragon, Christmas lights along the waterfront and the malls, and the odd UFO. Settings (under ☰) has Festivals and events for each city.", "香城には季節ごとの祭りがあり、旧暦の月に合わせて昼に準備、夜にいちばん賑わいます。旧正月のヴィクトリア公園の年宵市、端午の海辺のドラゴンボートと饅頭取り、盂蘭節の路上の供え物焼き、中秋のファイアードラゴン、海辺と商業施設のクリスマス電飾、そしてまれに UFO も。「☰ → 設定 → 祭りとイベント（この街）」で都市ごとにオン・オフできます。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/dragonBoatRace.webp",
            caption: T("端午龍舟", "端午龍舟", "Dragon boats at Tuen Ng", "端午のドラゴンボート"),
          },
          {
            type: "figure",
            src: "assets/gameplay/midAutumnFireDragon.webp",
            caption: T("中秋舞火龍", "中秋舞火龍", "The Mid-Autumn fire dragon", "中秋のファイアードラゴン"),
          },
        ],
      },
      {
        id: "ai-news",
        title: T("AI 新聞與模擬新聞", "AI 新聞與模擬新聞", "AI News and Simulated News", "AIニュースとシミュレーテッドニュース"),
        blocks: [
          {
            type: "p",
            text: T("香城討論區同新聞走馬燈一律由真實城市數據自動生成故事——揀邊區（玩家自訂分區優先）、邊個主題（天氣／交通／經濟／教育／醫療／環境／治安／社區，按當前最緊急嘅城市狀況自動揀）、邊個地標、邊個角色，同具體數字（例如交通擠塞百分比、失業率），呢個「故事種子」全部真實、AI 開唔開都一樣。", "香城討論區和新聞跑馬燈一律由真實城市數據自動生成故事——選哪一區（玩家自訂分區優先）、什麼主題（天氣／交通／經濟／教育／醫療／環境／治安／社區，依當前最迫切的城市狀況自動選擇）、哪個地標、哪個角色，以及具體數字（例如交通壅塞百分比、失業率），這個「故事種子」全部真實，AI 開不開都一樣。", "The Heung Shing Forum and news ticker always generate stories from real city data first - picking a district (player-named districts take priority), a topic desk (weather/transport/economy/education/health/environment/public-safety/community, auto-chosen from whatever's currently most urgent), a landmark, a character archetype, and concrete numbers (e.g. traffic congestion percentage, unemployment rate). This “story seed” is identical whether or not AI is turned on.", "香城フォーラムとニュースティッカーは、常に実際の都市データから記事の元となる情報を自動生成します——地区の選定（プレイヤーが命名した地区を優先）、トピック（天気／交通／経済／教育／医療／環境／治安／地域社会から、現在最も切実な都市状況に応じて自動選択）、ランドマーク、キャラクターの類型、そして具体的な数値（交通渋滞率、失業率など）です。この「記事のもと」はAIのオン・オフに関わらず同一です。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/news.webp",
            caption: T("新聞頻道：城市大事會即時變成新聞報道，接駁 AI 後文字會更貼近當下城市狀況。", "新聞頻道：城市大事會即時變成新聞報導，接上 AI 後文字會更貼近當下城市狀況。", "The news channel: city events become news reports on the spot; with AI connected, the writing tracks the city's current state more closely.", "ニュースチャンネル：都市の出来事がその場でニュースになる。AI を接続すると、文章が今の都市の状況により沿ったものになる。"),
          },
          {
            type: "p",
            text: T("AI 新聞係選用功能：開咗之後，AI 負責將呢啲真實數據改寫成自然流暢嘅廣東話標題／報道／市民留言——AI 唔會創作事實或者決定結果，淨係負責「寫得靚啲」。冇開 AI 就用內建嘅範本文字，一樣每月按真實城市數據生成新聞，淨係冇 AI 潤色。設定入面貼一次你自己嘅 Ollama Cloud API key 就可以啟用，key 唔會出現喺 GitHub 或者安裝檔入面。", "AI 新聞是選用功能：開啟後，AI 負責將這些真實數據改寫成自然流暢的中文標題／報導／市民留言——AI 不會創造事實或決定結果，只負責「寫得更好」。沒開 AI 就用內建的範本文字，一樣每月依真實城市數據生成新聞，只是沒有 AI 潤飾。到設定裡貼上一次你自己的 Ollama Cloud API key 就可以啟用，key 不會出現在 GitHub 或安裝檔裡。", "AI news is optional: once enabled, the AI's only job is to phrase that real data into a natural-language headline/article/citizen comment - it never invents facts or decides outcomes, it just writes it better. Without AI, the same monthly, data-driven news still generates from built-in templates, just without AI-authored prose. Paste your own Ollama Cloud API key once under Settings to enable it; the key is never bundled with GitHub or the installer.", "AIニュースはオプション機能です：有効にすると、AIの役割はこの実データを自然な文章の見出し／記事／市民コメントに書き起こすことのみで、事実を創作したり結果を決定したりすることはありません——あくまで「文章として整える」役割です。AIを無効にしていても、毎月同じ実データに基づいたニュースが内蔵テンプレートから生成され続けます。違いはAIによる文章の彩りがあるかどうかだけです。設定画面でご自身のOllama Cloud APIキーを一度貼り付ければ有効化でき、キーがGitHubやインストーラーに含まれることはありません。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/heungShingForum.webp",
            caption: T("香城討論區：市民留言、解鎖通知同議會消息都會喺度出現。", "香城討論區：市民留言、解鎖通知與議會消息都會在這裡出現。", "The Heung Shing Forum: citizen posts, unlock notices and council news all surface here.", "香城フォーラム：市民の投稿、解禁通知、議会のニュースがここに集まる。"),
          },
        ],
      },
      {
        id: "districts",
        title: T("雙語路牌與分區命名", "雙語路牌與分區命名", "Bilingual Signage and District Naming", "バイリンガル標識と地区の命名"),
        blocks: [
          {
            type: "p",
            text: T("每個路牌 $250，全城最多放 16 個，每個覆蓋周圍一大片範圍（約 36 格半徑）。路牌有中英文雙語名（中文最多 30 字，英文最多 48 字），放咗之後，範圍入面嘅新聞、討論區帖文都會用返你改嘅地區名，唔會再淨係講「東北／東南／西北／西南」。城市本身都可以改中英文名同揀名牌顏色。", "每個路牌 $250，全城最多放置 16 個，每個覆蓋周圍一大片範圍（約 36 格半徑）。路牌有中英文雙語名（中文最多 30 字，英文最多 48 字），放置後，範圍內的新聞、討論區貼文都會使用你改的地區名，不會再只講「東北／東南／西北／西南」。城市本身也可以改中英文名和選擇名牌顏色。", "Each district sign costs $250, with a citywide cap of 16, and each one covers a wide surrounding radius (roughly 36 tiles). Signs carry a bilingual name (up to 30 Chinese characters, 48 English characters) - once placed, news and forum posts within that radius use your chosen district name instead of the generic “Northeast/Southeast/Northwest/Southwest” fallback. The city itself can also be given a bilingual name and a chosen nameplate colour.", "地区標識は1つ$250、都市全体で最大16個まで設置でき、それぞれ周囲の広い範囲（半径約36マス）をカバーします。標識にはバイリンガルの名前（中国語名は最大30文字、英語名は最大48文字）を付けられます。設置後は、その範囲内のニュースやフォーラム投稿があなたが付けた地区名を使用するようになり、単に「北東／南東／北西／南西」とだけ表示されることはなくなります。都市自体にもバイリンガルの名前とネームプレートの色を設定できます。"),
          },
          {
            type: "figure",
            src: "assets/gameplay/nightSkyline.webp",
            caption: T("夜晚嘅香城天際線：地圖上嘅雙語路牌標示每個分區嘅名字，可以隨時改名。", "夜晚的香城天際線：地圖上的雙語路牌標示每個分區的名字，可以隨時改名。", "The Heung Shing skyline at night: bilingual signs on the map mark every district's name, and you can rename them at any time.", "夜の香城スカイライン：地図上のバイリンガル標識が各地区の名前を示し、いつでも改名できる。"),
          },
        ],
      },
      {
        id: "save",
        title: T("存檔系統", "存檔系統", "Saving", "セーブ"),
        blocks: [
          {
            type: "p",
            text: T("電腦版（Mac、Windows）用本機資料庫存檔，唔使雲端；瀏覽器版同 Android 版存喺瀏覽器。手動存檔用 Ctrl+S 或者「☰ → 檔案 → 儲存」；遊戲每個月亦會自動存一次，立法會投票、放置或者改名分區路牌、調整稅率同撥款之後都會自動存。", "電腦版（Mac、Windows）用本機資料庫存檔，不需雲端；瀏覽器版和 Android 版存在瀏覽器裡。手動存檔用 Ctrl+S 或「☰ → 檔案 → 儲存」；遊戲每個月也會自動存一次，立法會投票、放置或改名分區路牌、調整稅率和撥款之後也會自動存檔。", "The desktop game (Mac, Windows) saves to a database on your computer, with no cloud; the browser and Android versions save in the browser. Save yourself with Ctrl+S or File (under ☰), then Save; the game also saves every month, and after council votes, placing or renaming district signs, and changes to taxes and funding.", "パソコン版（Mac・Windows）はパソコン内のデータベースに保存し、クラウドは使いません。ブラウザー版とAndroid版はブラウザーに保存します。手動保存は Ctrl+S か「☰ → ファイル → 保存」。毎月の自動保存に加え、議会の採決、地区標識の設置・改名、税率や予算の変更のあとにも自動で保存されます。"),
          },
          {
            type: "p",
            text: T("「下載城市存檔…」會下載一個 .heungshing 備份檔；換電腦、換瀏覽器或者分享城市，就用「匯入城市存檔…」讀返。瀏覽器版清除網站資料、用無痕模式或者換機都會唔見城市，記得定期備份。勳章記錄跟玩家，唔跟存檔。", "「下載城市存檔…」會下載一個 .heungshing 備份檔；換電腦、換瀏覽器或分享城市時，用「匯入城市存檔…」讀回。瀏覽器版清除網站資料、使用無痕模式或換裝置都會讓城市消失，記得定期備份。勳章紀錄跟著玩家，不跟存檔。", "Download City… saves a .heungshing backup file; on a new computer or browser, or to share a city, open it with Import City…. Clearing site data, private browsing or a new device loses a browser city, so back up now and then. Medals stay with you, not with a save.", "「都市セーブをダウンロード…」で .heungshing のバックアップを保存し、パソコンやブラウザーを変えたときや都市を共有するときは「都市セーブを読み込む…」で開きます。ブラウザー版はサイトデータの削除・プライベートモード・端末の変更で都市が消えるので、定期的にバックアップを。勲章の記録はセーブではなくプレイヤーに残ります。"),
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
