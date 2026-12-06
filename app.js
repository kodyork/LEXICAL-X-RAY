// ===== テスト構成定数 =====
const TOTAL_SCAN_QUESTIONS = 40; // 実在30問 + 擬似10問
const PSEUDO_INDICES = new Set([3, 7, 11, 15, 19, 23, 27, 31, 35, 38]); // 10問の擬似語トラップ
const VERIFY_COUNT = 4; // 抜打ち4択検証の問題数
const HESITATION_THRESHOLD_MS = 3500; // 3.5秒以上で「迷い」判定
const CATEGORIES = ["academic", "business", "literary", "slang", "archaic"];

// ===== ベイズ推定 IRT グリッド設定（theta: -3.5 〜 +4.0） =====
const THETA_MIN = -3.5;
const THETA_MAX = 4.0;
const THETA_STEPS = 151;
const THETA_GRID = Array.from({ length: THETA_STEPS }, (_, i) =>
  THETA_MIN + ((THETA_MAX - THETA_MIN) * i) / (THETA_STEPS - 1)
);

// レベル(1〜12)をIRT難易度パラメータ b に変換
function levelToB(level) {
  return -3.2 + (level - 1) * 0.6; // L1=-3.2, L6=-0.2, L12=+3.4
}

// 能力値 theta を Word Family 語彙数へ非線形変換（ロジスティック成長曲線）
function thetaToVocab(theta) {
  const vocab = 38000 / (1 + Math.exp(-0.85 * (theta - 1.35)));
  return Math.max(500, Math.round(vocab));
}

// ===== 状態管理 =====
let state = {};

function resetState() {
  // 事前分布: N(0, 1.2^2)
  const prior = THETA_GRID.map(t => Math.exp(-0.5 * Math.pow(t / 1.2, 2)));
  const sum = prior.reduce((a, b) => a + b, 0);

  state = {
    qIndex: 0,
    posterior: prior.map(p => p / sum),
    thetaEap: 0.0,
    thetaSd: 1.2,
    usedRealWords: new Set(),
    usedPseudoWords: new Set(),
    categoryCounts: { academic: 0, business: 0, literary: 0, slang: 0, archaic: 0 },
    currentItem: null,
    questionStartTime: 0,
    records: [],
    verifyQueue: [],
    verifyIndex: 0,
    illusionWords: [], // 抜打ち4択で間違えた「勘違い記憶」
    weakWords: [],
    finalVocab: 0,
    ciLow: 0,
    ciHigh: 0
  };
}

// ===== DOM参照 =====
const screens = {
  intro: document.getElementById("screen-intro"),
  test: document.getElementById("screen-test"),
  verify: document.getElementById("screen-verify"),
  analyzing: document.getElementById("screen-analyzing"),
  result: document.getElementById("screen-result")
};

const elWord = document.getElementById("target-word");
const elCounter = document.getElementById("question-counter");
const elLiveBand = document.getElementById("live-band");
const elProgressFill = document.getElementById("progress-fill");
const elHeaderStatus = document.getElementById("header-status");

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove("active"));
  screens[name].classList.add("active");
}

// ===== テスト開始 =====
function startTest() {
  resetState();
  elHeaderStatus.textContent = "PHASE 1: IRT ADAPTIVE SCAN...";
  showScreen("test");
  nextQuestion();
}

// ===== ジャンル均等化 CAT 問題選択 =====
function pickNextItem() {
  if (PSEUDO_INDICES.has(state.qIndex)) {
    const candidates = PSEUDO_WORDS.filter(w => !state.usedPseudoWords.has(w));
    const word = candidates[Math.floor(Math.random() * candidates.length)];
    state.usedPseudoWords.add(word);
    return { word, isPseudo: true, b: state.thetaEap, a: 1.2, category: "pseudo" };
  }

  // 出題数が最も少ないジャンルを優先し、レーダーチャートの偏りを防ぐ
  const minCatCount = Math.min(...Object.values(state.categoryCounts));
  const underSampledCats = new Set(
    CATEGORIES.filter(c => state.categoryCounts[c] === minCatCount)
  );

  const unused = VOCAB_DB.filter(item => !state.usedRealWords.has(item.word));
  unused.sort((itemA, itemB) => {
    const bA = itemA.b !== undefined ? itemA.b : levelToB(itemA.level);
    const bB = itemB.b !== undefined ? itemB.b : levelToB(itemB.level);

    // 現在の事後期待値 thetaEap に近い問題を優先 + 未サンプリングジャンルにボーナス
    const catBonusA = underSampledCats.has(itemA.category) ? -0.45 : 0;
    const catBonusB = underSampledCats.has(itemB.category) ? -0.45 : 0;

    const scoreA = Math.abs(bA - state.thetaEap) + catBonusA + Math.random() * 0.35;
    const scoreB = Math.abs(bB - state.thetaEap) + catBonusB + Math.random() * 0.35;
    return scoreA - scoreB;
  });

  const chosen = unused[0];
  state.usedRealWords.add(chosen.word);
  state.categoryCounts[chosen.category] = (state.categoryCounts[chosen.category] || 0) + 1;

  return {
    ...chosen,
    b: chosen.b !== undefined ? chosen.b : levelToB(chosen.level),
    a: chosen.a || 1.45,
    isPseudo: false
  };
}

function nextQuestion() {
  if (state.qIndex >= TOTAL_SCAN_QUESTIONS) {
    startVerificationPhase();
    return;
  }

  state.currentItem = pickNextItem();
  elWord.textContent = state.currentItem.word;
  elCounter.textContent = `SCAN ${String(state.qIndex + 1).padStart(2, "0")} / ${TOTAL_SCAN_QUESTIONS}`;
  elProgressFill.style.width = `${(state.qIndex / TOTAL_SCAN_QUESTIONS) * 100}%`;

  const estApprox = Math.round(thetaToVocab(state.thetaEap) / 100) * 100;
  const errApprox = Math.round((thetaToVocab(state.thetaEap + 1.96 * state.thetaSd) - thetaToVocab(state.thetaEap - 1.96 * state.thetaSd)) / 200) * 100;

  elLiveBand.textContent = state.qIndex < 4
    ? "POSTERIOR BAND: CALIBRATING..."
    : `EST: ~${estApprox.toLocaleString()} (±${errApprox.toLocaleString()})`;

  const pulse = document.getElementById("timer-pulse");
  pulse.style.transition = "none";
  pulse.style.transform = "scaleX(1)";
  requestAnimationFrame(() => {
    pulse.style.transition = "transform 3.5s linear";
    pulse.style.transform = "scaleX(0)";
  });

  state.questionStartTime = performance.now();
}

// ===== 2PL-IRT 連続値ベイズ事後分布更新 =====
function updateBayesianPosterior(a, b, responseScore) {
  // responseScore: 即答正解=1.0, 迷い正解=0.68, 不正解=0.0
  let norm = 0;
  const updated = THETA_GRID.map((theta, idx) => {
    const p = 1 / (1 + Math.exp(-a * (theta - b)));
    const pClamped = Math.min(0.999, Math.max(0.001, p));
    const likelihood = Math.pow(pClamped, responseScore) * Math.pow(1 - pClamped, 1 - responseScore);
    const post = state.posterior[idx] * likelihood;
    norm += post;
    return post;
  });

  state.posterior = updated.map(p => p / norm);

  // 事後期待値 (EAP) と事後標準偏差 (PSD) を再計算
  let eap = 0;
  THETA_GRID.forEach((theta, idx) => {
    eap += theta * state.posterior[idx];
  });

  let variance = 0;
  THETA_GRID.forEach((theta, idx) => {
    variance += Math.pow(theta - eap, 2) * state.posterior[idx];
  });

  state.thetaEap = eap;
  state.thetaSd = Math.sqrt(variance);
}

// ===== 回答ハンドラ =====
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

  if (!item.isPseudo) {
    if (knows) {
      const responseScore = isHesitant ? 0.68 : 1.0;
      updateBayesianPosterior(item.a, item.b, responseScore);
      if (isHesitant) {
        state.weakWords.push({ ...item, priority: 2, reason: `迷い検出 (${(rt / 1000).toFixed(2)}s)` });
      }
    } else {
      updateBayesianPosterior(item.a, item.b, 0.0);
      state.weakWords.push({ ...item, priority: 3, reason: "未習得ワード" });
    }
  }

  state.qIndex++;
  nextQuestion();
}

// ===== PHASE 2: 抜打ち意味検証（4択トラップ） =====
function startVerificationPhase() {
  // 「知っている」と回答し、かつ日本語訳(meaning)を持つ単語から難易度の高いものを最大4問抽出
  const knownCandidates = state.records
    .filter(r => !r.isPseudo && r.knows && r.meaning)
    .sort((a, b) => b.b - a.b);

  // 上位からランダム性を持たせて最大4問選ぶ
  const pool = knownCandidates.slice(0, Math.min(10, knownCandidates.length));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  state.verifyQueue = pool.slice(0, VERIFY_COUNT);
  state.verifyIndex = 0;

  if (state.verifyQueue.length === 0) {
    finishTest();
    return;
  }

  elHeaderStatus.textContent = "PHASE 2: VERIFICATION TRAP...";
  showScreen("verify");
  renderVerifyQuestion();
}

function renderVerifyQuestion() {
  if (state.verifyIndex >= state.verifyQueue.length) {
    finishTest();
    return;
  }

  const target = state.verifyQueue[state.verifyIndex];
  document.getElementById("verify-counter").textContent = `CHECK ${state.verifyIndex + 1} / ${state.verifyQueue.length}`;
  document.getElementById("verify-word").textContent = target.word;

  // ダミー選択肢を3つ生成（意味が重複しないように抽出）
  const distractors = VOCAB_DB
    .filter(w => w.word !== target.word && w.meaning && w.meaning !== target.meaning)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map(w => w.meaning);

  const options = [
    { text: target.meaning, isCorrect: true },
    ...distractors.map(d => ({ text: d, isCorrect: false }))
  ].sort(() => Math.random() - 0.5);

  const optContainer = document.getElementById("verify-options");
  optContainer.innerHTML = "";

  options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "verify-opt-btn";
    btn.textContent = opt.text;
    btn.onclick = () => handleVerifyAnswer(opt.isCorrect, false);
    optContainer.appendChild(btn);
  });
}

function handleVerifyAnswer(isCorrect, admittedUnsure) {
  const target = state.verifyQueue[state.verifyIndex];

  if (!isCorrect) {
    const reason = admittedUnsure ? "自己申告で曖昧判明" : "勘違い記憶（意味誤認）";
    state.illusionWords.push({ ...target, admittedUnsure });
    state.weakWords.unshift({ ...target, priority: 1, isIllusion: true, reason });

    // 勘違い記憶が発覚したため、事後分布を厳しく下方更新
    updateBayesianPosterior(target.a, target.b, 0.0);
  }

  state.verifyIndex++;
  renderVerifyQuestion();
}

// ===== 逆標準正規累積分布関数（信号検出理論 d' 計算用） =====
function normInv(p) {
  const clamped = Math.min(0.98, Math.max(0.02, p));
  // Beasley-Springer-Moro 近似
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q, r;
  if (clamped < pLow) {
    q = Math.sqrt(-2 * Math.log(clamped));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (clamped <= pHigh) {
    q = clamped - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
           (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - clamped));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
}

// ===== 解析演出 =====
function finishTest() {
  elHeaderStatus.textContent = "COMPUTING BAYESIAN POSTERIOR...";
  showScreen("analyzing");

  const logs = [
    "> 40問の応答ベクトルから2PL-IRT事後確率分布を積分中...",
    "> 擬似単語10問のFalse Alarm率から信号検出感度 d' を算出中...",
    "> 抜打ち4択トラップの勘違い記憶ペナルティを適用中...",
    "> 95%信頼区間（信用区間）および5軸均等プロファイルを生成中..."
  ];

  const logEl = document.getElementById("analysis-logs");
  logEl.innerHTML = "";

  logs.forEach((line, idx) => {
    setTimeout(() => {
      const li = document.createElement("li");
      li.textContent = line;
      logEl.appendChild(li);
    }, idx * 350);
  });

  setTimeout(() => {
    renderResults();
    elHeaderStatus.textContent = "DIAGNOSIS COMPLETE";
    showScreen("result");
  }, 1600);
}

// ===== 診断結果レンダリング =====
function renderResults() {
  const realRecords = state.records.filter(r => !r.isPseudo);
  const pseudoRecords = state.records.filter(r => r.isPseudo);

  const hitRate = realRecords.filter(r => r.knows).length / realRecords.length;
  const overclaimCount = pseudoRecords.filter(r => r.knows).length;
  const faRate = overclaimCount / pseudoRecords.length;

  const illusionCount = state.illusionWords.length;
  const hesitationCount = realRecords.filter(r => r.knows && r.isHesitant).length;
  const avgRt = state.records.reduce((acc, r) => acc + r.rt, 0) / state.records.length;

  // 信号検出理論の弁別力 d'
  const dPrime = Math.max(0, normInv(hitRate) - normInv(faRate));

  // Ghentスコア的バイアス補正：架空語誤認1回につき theta -0.22、抜打ち誤答1回につき -0.15
  const biasPenaltyTheta = overclaimCount * 0.22 + illusionCount * 0.15;
  const adjustedTheta = Math.max(THETA_MIN, state.thetaEap - biasPenaltyTheta);

  const trueVocab = Math.round(thetaToVocab(adjustedTheta) / 50) * 50;
  const ciLow = Math.round(thetaToVocab(Math.max(THETA_MIN, adjustedTheta - 1.96 * state.thetaSd)) / 50) * 50;
  const ciHigh = Math.round(thetaToVocab(Math.min(THETA_MAX, adjustedTheta + 1.96 * state.thetaSd)) / 50) * 50;
  const lemmaVocab = Math.round((trueVocab * 1.75) / 100) * 100;

  state.finalVocab = trueVocab;
  state.ciLow = ciLow;
  state.ciHigh = ciHigh;

  // スコア・信頼区間・CEFR表示
  document.getElementById("final-vocab-count").textContent = trueVocab.toLocaleString();
  document.getElementById("ci-range").textContent = `95%信頼区間: ${ciLow.toLocaleString()} 〜 ${ciHigh.toLocaleString()} 語`;
  document.getElementById("lemma-equiv").textContent = `見出し語（Lemma）換算: 約 ${lemmaVocab.toLocaleString()} 語`;
  document.getElementById("cefr-badge").textContent = getCefrLabel(trueVocab);

  // 監査ログ表示
  document.getElementById("avg-rt").textContent = `${(avgRt / 1000).toFixed(2)}s`;
  document.getElementById("hesitation-count").textContent = `${hesitationCount}回`;
  document.getElementById("overclaim-count").textContent = `${overclaimCount}回`;
  document.getElementById("illusion-count").textContent = `${illusionCount}回`;
  document.getElementById("d-prime-val").textContent = dPrime.toFixed(2);

  const reliability = Math.max(40, Math.round(100 - overclaimCount * 9 - illusionCount * 8 - hesitationCount * 1.5));
  const gradeEl = document.getElementById("honesty-grade");
  gradeEl.textContent = `RELIABILITY: ${reliability}%`;
  gradeEl.className = (overclaimCount > 0 || illusionCount > 0) ? "grade-tag warn" : "grade-tag";

  const ldMsg = document.getElementById("lie-detector-msg");
  if (overclaimCount === 0 && illusionCount === 0) {
    ldMsg.innerHTML = `極めて高い測定信頼度です。<strong>架空単語10問をすべて見抜き、抜打ち4択検証も全問突破</strong>しました。あなたの自己認識と実際の語彙知識は完全に一致しています。`;
  } else {
    const details = [];
    if (overclaimCount > 0) details.push(`架空語を<strong>${overclaimCount}回誤認</strong>`);
    if (illusionCount > 0) {
      const illusionNames = state.illusionWords.map(w => `<em>${w.word}</em>`).join(", ");
      details.push(`抜打ち検証で<strong>${illusionCount}語の勘違い（${illusionNames}）</strong>を検出`);
    }
    ldMsg.innerHTML = `⚠️ 認知バイアス監査により、${details.join("・")}しました。信号検出理論（d'=${dPrime.toFixed(2)}）に基づき、見かけのスコアから過剰申告分を厳密に下方補正しています。`;
  }

  // 均等抽出された5軸プロファイル計算
  const catScores = {};
  CATEGORIES.forEach(cat => {
    const items = realRecords.filter(r => r.category === cat);
    if (items.length === 0) {
      catScores[cat] = 50;
    } else {
      // 各ジャンル内での正答難易度加重スコア
      const weightedHits = items.reduce((sum, item) => {
        if (!item.knows) return sum;
        const wasIllusion = state.illusionWords.some(iw => iw.word === item.word);
        if (wasIllusion) return sum;
        return sum + (item.isHesitant ? 0.7 : 1.0);
      }, 0);
      const ratio = weightedHits / items.length;
      const base = (trueVocab / 32000) * 55;
      catScores[cat] = Math.min(98, Math.max(22, Math.round(base + ratio * 45)));
    }
  });

  drawRadarChart(catScores);
  renderArchetype(catScores);
  renderAuthorSync(trueVocab, catScores);
  setupFogSimulator(trueVocab);
  renderWeakWords();
}

function getCefrLabel(vocab) {
  if (vocab < 2500) return "CEFR A2 (基礎段階)";
  if (vocab < 5000) return "CEFR B1 (自立段階)";
  if (vocab < 9000) return "CEFR B2 (実務・準上級)";
  if (vocab < 15500) return "CEFR C1 (上級・プロフェッショナル)";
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
function renderArchetype(scores) {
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
  state.weakWords
    .sort((a, b) => (a.priority || 9) - (b.priority || 9))
    .forEach(w => {
      if (!uniqueMap.has(w.word)) uniqueMap.set(w.word, w);
    });

  const items = Array.from(uniqueMap.values()).slice(0, 12);
  if (items.length === 0) {
    listEl.innerHTML = `<p style="color:var(--muted);font-size:0.9rem;">素晴らしい！勘違い記憶も迷いもほとんど検出されませんでした。</p>`;
    return;
  }

  items.forEach(item => {
    const div = document.createElement("div");
    div.className = item.isIllusion ? "weak-item illusion" : "weak-item";
    div.innerHTML = `
      <div class="weak-item-top">
        <span class="weak-word">${item.word}</span>
        <span class="weak-tag">${item.reason}</span>
      </div>
      <div class="weak-meaning">${item.meaning || "(コーパス頻度ランク上位語)"}</div>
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
    rows.push([
      `"${i.word}"`,
      `"${i.meaning || ""}"`,
      `"${i.example || ""}"`,
      `"LexicalXRay_${i.category}_${i.isIllusion ? "Illusion" : "Target"}"`
    ]);
  });

  const csvContent = "\uFEFF" + rows.map(r => r.join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lexical_xray_v2_weak_words_${state.finalVocab}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ===== イベントリスナー =====
document.getElementById("btn-start").addEventListener("click", startTest);
document.getElementById("btn-retry").addEventListener("click", startTest);
document.getElementById("btn-unknown").addEventListener("click", () => handleAnswer(false));
document.getElementById("btn-know").addEventListener("click", () => handleAnswer(true));
document.getElementById("btn-verify-unsure").addEventListener("click", () => handleVerifyAnswer(false, true));
document.getElementById("btn-export-csv").addEventListener("click", exportAnkiCsv);

document.getElementById("btn-share").addEventListener("click", () => {
  const archetype = document.getElementById("archetype-title").textContent;
  const text = `【LEXICAL X-RAY v2.0 英語語彙レントゲン診断】\n推定語彙数：${state.finalVocab.toLocaleString()}語族（95%信頼区間: ${state.ciLow.toLocaleString()}〜${state.ciHigh.toLocaleString()}語）\n判定：${getCefrLabel(state.finalVocab)}\nタイプ：${archetype}\n#LexicalXRay #英語学習`;
  navigator.clipboard.writeText(text).then(() => {
    alert("診断結果をクリップボードにコピーしました！");
  });
});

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
