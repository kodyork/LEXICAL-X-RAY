// ===== テスト構成定数 =====
const TOTAL_SCAN_QUESTIONS = 40; // 実在30問 + 擬似10問
const PSEUDO_INDICES = new Set([3, 7, 11, 15, 19, 23, 27, 31, 35, 38]); // 10問の擬似語トラップ
const VERIFY_COUNT = 6; // 抜打ち4択検証の問題数
const MIN_VALID_RT_MS = 380; // 380ms未満は視覚単語認知の限界を下回る高速連打と判定
const HESITATION_THRESHOLD_MS = 3500; // 3.5秒以上で「逡巡(迷い)」判定
const CATEGORIES = ["academic", "business", "literary", "slang", "archaic"];
const ANCHOR_DIFFICULTIES = [-1.6, -0.6, 0.3, 1.2, 2.1]; // 序盤5問の基準アンカー

// ===== ベイズ推定 IRT グリッド設定 (能力値: -3.5 〜 +4.0) =====
const THETA_MIN = -3.5;
const THETA_MAX = 4.0;
const THETA_STEPS = 151;
const THETA_GRID = Array.from({ length: THETA_STEPS }, (_, i) =>
  THETA_MIN + ((THETA_MAX - THETA_MIN) * i) / (THETA_STEPS - 1)
);

function levelToB(level) {
  return -3.2 + (level - 1) * 0.6;
}

function thetaToVocab(theta) {
  const vocab = 38000 / (1 + Math.exp(-0.85 * (theta - 1.35)));
  return Math.max(500, Math.round(vocab));
}

// ===== 状態管理 =====
let state = {};

function resetState() {
  const prior = THETA_GRID.map(t => Math.exp(-0.5 * Math.pow(t / 1.15, 2)));
  const sum = prior.reduce((a, b) => a + b, 0);

  state = {
    qIndex: 0,
    realQuestionCount: 0,
    posterior: prior.map(p => p / sum),
    thetaEap: 0.0,
    thetaSd: 1.15,
    usedRealWords: new Set(),
    usedPseudoWords: new Set(),
    categoryCounts: { academic: 0, business: 0, literary: 0, slang: 0, archaic: 0 },
    currentItem: null,
    questionStartTime: 0,
    verifyStartTime: 0,
    records: [],
    overclaimedPseudoWords: [],
    fastGuessCount: 0,
    verifyQueue: [],
    verifyIndex: 0,
    illusionWords: [],
    weakWords: [],
    finalVocab: 0,
    ciLow: 0,
    ciHigh: 0,
    lemmaVocab: 0,
    reliability: 100,
    avgRtSec: "0.00",
    dPrime: "0.00",
    catScores: { academic: 50, business: 50, literary: 50, slang: 50, archaic: 50 },
    archetypeTitle: "",
    topAuthor: null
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
const elProgressFill = document.getElementById("progress-fill");
const elHeaderStatus = document.getElementById("header-status");

function showScreen(name) {
  Object.values(screens).forEach(s => {
    if (s) s.classList.remove("active");
  });
  if (screens[name]) screens[name].classList.add("active");
}

// ===== テスト開始 =====
function startTest() {
  resetState();
  if (elHeaderStatus) elHeaderStatus.textContent = "SCANNING";
  showScreen("test");
  nextQuestion();
}

// ===== フィッシャー情報量に基づく高精度 CAT 問題選択 =====
function pickNextItem() {
  if (PSEUDO_INDICES.has(state.qIndex)) {
    const candidates = PSEUDO_WORDS.filter(w => !state.usedPseudoWords.has(w));
    const word = candidates[Math.floor(Math.random() * candidates.length)];
    state.usedPseudoWords.add(word);
    return { word, isPseudo: true, b: state.thetaEap, a: 1.2, category: "pseudo" };
  }

  const minCatCount = Math.min(...Object.values(state.categoryCounts));
  const underSampledCats = new Set(
    CATEGORIES.filter(c => state.categoryCounts[c] === minCatCount)
  );

  const isAnchorPhase = state.realQuestionCount < ANCHOR_DIFFICULTIES.length;
  const targetB = isAnchorPhase
    ? ANCHOR_DIFFICULTIES[state.realQuestionCount]
    : state.thetaEap;

  const unused = VOCAB_DB.filter(item => !state.usedRealWords.has(item.word));

  unused.sort((itemA, itemB) => {
    const bA = itemA.b !== undefined ? itemA.b : levelToB(itemA.level);
    const bB = itemB.b !== undefined ? itemB.b : levelToB(itemB.level);
    const aA = itemA.a || 1.45;
    const aB = itemB.a || 1.45;

    const pA = 1 / (1 + Math.exp(-aA * (targetB - bA)));
    const pB = 1 / (1 + Math.exp(-aB * (targetB - bB)));
    const infoA = aA * aA * pA * (1 - pA);
    const infoB = aB * aB * pB * (1 - pB);

    const catBonusA = underSampledCats.has(itemA.category) ? 0.35 : 0;
    const catBonusB = underSampledCats.has(itemB.category) ? 0.35 : 0;

    const utilityA = infoA + catBonusA - Math.abs(bA - targetB) * 0.25 + Math.random() * 0.05;
    const utilityB = infoB + catBonusB - Math.abs(bB - targetB) * 0.25 + Math.random() * 0.05;

    return utilityB - utilityA;
  });

  const chosen = unused[0];
  state.usedRealWords.add(chosen.word);
  state.categoryCounts[chosen.category] = (state.categoryCounts[chosen.category] || 0) + 1;
  state.realQuestionCount++;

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
  if (elWord) elWord.textContent = state.currentItem.word;
  if (elCounter) elCounter.textContent = `${String(state.qIndex + 1).padStart(2, "0")} / ${TOTAL_SCAN_QUESTIONS}`;
  if (elProgressFill) elProgressFill.style.width = `${(state.qIndex / TOTAL_SCAN_QUESTIONS) * 100}%`;

  const pulse = document.getElementById("timer-pulse");
  if (pulse) {
    pulse.style.transition = "none";
    pulse.style.transform = "scaleX(1)";
    requestAnimationFrame(() => {
      pulse.style.transition = "transform 3.5s linear";
      pulse.style.transform = "scaleX(0)";
    });
  }

  state.questionStartTime = performance.now();
}

// ===== 2PL-IRT 連続値ベイズ事後分布更新 =====
function updateBayesianPosterior(a, b, responseScore) {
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
  if (!screens.test?.classList.contains("active") || !state.currentItem) return;

  const rt = performance.now() - state.questionStartTime;
  const isFastGuess = rt < MIN_VALID_RT_MS;
  const isHesitant = rt >= HESITATION_THRESHOLD_MS;
  const item = state.currentItem;

  if (isFastGuess) {
    state.fastGuessCount++;
  }

  state.records.push({
    ...item,
    knows,
    rt,
    isFastGuess,
    isHesitant
  });

  if (item.isPseudo) {
    if (knows) {
      state.overclaimedPseudoWords.push(item.word);
    }
  } else {
    if (knows) {
      if (isFastGuess) {
        updateBayesianPosterior(item.a, item.b, 0.0);
      } else {
        const isSuspiciouslyFast = item.b > 1.0 && rt < 550;
        const responseScore = isHesitant ? 0.65 : (isSuspiciouslyFast ? 0.75 : 1.0);
        updateBayesianPosterior(item.a, item.b, responseScore);

        if (isHesitant) {
          state.weakWords.push({ ...item, priority: 2, reason: `逡巡 (${(rt / 1000).toFixed(2)}s)` });
        }
      }
    } else {
      updateBayesianPosterior(item.a, item.b, 0.0);
      state.weakWords.push({ ...item, priority: 3, reason: "未習得" });
    }
  }

  state.qIndex++;
  nextQuestion();
}

// ===== PHASE 2: 抜打ち意味検証 =====
function startVerificationPhase() {
  const knownCandidates = state.records
    .filter(r => !r.isPseudo && r.knows && !r.isFastGuess && r.meaning)
    .sort((a, b) => b.b - a.b);

  const pool = knownCandidates.slice(0, Math.min(12, knownCandidates.length));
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

  if (elHeaderStatus) elHeaderStatus.textContent = "VERIFICATION";
  showScreen("verify");
  renderVerifyQuestion();
}

function renderVerifyQuestion() {
  if (state.verifyIndex >= state.verifyQueue.length) {
    finishTest();
    return;
  }

  const target = state.verifyQueue[state.verifyIndex];
  const vCounter = document.getElementById("verify-counter");
  const vWord = document.getElementById("verify-word");
  if (vCounter) vCounter.textContent = `${state.verifyIndex + 1} / ${state.verifyQueue.length}`;
  if (vWord) vWord.textContent = target.word;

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
  if (optContainer) {
    optContainer.innerHTML = "";
    options.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "verify-opt-btn";
      btn.textContent = opt.text;
      btn.onclick = () => handleVerifyAnswer(opt.isCorrect, false);
      optContainer.appendChild(btn);
    });
  }

  state.verifyStartTime = performance.now();
}

function handleVerifyAnswer(isCorrect, admittedUnsure) {
  const target = state.verifyQueue[state.verifyIndex];
  const verifyRt = performance.now() - state.verifyStartTime;
  const isVerifyFastGuess = !admittedUnsure && verifyRt < MIN_VALID_RT_MS;

  if (isVerifyFastGuess) {
    state.fastGuessCount++;
  }

  if (!isCorrect || isVerifyFastGuess) {
    const reason = admittedUnsure
      ? "自己申告 (曖昧)"
      : (isVerifyFastGuess ? "高速連打無効" : "意味誤認");
    state.illusionWords.push({ ...target, admittedUnsure });
    state.weakWords.unshift({ ...target, priority: 1, isIllusion: true, reason });
    updateBayesianPosterior(target.a * 1.4, target.b, 0.0);
  }

  state.verifyIndex++;
  renderVerifyQuestion();
}

// ===== 逆標準正規累積分布関数 =====
function normInv(p) {
  const clamped = Math.min(0.98, Math.max(0.02, p));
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
  if (elHeaderStatus) elHeaderStatus.textContent = "COMPUTING";
  showScreen("analyzing");

  const logs = [
    "2PL-IRT 事後確率分布を積分計算中...",
    "擬似単語の応答比率および認知処理時間(RT)を監査中...",
    "抜打ち意味検証の正答率から過剰申告バイアスを補正中...",
    "95%信頼区間および5領域プロファイルを生成中..."
  ];

  const logEl = document.getElementById("analysis-logs");
  if (logEl) logEl.innerHTML = "";

  logs.forEach((line, idx) => {
    setTimeout(() => {
      if (logEl) {
        const li = document.createElement("li");
        li.textContent = line;
        logEl.appendChild(li);
      }
    }, idx * 300);
  });

  setTimeout(() => {
    try {
      renderResults();
    } catch (err) {
      console.error("Result rendering error:", err);
    }
    if (elHeaderStatus) elHeaderStatus.textContent = "COMPLETE";
    showScreen("result");
  }, 1450);
}

// ===== 診断結果レンダリング =====
function renderResults() {
  const realRecords = state.records.filter(r => !r.isPseudo);
  const pseudoRecords = state.records.filter(r => r.isPseudo);

  const validKnownCount = realRecords.filter(r => r.knows && !r.isFastGuess).length;
  const hitRate = realRecords.length > 0 ? validKnownCount / realRecords.length : 0;

  const overclaimCount = state.overclaimedPseudoWords.length;
  const faRate = pseudoRecords.length > 0 ? overclaimCount / pseudoRecords.length : 0;

  const illusionCount = state.illusionWords.length;
  const hesitationCount = realRecords.filter(r => r.knows && !r.isFastGuess && r.isHesitant).length;
  const avgRt = state.records.length > 0
    ? state.records.reduce((acc, r) => acc + r.rt, 0) / state.records.length
    : 0;

  const dPrime = Math.max(0, normInv(hitRate) - normInv(faRate));

  const sdtCorrectionFactor = faRate >= 1 ? 0 : Math.max(0, (1 - faRate));
  const verifyTotal = state.verifyQueue.length;
  const verifyPassRate = verifyTotal > 0 ? (verifyTotal - illusionCount) / verifyTotal : 1.0;

  const pseudoPenalty = overclaimCount * 0.55;
  const illusionPenalty = illusionCount * 0.42;
  const fastGuessPenalty = state.fastGuessCount * 0.30;

  let adjustedTheta = state.thetaEap - pseudoPenalty - illusionPenalty - fastGuessPenalty;

  if (faRate >= 0.3 || (verifyTotal >= 4 && verifyPassRate < 0.35)) {
    adjustedTheta = Math.min(adjustedTheta, -0.8 - (1 - sdtCorrectionFactor) * 1.5);
  }
  adjustedTheta = Math.max(THETA_MIN, adjustedTheta);

  const trueVocab = Math.round(thetaToVocab(adjustedTheta) / 50) * 50;
  const ciLow = Math.round(thetaToVocab(Math.max(THETA_MIN, adjustedTheta - 1.96 * state.thetaSd)) / 50) * 50;
  const ciHigh = Math.round(thetaToVocab(Math.min(THETA_MAX, adjustedTheta + 1.96 * state.thetaSd)) / 50) * 50;
  const lemmaVocab = Math.round((trueVocab * 1.75) / 100) * 100;

  const rawReliability = 100
    - overclaimCount * 14
    - illusionCount * 12
    - state.fastGuessCount * 8
    - hesitationCount * 1.5;
  const reliability = Math.max(0, Math.round(rawReliability));

  state.finalVocab = trueVocab;
  state.ciLow = ciLow;
  state.ciHigh = ciHigh;
  state.lemmaVocab = lemmaVocab;
  state.reliability = reliability;
  state.avgRtSec = (avgRt / 1000).toFixed(2);
  state.dPrime = dPrime.toFixed(2);

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt("final-vocab-count", trueVocab.toLocaleString());
  setTxt("ci-range", `95%信頼区間: ${ciLow.toLocaleString()} 〜 ${ciHigh.toLocaleString()} 語`);
  setTxt("lemma-equiv", `見出し語(Lemma)換算: 約 ${lemmaVocab.toLocaleString()} 語`);
  setTxt("cefr-badge", getCefrLabel(trueVocab));

  setTxt("avg-rt", `${state.avgRtSec}s`);
  setTxt("hesitation-count", `${hesitationCount}回`);
  setTxt("overclaim-count", `${overclaimCount}回`);
  setTxt("illusion-count", `${illusionCount}回`);
  setTxt("d-prime-val", state.dPrime);

  const gradeEl = document.getElementById("honesty-grade");
  if (gradeEl) {
    gradeEl.textContent = reliability < 50 ? `LOW RELIABILITY: ${reliability}%` : `RELIABILITY: ${reliability}%`;
    gradeEl.className = "grade-tag";
  }

  const ldMsg = document.getElementById("lie-detector-msg");
  if (ldMsg) {
    if (overclaimCount === 0 && illusionCount === 0 && state.fastGuessCount === 0) {
      ldMsg.innerHTML = `高い応答一貫性が確認されました。<strong>存在しない擬似単語10問をすべて正しく見抜き、意味確認テストも全問通過</strong>しています。自己評価と実際の語彙知識が一致しています。`;
    } else {
      const details = [];
      if (overclaimCount > 0) {
        const pseudoList = state.overclaimedPseudoWords.map(w => `<em>${w}</em>`).join(", ");
        details.push(`存在しない擬似単語の誤認 (<strong>${overclaimCount}回: ${pseudoList}</strong>)`);
      }
      if (illusionCount > 0) {
        const illusionNames = state.illusionWords.map(w => `<em>${w.word}</em>`).join(", ");
        details.push(`意味確認での誤認 (<strong>${illusionCount}語: ${illusionNames}</strong>)`);
      }
      if (state.fastGuessCount > 0) {
        details.push(`最小認知処理時間(0.38秒)未満の高速連打 (<strong>${state.fastGuessCount}回</strong>)`);
      }
      ldMsg.innerHTML = `応答監査により、${details.join("、および")}が検出されました。信号検出理論(d-prime=${state.dPrime})と推測補正モデルに基づき、過剰申告および未読連打の影響を差し引いた厳格値を算出しています。`;
    }
  }

  const catScores = {};
  CATEGORIES.forEach(cat => {
    const items = realRecords.filter(r => r.category === cat);
    if (items.length === 0) {
      catScores[cat] = 50;
    } else {
      const weightedHits = items.reduce((sum, item) => {
        if (!item.knows || item.isFastGuess) return sum;
        const wasIllusion = state.illusionWords.some(iw => iw.word === item.word);
        if (wasIllusion) return sum;
        return sum + (item.isHesitant ? 0.7 : 1.0);
      }, 0);
      const ratio = weightedHits / items.length;
      const base = (trueVocab / 32000) * 55;
      catScores[cat] = Math.min(98, Math.max(15, Math.round(base + ratio * 45)));
    }
  });
  state.catScores = catScores;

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
  return "CEFR C2 (熟達者・ネイティブ上位層)";
}

// ===== SVGレーダーチャート描画 =====
function drawRadarChart(scores) {
  const container = document.getElementById("radar-container");
  if (!container) return;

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
  const maxR = 80;

  let gridSvg = "";
  [0.33, 0.66, 1].forEach(scale => {
    const pts = labels.map((_, i) => {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      return `${cx + Math.cos(angle) * maxR * scale},${cy + Math.sin(angle) * maxR * scale}`;
    }).join(" ");
    gridSvg += `<polygon points="${pts}" fill="none" stroke="#d4d4d4" stroke-width="1"/>`;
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
    labelSvg += `<text x="${lx}" y="${ly}" fill="#000000" font-size="11" font-family="Arial, sans-serif" text-anchor="middle" dominant-baseline="middle">${item.text}</text>`;
  });

  container.innerHTML = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      ${gridSvg}
      <polygon points="${dataPts}" fill="rgba(0, 0, 0, 0.08)" stroke="#000000" stroke-width="1.5"/>
      ${labelSvg}
    </svg>
  `;
}

// ===== 語彙領域アーキタイプ判定 =====
function renderArchetype(scores) {
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topCat = sorted[0][0];

  const profiles = {
    academic: {
      title: "学術・研究型 (Academic Focus)",
      desc: "ラテン語・ギリシャ語由来の抽象度の高い学術語彙に強みがあります。論文や専門書を読み解く基礎体力に優れています。"
    },
    business: {
      title: "実務・戦略型 (Business & Operations)",
      desc: "意思決定やリスク管理に関わる実務語彙への反応が迅速です。現代のビジネス文書や会議で即戦力となる語彙構成です。"
    },
    literary: {
      title: "文芸・表現型 (Literary & Nuance)",
      desc: "感情の機微や情景を描写する形容詞・文学表現を豊富に保有しています。原書小説の行間や比喩を楽しむ素養があります。"
    },
    slang: {
      title: "口語・実践型 (Colloquial & Contemporary)",
      desc: "現代の日常会話やメディアで使われる自然な口語表現への感度が高く、実践的なコミュニケーションに強い語彙構成です。"
    },
    archaic: {
      title: "古典・歴史型 (Classical & Historical)",
      desc: "現代では使用頻度の低い古風な表現や格調高い語彙までカバーしています。古典文学や歴史文献の読解に適性があります。"
    }
  };

  const chosen = profiles[topCat] || profiles.academic;
  state.archetypeTitle = chosen.title;
  const tEl = document.getElementById("archetype-title");
  const dEl = document.getElementById("archetype-desc");
  if (tEl) tEl.textContent = chosen.title;
  if (dEl) dEl.textContent = chosen.desc;
}

// ===== 作家・作品適合度 =====
function renderAuthorSync(vocab, scores) {
  const ranked = AUTHORS_DB.map(author => {
    const ratio = Math.min(
      100,
      Math.round((vocab / author.targetVocab) * 92 + scores[author.favCategory] * 0.08)
    );
    return { ...author, ratio };
  }).sort((a, b) => b.ratio - a.ratio);

  const top = ranked[0];
  state.topAuthor = top;

  const topHtml = `
    <div class="top-author-box">
      <span class="top-author-tag">PRIMARY LITERARY MATCH</span>
      <div class="top-author-header">
        <span class="top-author-name">${top.name}</span>
        <span class="top-author-pct">${top.ratio}%</span>
      </div>
      <div class="top-author-work">${top.work}</div>
      <div class="top-author-bar"><div class="top-author-bar-fill" style="width:${top.ratio}%"></div></div>
      <div class="top-author-note">${top.note}</div>
    </div>
  `;

  const topContainer = document.getElementById("author-top-match");
  const otherContainer = document.getElementById("author-other-list");
  const legacyContainer = document.getElementById("author-sync-list");

  if (topContainer) {
    topContainer.innerHTML = topHtml;
    if (otherContainer) {
      otherContainer.innerHTML = "";
      ranked.slice(1).forEach(author => {
        const div = document.createElement("div");
        div.className = "sync-item";
        div.innerHTML = `
          <div class="sync-top">
            <span>${author.name} <small style="font-weight:400;">(${author.work})</small></span>
            <span>${author.ratio}%</span>
          </div>
          <div class="sync-bar"><div class="sync-bar-fill" style="width:${author.ratio}%"></div></div>
        `;
        otherContainer.appendChild(div);
      });
    }
  } else if (legacyContainer) {
    legacyContainer.innerHTML = topHtml;
  }
}

// ===== 語彙拡張シミュレーション =====
function setupFogSimulator(vocab) {
  const passageObj = READING_PASSAGES.find(p => vocab >= p.minVocab && vocab <= p.maxVocab) || READING_PASSAGES[0];
  const slider = document.getElementById("vocab-boost-slider");
  const boostVal = document.getElementById("boost-val");
  const passageBox = document.getElementById("passage-box");
  if (!slider || !passageBox) return;

  slider.value = 0;
  if (boostVal) boostVal.textContent = "+0 語";

  function renderPassage(boost) {
    passageBox.innerHTML = passageObj.segments.map(seg => {
      if (!seg.isFog) return `<span>${seg.text}</span>`;
      const isCleared = boost >= seg.boostNeeded;
      return isCleared
        ? `<span class="fog-word cleared">${seg.text}<span class="fog-gloss">(${seg.meaning})</span></span>`
        : `<span class="fog-word" title="スライダーを +${seg.boostNeeded}語 以上にすると表示されます">${seg.text}</span>`;
    }).join("");
  }

  renderPassage(0);

  slider.oninput = (e) => {
    const val = Number(e.target.value);
    if (boostVal) boostVal.textContent = `+${val.toLocaleString()} 語`;
    renderPassage(val);
  };
}

// ===== 境界線ワード & Anki CSV出力 =====
function renderWeakWords() {
  const listEl = document.getElementById("weak-words-list");
  if (!listEl) return;
  listEl.innerHTML = "";

  const uniqueMap = new Map();
  state.weakWords
    .sort((a, b) => (a.priority || 9) - (b.priority || 9))
    .forEach(w => {
      if (!uniqueMap.has(w.word)) uniqueMap.set(w.word, w);
    });

  const items = Array.from(uniqueMap.values()).slice(0, 12);
  if (items.length === 0) {
    listEl.innerHTML = `<p style="color:#000000;font-size:0.88rem;">該当する境界線ワードは検出されませんでした。</p>`;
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
      <div class="weak-meaning">${item.meaning || "(未登録)"}</div>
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
    alert("エクスポートする単語がありません。");
    return;
  }

  const rows = [["Word", "Meaning", "Example", "Tag"]];
  items.forEach(i => {
    rows.push([
      `"${i.word}"`,
      `"${i.meaning || ""}"`,
      `"${i.example || ""}"`,
      `"LexicalXRay_${i.category}_${i.isIllusion ? "Verification" : "Target"}"`
    ]);
  });

  const csvContent = "\uFEFF" + rows.map(r => r.join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lexical_xray_words_${state.finalVocab}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ===== 純白の鑑定書スタイル画像 (PNG) 自動生成 =====
function downloadCertificatePng() {
  const width = 1200;
  const height = 675;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  ctx.fillStyle = "#000000";
  ctx.font = "bold 18px Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("LEXICAL X-RAY  |  CERTIFICATE OF LEXICAL RANGE", 68, 84);

  const today = new Date().toISOString().slice(0, 10);
  const certId = `LX-${String(state.finalVocab).padStart(5, "0")}-${String(state.reliability).padStart(3, "0")}`;
  ctx.font = "14px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`DATE: ${today}   ID: ${certId}`, width - 68, 84);

  ctx.beginPath();
  ctx.moveTo(68, 106);
  ctx.lineTo(width - 68, 106);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = "bold 14px Arial, sans-serif";
  ctx.fillText("ESTIMATED LEXICAL SIZE (WORD FAMILY)", 68, 156);

  ctx.font = "bold 84px Arial, sans-serif";
  const countText = state.finalVocab.toLocaleString();
  ctx.fillText(countText, 64, 246);

  const countWidth = ctx.measureText(countText).width;
  ctx.font = "bold 24px Arial, sans-serif";
  ctx.fillText("語族", 64 + countWidth + 12, 244);

  ctx.font = "17px Arial, sans-serif";
  ctx.fillText(
    `95% Confidence Interval: ${state.ciLow.toLocaleString()} - ${state.ciHigh.toLocaleString()} words`,
    68,
    290
  );
  ctx.fillText(
    `Lemma Equivalent: approx. ${state.lemmaVocab.toLocaleString()} words`,
    68,
    318
  );

  const cefrText = getCefrLabel(state.finalVocab);
  ctx.font = "bold 15px Arial, sans-serif";
  const badgeW = ctx.measureText(cefrText).width + 32;
  ctx.fillStyle = "#000000";
  ctx.fillRect(68, 344, badgeW, 34);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(cefrText, 84, 366);

  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.moveTo(68, 408);
  ctx.lineTo(660, 408);
  ctx.stroke();

  ctx.font = "bold 13px Arial, sans-serif";
  ctx.fillText("RELIABILITY", 68, 434);
  ctx.fillText("AVG RESPONSE", 220, 434);
  ctx.fillText("DISCRIMINATION (d')", 390, 434);

  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText(`${state.reliability}%`, 68, 464);
  ctx.fillText(`${state.avgRtSec}s`, 220, 464);
  ctx.fillText(`${state.dPrime}`, 390, 464);

  ctx.beginPath();
  ctx.moveTo(68, 484);
  ctx.lineTo(660, 484);
  ctx.stroke();

  ctx.font = "15px Arial, sans-serif";
  ctx.fillText(`Profile: ${state.archetypeTitle}`, 68, 520);
  if (state.topAuthor) {
    ctx.fillText(
      `Primary Match: ${state.topAuthor.name} (${state.topAuthor.ratio}%)`,
      68,
      548
    );
  }

  const cx = 925;
  const cy = 335;
  const maxR = 135;
  const radarLabels = [
    { key: "academic", text: "Academic" },
    { key: "business", text: "Business" },
    { key: "slang", text: "Slang" },
    { key: "archaic", text: "Archaic" },
    { key: "literary", text: "Literary" }
  ];

  [0.33, 0.66, 1].forEach(scale => {
    ctx.beginPath();
    radarLabels.forEach((_, i) => {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      const x = cx + Math.cos(angle) * maxR * scale;
      const y = cy + Math.sin(angle) * maxR * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = scale === 1 ? "#000000" : "#d4d4d4";
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  radarLabels.forEach((_, i) => {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
    ctx.strokeStyle = "#d4d4d4";
    ctx.stroke();
  });

  ctx.beginPath();
  radarLabels.forEach((item, i) => {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const r = (state.catScores[item.key] / 100) * maxR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
  ctx.fill();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#000000";
  ctx.font = "bold 14px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  radarLabels.forEach((item, i) => {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const lx = cx + Math.cos(angle) * (maxR + 30);
    const ly = cy + Math.sin(angle) * (maxR + 24);
    ctx.fillText(item.text, lx, ly);
  });

  ctx.beginPath();
  ctx.moveTo(68, 586);
  ctx.lineTo(width - 68, 586);
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = "12px Arial, sans-serif";
  ctx.fillText(
    "Psychometric Assessment via 2PL-IRT Bayesian Estimation & Signal Detection Theory",
    68,
    614
  );

  ctx.textAlign = "right";
  ctx.fillText("LEXICAL X-RAY  |  © 2026 kodyork", width - 68, 614);

  const link = document.createElement("a");
  link.download = `lexical_xray_certificate_${state.finalVocab}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

// ===== イベントリスナー =====
document.getElementById("btn-start")?.addEventListener("click", startTest);
document.getElementById("btn-retry")?.addEventListener("click", startTest);
document.getElementById("btn-unknown")?.addEventListener("click", () => handleAnswer(false));
document.getElementById("btn-know")?.addEventListener("click", () => handleAnswer(true));
document.getElementById("btn-verify-unsure")?.addEventListener("click", () => handleVerifyAnswer(false, true));
document.getElementById("btn-export-csv")?.addEventListener("click", exportAnkiCsv);
document.getElementById("btn-download-cert")?.addEventListener("click", downloadCertificatePng);

document.getElementById("link-methodology")?.addEventListener("click", () => {
  const details = document.getElementById("methodology-details");
  if (details) details.open = true;
});

document.getElementById("btn-share")?.addEventListener("click", () => {
  const archetype = document.getElementById("archetype-title")?.textContent || "";
  const text = `【LEXICAL X-RAY 英語語彙サイズ診断】\n推定語彙数: ${state.finalVocab.toLocaleString()}語族 (95%信頼区間: ${state.ciLow.toLocaleString()}〜${state.ciHigh.toLocaleString()}語)\n判定: ${getCefrLabel(state.finalVocab)}\n傾向: ${archetype}\n#LexicalXRay #英語学習`;
  navigator.clipboard.writeText(text).then(() => {
    alert("診断結果をクリップボードにコピーしました。");
  });
});

document.addEventListener("keydown", (e) => {
  if (screens.intro?.classList.contains("active") && e.code === "Space") {
    e.preventDefault();
    startTest();
  } else if (screens.test?.classList.contains("active")) {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
      handleAnswer(false);
    } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
      handleAnswer(true);
    }
  }
});
