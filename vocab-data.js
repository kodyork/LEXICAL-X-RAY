// 実在単語データベース（レベル1〜10 / 属性タグ付き）
const VOCAB_DB = [
  // Level 1 (~1,500語)
  { word: "improve", level: 1, category: "business", meaning: "改善する、向上させる", example: "We need to improve our workflow." },
  { word: "decision", level: 1, category: "business", meaning: "決定、判断", example: "It was a difficult decision to make." },
  { word: "ancient", level: 1, category: "literary", meaning: "古代の、大昔の", example: "They explored the ancient ruins." },
  { word: "evidence", level: 1, category: "academic", meaning: "証拠、根拠", example: "There is no scientific evidence for that." },
  { word: "hang out", level: 1, category: "slang", meaning: "ぶらぶら過ごす、遊ぶ", example: "Let's hang out this weekend." },
  { word: "borrow", level: 1, category: "business", meaning: "借りる", example: "Can I borrow your charger?" },

  // Level 2 (~3,000語)
  { word: "accurate", level: 2, category: "academic", meaning: "正確な、的確な", example: "The data must be completely accurate." },
  { word: "negotiate", level: 2, category: "business", meaning: "交渉する", example: "She will negotiate the contract terms." },
  { word: "whisper", level: 2, category: "literary", meaning: "ささやく", example: "He spoke in a low whisper." },
  { word: "chill", level: 2, category: "slang", meaning: "くつろぐ、冷静な", example: "Just chill, everything will be fine." },
  { word: "abandon", level: 2, category: "literary", meaning: "捨てる、断念する", example: "They had to abandon the sinking ship." },
  { word: "significant", level: 2, category: "academic", meaning: "重要な、著しい", example: "A significant number of users agreed." },

  // Level 3 (~5,000語)
  { word: "reluctant", level: 3, category: "literary", meaning: "気が進まない、渋る", example: "He was reluctant to admit his mistake." },
  { word: "hypothesis", level: 3, category: "academic", meaning: "仮説", example: "We tested the hypothesis in the lab." },
  { word: "leverage", level: 3, category: "business", meaning: "てこ入れする、有効活用する", example: "We can leverage AI to automate tasks." },
  { word: "bizarre", level: 3, category: "slang", meaning: "奇妙な、風変わりな", example: "That was a truly bizarre coincidence." },
  { word: "inevitable", level: 3, category: "academic", meaning: "避けられない、必然的な", example: "Change is an inevitable part of growth." },
  { word: "melancholy", level: 3, category: "literary", meaning: "憂鬱、物悲しさ", example: "Autumn brings a sense of melancholy." },

  // Level 4 (~7,000語)
  { word: "ambiguous", level: 4, category: "academic", meaning: "曖昧な、多義的な", example: "The wording of the law is ambiguous." },
  { word: "scrutinize", level: 4, category: "business", meaning: "綿密に調べる、精査する", example: "Auditors will scrutinize every receipt." },
  { word: "nostalgia", level: 4, category: "literary", meaning: "郷愁、懐かしさ", example: "The song filled her with nostalgia." },
  { word: "binge", level: 4, category: "slang", meaning: "（ドラマ等を）一気見する、暴飲暴食する", example: "I binged the entire season last night." },
  { word: "plausible", level: 4, category: "academic", meaning: "もっともらしい、妥当な", example: "Her explanation sounds quite plausible." },
  { word: "behold", level: 4, category: "archaic", meaning: "見る、目にする（古風）", example: "It was a magnificent sight to behold." },

  // Level 5 (~9,500語)
  { word: "ubiquitous", level: 5, category: "academic", meaning: "至る所にある、遍在する", example: "Smartphones have become ubiquitous." },
  { word: "pragmatic", level: 5, category: "business", meaning: "実用主義の、現実的な", example: "We need a pragmatic solution right now." },
  { word: "ephemeral", level: 5, category: "literary", meaning: "儚い、つかの間の", example: "Fame in the digital age is often ephemeral." },
  { word: "salty", level: 5, category: "slang", meaning: "根に持っている、不機嫌な（スラング）", example: "He's still salty about losing the match." },
  { word: "mitigate", level: 5, category: "business", meaning: "軽減する、緩和する", example: "Steps were taken to mitigate the risk." },
  { word: "forthwith", level: 5, category: "archaic", meaning: "直ちに、即座に", example: "You are ordered to appear forthwith." },

  // Level 6 (~12,000語)
  { word: "ostensibly", level: 6, category: "academic", meaning: "表向きは、うわべは", example: "He was ostensibly there for a meeting." },
  { word: "sycophant", level: 6, category: "literary", meaning: "おべっか使い、追従者", example: "The CEO surrounded himself with sycophants." },
  { word: "bottleneck", level: 6, category: "business", meaning: "妨げ、進行を遅らせる要因", example: "Supply chain issues created a bottleneck." },
  { word: "gaslight", level: 6, category: "slang", meaning: "心理的操作で相手を疑心暗鬼にさせる", example: "Stop trying to gaslight me into apologizing." },
  { word: "juxtapose", level: 6, category: "academic", meaning: "並置する、対比させる", example: "The exhibition juxtaposes modern and classic art." },
  { word: "hitherto", level: 6, category: "archaic", meaning: "これまで、今まで", example: "A species hitherto unknown to science." },

  // Level 7 (~15,000語)
  { word: "esoteric", level: 7, category: "academic", meaning: "難解な、一部の人しか理解できない", example: "They debated esoteric philosophical theories." },
  { word: "labyrinthine", level: 7, category: "literary", meaning: "迷宮のように入り組んだ", example: "We navigated the labyrinthine tax regulations." },
  { word: "obfuscate", level: 7, category: "business", meaning: "（意図的に）曖昧にする、煙に巻く", example: "Jargon is often used to obfuscate the truth." },
  { word: "gobsmacked", level: 7, category: "slang", meaning: "仰天した、度肝を抜かれた（英俗語）", example: "I was completely gobsmacked by the news." },
  { word: "cacophony", level: 7, category: "literary", meaning: "不協和音、耳障りな騒音", example: "A cacophony of car horns filled the street." },
  { word: "perchance", level: 7, category: "archaic", meaning: "ひょっとすると、偶然に", example: "To sleep, perchance to dream." },

  // Level 8 (~18,500語)
  { word: "perspicacious", level: 8, category: "academic", meaning: "洞察力の鋭い、明敏な", example: "Her perspicacious analysis impressed the board." },
  { word: "petrichor", level: 8, category: "literary", meaning: "雨が降った時の地面の匂い", example: "The air smelled strongly of petrichor." },
  { word: "hegemony", level: 8, category: "academic", meaning: "覇権、主導権", example: "The company maintained its market hegemony." },
  { word: "kerfuffle", level: 8, category: "slang", meaning: "大騒ぎ、揉め事（英口語）", example: "There was a minor kerfuffle at the reception." },
  { word: "sanguine", level: 8, category: "literary", meaning: "楽観的な、血色の良い", example: "Analysts remain sanguine about Q4 growth." },
  { word: "ignominious", level: 8, category: "archaic", meaning: "不名誉な、屈辱的な", example: "The champion suffered an ignominious defeat." },

  // Level 9 (~22,000語)
  { word: "pusillanimous", level: 9, category: "literary", meaning: "臆病な、気の小さい", example: "A pusillanimous refusal to take responsibility." },
  { word: "sesquipedalian", level: 9, category: "academic", meaning: "長大な単語を好む、多音節の", example: "His sesquipedalian prose alienated readers." },
  { word: "defenestration", level: 9, category: "archaic", meaning: "窓から放り投げること、追放", example: "The abrupt defenestration of the executive." },
  { word: "schadenfreude", level: 9, category: "slang", meaning: "他人の不幸を喜ぶ気持ち", example: "He felt a guilty pang of schadenfreude." },
  { word: "vicissitude", level: 9, category: "literary", meaning: "栄枯盛衰、変転", example: "They endured the vicissitudes of fortune." },
  { word: "recalcitrant", level: 9, category: "academic", meaning: "反抗的な、手に負えない", example: "A recalcitrant faction blocked the reform." },

  // Level 10 (~26,000語+)
  { word: "pulchritude", level: 10, category: "literary", meaning: "（身体的・芸術的な）美しさ", example: "Critics praised the pulchritude of the poem." },
  { word: "susurrus", level: 10, category: "literary", meaning: "ささやき声、ざわめき", example: "The gentle susurrus of wind in the pines." },
  { word: "ultracrepidarian", level: 10, category: "academic", meaning: "専門外のことに口出しする人", example: "Social media is full of ultracrepidarians." },
  { word: "borborygmus", level: 10, category: "academic", meaning: "腹鳴（お腹がグーッと鳴る音）", example: "A loud borborygmus broke the silence." },
  { word: "callipygian", level: 10, category: "archaic", meaning: "美しい尻の形をした（古典語）", example: "Classical Greek callipygian sculptures." },
  { word: "velleity", level: 10, category: "archaic", meaning: "行動を伴わない淡い願望", example: "His desire to write a novel remained a mere velleity." }
];

// 完全架空の擬似単語（英語辞書に存在しない造語・嘘発見器用）
const PSEUDO_WORDS = [
  "blorptious", "frindlewick", "snorvulate", "plimsolate", "fribulate",
  "spangulate", "twonkle", "clumptious", "grobulate", "snivellate",
  "brongle", "thwimple", "quorple", "flimber", "drundle",
  "scrimple", "plonkify", "vortulate", "zibble", "morficate"
];

// 作家・作品シンクロデータ
const AUTHORS_DB = [
  {
    name: "アーネスト・ヘミングウェイ",
    work: "『老人と海』原書",
    targetVocab: 11000,
    favCategory: "literary",
    note: "装飾を削ぎ落としたハードボイルド文体。日常語と文学語のバランスが鍵。"
  },
  {
    name: "J.K.ローリング",
    work: "『ハリー・ポッター』シリーズ原書",
    targetVocab: 13500,
    favCategory: "slang",
    note: "イギリス特有の口語表現・スラングと魔法世界の造語推論力が試されます。"
  },
  {
    name: "The Economist 編集部",
    work: "週刊エコノミスト国際政治・経済記事",
    targetVocab: 16500,
    favCategory: "business",
    note: "洗練されたビジネス比喩、皮肉、高度な学術語彙の瞬発力が要求されます。"
  },
  {
    name: "F.スコット・フィッツジェラルド",
    work: "『グレート・ギャツビー』原書",
    targetVocab: 18500,
    favCategory: "literary",
    note: "華麗で詩的な修辞表現と1920年代のニュアンスを読み解く高い文学語彙が必要。"
  },
  {
    name: "ウィリアム・シェイクスピア",
    work: "『ハムレット』四大悲劇",
    targetVocab: 24500,
    favCategory: "archaic",
    note: "古語・希少語と多義的なメタファーの宝庫。ネイティブ上位層でも注釈必須の領域。"
  }
];

// 霧が晴れる読書体験用ショートパッセージ（語彙レベル別）
const READING_PASSAGES = [
  {
    minVocab: 0,
    maxVocab: 8500,
    segments: [
      { text: "In the quiet coastal town, tourists were initially " },
      { text: "reluctant", isFog: true, meaning: "気が進まない", boostNeeded: 500 },
      { text: " to visit the old lighthouse after sunset. Yet those who ignored the " },
      { text: "ambiguous", isFog: true, meaning: "曖昧な・多義的な", boostNeeded: 1500 },
      { text: " warnings discovered a " },
      { text: "plausible", isFog: true, meaning: "もっともらしい・納得できる", boostNeeded: 2500 },
      { text: " explanation for the mysterious lights flashing across the bay." }
    ]
  },
  {
    minVocab: 8501,
    maxVocab: 15000,
    segments: [
      { text: "While digital connectivity has become " },
      { text: "ubiquitous", isFog: true, meaning: "至る所に存在する", boostNeeded: 500 },
      { text: ", genuine solitude is increasingly " },
      { text: "ephemeral", isFog: true, meaning: "儚い・つかの間の", boostNeeded: 1500 },
      { text: ". Rather than attempting to " },
      { text: "obfuscate", isFog: true, meaning: "煙に巻く・曖昧にする", boostNeeded: 3000 },
      { text: " this reality with productivity hacks, we must confront the silence directly." }
    ]
  },
  {
    minVocab: 15001,
    maxVocab: 99999,
    segments: [
      { text: "After the summer storm, the scent of " },
      { text: "petrichor", isFog: true, meaning: "雨上がりの地面の匂い", boostNeeded: 500 },
      { text: " drifted through the library, accompanied by the gentle " },
      { text: "susurrus", isFog: true, meaning: "ささやき・葉擦れの音", boostNeeded: 2000 },
      { text: " of turning pages. Even the most " },
      { text: "perspicacious", isFog: true, meaning: "洞察力の鋭い", boostNeeded: 3500 },
      { text: " critic could find no flaw in the manuscript's quiet beauty." }
    ]
  }
];
