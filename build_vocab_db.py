import json
import random
import re
import urllib.request
from wordfreq import top_n_list, zipf_frequency

# ==========================================
# LEXICAL X-RAY 大規模単語DB自動生成スクリプト
# 英語コーパス頻度データ + EJDict-hand 英和辞書を自動結合 (全3,000語日本語訳付き)
# ==========================================

TARGET_REAL_WORDS = 3000
TARGET_PSEUDO_WORDS = 400
OUTPUT_FILE = "vocab-data.js"

EJDICT_SINGLE_URL = "https://raw.githubusercontent.com/kujirahand/EJDict/master/src/ejdic-hand-utf8.txt"
EJDICT_SPLIT_URL_FMT = "https://raw.githubusercontent.com/kujirahand/EJDict/master/src/{}.txt"

ACADEMIC_SUFFIXES = ("logy", "metry", "nomy", "ism", "ist", "tion", "sion", "ity", "ous", "ive", "ic", "al")
BUSINESS_KEYWORDS = ("corp", "fin", "tax", "fund", "marg", "equity", "audit", "asset", "trade", "risk", "scale", "lever", "amort")
LITERARY_SUFFIXES = ("esque", "ful", "less", "ness", "ly", "ent", "ant", "some")
ARCHAIC_PREFIXES = ("for", "be", "hither", "thither", "whither", "ere", "afore", "gain")

CURATED_MEANINGS = {
    "improve": ("改善する、向上させる", "We need to improve our workflow."),
    "accurate": ("正確な、的確な", "The data must be completely accurate."),
    "negotiate": ("交渉する", "She will negotiate the contract terms."),
    "reluctant": ("気が進まない、渋る", "He was reluctant to admit his mistake."),
    "hypothesis": ("仮説", "We tested the hypothesis in the lab."),
    "leverage": ("有効活用する、てこ入れする", "We can leverage AI to automate tasks."),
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
    "obfuscate": ("曖昧にする、煙に巻く", "Jargon is often used to obfuscate the truth."),
    "cacophony": ("不協和音、耳障りな騒音", "A cacophony of car horns filled the street."),
    "perspicacious": ("洞察力の鋭い、明敏な", "Her perspicacious analysis impressed the board."),
    "hegemony": ("覇権、主導権", "The company maintained its market hegemony."),
    "sanguine": ("楽観的な、血色の良い", "Analysts remain sanguine about Q4 growth."),
    "pusillanimous": ("臆病な、気の小さい", "A pusillanimous refusal to take responsibility."),
    "recalcitrant": ("反抗的な、手に負えない", "A recalcitrant faction blocked the reform."),
    "fungible": ("代替可能な (通貨・資産等)", "Oil and gold are fungible commodities."),
    "pulchritude": ("美しさ (身体的・芸術的)", "Critics praised the pulchritude of the poem."),
    "apotheosis": ("神格化、極致、最高峰", "The symphony was the apotheosis of his career."),
    "epistemology": ("認識論", "Epistemology examines the nature of knowledge."),
    "lugubrious": ("大げさに悲しげな、陰気な", "He wore a lugubrious expression all evening."),
    "crepuscular": ("薄明の、黄昏の", "Owls are predominantly crepuscular hunters.")
}


def clean_meaning(raw_text: str) -> str:
    """辞書テキストからUI表示や4択に適した簡潔な日本語訳を抽出"""
    # 全角括弧を半角に統一し、余分な発音記号や注釈を整理
    text = raw_text.replace("（", "(").replace("）", ")")
    parts = [p.strip() for p in re.split(r"[/;]", text) if p.strip()]
    selected = []
    for p in parts:
        # 参照矢印(=word)だけの項目はスキップ
        if p.startswith("="):
            continue
        selected.append(p)
        if len(selected) >= 2:
            break
    result = "、".join(selected) if selected else text
    if len(result) > 36:
        result = result[:35] + "..."
    return result


def load_ejdict() -> dict:
    """GitHub上のパブリックドメイン英和辞書(EJDict-hand)を取得"""
    dictionary = {}
    print("Downloading EJDict-hand Japanese dictionary...")
    try:
        req = urllib.request.urlopen(EJDICT_SINGLE_URL, timeout=20)
        lines = req.read().decode("utf-8", errors="ignore").splitlines()
    except Exception:
        print("Fallback to alphabetical split files...")
        lines = []
        for ch in "abcdefghijklmnopqrstuvwxyz":
            url = EJDICT_SPLIT_URL_FMT.format(ch)
            req = urllib.request.urlopen(url, timeout=15)
            lines.extend(req.read().decode("utf-8", errors="ignore").splitlines())

    for line in lines:
        if "\t" not in line:
            continue
        head, body = line.split("\t", 1)
        word = head.strip().lower()
        if re.match(r"^[a-z]{4,16}$", word) and word not in dictionary:
            cleaned = clean_meaning(body)
            if cleaned and not cleaned.startswith("="):
                dictionary[word] = cleaned

    print(f"Loaded {len(dictionary)} Japanese definitions.")
    return dictionary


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
    ejdict = load_ejdict()
    print("Fetching English corpus frequency list (top 50,000)...")
    raw_words = top_n_list("en", 50000)

    filtered = []
    seen_stems = set()
    for rank, w in enumerate(raw_words, start=1):
        if rank < 250:
            continue
        if not re.match(r"^[a-z]{4,16}$", w):
            continue
        # 日本語訳が存在する単語のみを採用し、未翻訳表示をゼロにする
        if w not in ejdict and w not in CURATED_MEANINGS:
            continue
        stem = w[:6] if len(w) > 7 else w
        if stem in seen_stems:
            continue
        seen_stems.add(stem)
        filtered.append((rank, w))

    print(f"Filtered translated candidate pool: {len(filtered)} words.")

    step = max(1, len(filtered) // TARGET_REAL_WORDS)
    sampled = [filtered[i] for i in range(0, len(filtered), step)][:TARGET_REAL_WORDS]

    vocab_entries = []
    for idx, (rank, word) in enumerate(sampled):
        norm_pos = idx / max(1, len(sampled) - 1)
        level = min(12, max(1, int(norm_pos * 12) + 1))
        b_val = round(-3.2 + norm_pos * 6.6, 3)
        a_val = round(1.35 + (idx % 5) * 0.08, 2)
        cat = classify_category(word, idx)

        if word in CURATED_MEANINGS:
            meaning, example = CURATED_MEANINGS[word]
        else:
            meaning, example = ejdict[word], ""

        entry = {
            "word": word,
            "level": level,
            "b": b_val,
            "a": a_val,
            "category": cat,
            "meaning": meaning
        }
        if example:
            entry["example"] = example
        vocab_entries.append(entry)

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
        f.write("// Auto-generated by build_vocab_db.py (with EJDict-hand)\n")
        f.write(f"const VOCAB_DB = {json.dumps(vocab_entries, ensure_ascii=False)};\n\n")
        f.write(f"const PSEUDO_WORDS = {json.dumps(pseudo_words, ensure_ascii=False)};\n")
        f.write(static_tail)

    print(f"Done! Generated {OUTPUT_FILE} with {len(vocab_entries)} translated words and {len(pseudo_words)} pseudo words.")


if __name__ == "__main__":
    build()
