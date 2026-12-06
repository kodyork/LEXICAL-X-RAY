// 実在単語データベース（Level 1〜12 / 5カテゴリ均等配置 / 120語）
const VOCAB_DB = [
  // Level 1 (~1,200語)
  { word: "improve", level: 1, category: "business", meaning: "改善する、向上させる", example: "We need to improve our workflow." },
  { word: "decision", level: 1, category: "business", meaning: "決定、判断", example: "It was a difficult decision to make." },
  { word: "ancient", level: 1, category: "literary", meaning: "古代の、大昔の", example: "They explored the ancient ruins." },
  { word: "evidence", level: 1, category: "academic", meaning: "証拠、根拠", example: "There is no scientific evidence for that." },
  { word: "hang out", level: 1, category: "slang", meaning: "ぶらぶら過ごす、遊ぶ", example: "Let's hang out this weekend." },
  { word: "method", level: 1, category: "academic", meaning: "方法、方式", example: "This is a reliable research method." },
  { word: "shadow", level: 1, category: "literary", meaning: "影、暗がり", example: "Long shadows fell across the street." },
  { word: "awesome", level: 1, category: "slang", meaning: "最高な、すごい", example: "That concert was totally awesome." },
  { word: "kingdom", level: 1, category: "archaic", meaning: "王国", example: "He ruled over a vast kingdom." },
  { word: "sword", level: 1, category: "archaic", meaning: "剣、刀", example: "The knight drew his silver sword." },

  // Level 2 (~2,500語)
  { word: "accurate", level: 2, category: "academic", meaning: "正確な、的確な", example: "The data must be completely accurate." },
  { word: "negotiate", level: 2, category: "business", meaning: "交渉する", example: "She will negotiate the contract terms." },
  { word: "whisper", level: 2, category: "literary", meaning: "ささやく", example: "He spoke in a low whisper." },
  { word: "chill", level: 2, category: "slang", meaning: "くつろぐ、冷静な", example: "Just chill, everything will be fine." },
  { word: "abandon", level: 2, category: "literary", meaning: "捨てる、断念する", example: "They had to abandon the sinking ship." },
  { word: "significant", level: 2, category: "academic", meaning: "重要な、著しい", example: "A significant number of users agreed." },
  { word: "revenue", level: 2, category: "business", meaning: "収益、歳入", example: "Annual revenue grew by twenty percent." },
  { word: "vibe", level: 2, category: "slang", meaning: "雰囲気、感じ", example: "This cafe has a really good vibe." },
  { word: "merchant", level: 2, category: "archaic", meaning: "商人、貿易商", example: "A wealthy merchant arrived at the port." },
  { word: "oath", level: 2, category: "archaic", meaning: "誓い、宣誓", example: "They swore an oath of loyalty." },

  // Level 3 (~4,200語)
  { word: "reluctant", level: 3, category: "literary", meaning: "気が進まない、渋る", example: "He was reluctant to admit his mistake." },
  { word: "hypothesis", level: 3, category: "academic", meaning: "仮説", example: "We tested the hypothesis in the lab." },
  { word: "leverage", level: 3, category: "business", meaning: "てこ入れする、有効活用する", example: "We can leverage AI to automate tasks." },
  { word: "bizarre", level: 3, category: "slang", meaning: "奇妙な、風変わりな", example: "That was a truly bizarre coincidence." },
  { word: "inevitable", level: 3, category: "academic", meaning: "避けられない、必然的な", example: "Change is an inevitable part of growth." },
  { word: "melancholy", level: 3, category: "literary", meaning: "憂鬱、物悲しさ", example: "Autumn brings a sense of melancholy." },
  { word: "stakeholder", level: 3, category: "business", meaning: "利害関係者", example: "We must align all key stakeholders." },
  { word: "sketchy", level: 3, category: "slang", meaning: "怪しい、胡散臭い", example: "That alley looks a bit sketchy at night." },
  { word: "prophecy", level: 3, category: "archaic", meaning: "予言", example: "The ancient prophecy was finally fulfilled." },
  { word: "fortress", level: 3, category: "archaic", meaning: "要塞、砦", example: "The fortress stood high on the cliff." },

  // Level 4 (~6,200語)
  { word: "ambiguous", level: 4, category: "academic", meaning: "曖昧な、多義的な", example: "The wording of the law is ambiguous." },
  { word: "scrutinize", level: 4, category: "business", meaning: "綿密に調べる、精査する", example: "Auditors will scrutinize every receipt." },
  { word: "nostalgia", level: 4, category: "literary", meaning: "郷愁、懐かしさ", example: "The song filled her with nostalgia." },
  { word: "binge", level: 4, category: "slang", meaning: "（ドラマ等を）一気見する、暴飲暴食する", example: "I binged the entire season last night." },
  { word: "plausible", level: 4, category: "academic", meaning: "もっともらしい、妥当な", example: "Her explanation sounds quite plausible." },
  { word: "behold", level: 4, category: "archaic", meaning: "見る、目にする（古風）", example: "It was a magnificent sight to behold." },
  { word: "contingency", level: 4, category: "business", meaning: "不測の事態、偶発事象", example: "We prepared a contingency plan." },
  { word: "solitude", level: 4, category: "literary", meaning: "孤独、独居", example: "He enjoyed the peaceful solitude of the cabin." },
  { word: "cringe", level: 4, category: "slang", meaning: "痛々しい、気まずくて身がすくむ", example: "Watching my old videos makes me cringe." },
  { word: "decree", level: 4, category: "archaic", meaning: "法令、布告", example: "The king issued a royal decree." },

  // Level 5 (~8,500語)
  { word: "ubiquitous", level: 5, category: "academic", meaning: "至る所にある、遍在する", example: "Smartphones have become ubiquitous." },
  { word: "pragmatic", level: 5, category: "business", meaning: "実用主義の、現実的な", example: "We need a pragmatic solution right now." },
  { word: "ephemeral", level: 5, category: "literary", meaning: "儚い、つかの間の", example: "Fame in the digital age is often ephemeral." },
  { word: "salty", level: 5, category: "slang", meaning: "根に持っている、不機嫌な（スラング）", example: "He's still salty about losing the match." },
  { word: "mitigate", level: 5, category: "business", meaning: "軽減する、緩和する", example: "Steps were taken to mitigate the risk." },
  { word: "forthwith", level: 5, category: "archaic", meaning: "直ちに、即座に", example: "You are ordered to appear forthwith." },
  { word: "empirical", level: 5, category: "academic", meaning: "経験的な、実証的な", example: "The theory lacks empirical support." },
  { word: "serene", level: 5, category: "literary", meaning: "穏やかな、澄み切った", example: "The lake looked serene at dawn." },
  { word: "ghosting", level: 5, category: "slang", meaning: "突然連絡を絶つこと（音信不通）", example: "Ghosting someone after three dates is rude." },
  { word: "thy", level: 5, category: "archaic", meaning: "汝の、あなたの（古語）", example: "Honor thy father and thy mother." },

  // Level 6 (~11,200語)
  { word: "ostensibly", level: 6, category: "academic", meaning: "表向きは、うわべは", example: "He was ostensibly there for a meeting." },
  { word: "sycophant", level: 6, category: "literary", meaning: "おべっか使い、追従者", example: "The CEO surrounded himself with sycophants." },
  { word: "bottleneck", level: 6, category: "business", meaning: "妨げ、進行を遅らせる要因", example: "Supply chain issues created a bottleneck." },
  { word: "gaslight", level: 6, category: "slang", meaning: "心理的操作で相手を疑心暗鬼にさせる", example: "Stop trying to gaslight me into apologizing." },
  { word: "juxtapose", level: 6, category: "academic", meaning: "並置する、対比させる", example: "The exhibition juxtaposes modern and classic art." },
  { word: "hitherto", level: 6, category: "archaic", meaning: "これまで、今まで", example: "A species hitherto unknown to science." },
  { word: "scalability", level: 6, category: "business", meaning: "拡張性、規模拡大への適応力", example: "Cloud architecture ensures high scalability." },
  { word: "poignant", level: 6, category: "literary", meaning: "胸を打つ、痛切な", example: "The film ends on a poignant note." },
  { word: "clapback", level: 6, category: "slang", meaning: "痛烈な言い返し、反撃", example: "Her clapback on social media went viral." },
  { word: "beseech", level: 6, category: "archaic", meaning: "懇願する、嘆願する", example: "I beseech you to reconsider your decision." },

  // Level 7 (~14,000語)
  { word: "esoteric", level: 7, category: "academic", meaning: "難解な、一部の人しか理解できない", example: "They debated esoteric philosophical theories." },
  { word: "labyrinthine", level: 7, category: "literary", meaning: "迷宮のように入り組んだ", example: "We navigated the labyrinthine tax regulations." },
  { word: "obfuscate", level: 7, category: "business", meaning: "（意図的に）曖昧にする、煙に巻く", example: "Jargon is often used to obfuscate the truth." },
  { word: "gobsmacked", level: 7, category: "slang", meaning: "仰天した、度肝を抜かれた（英俗語）", example: "I was completely gobsmacked by the news." },
  { word: "cacophony", level: 7, category: "literary", meaning: "不協和音、耳障りな騒音", example: "A cacophony of car horns filled the street." },
  { word: "perchance", level: 7, category: "archaic", meaning: "ひょっとすると、偶然に", example: "To sleep, perchance to dream." },
  { word: "paradigm", level: 7, category: "academic", meaning: "枠組み、模範、パラダイム", example: "AI is causing a major paradigm shift." },
  { word: "amortize", level: 7, category: "business", meaning: "（負債・資産を）分割償却する", example: "The cost is amortized over five years." },
  { word: "boujee", level: 7, category: "slang", meaning: "気取った、成金趣味の（スラング）", example: "That rooftop bar is way too boujee for me." },
  { word: "anon", level: 7, category: "archaic", meaning: "まもなく、やがて（古語）", example: "We shall speak more of this anon." },

  // Level 8 (~17,200語)
  { word: "perspicacious", level: 8, category: "academic", meaning: "洞察力の鋭い、明敏な", example: "Her perspicacious analysis impressed the board." },
  { word: "petrichor", level: 8, category: "literary", meaning: "雨が降った時の地面の匂い", example: "The air smelled strongly of petrichor." },
  { word: "hegemony", level: 8, category: "academic", meaning: "覇権、主導権", example: "The company maintained its market hegemony." },
  { word: "kerfuffle", level: 8, category: "slang", meaning: "大騒ぎ、揉め事（英口語）", example: "There was a minor kerfuffle at the reception." },
  { word: "sanguine", level: 8, category: "literary", meaning: "楽観的な、血色の良い", example: "Analysts remain sanguine about Q4 growth." },
  { word: "ignominious", level: 8, category: "archaic", meaning: "不名誉な、屈辱的な", example: "The champion suffered an ignominious defeat." },
  { word: "fiduciary", level: 8, category: "business", meaning: "受託者の、信認に基づく", example: "Board members have a fiduciary duty." },
  { word: "indemnity", level: 8, category: "business", meaning: "損害賠償、免責補償", example: "The contract includes an indemnity clause." },
  { word: "chuffed", level: 8, category: "slang", meaning: "すごく嬉しい、満足している（英俗語）", example: "She was dead chuffed with her exam results." },
  { word: "betwixt", level: 8, category: "archaic", meaning: "〜の間に（betweenの古語）", example: "Caught betwixt duty and desire." },

  // Level 9 (~20,500語)
  { word: "pusillanimous", level: 9, category: "literary", meaning: "臆病な、気の小さい", example: "A pusillanimous refusal to take responsibility." },
  { word: "sesquipedalian", level: 9, category: "academic", meaning: "長大な単語を好む、多音節の", example: "His sesquipedalian prose alienated readers." },
  { word: "defenestration", level: 9, category: "archaic", meaning: "窓から放り投げること、追放", example: "The abrupt defenestration of the executive." },
  { word: "schadenfreude", level: 9, category: "slang", meaning: "他人の不幸を喜ぶ気持ち", example: "He felt a guilty pang of schadenfreude." },
  { word: "vicissitude", level: 9, category: "literary", meaning: "栄枯盛衰、変転", example: "They endured the vicissitudes of fortune." },
  { word: "recalcitrant", level: 9, category: "academic", meaning: "反抗的な、手に負えない", example: "A recalcitrant faction blocked the reform." },
  { word: "fungible", level: 9, category: "business", meaning: "代替可能な（通貨・資産等）", example: "Oil and gold are fungible commodities." },
  { word: "tranche", level: 9, category: "business", meaning: "分割発行債券、資金の分割枠", example: "The second tranche of funding was released." },
  { word: "snollygoster", level: 9, category: "slang", meaning: "抜け目のない悪徳政治家（米俗語）", example: "Voters grew tired of self-serving snollygosters." },
  { word: "forsooth", level: 9, category: "archaic", meaning: "まことに、実に（古語）", example: "Forsooth, it was a wondrous spectacle." },

  // Level 10 (~24,000語)
  { word: "pulchritude", level: 10, category: "literary", meaning: "（身体的・芸術的な）美しさ", example: "Critics praised the pulchritude of the poem." },
  { word: "susurrus", level: 10, category: "literary", meaning: "ささやき声、ざわめき", example: "The gentle susurrus of wind in the pines." },
  { word: "ultracrepidarian", level: 10, category: "academic", meaning: "専門外のことに口出しする人", example: "Social media is full of ultracrepidarians." },
  { word: "borborygmus", level: 10, category: "academic", meaning: "腹鳴（お腹がグーッと鳴る音）", example: "A loud borborygmus broke the silence." },
  { word: "velleity", level: 10, category: "archaic", meaning: "行動を伴わない淡い願望", example: "His desire to write a novel remained a mere velleity." },
  { word: "usufruct", level: 10, category: "business", meaning: "用益権（他人の所有物を使用する権利）", example: "The agreement granted usufruct over the land." },
  { word: "hypothecate", level: 10, category: "business", meaning: "担保に入れる、抵当権を設定する", example: "Banks may hypothecate pledged securities." },
  { word: "codswallop", level: 10, category: "slang", meaning: "たわごと、ナンセンス（英俗語）", example: "That entire conspiracy theory is utter codswallop." },
  { word: "groke", level: 10, category: "slang", meaning: "食事中の人をじっと見つめて欲しがる（古俗語）", example: "The dog sat groking at the dinner table." },
  { word: "yclept", level: 10, category: "archaic", meaning: "〜と名付けられた、〜と呼ばれる（古語）", example: "A knight yclept Sir Gawain." },

  // Level 11 (~28,500語)
  { word: "apotheosis", level: 11, category: "literary", meaning: "神格化、極致、最高峰", example: "The symphony was the apotheosis of his career." },
  { word: "epistemology", level: 11, category: "academic", meaning: "認識論", example: "Epistemology examines the nature of knowledge." },
  { word: "disintermediation", level: 11, category: "business", meaning: "中抜き、仲介者の排除", example: "Direct-to-consumer brands drive disintermediation." },
  { word: "ballyhoo", level: 11, category: "slang", meaning: "大げさな宣伝、バカ騒ぎ", example: "There was immense ballyhoo surrounding the launch." },
  { word: "welkin", level: 11, category: "archaic", meaning: "大空、蒼穹（詩語・古語）", example: "The cheers made the welkin ring." },
  { word: "synecdoche", level: 11, category: "academic", meaning: "提喩（部分で全体を表す修辞法）", example: "Using 'wheels' to mean a car is synecdoche." },
  { word: "lugubrious", level: 11, category: "literary", meaning: "大げさに悲しげな、陰気な", example: "He wore a lugubrious expression all evening." },
  { word: "rehypothecation", level: 11, category: "business", meaning: "再担保化（金融機関による担保の再利用）", example: "Strict limits were placed on rehypothecation." },
  { word: "bloviate", level: 11, category: "slang", meaning: "長々と大言壮語を吐く（米口語）", example: "Pundits continued to bloviate for hours." },
  { word: "swive", level: 11, category: "archaic", meaning: "回転させる、交わる（中英語由来の古語）", example: "Rarely seen outside Chaucerian texts." },

  // Level 12 (~33,500語+)
  { word: "inanition", level: 12, category: "academic", meaning: "虚脱、栄養失調による衰弱、空虚さ", example: "Mental inanition set in after weeks of isolation." },
  { word: "chatoyant", level: 12, category: "literary", meaning: "猫目石のように光沢が変化する", example: "The silk fabric had a chatoyant sheen." },
  { word: "seigniorage", level: 12, category: "business", meaning: "通貨発行益", example: "Central banks earn seigniorage on currency." },
  { word: "absquatulate", level: 12, category: "slang", meaning: "こっそり逃げ出す、とんずらする（19世紀米俗語）", example: "The cashier absquatulated with the funds." },
  { word: "quodlibet", level: 12, category: "archaic", meaning: "哲学・神学の自由討論題、即興メドレー", example: "Medieval scholars debated intricate quodlibets." },
  { word: "autochthonous", level: 12, category: "academic", meaning: "土着の、その土地固有の", example: "Autochthonous traditions survived modernization." },
  { word: "crepuscular", level: 12, category: "literary", meaning: "薄明の、黄昏の", example: "Owls are predominantly crepuscular hunters." },
  { word: "monopsony", level: 12, category: "business", meaning: "買い手独占", example: "A single employer created a local labor monopsony." },
  { word: "ululate", level: 12, category: "literary", meaning: "遠吠えする、哀悼の声を上げる", example: "The wind began to ululate through the canyon." },
  { word: "gainsay", level: 12, category: "archaic", meaning: "否定する、反論する", example: "None could gainsay the truth of her testimony." }
];

// 完全架空の擬似単語（40語・英語音韻規則準拠）
const PSEUDO_WORDS = [
  "blorptious", "frindlewick", "snorvulate", "plimsolate", "fribulate",
  "spangulate", "twonkle", "clumptious", "grobulate", "snivellate",
  "brongle", "thwimple", "quorple", "flimber", "drundle",
  "scrimple", "plonkify", "vortulate", "zibble", "morficate",
  "glorvian", "prensicate", "strumble", "krendle", "wobulate",
  "trelpish", "crondle", "spleckle", "brundify", "florpish",
  "gnorple", "twindle", "scrobulate", "plimber", "vrelp",
  "quindle", "snorfle", "brimpish", "gronkle", "thworbulate"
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
    targetVocab: 14000,
    favCategory: "slang",
    note: "イギリス特有の口語表現・スラングと魔法世界の造語推論力が試されます。"
  },
  {
    name: "The Economist 編集部",
    work: "週刊エコノミスト国際政治・経済記事",
    targetVocab: 17500,
    favCategory: "business",
    note: "洗練されたビジネス比喩、皮肉、高度な学術語彙の瞬発力が要求されます。"
  },
  {
    name: "F.スコット・フィッツジェラルド",
    work: "『グレート・ギャツビー』原書",
    targetVocab: 20500,
    favCategory: "literary",
    note: "華麗で詩的な修辞表現と1920年代のニュアンスを読み解く高い文学語彙が必要。"
  },
  {
    name: "ウィリアム・シェイクスピア",
    work: "『ハムレット』四大悲劇",
    targetVocab: 28000,
    favCategory: "archaic",
    note: "古語・希少語と多義的なメタファーの宝庫。ネイティブ上位層でも注釈必須の領域。"
  }
];

// 霧が晴れる読書体験用ショートパッセージ
const READING_PASSAGES = [
  {
    minVocab: 0,
    maxVocab: 9000,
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
    minVocab: 9001,
    maxVocab: 17000,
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
    minVocab: 17001,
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
