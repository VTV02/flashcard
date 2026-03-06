// All learning mode modules — Flashcard, Quiz, Fill, Match, Spell, List
import * as APP from "../app.js";
import {
  $,
  shuffle,
  pick,
  rIdx,
  toast,
  sndOk,
  sndNo,
  speak,
  beep,
  srsUpdate,
} from "../utils.js";

// ===== FLASHCARD =====
export const FC = {
  show() {
    if (!APP.deck.length) {
      APP.showEmpty("fc", true);
      return;
    }
    APP.showEmpty("fc", false);
    const w = APP.deck[APP.idx];
    if (!w) return;
    const inner = $("fcInner");
    if (inner) inner.classList.remove("flip");
    if ($("fcWord")) $("fcWord").textContent = w.word;
    if ($("fcPh")) $("fcPh").textContent = w.phonetic || "";
    if ($("fcMean")) $("fcMean").textContent = w.meaning;
    if ($("fcTag")) $("fcTag").textContent = w.topic || "";
    if ($("fcTag2")) $("fcTag2").textContent = w.topic || "";
    const num = `${APP.idx + 1}/${APP.deck.length}`;
    if ($("fcNum")) $("fcNum").textContent = num;
    if ($("fcNum2")) $("fcNum2").textContent = num;
    // Image
    const imgWrap = $("fcImgWrap"),
      img = $("fcImg"),
      imgLoading = $("fcImgLoading");
    if (imgWrap) {
      imgWrap.style.display = "block";
      if (img) img.style.display = "none";
      if (imgLoading) imgLoading.style.display = "block";
    }
    fetch(`/api/image?q=${encodeURIComponent(w.word)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.url && img) {
          img.src = d.url;
          img.style.display = "block";
        }
        if (imgLoading) imgLoading.style.display = "none";
      })
      .catch(() => {
        if (imgLoading) imgLoading.style.display = "none";
      });
    // Bookmark
    window.BOOKMARK?.updateStar();
  },
  flip() {
    $("fcInner")?.classList.toggle("flip");
  },
  hit() {
    if (!APP.deck.length) return;
    const k = APP.wKey(APP.deck[APP.idx]);
    APP.known.add(k);
    APP.wrong.delete(k);
    srsUpdate(APP.srsData, k, 3);
    sndOk();
    APP.idx = (APP.idx + 1) % APP.deck.length;
    FC.show();
    APP.upStats();
    import("../api.js").then((api) => api.addXP(10).catch(() => {}));
    window.STREAK?.render();
  },
  miss() {
    if (!APP.deck.length) return;
    const k = APP.wKey(APP.deck[APP.idx]);
    APP.wrong.add(k);
    APP.known.delete(k);
    srsUpdate(APP.srsData, k, 0);
    sndNo();
    APP.idx = (APP.idx + 1) % APP.deck.length;
    FC.show();
    APP.upStats();
  },
  shuffle() {
    shuffle(APP.deck);
    APP.idx = 0;
    FC.show();
    toast("⚡ Shuffled!");
  },
};

// ===== QUIZ =====
export const QZ = {
  score: { ok: 0, total: 0 },
  next() {
    if (APP.deck.length < 4) {
      APP.showEmpty("qz", true);
      return;
    }
    APP.showEmpty("qz", false);
    const w = APP.deck[rIdx(APP.deck.length)];
    const isEn2Vi = APP.qzDir === "en2vi";
    if ($("qzW")) $("qzW").textContent = isEn2Vi ? w.word : w.meaning;
    if ($("qzP")) $("qzP").textContent = isEn2Vi ? w.phonetic || "" : "";
    const others = APP.deck.filter((x) => x.word !== w.word);
    const opts = shuffle([w, ...pick(others, 3)]);
    const container = $("qzOpts");
    if (!container) return;
    container.innerHTML = "";
    opts.forEach((o) => {
      const div = document.createElement("div");
      div.className = "qz-o";
      div.textContent = isEn2Vi ? o.meaning : o.word;
      div.onclick = () => {
        if (div.classList.contains("dis")) return;
        container.querySelectorAll(".qz-o").forEach((x) => {
          x.classList.add("dis");
          const correct = isEn2Vi
            ? x.textContent === w.meaning
            : x.textContent === w.word;
          if (correct) x.classList.add("ok");
        });
        const isCorrect = isEn2Vi
          ? div.textContent === w.meaning
          : div.textContent === w.word;
        if (isCorrect) {
          sndOk();
          QZ.score.ok++;
        } else {
          div.classList.add("no");
          sndNo();
        }
        QZ.score.total++;
        if ($("qzScore"))
          $("qzScore").textContent = `Score: ${QZ.score.ok}/${QZ.score.total}`;
        const k = APP.wKey(w);
        if (isCorrect) {
          APP.known.add(k);
          APP.wrong.delete(k);
        } else {
          APP.wrong.add(k);
          APP.known.delete(k);
        }
        srsUpdate(APP.srsData, k, isCorrect ? 2 : 0);
        APP.upStats();
      };
      container.appendChild(div);
    });
  },
};

// ===== FILL =====
export const FL = {
  cur: null,
  score: { ok: 0, total: 0 },
  next() {
    if (!APP.deck.length) {
      APP.showEmpty("fl", true);
      return;
    }
    APP.showEmpty("fl", false);
    FL.cur = APP.deck[rIdx(APP.deck.length)];
    if ($("flMean")) $("flMean").textContent = FL.cur.meaning;
    if ($("flPh")) $("flPh").textContent = FL.cur.phonetic || "";
    if ($("flHint"))
      $("flHint").textContent =
        FL.cur.word.charAt(0) + "_".repeat(FL.cur.word.length - 1);
    const blanks = $("flBlanks");
    if (blanks) {
      blanks.innerHTML = "";
      FL.cur.word.split("").forEach(() => {
        const d = document.createElement("div");
        d.className = "fl-char";
        blanks.appendChild(d);
      });
    }
    const inp = $("flInput");
    if (inp) {
      inp.value = "";
      inp.disabled = false;
      inp.focus();
    }
    if ($("flResult")) $("flResult").textContent = "";
  },
  check(val) {
    if (!FL.cur) return;
    const correct = val.trim().toLowerCase() === FL.cur.word.toLowerCase();
    const blanks = $("flBlanks")?.children;
    const k = APP.wKey(FL.cur);
    FL.score.total++;
    if (correct) {
      FL.score.ok++;
      sndOk();
      if (blanks)
        FL.cur.word.split("").forEach((c, i) => {
          if (blanks[i]) {
            blanks[i].textContent = c;
            blanks[i].className = "fl-char filled ok";
          }
        });
      if ($("flResult")) {
        $("flResult").textContent = "✓ Correct!";
        $("flResult").className = "fl-result ok";
      }
      APP.known.add(k);
      APP.wrong.delete(k);
      srsUpdate(APP.srsData, k, 2);
    } else {
      sndNo();
      if (blanks)
        FL.cur.word.split("").forEach((c, i) => {
          if (blanks[i]) {
            blanks[i].textContent = c;
            blanks[i].className = "fl-char filled no";
          }
        });
      if ($("flResult")) {
        $("flResult").textContent = "✗ " + FL.cur.word;
        $("flResult").className = "fl-result no";
      }
      APP.wrong.add(k);
      APP.known.delete(k);
      srsUpdate(APP.srsData, k, 0);
    }
    if ($("flInput")) $("flInput").disabled = true;
    if ($("flScore"))
      $("flScore").textContent = `Score: ${FL.score.ok}/${FL.score.total}`;
    APP.upStats();
  },
  showHint() {
    if (FL.cur && $("flHint"))
      $("flHint").textContent =
        FL.cur.word.substring(0, Math.ceil(FL.cur.word.length / 2)) +
        "_".repeat(FL.cur.word.length - Math.ceil(FL.cur.word.length / 2));
  },
  reveal() {
    if (FL.cur) {
      const blanks = $("flBlanks")?.children;
      if (blanks)
        FL.cur.word.split("").forEach((c, i) => {
          if (blanks[i]) {
            blanks[i].textContent = c;
            blanks[i].className = "fl-char filled";
          }
        });
      if ($("flInput")) $("flInput").disabled = true;
    }
  },
};

// ===== MATCH =====
export const MT = {
  sel: null,
  matched: 0,
  total: 0,
  startTime: 0,
  newRound() {
    if (APP.deck.length < 3) {
      APP.showEmpty("mt", true);
      return;
    }
    APP.showEmpty("mt", false);
    const words = pick(APP.deck, Math.min(6, APP.deck.length));
    MT.total = words.length;
    MT.matched = 0;
    MT.sel = null;
    MT.startTime = Date.now();
    if (window.mtInt) clearInterval(window.mtInt);
    window.mtInt = setInterval(() => {
      const s = Math.floor((Date.now() - MT.startTime) / 1000);
      if ($("mtTimer"))
        $("mtTimer").textContent =
          String(Math.floor(s / 60)).padStart(2, "0") +
          ":" +
          String(s % 60).padStart(2, "0");
    }, 1000);
    const left = $("mtLeft"),
      right = $("mtRight");
    if (!left || !right) return;
    left.innerHTML = "";
    right.innerHTML = "";
    const shuffledRight = shuffle([...words]);
    words.forEach((w, i) => {
      const lc = document.createElement("div");
      lc.className = "mt-card";
      lc.innerHTML = `<span class="mt-en">${w.word}</span>`;
      lc.dataset.word = w.word;
      lc.onclick = () => MT.select(lc, "left");
      left.appendChild(lc);
    });
    shuffledRight.forEach((w, i) => {
      const rc = document.createElement("div");
      rc.className = "mt-card";
      rc.innerHTML = `<span class="mt-vi">${w.meaning}</span>`;
      rc.dataset.word = w.word;
      rc.onclick = () => MT.select(rc, "right");
      right.appendChild(rc);
    });
  },
  select(card, side) {
    if (card.classList.contains("matched")) return;
    if (!MT.sel) {
      MT.sel = { card, side };
      card.classList.add("sel");
      return;
    }
    if (MT.sel.side === side) {
      MT.sel.card.classList.remove("sel");
      MT.sel = { card, side };
      card.classList.add("sel");
      return;
    }
    const w1 = MT.sel.card.dataset.word,
      w2 = card.dataset.word;
    MT.sel.card.classList.remove("sel");
    if (w1 === w2) {
      MT.sel.card.classList.add("matched");
      card.classList.add("matched");
      MT.matched++;
      sndOk();
      if (MT.matched === MT.total) {
        clearInterval(window.mtInt);
        window.mtInt = null;
        toast("🎉 Hoàn thành!");
      }
    } else {
      card.classList.add("wrong");
      MT.sel.card.classList.add("wrong");
      sndNo();
      setTimeout(() => {
        card.classList.remove("wrong");
      }, 400);
      setTimeout(() => {
        MT.sel?.card?.classList.remove("wrong");
      }, 400);
    }
    MT.sel = null;
  },
};

// ===== SPELL =====
export const SP = {
  cur: null,
  pos: 0,
  letters: [],
  score: { ok: 0, total: 0 },
  next() {
    if (!APP.deck.length) {
      APP.showEmpty("sp", true);
      return;
    }
    APP.showEmpty("sp", false);
    SP.cur = APP.deck[rIdx(APP.deck.length)];
    SP.pos = 0;
    SP.letters = [];
    if ($("spMean")) $("spMean").textContent = SP.cur.meaning;
    if ($("spPh")) $("spPh").textContent = SP.cur.phonetic || "";
    if ($("spHintText"))
      $("spHintText").textContent = `${SP.cur.word.length} chữ cái`;
    // Render letter slots
    const slotsEl = $("spLetters");
    if (slotsEl) {
      slotsEl.innerHTML = "";
      SP.cur.word.split("").forEach((_, i) => {
        const d = document.createElement("div");
        d.className = "sp-let" + (i === 0 ? " cur" : "");
        slotsEl.appendChild(d);
      });
    }
    // Render scrambled letters
    const scrambled = shuffle([...SP.cur.word.split("")]);
    const scrambleEl = $("spScramble");
    if (scrambleEl) {
      scrambleEl.innerHTML = "";
      scrambled.forEach((c, i) => {
        const btn = document.createElement("button");
        btn.className = "sp-sbtn";
        btn.textContent = c;
        btn.onclick = () => SP.pick(btn, c);
        scrambleEl.appendChild(btn);
      });
    }
  },
  pick(btn, letter) {
    if (!SP.cur || SP.pos >= SP.cur.word.length) return;
    btn.classList.add("used");
    SP.letters.push({ btn, letter });
    const slots = $("spLetters")?.children;
    if (slots && slots[SP.pos]) slots[SP.pos].textContent = letter;
    SP.pos++;
    // Update cursor
    if (slots) {
      for (let i = 0; i < slots.length; i++)
        slots[i].classList.toggle("cur", i === SP.pos);
    }
    if (SP.pos === SP.cur.word.length) SP.checkResult();
  },
  undo() {
    if (!SP.letters.length) return;
    SP.pos--;
    const last = SP.letters.pop();
    last.btn.classList.remove("used");
    const slots = $("spLetters")?.children;
    if (slots && slots[SP.pos]) {
      slots[SP.pos].textContent = "";
      slots[SP.pos].className = "sp-let cur";
    }
    if (slots) {
      for (let i = 0; i < slots.length; i++)
        slots[i].classList.toggle("cur", i === SP.pos);
    }
  },
  checkResult() {
    const ans = SP.letters.map((l) => l.letter).join("");
    const correct = ans.toLowerCase() === SP.cur.word.toLowerCase();
    const slots = $("spLetters")?.children;
    const k = APP.wKey(SP.cur);
    SP.score.total++;
    if (correct) {
      SP.score.ok++;
      sndOk();
      if (slots)
        SP.cur.word.split("").forEach((_, i) => {
          if (slots[i]) slots[i].classList.add("ok");
        });
      APP.known.add(k);
      APP.wrong.delete(k);
      srsUpdate(APP.srsData, k, 3);
    } else {
      sndNo();
      if (slots) {
        SP.cur.word.split("").forEach((c, i) => {
          if (slots[i]) {
            slots[i].classList.add(
              slots[i].textContent.toLowerCase() === c.toLowerCase()
                ? "ok"
                : "no",
            );
          }
        });
      }
      APP.wrong.add(k);
      APP.known.delete(k);
      srsUpdate(APP.srsData, k, 0);
    }
    document
      .querySelectorAll(".sp-sbtn")
      .forEach((b) => b.classList.add("locked"));
    if ($("spScore"))
      $("spScore").textContent = `Score: ${SP.score.ok}/${SP.score.total}`;
    APP.upStats();
  },
  showHint() {
    if (SP.cur)
      toast(
        "💡 " +
          SP.cur.word.charAt(0) +
          "..." +
          SP.cur.word.charAt(SP.cur.word.length - 1),
      );
  },
};

// ===== LIST =====
export const LS = {
  render() {
    const list = $("lsList");
    if (!list) return;
    const search = $("lsSearch")?.value?.toLowerCase() || "";
    let items = APP.deck;
    if (search)
      items = items.filter(
        (w) =>
          w.word.toLowerCase().includes(search) ||
          w.meaning.toLowerCase().includes(search),
      );
    if (!items.length) {
      APP.showEmpty("ls", true);
      return;
    }
    APP.showEmpty("ls", false);
    list.innerHTML = items
      .map((w, i) => {
        const k = APP.wKey(w);
        const st = APP.known.has(k)
          ? "known"
          : APP.wrong.has(k)
            ? "unknown"
            : "none";
        return `<div class="ls-item"><span class="ls-i">${i + 1}</span><span class="ls-w">${w.word}</span><span class="ls-p">${w.phonetic || ""}</span><span class="ls-m">${w.meaning}</span><span class="ls-topic">${w.topic || ""}</span><span class="ls-status ${st}"></span></div>`;
      })
      .join("");
  },
};

// Setup fill input
export function setupFillInput() {
  const inp = $("flInput");
  if (inp) {
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") FL.check(inp.value);
    });
  }
}

// Setup list search
export function setupListSearch() {
  const s = $("lsSearch");
  if (s) {
    s.addEventListener("input", () => LS.render());
  }
}

// Wire global
export function initModes() {
  window.FC = FC;
  window.QZ = QZ;
  window.FL = FL;
  window.MT = MT;
  window.SP = SP;
  window.LS = LS;
  setupFillInput();
  setupListSearch();
}
