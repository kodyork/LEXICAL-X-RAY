import json
import random
import re
from wordfreq import top_n_list, zipf_frequency

# ==========================================
# LEXICAL X-RAY v2.0 大規模単語DB自動生成スクリプト
# コーパス頻度上位35,000語から層化抽出し、IRTパラメータ・カテゴリ・架空語を付与
# ==========================================

TARGET_REAL_WORDS = 3000   # 生成する実在単語数
TARGET_PSEUDO_WORDS = 400  # 生成する架空単語数
OUTPUT_FILE = "vocab-data.js"

# 形態素ヒューリスティックによるジャンル分類ルール
ACADEMIC_SUFFIXES = ("logy", "metry", "nomy", "ism", "ist", "tion", "sion", "ity", "ous", "ive", "ic", "al")
BUSINESS_KEYWORDS = ("corp", "fin", "tax", "fund", "marg", "equity", "audit", "asset", "trade", "risk", "scale", "lever", "amort")
LITERARY_SUFFIXES = ("esque", "ful", "less", "ness", "ly", "ent", "ant", "some")
ARCHAIC_PREFIXES = ("for", "be", "hither", "thither", "whither", "ere", "afore", "gain")

# 手動でリッチな日本語訳・例文を保持したいコア単語（抜打ち4択検証でも優先使用される）
CURATED_MEANINGS = {
    "improve": ("改善する、向上させる", "We need to improve our workflow."),
    "accurate": ("正確な、的確な", "The data must be completely accurate."),
    "negotiate": ("交渉する", "She will negotiate the contract terms."),
    "reluctant": ("気が進まない、渋る", "He was reluctant to admit his mistake."),
    "hypothesis": ("仮説", "We tested the hypothesis in the lab."),
    "leverage": ("てこ入れする、有効活用する", "We can leverage AI to automate tasks."),
    "ambiguous": ("曖昧な、多義的な", "The wording of the law is ambiguous."),
    "scrutinize": ("綿密に調べる、精査する", "Auditors will scrutinize every receipt."),
    "plausible": ("もっともらしい、妥当な", "Her explanation sounds quite plausible."),
    "ubiquitous": ("至る所にある、遍在する", "Smartphones have become ubiquitous."),
    "pragmatic": ("実用主義の、現実的な", "We need a pragmatic solution right now."),
    "ephemeral": ("儚い、つかの間の", "Fame in the digital age is often ephemeral."),
    "mitigate": ("軽減する、緩和する", "Steps were taken to mitigate the risk."),
    "ostensibly": ("表向きは、うわべは", "He was ostensibly there for a meeting."),
    "sycophant": ("おべっか使い、追従者", "The CEO surrounded himself with sycophants."),
    "juxtapose": ("並置する、対比させる", "The exhibition juxtaposes modern and classic art."),
    "esoteric": ("難解な、一部の人しか理解できない", "They debated esoteric philosophical theories."),
    "obfuscate": ("（意図的に）曖昧にする、煙に巻く", "Jargon is often used to obfuscate the truth."),
    "cacophony": ("不協和音、耳障りな騒音", "A cacophony of car horns filled the street."),
    "perspicacious": ("洞察力の鋭い、明敏な", "Her perspicacious analysis impressed the board."),
    "hegemony": ("覇権、主導権", "The company maintained its market hegemony."),
    "sanguine": ("楽観的な、血色の良い", "Analysts remain sanguine about Q4 growth."),
    "pusillanimous": ("臆病な、気の小さい", "A pusillanimous refusal to take responsibility."),
    "recalcitrant": ("反抗的な、手に負えない", "A recalcitrant faction blocked the reform."),
    "fungible": ("代替可能な（通貨・資産等）", "Oil and gold are fungible commodities."),
    "pulchritude": ("（身体的・芸術的な）美しさ", "Critics praised the pulchritude of the poem."),
    "apotheosis": ("神格化、極致、最高峰", "The symphony was the apotheosis of his career."),
    "epistemology": ("認識論", "Epistemology examines the nature of knowledge."),
    "lugubrious": ("大げさに悲しげな、陰気な", "He wore a lugubrious expression all evening."),
    "crepuscular": ("薄明の、黄昏の", "Owls are predominantly crepuscular hunters.")
}


def classify_category(word: str, idx: int) -> str:
    w = word.lower()
    if any(k in w for k in BUSINESS_KEYWORDS):
        return "business"
    if any(w.startswith(p) for p in ARCHAIC_PREFIXES) and len(w) >= 6:
        return "archaic"
    if w.endswith(ACADEMIC_SUFFIXES) and len(w) >= 7:
        return "academic"
    if len(w) <= 6 and idx % 3 == 0:
        return "slang"
    if w.endswith(LITERARY_SUFFIXES):
        return "literary"
    categories = ["academic", "business", "literary", "slang", "archaic"]
    return categories[idx % 5]


def generate_pseudo_words(real_word_set: set, count: int) -> list:
    """英語の音素配列規則（フォノタクティクス）に従い、実在しない架空語を生成"""
    onsets = ["bl", "br", "cl", "cr", "dr", "fl", "fr", "gl", "gr", "pl", "pr", "sc", "scr", "sl", "sn", "sp", "spl", "str", "sw", "thw", "tr", "tw", "v", "z", "qu"]
    nuclei = ["a", "e", "i", "o", "u", "ai", "ea", "oa", "oo", "ou"]
    codas = ["mp", "nd", "nk", "nt", "rb", "rd", "rk", "rl", "rm", "rn", "rp", "rt", "sk", "sp", "st", "b", "d", "g", "k", "l", "m", "n", "p", "t"]
    suffixes = ["ate", "ify", "ish", "ous", "le", "er", "ian", "ulate", "ick", "ive"]

    pseudo = set()
    random.seed(42)
    while len(pseudo) < count:
        w = random.choice(onsets) + random.choice(nuclei) + random.choice(codas) + random.choice(suffixes)
        if 6 <= len(w) <= 11 and w not in real_word_set and zipf_frequency(w, "en") == 0.0:
            pseudo.add(w)
    return sorted(list(pseudo))


def build():
    print("Fetching English corpus frequency list (top 40,000)...")
    raw_words = top_n_list("en", 40000)

    # アルファベット小文字のみ・4文字以上・一般的な屈折語尾(単純な複数形等)を軽く除外
    filtered = []
    seen_stems = set()
    for rank, w in enumerate(raw_words, start=1):
        if rank < 250:
            continue  # 超基礎語（the, is, have等）は除外
        if not re.match(r"^[a-z]{4,16}$", w):
            continue
        stem = w[:6] if len(w) > 7 else w
        if stem in seen_stems:
            continue
        seen_stems.add(stem)
        filtered.append((rank, w))

    print(f"Filtered candidate pool: {len(filtered)} words.")

    # 35,000語帯まで均等に層化抽出（Strata Sampling）
    step = max(1, len(filtered) // TARGET_REAL_WORDS)
    sampled = [filtered[i] for i in range(0, len(filtered), step)][:TARGET_REAL_WORDS]

    vocab_entries = []
    for idx, (rank, word) in enumerate(sampled):
        # ランク (250 〜 35,000) を Level (1〜12) と IRT難易度 b (-3.2 〜 +3.4) にマッピング
        norm_pos = idx / max(1, len(sampled) - 1)  # 0.0 〜 1.0
        level = min(12, max(1, int(norm_pos * 12) + 1))
        b_val = round(-3.2 + norm_pos * 6.6, 3)
        a_val = round(1.35 + (idx % 5) * 0.08, 2)
        cat = classify_category(word, idx)

        meaning, example = CURATED_MEANINGS.get(word, ("", ""))
        entry = {
            "word": word,
            "level": level,
            "b": b_val,
            "a": a_val,
            "category": cat
        }
        if meaning:
            entry["meaning"] = meaning
            entry["example"] = example
        vocab_entries.append(entry)

    # 手動キュレーション語がサンプリングから漏れていたら強制追加（抜打ち4択検証の品質保証）
    existing_words = {e["word"] for e in vocab_entries}
    for cw, (meaning, example) in CURATED_MEANINGS.items():
        if cw not in existing_words:
            z = zipf_frequency(cw, "en")
            b_val = round(max(-3.0, min(3.4, (5.5 - z) * 1.4)), 3)
            level = min(12, max(1, int(((b_val + 3.2) / 6.6) * 12) + 1))
            vocab_entries.append({
                "word": cw,
                "level": level,
                "b": b_val,
                "a": 1.55,
                "category": classify_category(cw, len(vocab_entries)),
                "meaning": meaning,
                "example": example
            })

    real_word_set = set(raw_words)
    pseudo_words = generate_pseudo_words(real_word_set, TARGET_PSEUDO_WORDS)

    # 既存の AUTHORS_DB と READING_PASSAGES を維持しつつ JS ファイルを書き出し
    static_tail = """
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
"""

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by build_vocab_db.py\n")
        f.write(f"const VOCAB_DB = {json.dumps(vocab_entries, ensure_ascii=False)};\n\n")
        f.write(f"const PSEUDO_WORDS = {json.dumps(pseudo_words, ensure_ascii=False)};\n")
        f.write(static_tail)

    print(f"Done! Generated {OUTPUT_FILE} with {len(vocab_entries)} real words and {len(pseudo_words)} pseudo words.")


if __name__ == "__main__":
    build()
