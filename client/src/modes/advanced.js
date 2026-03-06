// Practice, Vocab+, IELTS, Chat, Search, Streak, Bookmark, WOD
import * as APP from "../app.js";
import * as api from "../api.js";
import {
  $,
  el,
  shuffle,
  toast,
  sndOk,
  sndNo,
  speak,
  speakLong,
  stopAudio,
} from "../utils.js";

// ===== PRACTICE 4 SKILLS =====
export const PR = {
  skill: "listening",
  init() {
    const topicName = APP.curTopic || "Tất cả chủ đề";
    const words = APP.curTopic
      ? APP.allW.filter((w) => w.topic === APP.curTopic)
      : APP.allW;
    if ($("prTopicInfo"))
      $("prTopicInfo").innerHTML =
        `Chủ đề: <strong>${topicName}</strong> · ${words.length} từ vựng`;
  },
  setSkill(sk) {
    PR.skill = sk;
    document
      .querySelectorAll(".pr-skill-btn")
      .forEach((b) => b.classList.toggle("on", b.dataset.sk === sk));
  },
  async generate() {
    const words = APP.curTopic
      ? APP.allW.filter((w) => w.topic === APP.curTopic)
      : APP.deck.slice(0, 20);
    if (words.length < 3) {
      $("prContent").innerHTML =
        '<div class="pr-empty">// Cần ít nhất 3 từ!</div>';
      return;
    }
    const btn = $("prGenBtn");
    btn.disabled = true;
    btn.textContent = "⏳ Đang tạo...";
    $("prContent").innerHTML =
      '<div class="pr-loading"><div class="pr-spinner"></div><div class="pr-loading-text">AI đang tạo bài tập...</div></div>';
    const vocabList = words
      .slice(0, 15)
      .map((w) => `${w.word} (${w.meaning})`)
      .join(", ");
    const prompts = {
      listening: `Create a listening exercise...`,
      speaking: `Create speaking questions...`,
      reading: `Create a reading passage...`,
      writing: `Create a writing task...`,
    };
    const sys = `You are an IELTS teacher. Create a ${PR.skill} exercise using these vocabulary: ${vocabList}. Return ONLY valid JSON.`;
    const fullPrompt =
      PR.skill === "listening"
        ? `Create listening exercise with passage and MCQ questions. JSON: {"title":"...","passage":"200+ word passage","questions":[{"q":"...","options":["A) ...","B) ...","C) ...","D) ..."],"answer":"A","explanation":"..."}]}`
        : PR.skill === "speaking"
          ? `Create speaking questions. JSON: {"questions":[{"question":"...","sample_answer":"..."}]}`
          : PR.skill === "reading"
            ? `Create reading exercise. JSON: {"title":"...","passage":"300+ word passage","questions":[{"q":"...","options":["A) ...","B) ...","C) ...","D) ..."],"answer":"B","explanation":"..."}]}`
            : `Create writing task. JSON: {"task_type":"Essay","prompt":"...","tips":"...","vocab_suggestions":["word1","word2"],"model_essay":"250+ words"}`;
    try {
      const d = await api.aiMessage(
        [{ role: "user", content: fullPrompt }],
        sys,
      );
      const raw = d.content
        .map((c) => c.text || "")
        .join("")
        .replace(/```json|```/g, "")
        .trim();
      const data = JSON.parse(raw);
      $("prContent").innerHTML = PR.renderContent(data);
      sndOk();
    } catch (e) {
      $("prContent").innerHTML =
        '<div class="pr-empty">// Error: ' + e.message + "</div>";
      sndNo();
    } finally {
      btn.disabled = false;
      btn.textContent = "⚡ Generate Bài Tập";
    }
  },
  renderContent(d) {
    if (PR.skill === "listening" || PR.skill === "reading")
      return PR.renderQA(d);
    if (PR.skill === "speaking") return PR.renderSpeaking(d);
    return PR.renderWriting(d);
  },
  renderQA(d) {
    let h = `<div class="pr-section"><div class="pr-section-title">${PR.skill === "listening" ? "🎧" : "📖"} ${d.title || "Exercise"}</div>`;
    if (PR.skill === "listening")
      h += `<button class="pr-listen-btn" onclick="window.PR.speakPassage()">🔊 Nghe</button>`;
    h += `<div class="pr-passage">${d.passage}</div></div>`;
    h += `<div class="pr-section"><div class="pr-section-title">❓ Questions</div>`;
    (d.questions || []).forEach((q, i) => {
      h += `<div class="pr-q-item" data-idx="${i}" data-ans="${q.answer}"><div class="pr-q-text">${i + 1}. ${q.q}</div><div class="pr-q-opts">`;
      (q.options || []).forEach((opt) => {
        const letter = opt.charAt(0);
        h += `<div class="pr-q-opt" data-letter="${letter}" onclick="window.PR.answer(this,'${letter}','${q.answer}')">${opt}</div>`;
      });
      h += `</div><div class="pr-q-answer" id="prAns${i}">💡 ${q.explanation || ""}</div></div>`;
    });
    h += `</div><div class="pr-score" id="prScore"></div>`;
    PR._passage = d.passage;
    return h;
  },
  renderSpeaking(d) {
    let h =
      '<div class="pr-section"><div class="pr-section-title">🎤 Speaking Questions</div>';
    (d.questions || []).forEach((q, i) => {
      h += `<div class="pr-speak-item"><div class="pr-speak-q">${i + 1}. ${q.question}</div>`;
      h += `<div class="pr-speak-hint" id="prHint${i}" style="display:none">${q.sample_answer || ""}</div>`;
      h += `<button class="pr-speak-toggle" onclick="window.PR.toggleHint(${i})">👀 Xem gợi ý</button></div>`;
    });
    return h + "</div>";
  },
  renderWriting(d) {
    let h = `<div class="pr-section"><div class="pr-section-title">✍️ ${d.task_type || "Writing"}</div>`;
    h += `<div class="pr-write-prompt"><h3>${d.task_type || "Writing Task"}</h3><p>${d.prompt}</p></div>`;
    if (d.tips) h += `<div class="pr-passage">${d.tips}</div>`;
    if (d.vocab_suggestions?.length) {
      h += `<div class="pr-write-vocab">${d.vocab_suggestions.map((v) => `<span>${v}</span>`).join("")}</div>`;
    }
    h += `<button class="pr-model-toggle" onclick="window.PR.toggleEssay()">📝 Xem bài mẫu</button>`;
    h += `<div class="pr-model-essay" id="prEssay">${d.model_essay || ""}</div></div>`;
    return h;
  },
  answer(el, chosen, correct) {
    const item = el.closest(".pr-q-item");
    if (item.classList.contains("answered")) return;
    item.classList.add("answered");
    item.querySelectorAll(".pr-q-opt").forEach((o) => {
      o.classList.add("dis");
      if (o.dataset.letter === correct) o.classList.add("correct");
      if (o === el && chosen !== correct) o.classList.add("wrong");
    });
    const idx = item.dataset.idx;
    const ans = $("prAns" + idx);
    if (ans) ans.classList.add("vis");
    chosen === correct ? sndOk() : sndNo();
    const items = document.querySelectorAll(".pr-q-item.answered");
    let score = 0;
    items.forEach((it) => {
      if (!it.querySelector(".pr-q-opt.wrong")) score++;
    });
    const scoreEl = $("prScore");
    if (scoreEl) scoreEl.textContent = `Score: ${score}/${items.length}`;
  },
  speakPassage() {
    if (PR._passage)
      speakLong(PR._passage.substring(0, 800), "en-GB-SoniaNeural", "-15%");
  },
  toggleHint(i) {
    const h = $("prHint" + i);
    if (h) h.style.display = h.style.display === "none" ? "block" : "none";
  },
  toggleEssay() {
    const e = $("prEssay");
    if (e) e.classList.toggle("vis");
  },
};

// ===== VOCAB+ =====
let vpCache = {};
export const VP = {
  init() {
    const topicName = APP.curTopic || "Tất cả chủ đề";
    const words = APP.curTopic
      ? APP.allW.filter((w) => w.topic === APP.curTopic)
      : APP.allW;
    if ($("vpTopicInfo"))
      $("vpTopicInfo").innerHTML =
        `Chủ đề: <strong>${topicName}</strong> · ${words.length} từ vựng`;
    const cacheKey = APP.curTopic || "__all__";
    if (vpCache[cacheKey] && $("vpContent"))
      $("vpContent").innerHTML = vpCache[cacheKey];
  },
  async generate() {
    const words = APP.curTopic
      ? APP.allW.filter((w) => w.topic === APP.curTopic)
      : APP.deck.slice(0, 20);
    if (words.length < 2) {
      $("vpContent").innerHTML =
        '<div class="vp-empty">// Cần ít nhất 2 từ!</div>';
      return;
    }
    const btn = $("vpGenBtn");
    btn.disabled = true;
    btn.textContent = "⏳ Đang tạo...";
    $("vpContent").innerHTML =
      '<div class="vp-loading"><div class="pr-spinner"></div><div class="pr-loading-text">AI đang phân tích...</div></div>';
    const vocabList = words
      .slice(0, 20)
      .map((w) => `${w.word} /${w.phonetic || ""}/ (${w.meaning})`)
      .join("\n");
    try {
      const d = await api.aiMessage(
        [
          {
            role: "user",
            content: `For each word, provide synonyms, antonyms, collocations.\n\nVocabulary:\n${vocabList}\n\nReturn JSON: [{"word":"...","synonyms":[{"en":"...","vi":"..."}],"antonyms":[{"en":"...","vi":"..."}],"collocations":[{"phrase":"...","vi":"..."}]}]`,
          },
        ],
        "You are a vocabulary enrichment expert. Return ONLY valid JSON.",
      );
      const raw = d.content
        .map((c) => c.text || "")
        .join("")
        .replace(/```json|```/g, "")
        .trim();
      const data = JSON.parse(raw);
      const html = VP.render(data, words);
      vpCache[APP.curTopic || "__all__"] = html;
      $("vpContent").innerHTML = html;
      sndOk();
    } catch (e) {
      $("vpContent").innerHTML =
        '<div class="vp-empty">// Error: ' + e.message + "</div>";
      sndNo();
    } finally {
      btn.disabled = false;
      btn.textContent = "⚡ Generate Vocab+";
    }
  },
  render(data, words) {
    return data
      .map((item) => {
        const orig = words.find(
          (w) => w.word.toLowerCase() === item.word.toLowerCase(),
        );
        let h = `<div class="vp-card"><div class="vp-card-head"><span class="vp-card-word">${item.word}</span>`;
        if (orig?.phonetic)
          h += `<span class="vp-card-ph">${orig.phonetic}</span>`;
        if (orig) h += `<span class="vp-card-mean">${orig.meaning}</span>`;
        h += "</div>";
        if (item.synonyms?.length) {
          h += `<div class="vp-row"><span class="vp-label syn">🟢 Đồng nghĩa</span><div class="vp-tags">${item.synonyms.map((s) => `<span class="vp-tag syn">${s.en}<span class="vp-tag-vi"> (${s.vi})</span></span>`).join("")}</div></div>`;
        }
        if (item.antonyms?.length) {
          h += `<div class="vp-row"><span class="vp-label ant">🔴 Trái nghĩa</span><div class="vp-tags">${item.antonyms.map((a) => `<span class="vp-tag ant">${a.en}<span class="vp-tag-vi"> (${a.vi})</span></span>`).join("")}</div></div>`;
        }
        if (item.collocations?.length) {
          h += `<div class="vp-row"><span class="vp-label col">🔗 Cụm từ</span><div class="vp-tags">${item.collocations.map((c) => `<span class="vp-tag col">${c.phrase}<span class="vp-tag-vi"> (${c.vi})</span></span>`).join("")}</div></div>`;
        }
        return h + "</div>";
      })
      .join("");
  },
};

// ===== IELTS PRACTICE =====
let ilTimer = null,
  ilSec = 0;
export const IL = {
  _listenData: null,
  init() {
    $("ilCards") && ($("ilCards").style.display = "");
    $("ilTest") && ($("ilTest").style.display = "none");
    IL.stopTimer();
  },
  backToMenu() {
    IL.init();
  },
  startTimer(min) {
    ilSec = min * 60;
    IL.updateTimer();
    ilTimer = setInterval(() => {
      ilSec--;
      IL.updateTimer();
      if (ilSec <= 0) {
        clearInterval(ilTimer);
        ilTimer = null;
        toast("⏰ Hết giờ!", "err");
      }
    }, 1000);
  },
  stopTimer() {
    if (ilTimer) {
      clearInterval(ilTimer);
      ilTimer = null;
    }
  },
  updateTimer() {
    const m = Math.floor(ilSec / 60),
      s = ilSec % 60;
    if ($("ilTimer"))
      $("ilTimer").textContent =
        String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  },
  async start(skill) {
    $("ilCards").style.display = "none";
    $("ilTest").style.display = "";
    const titles = {
      listening: "🎧 IELTS Listening",
      speaking: "🎙️ IELTS Speaking",
      reading: "📚 IELTS Reading",
      writing: "✍️ IELTS Writing",
    };
    $("ilTestTitle").textContent = titles[skill] || skill;
    $("ilTestContent").innerHTML =
      '<div class="vp-loading"><div class="pr-spinner"></div><div class="pr-loading-text">AI đang tạo đề thi...</div></div>';
    const timers = { listening: 30, speaking: 14, reading: 20, writing: 60 };
    const prompts = IL.getPrompt(skill);
    try {
      const d = await api.aiMessage(
        [{ role: "user", content: prompts }],
        "You are an IELTS test creator. Return ONLY valid JSON, no markdown backticks.",
      );
      const raw = d.content
        .map((c) => c.text || "")
        .join("")
        .replace(/```json|```/g, "")
        .trim();
      const data = JSON.parse(raw);
      IL.render(skill, data);
      IL.startTimer(timers[skill] || 30);
      toast("Đề thi đã sẵn sàng!", "ok");
      sndOk();
    } catch (e) {
      $("ilTestContent").innerHTML =
        '<div class="vp-empty">// Error: ' + e.message + "</div>";
      sndNo();
    }
  },
  getPrompt(skill) {
    if (skill === "listening")
      return 'Create an IELTS Listening mini-test. Return JSON: {"sections":[{"part":1,"title":"Part 1","context":"...","passage":"200+ words","questions":[{"q":"...","options":["A) ...","B) ...","C) ...","D) ..."],"answer":"A","explanation":"..."}]}]}. 2 parts, 5 questions each.';
    if (skill === "speaking")
      return 'Create IELTS Speaking test. JSON: {"part1":{"topic":"...","questions":["Q1","Q2","Q3"]},"part2":{"topic":"...","prompt":"Describe...","points":["point1","point2"]},"part3":{"topic":"...","questions":["Q1","Q2"]}}';
    if (skill === "reading")
      return 'Create IELTS Reading mini-test. JSON: {"passage_title":"...","passage":"300+ words","questions":[{"q":"...","type":"mcq","options":["A) ...","B) ...","C) ...","D) ..."],"answer":"B","explanation":"..."}]}. 8 questions.';
    return 'Create IELTS Writing tasks. JSON: {"task1":{"type":"...","prompt":"...","tips":["..."],"model":"150+ words"},"task2":{"prompt":"...","tips":["..."],"model":"250+ words"}}';
  },
  render(skill, data) {
    if (skill === "listening") IL.renderListening(data);
    else if (skill === "speaking") IL.renderSpeaking(data);
    else if (skill === "reading") IL.renderReading(data);
    else IL.renderWriting(data);
  },
  renderListening(data) {
    let h = "";
    (data.sections || []).forEach((sec, si) => {
      h += `<div class="il-section"><div class="il-section-title">${sec.title || "Part " + (si + 1)}</div>`;
      h += `<button class="il-play-btn" onclick="window.IL.playAudio(${si})">🔊 Nghe đoạn ${si + 1}</button>`;
      h += `<div class="il-passage" id="ilPassage${si}" style="display:none">${sec.passage}</div>`;
      (sec.questions || []).forEach((q, qi) => {
        h += `<div class="il-q"><div class="il-q-text">${si * 5 + qi + 1}. ${q.q}</div><div class="il-q-opts">`;
        (q.options || []).forEach((o, oi) => {
          h += `<div class="il-q-opt" onclick="window.IL.answerQ(this,'${q.answer?.charAt(0)}')">${o}</div>`;
        });
        h += "</div></div>";
      });
      h += "</div>";
    });
    $("ilTestContent").innerHTML = h;
    IL._listenData = data;
  },
  playAudio(si) {
    const sec = IL._listenData?.sections?.[si];
    if (!sec) return;
    $("ilPassage" + si).style.display = "block";
    speakLong(sec.passage.substring(0, 800), "en-GB-SoniaNeural", "-15%");
    toast("🔊 Đang phát audio...", "ok");
  },
  renderSpeaking(data) {
    let h =
      '<div class="il-section"><div class="il-section-title">Part 1: Introduction</div>';
    (data.part1?.questions || []).forEach((q, i) => {
      h += `<div class="il-q"><div class="il-q-text">${i + 1}. ${q}</div></div>`;
    });
    h +=
      '</div><div class="il-section"><div class="il-section-title">Part 2: Cue Card</div>';
    h += `<div class="il-cue-card"><div class="il-cue-title">📋 CUE CARD</div><div style="font-weight:600">${data.part2?.prompt || ""}</div><div class="il-cue-points">${(data.part2?.points || []).join("<br>")}</div></div></div>`;
    h +=
      '<div class="il-section"><div class="il-section-title">Part 3: Discussion</div>';
    (data.part3?.questions || []).forEach((q, i) => {
      h += `<div class="il-q"><div class="il-q-text">${i + 1}. ${q}</div></div>`;
    });
    h += "</div>";
    $("ilTestContent").innerHTML = h;
  },
  renderReading(data) {
    let h = `<div class="il-section"><div class="il-section-title">${data.passage_title || "Reading"}</div><div class="il-passage">${data.passage || ""}</div>`;
    (data.questions || []).forEach((q, qi) => {
      h += `<div class="il-q"><div class="il-q-text">${qi + 1}. ${q.q}</div><div class="il-q-opts">`;
      (q.options || []).forEach((o) => {
        h += `<div class="il-q-opt" onclick="window.IL.answerQ(this,'${q.answer?.charAt(0)}')">${o}</div>`;
      });
      h += "</div></div>";
    });
    h += "</div>";
    $("ilTestContent").innerHTML = h;
  },
  renderWriting(data) {
    let h = `<div class="il-section"><div class="il-section-title">Task 1: ${data.task1?.type || "Report"}</div><div class="il-passage">${data.task1?.prompt || ""}</div>`;
    h += `<textarea class="il-essay-area" placeholder="Viết Task 1..."></textarea>`;
    h += `<button class="il-show-model" onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'block':'none'">📝 Xem bài mẫu</button>`;
    h += `<div class="il-model" style="display:none">${data.task1?.model || ""}</div></div>`;
    h += `<div class="il-section"><div class="il-section-title">Task 2: Essay</div><div class="il-passage">${data.task2?.prompt || ""}</div>`;
    h += `<textarea class="il-essay-area" placeholder="Viết Task 2..."></textarea>`;
    h += `<button class="il-show-model" onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'block':'none'">📝 Xem bài mẫu</button>`;
    h += `<div class="il-model" style="display:none">${data.task2?.model || ""}</div></div>`;
    $("ilTestContent").innerHTML = h;
  },
  answerQ(el, correct) {
    const q = el.closest(".il-q");
    if (!q || q.classList.contains("answered")) return;
    q.classList.add("answered");
    q.querySelectorAll(".il-q-opt").forEach((o) => {
      o.style.pointerEvents = "none";
      if (o.textContent.charAt(0) === correct) o.classList.add("correct");
    });
    if (el.textContent.charAt(0) === correct) sndOk();
    else {
      el.classList.add("wrong");
      sndNo();
    }
  },
};

// ===== CHAT =====
export const CHAT = {
  history: [],
  toggle() {
    $("prChatPanel")?.classList.toggle("open");
  },
  addMsg(text, role) {
    const d = document.createElement("div");
    d.className = "pr-chat-msg " + role;
    d.textContent = text;
    $("chatMsgs")?.appendChild(d);
    const msgs = $("chatMsgs");
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
    return d;
  },
  async send() {
    const input = $("chatInput");
    const msg = input?.value?.trim();
    if (!msg) return;
    input.value = "";
    CHAT.addMsg(msg, "user");
    CHAT.history.push({ role: "user", content: msg });
    const loadEl = CHAT.addMsg("Đang suy nghĩ...", "ai loading");
    try {
      const ctx = $("prContent")?.innerText?.substring(0, 1500) || "";
      const d = await api.aiMessage(
        CHAT.history.slice(-10),
        `You are an IELTS AI Tutor chatbot. Help with exercises, grammar, vocabulary. Answer in Vietnamese mixed with English. Current content: ${ctx}`,
        1000,
      );
      const reply = d.content.map((c) => c.text || "").join("");
      loadEl.remove();
      CHAT.addMsg(reply, "ai");
      CHAT.history.push({ role: "assistant", content: reply });
    } catch (e) {
      loadEl.textContent = "Lỗi: " + e.message;
      loadEl.classList.remove("loading");
    }
  },
};

// ===== SEARCH =====
export const SEARCH = {
  timer: null,
  filter(val) {
    clearTimeout(SEARCH.timer);
    const cl = $("searchClear");
    if (cl) cl.style.display = val ? "block" : "none";
    if (!val) {
      const r = $("searchResults");
      if (r) r.style.display = "none";
      return;
    }
    SEARCH.timer = setTimeout(() => SEARCH.doSearch(val), 150);
  },
  doSearch(q) {
    q = q.toLowerCase();
    const results = APP.allW
      .filter(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q),
      )
      .slice(0, 20);
    const box = $("searchResults");
    if (!box) return;
    if (!results.length) {
      box.innerHTML = '<div class="search-count">Không tìm thấy</div>';
      box.style.display = "block";
      return;
    }
    box.innerHTML =
      `<div class="search-count">${results.length} kết quả</div>` +
      results
        .map(
          (w) =>
            `<div class="search-item" onclick="window.SEARCH.go('${w.word.replace(/'/g, "\\'")}','${(w.topic || "").replace(/'/g, "\\'")}')"><span><span class="search-item-word">${w.word}</span><span class="search-item-topic">${w.topic || ""}</span></span><span class="search-item-mean">${w.meaning}</span></div>`,
        )
        .join("");
    box.style.display = "block";
  },
  go(word, topic) {
    SEARCH.clear();
    if (topic) APP.selTopic(topic);
    const wi = APP.deck.findIndex((w) => w.word === word);
    if (wi >= 0) {
      APP.idx = wi;
      window.FC?.show();
      APP.mode = "flashcard";
      APP.setupModes();
    }
    toast("📍 " + word);
  },
  clear() {
    if ($("searchInput")) $("searchInput").value = "";
    const r = $("searchResults");
    if (r) r.style.display = "none";
    const c = $("searchClear");
    if (c) c.style.display = "none";
  },
};

// ===== STREAK =====
export const STREAK = {
  render(streakData) {
    if (!streakData) return;
    if ($("streakFire"))
      $("streakFire").textContent = "🔥 " + (streakData.streak || 0) + " ngày";
    if ($("streakXP"))
      $("streakXP").textContent = "⭐ " + (streakData.xp || 0) + " XP";
  },
};

// ===== BOOKMARK =====
export const BOOKMARK = {
  toggle() {
    if (!APP.deck.length) return;
    const k = APP.wKey(APP.deck[APP.idx]);
    if (APP.bookmarkSet.has(k)) {
      APP.bookmarkSet.delete(k);
      toast("☆ Đã bỏ đánh dấu");
    } else {
      APP.bookmarkSet.add(k);
      toast("★ Đã đánh dấu!", "ok");
    }
    BOOKMARK.updateStar();
    APP.saveState();
  },
  updateStar() {
    const star = $("fcStar");
    if (!star || !APP.deck.length) return;
    const k = APP.wKey(APP.deck[APP.idx]);
    star.textContent = APP.bookmarkSet.has(k) ? "★" : "☆";
    star.classList.toggle("on", APP.bookmarkSet.has(k));
  },
};

// ===== WORD OF THE DAY =====
export const WOD = {
  show() {
    if (!APP.allW.length) return;
    const seed = new Date()
      .toISOString()
      .slice(0, 10)
      .split("-")
      .reduce((a, b) => a + parseInt(b), 0);
    const w = APP.allW[seed % APP.allW.length];
    if ($("wodWord")) $("wodWord").textContent = w.word;
    if ($("wodPh")) $("wodPh").textContent = w.phonetic || "";
    if ($("wodMean")) $("wodMean").textContent = w.meaning;
    if ($("wodTopic")) $("wodTopic").textContent = w.topic || "";
    $("wodOverlay")?.classList.add("open");
    speak(w.word);
  },
  close() {
    $("wodOverlay")?.classList.remove("open");
  },
};

// ===== UTIL (Export/Import/Theme) =====
export const UTIL = {
  async exportData() {
    const data = {
      known: [...APP.known],
      wrong: [...APP.wrong],
      bookmarks: [...APP.bookmarkSet],
      srsData: APP.srsData,
      exportDate: new Date().toISOString(),
      decks: Object.fromEntries(
        Object.entries(APP.allDecks).filter(([k]) => k !== "builtin"),
      ),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download =
      "flashcard_backup_" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    toast("📥 Đã xuất dữ liệu!", "ok");
  },
  importData(input) {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.known) data.known.forEach((k) => APP.known.add(k));
        if (data.wrong) data.wrong.forEach((w) => APP.wrong.add(w));
        if (data.bookmarks)
          data.bookmarks.forEach((b) => APP.bookmarkSet.add(b));
        if (data.srsData) Object.assign(APP.srsData, data.srsData);
        if (data.decks) {
          for (const [k, v] of Object.entries(data.decks)) {
            APP.allDecks[k] = v;
            api.createDeck(k, v).catch(() => {});
          }
        }
        APP.saveState();
        APP.buildFromDecks();
        APP.renderDeckChips();
        APP.buildTopics();
        APP.selTopic(null);
        toast("📤 Đã nhập dữ liệu!", "ok");
        sndOk();
      } catch (err) {
        toast("Lỗi: " + err.message, "err");
        sndNo();
      }
    };
    reader.readAsText(file);
    input.value = "";
  },
  async toggleTheme() {
    document.body.classList.toggle("light");
    const isLight = document.body.classList.contains("light");
    toast(isLight ? "☀️ Light mode" : "🌙 Dark mode");
    api.updateTheme(isLight ? "light" : "dark").catch(() => {});
  },
};

// Wire to window for onclick handlers in HTML
export function initFeatures() {
  window.PR = PR;
  window.VP = VP;
  window.IL = IL;
  window.CHAT = CHAT;
  window.SEARCH = SEARCH;
  window.STREAK = STREAK;
  window.BOOKMARK = BOOKMARK;
  window.WOD = WOD;
  window.UTIL = UTIL;
}
