// ===== 状態管理 =====
const TOTAL_QUESTIONS = 25;
const PSEUDO_INDICES = new Set([4, 9, 13, 18, 22]); // 偽単語を仕込む質問番号(0-indexed)
const HESITATION_THRESHOLD_MS = 1400; // 1.4秒以上で「迷い」と判定

let state = {
  qIndex: 0,
  currentLevel: 4.5, // CAT推定難易度 (1.0 〜 10.0)
  usedRealWords: new Set(),
  usedPseudoWords: new Set(),
  currentItem: null,
  questionStartTime: 0,
  records: [], // 回答履歴
  weakWords: [], // 境界線・未習得単語
  finalVocab: 0
};

// ===== DOM参照 =====
const screens = {
  intro: document.getElementById("screen-intro"),
  test: document.getElementById("screen-test"),
  analyzing: document.getElementById("screen-analyzing"),
  result: document.getElementById("screen-result")
};

const elWord = document.getElementById("target-word");
const elCounter = document.getElementById("question-counter");
const elLiveBand = document.getElementById("live-band");
const elProgressFill = document.getElementById("progress-fill");
const elHeaderStatus = document.getElementById("header-status");

// ===== 画面切り替え =====
function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove("active"));
  screens[name].classList.add("active");
}

// ===== テスト開始 =====
function startTest() {
  state = {
    qIndex: 0,
    currentLevel: 4.5,
    usedRealWords: new Set(),
    usedPseudoWords: new Set(),
    currentItem: null,
    questionStartTime: 0,
    records: [],
    weakWords: [],
    finalVocab: 0
  };
  elHeaderStatus.textContent = "SCANNING IN PROGRESS...";
  showScreen("test");
  nextQuestion();
}

// ===== CAT（適応型）問題選択 =====
function pickNextItem() {
  // 偽単語ターン
  if (PSEUDO_INDICES.has(state.qIndex)) {
    const candidates = PSEUDO_WORDS.filter(w => !state.usedPseudoWords.has(w));
    const word = candidates[Math.floor(Math.random() * candidates.length)];
    state.usedPseudoWords.add(word);
    return { word, isPseudo: true, level: Math.round(state.currentLevel), category: "pseudo" };
  }

  // 実在単語ターン: 現在の推定レベルに最も近い未使用単語を選択
  const unused = VOCAB_DB.filter(item => !state.usedRealWords.has(item.word));
  unused.sort((a, b) => {
    const diffA = Math.abs(a.level - state.currentLevel) + Math.random() * 0.45;
    const diffB = Math.abs(b.level - state.currentLevel) + Math.random() * 0.45;
    return diffA - diffB;
  });

  const chosen = unused[0];
  state.usedRealWords.add(chosen.word);
  return { ...chosen, isPseudo: false };
}

function nextQuestion() {
  if (state.qIndex >= TOTAL_QUESTIONS) {
    finishTest();
    return;
  }

  state.currentItem = pickNextItem();
  elWord.textContent = state.currentItem.word;
  elCounter.textContent = `SCAN ${String(state.qIndex + 1).padStart(2, "0")} / ${TOTAL_QUESTIONS}`;
  elProgressFill.style.width = `${(state.qIndex / TOTAL_QUESTIONS) * 100}%`;

  const estApprox = Math.round(levelToVocab(state.currentLevel) / 100) * 100;
  elLiveBand.textContent = state.qIndex < 3
    ? "ESTIMATED BAND: CALIBRATING..."
    : `ESTIMATED BAND: ~${estApprox.toLocaleString()} WORDS`;

  // アニメーションリセット
  const pulse = document.getElementById("timer-pulse");
  pulse.style.transition = "none";
  pulse.style.transform = "scaleX(1)";
  requestAnimationFrame(() => {
    pulse.style.transition = "transform 1.4s linear";
    pulse.style.transform = "scaleX(0)";
  });

  state.questionStartTime = performance.now();
}

// ===== 回答処理 & ベイズ的レベル更新 =====
function handleAnswer(knows) {
  if (!screens.test.classList.contains("active") || !state.currentItem) return;

  const rt = performance.now() - state.questionStartTime;
  const isHesitant = rt >= HESITATION_THRESHOLD_MS;
  const item = state.currentItem;

  state.records.push({
    ...item,
    knows,
    rt,
    isHesitant
  });

  // ステップ幅は問題が進むほど収束させる（CAT特性）
  const damping = Math.max(0.45, 1 - state.qIndex * 0.022);

  if (item.isPseudo) {
    // 偽単語を「知っている」と言った場合、過信バイアスとしてレベルを少し引き下げる
    if (knows) {
      state.currentLevel = Math.max(1, state.currentLevel - 0.5 * damping);
    }
  } else {
    if (knows) {
      // 迷いがあった場合は上昇幅を抑制し、弱点リストにも控える
      const gain = isHesitant ? 0.35 : 0.72;
      state.currentLevel = Math.min(10, state.currentLevel + gain * damping);
      if (isHesitant) {
        state.weakWords.push({ ...item, reason: `迷い検出 (${(rt / 1000).toFixed(2)}s)` });
      }
    } else {
      state.currentLevel = Math.max(1, state.currentLevel - 0.65 * damping);
      state.weakWords.push({ ...item, reason: "未習得ワード" });
    }
  }

  state.qIndex++;
  nextQuestion();
}

// レベル(1.0〜10.0)を語彙数へ非線形変換
function levelToVocab(lvl) {
  // L1=1500, L5=9500, L10=26000 付近になる指数・多項式カーブ
  return Math.round(1100 + Math.pow(lvl, 1.42) * 950);
}

// ===== 解析演出 =====
function finishTest() {
  elProgressFill.style.width = "100%";
  elHeaderStatus.textContent = "ANALYZING LEXICAL DNA...";
  showScreen("analyzing");

  const logs = [
    "> 反応時間データ（ミリ秒単位）を正規化中...",
    "> 擬似単語トラップの回答パターンを照合中...",
    "> 項目反応理論（IRT）による収束値を算出中...",
    "> 5軸コーパス属性プロファイルを生成中..."
  ];

  const logEl = document.getElementById("analysis-logs");
  logEl.innerHTML = "";

  logs.forEach((line, idx) => {
    setTimeout(() => {
      const li = document.createElement("li");
      li.textContent = line;
      logEl.appendChild(li);
    }, idx * 380);
  });

  setTimeout(() => {
    renderResults();
    elHeaderStatus.textContent = "DIAGNOSIS COMPLETE";
    showScreen("result");
  }, 1750);
}

// ===== 診断結果レンダリング =====
function renderResults() {
  const realRecords = state.records.filter(r => !r.isPseudo);
  const pseudoRecords = state.records.filter(r => r.isPseudo);

  const overclaimCount = pseudoRecords.filter(r => r.knows).length;
  const hesitationCount = realRecords.filter(r => r.knows && r.isHesitant).length;
  const avgRt = state.records.reduce((acc, r) => acc + r.rt, 0) / state.records.length;

  const rawVocab = levelToVocab(state.currentLevel);
  // 知ったかぶり1回につき7.5%下方補正
  const penaltyFactor = 1 - overclaimCount * 0.075;
  const trueVocab = Math.round((rawVocab * penaltyFactor) / 50) * 50;
  state.finalVocab = trueVocab;

  // スコア・CEFR表示
  document.getElementById("final-vocab-count").textContent = trueVocab.toLocaleString();
  document.getElementById("cefr-badge").textContent = getCefrLabel(trueVocab);

  // 嘘発見器レポート
  document.getElementById("avg-rt").textContent = `${(avgRt / 1000).toFixed(2)}s`;
  document.getElementById("hesitation-count").textContent = `${hesitationCount}回`;
  document.getElementById("overclaim-count").textContent = `${overclaimCount}回`;

  const honestyPct = Math.max(40, 100 - overclaimCount * 15 - hesitationCount * 2);
  const gradeEl = document.getElementById("honesty-grade");
  gradeEl.textContent = `HONESTY: ${honestyPct}%`;
  gradeEl.className = overclaimCount > 0 ? "grade-tag warn" : "grade-tag";

  const ldMsg = document.getElementById("lie-detector-msg");
  if (overclaimCount === 0) {
    ldMsg.innerHTML = `見事な誠実さです。仕掛けられた<strong>5つの架空単語をすべて見破りました</strong>。自己申告バイアスが極めて少なく、推定値の信頼度は最高ランクです。`;
  } else {
    ldMsg.innerHTML = `⚠️ 英語に存在しない架空単語を<strong>${overclaimCount}回「知っている」と回答</strong>しました。見栄っ張りバイアスを検出したため、見かけの ${rawVocab.toLocaleString()}語 から <strong>${trueVocab.toLocaleString()}語</strong> へ下方補正しました。`;
  }

  // 5軸プロファイル計算
  const categories = ["academic", "literary", "business", "slang", "archaic"];
  const catScores = {};
  categories.forEach(cat => {
    const items = realRecords.filter(r => r.category === cat);
    if (items.length === 0) {
      catScores[cat] = Math.min(92, Math.max(35, Math.round((trueVocab / 22000) * 85)));
    } else {
      const knownRatio = items.filter(r => r.knows).length / items.length;
      const base = (trueVocab / 22000) * 65;
      catScores[cat] = Math.min(98, Math.max(25, Math.round(base + knownRatio * 35)));
    }
  });

  drawRadarChart(catScores);
  renderArchetype(catScores, trueVocab);
  renderAuthorSync(trueVocab, catScores);
  setupFogSimulator(trueVocab);
  renderWeakWords();
}

function getCefrLabel(vocab) {
  if (vocab < 3000) return "CEFR A2 (基礎段階)";
  if (vocab < 5500) return "CEFR B1 (自立段階)";
  if (vocab < 9000) return "CEFR B2 (実務・準上級)";
  if (vocab < 15000) return "CEFR C1 (上級・プロフェッショナル)";
  return "CEFR C2 (ネイティブ上位・熟達者)";
}

// ===== SVGレーダーチャート描画 =====
function drawRadarChart(scores) {
  const labels = [
    { key: "academic", text: "Academic" },
    { key: "business", text: "Business" },
    { key: "slang", text: "Slang" },
    { key: "archaic", text: "Archaic" },
    { key: "literary", text: "Literary" }
  ];

  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 82;

  let gridSvg = "";
  [0.33, 0.66, 1].forEach(scale => {
    const pts = labels.map((_, i) => {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      return `${cx + Math.cos(angle) * maxR * scale},${cy + Math.sin(angle) * maxR * scale}`;
    }).join(" ");
    gridSvg += `<polygon points="${pts}" fill="none" stroke="#1e2d47" stroke-width="1"/>`;
  });

  const dataPts = labels.map((item, i) => {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const r = (scores[item.key] / 100) * maxR;
    return `${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`;
  }).join(" ");

  let labelSvg = "";
  labels.forEach((item, i) => {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const lx = cx + Math.cos(angle) * (maxR + 24);
    const ly = cy + Math.sin(angle) * (maxR + 18);
    labelSvg += `<text x="${lx}" y="${ly}" fill="#8496b0" font-size="11" font-family="JetBrains Mono" text-anchor="middle" dominant-baseline="middle">${item.text}</text>`;
  });

  document.getElementById("radar-container").innerHTML = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      ${gridSvg}
      <polygon points="${dataPts}" fill="rgba(0, 240, 255, 0.22)" stroke="#00f0ff" stroke-width="2"/>
      ${labelSvg}
    </svg>
  `;
}

// ===== 語彙の出身地アーキタイプ判定 =====
function renderArchetype(scores, vocab) {
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topCat = sorted[0][0];

  const profiles = {
    academic: {
      title: "「オックスフォードの書斎に籠もる研究者」タイプ",
      desc: "ラテン語・ギリシャ語由来の硬質な学術語彙に強い知性派。論文や専門書を読みこなす力に長けています。"
    },
    business: {
      title: "「グローバル戦略会議のネゴシエーター」タイプ",
      desc: "意思決定やリスク管理に関わる実務語彙の反応速度が抜群。現代のビジネス現場で即戦力となる語彙構成です。"
    },
    literary: {
      title: "「情景を味わう文芸の旅人」タイプ",
      desc: "感情の機微や風景を描写する豊かな形容詞・文学表現を多数保有。原書小説の行間を楽しむ素養があります。"
    },
    slang: {
      title: "「Netflix字幕なし完走のストリート通」タイプ",
      desc: "教科書には載っていない生きた口語や最新スラングへの感度が非常に高く、ネイティブとの距離を縮めるのが得意です。"
    },
    archaic: {
      title: "「時空を超える古典・歴史マニア」タイプ",
      desc: "現代では稀な古風表現や格調高い語彙までカバー。シェイクスピアや歴史文献のニュアンスを嗅ぎ分ける稀有な脳です。"
    }
  };

  const chosen = profiles[topCat];
  document.getElementById("archetype-title").textContent = chosen.title;
  document.getElementById("archetype-desc").textContent = chosen.desc;
}

// ===== 作家・作品シンクロ率 =====
function renderAuthorSync(vocab, scores) {
  const container = document.getElementById("author-sync-list");
  container.innerHTML = "";

  AUTHORS_DB.forEach(author => {
    const ratio = Math.min(100, Math.round((vocab / author.targetVocab) * 92 + (scores[author.favCategory] * 0.08)));
    const div = document.createElement("div");
    div.className = "sync-item";
    div.innerHTML = `
      <div class="sync-top">
        <span>${author.name} <small style="color:var(--muted);font-weight:400;">(${author.work})</small></span>
        <span class="sync-pct">${ratio}%</span>
      </div>
      <div class="sync-bar"><div class="sync-bar-fill" style="width:${ratio}%"></div></div>
      <div class="sync-note">${author.note}</div>
    `;
    container.appendChild(div);
  });
}

// ===== 霧が晴れる読書体験 =====
function setupFogSimulator(vocab) {
  const passageObj = READING_PASSAGES.find(p => vocab >= p.minVocab && vocab <= p.maxVocab) || READING_PASSAGES[0];
  const slider = document.getElementById("vocab-boost-slider");
  const boostVal = document.getElementById("boost-val");
  const passageBox = document.getElementById("passage-box");

  slider.value = 0;
  boostVal.textContent = "+0 語";

  function renderPassage(boost) {
    passageBox.innerHTML = passageObj.segments.map(seg => {
      if (!seg.isFog) return `<span>${seg.text}</span>`;
      const isCleared = boost >= seg.boostNeeded;
      return isCleared
        ? `<span class="fog-word cleared">${seg.text}<span class="fog-gloss">(${seg.meaning})</span></span>`
        : `<span class="fog-word" title="スライダーを +${seg.boostNeeded}語 以上にすると霧が晴れます">${seg.text}</span>`;
    }).join("");
  }

  renderPassage(0);

  slider.oninput = (e) => {
    const val = Number(e.target.value);
    boostVal.textContent = `+${val.toLocaleString()} 語`;
    renderPassage(val);
  };
}

// ===== 弱点単語リスト & Anki CSV出力 =====
function renderWeakWords() {
  const listEl = document.getElementById("weak-words-list");
  listEl.innerHTML = "";

  const uniqueMap = new Map();
  state.weakWords.forEach(w => {
    if (!uniqueMap.has(w.word)) uniqueMap.set(w.word, w);
  });

  const items = Array.from(uniqueMap.values()).slice(0, 12);
  if (items.length === 0) {
    listEl.innerHTML = `<p style="color:var(--muted);font-size:0.9rem;">素晴らしい！迷いも未習得単語もほとんど検出されませんでした。</p>`;
    return;
  }

  items.forEach(item => {
    const div = document.createElement("div");
    div.className = "weak-item";
    div.innerHTML = `
      <div class="weak-item-top">
        <span class="weak-word">${item.word}</span>
        <span class="weak-tag">${item.reason}</span>
      </div>
      <div class="weak-meaning">${item.meaning}</div>
    `;
    listEl.appendChild(div);
  });
}

function exportAnkiCsv() {
  const uniqueMap = new Map();
  state.weakWords.forEach(w => {
    if (!uniqueMap.has(w.word)) uniqueMap.set(w.word, w);
  });
  const items = Array.from(uniqueMap.values());
  if (items.length === 0) {
    alert("エクスポートする境界線ワードがありません。");
    return;
  }

  const rows = [["Word", "Meaning", "Example", "Tag"]];
  items.forEach(i => {
    rows.push([`"${i.word}"`, `"${i.meaning}"`, `"${i.example}"`, `"LexicalXRay_${i.category}"`]);
  });

  const csvContent = "\uFEFF" + rows.map(r => r.join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lexical_xray_weak_words_${state.finalVocab}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ===== イベントリスナー =====
document.getElementById("btn-start").addEventListener("click", startTest);
document.getElementById("btn-retry").addEventListener("click", startTest);
document.getElementById("btn-unknown").addEventListener("click", () => handleAnswer(false));
document.getElementById("btn-know").addEventListener("click", () => handleAnswer(true));
document.getElementById("btn-export-csv").addEventListener("click", exportAnkiCsv);

document.getElementById("btn-share").addEventListener("click", () => {
  const archetype = document.getElementById("archetype-title").textContent;
  const text = `【LEXICAL X-RAY 英語語彙レントゲン診断】\n推定語彙数：${state.finalVocab.toLocaleString()}語（${getCefrLabel(state.finalVocab)}）\nタイプ：${archetype}\n#LexicalXRay #英語学習`;
  navigator.clipboard.writeText(text).then(() => {
    alert("診断結果をクリップボードにコピーしました！X（Twitter）などに貼り付けてシェアできます。");
  });
});

// キーボードショートカット対応
document.addEventListener("keydown", (e) => {
  if (screens.intro.classList.contains("active") && e.code === "Space") {
    e.preventDefault();
    startTest();
  } else if (screens.test.classList.contains("active")) {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
      handleAnswer(false);
    } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
      handleAnswer(true);
    }
  }
});
