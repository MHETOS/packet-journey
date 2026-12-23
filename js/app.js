/* Packet Journey — DOM wiring. All logic lives in js/core.js. */
(function () {
  "use strict";
  var core = window.PacketJourneyCore;

  var els = {
    payload: document.getElementById("payload"),
    modeEncap: document.getElementById("mode-encap"),
    modeDecap: document.getElementById("mode-decap"),
    play: document.getElementById("btn-play"),
    step: document.getElementById("btn-step"),
    reset: document.getElementById("btn-reset"),
    speed: document.getElementById("speed"),
    status: document.getElementById("status"),
    layers: document.getElementById("layers"),
    detailTitle: document.getElementById("detail-title"),
    detailRole: document.getElementById("detail-role"),
    detailPdu: document.getElementById("detail-pdu"),
    detailDevice: document.getElementById("detail-device"),
    detailProtocols: document.getElementById("detail-protocols"),
    detailFields: document.getElementById("detail-fields"),
    wire: document.getElementById("wire"),
    wireSize: document.getElementById("wire-size"),
    quizBody: document.getElementById("quiz-body"),
    quizScore: document.getElementById("quiz-score"),
    quizRestart: document.getElementById("quiz-restart"),
  };

  var state = {
    mode: "encap", // "encap" | "decap"
    steps: [],
    index: -1, // current step, -1 = not started
    timer: null,
  };

  /* ---------- layer list ---------- */

  function buildLayers() {
    els.layers.innerHTML = "";
    core.LAYERS.forEach(function (layer) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "layer";
      btn.dataset.layer = String(layer.number);
      btn.setAttribute("aria-label", "Layer " + layer.number + ": " + layer.name);
      btn.innerHTML =
        '<span class="packet" aria-hidden="true">📦</span>' +
        '<span class="num">' + layer.number + "</span>" +
        '<span class="names"><span class="name">' + layer.name + "</span>" +
        '<span class="sub">' + layer.pdu + " · " + layer.protocols.join(", ") + "</span></span>" +
        '<span class="chip">+ ' + layer.headerLabel + "</span>";
      btn.addEventListener("click", function () {
        stop();
        showDetail(layer.number);
        var idx = state.steps.findIndex(function (s) { return s.layer === layer.number; });
        if (idx >= 0) renderStep(idx);
      });
      li.appendChild(btn);
      els.layers.appendChild(li);
    });
  }

  function layerButton(number) {
    return els.layers.querySelector('[data-layer="' + number + '"]');
  }

  /* ---------- journey ---------- */

  function currentPayload() {
    return els.payload.value.trim() || "GET /index.html";
  }

  function rebuildSteps() {
    state.steps =
      state.mode === "encap"
        ? core.encapsulate(currentPayload())
        : core.decapsulate(currentPayload());
    state.index = -1;
  }

  function renderStep(index) {
    state.index = index;
    var step = state.steps[index];
    var visited = {};
    state.steps.slice(0, index + 1).forEach(function (s) { visited[s.layer] = true; });

    core.LAYERS.forEach(function (layer) {
      var btn = layerButton(layer.number);
      btn.classList.toggle("active", layer.number === step.layer);
      btn.classList.toggle("done", !!visited[layer.number] && layer.number !== step.layer);
      // A wrapper chip is shown while that layer's header is on the packet.
      var wrapped =
        state.mode === "encap"
          ? visited[layer.number] && layer.number > 1
          : !visited[layer.number] || layer.number === step.layer;
      btn.classList.toggle("wrapped", wrapped && layer.number > 1);
    });

    showDetail(step.layer);
    renderWire(step);
    els.status.textContent =
      "Step " + (index + 1) + " / " + state.steps.length + " — " + step.note;
    els.step.textContent = index >= state.steps.length - 1 ? "Restart ↺" : "Step →";
  }

  function renderWire(step) {
    els.wire.innerHTML = "";
    if (step.layer === 1 && state.mode === "encap") {
      var bits = document.createElement("span");
      bits.className = "seg-box header";
      bits.textContent = "010101… (" + step.sizeBits + " bits)";
      els.wire.appendChild(bits);
    } else {
      step.wrappers.forEach(function (label) {
        var box = document.createElement("span");
        box.className = "seg-box header";
        box.textContent = label;
        els.wire.appendChild(box);
      });
      var payload = document.createElement("span");
      payload.className = "seg-box payload-box";
      payload.textContent = step.payload;
      els.wire.appendChild(payload);
    }
    els.wireSize.textContent =
      "PDU: " + step.pdu + " · ≈ " + step.sizeBytes + " bytes (" + step.sizeBits +
      " bits) including the classic TCP/IP/Ethernet overhead.";
  }

  function showDetail(number) {
    var layer = core.layerByNumber(number);
    if (!layer) return;
    els.detailTitle.textContent = "Layer " + layer.number + " — " + layer.name;
    els.detailRole.textContent = layer.role;
    els.detailPdu.textContent = layer.pdu;
    els.detailDevice.textContent = layer.device;
    els.detailProtocols.textContent = layer.protocols.join(", ");
    els.detailFields.textContent = layer.headerFields.join(" · ");
  }

  function stop() {
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    els.play.textContent = "▶ Play";
  }

  function advance() {
    if (state.index >= state.steps.length - 1) {
      stop();
      els.status.textContent =
        state.mode === "encap"
          ? "Done — the frame is on the wire. Switch to Decapsulation to see the receiving side."
          : "Done — the application has its original payload back. 🎉";
      return false;
    }
    renderStep(state.index + 1);
    return true;
  }

  function play() {
    if (state.timer) {
      stop();
      return;
    }
    if (state.index >= state.steps.length - 1) rebuildSteps();
    els.play.textContent = "⏸ Pause";
    if (!advance()) return;
    state.timer = setInterval(function () {
      if (!advance()) stop();
    }, Number(els.speed.value));
  }

  function reset() {
    stop();
    rebuildSteps();
    core.LAYERS.forEach(function (layer) {
      var btn = layerButton(layer.number);
      btn.classList.remove("active", "done", "wrapped");
    });
    els.wire.innerHTML = '<span class="empty">Nothing on the wire yet — press Play.</span>';
    els.wireSize.textContent = "";
    els.status.textContent =
      state.mode === "encap"
        ? "Ready: your payload will travel from Layer 7 down to Layer 1."
        : "Ready: the received frame will travel from Layer 1 up to Layer 7.";
    els.step.textContent = "Step →";
  }

  function setMode(mode) {
    state.mode = mode;
    els.modeEncap.classList.toggle("active", mode === "encap");
    els.modeDecap.classList.toggle("active", mode === "decap");
    els.modeEncap.setAttribute("aria-pressed", String(mode === "encap"));
    els.modeDecap.setAttribute("aria-pressed", String(mode === "decap"));
    reset();
  }

  /* ---------- quiz ---------- */

  var quizChoices = [];

  function renderQuiz() {
    quizChoices = core.QUIZ.map(function () { return null; });
    els.quizBody.innerHTML = "";
    core.QUIZ.forEach(function (q, qi) {
      var block = document.createElement("div");
      block.className = "question";
      var title = document.createElement("p");
      title.textContent = qi + 1 + ". " + q.question;
      block.appendChild(title);

      var choices = document.createElement("div");
      choices.className = "choices";
      q.choices.forEach(function (choice, ci) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice";
        btn.textContent = choice;
        btn.addEventListener("click", function () {
          if (quizChoices[qi] !== null) return;
          quizChoices[qi] = ci;
          var result = core.checkAnswer(qi, ci);
          Array.prototype.forEach.call(choices.children, function (child, idx) {
            child.disabled = true;
            if (idx === result.answerIndex) child.classList.add("correct");
            else if (idx === ci) child.classList.add("wrong");
          });
          var why = document.createElement("p");
          why.className = "explanation";
          why.textContent = (result.correct ? "✅ Correct. " : "❌ Not quite. ") + result.explanation;
          block.appendChild(why);
          updateScore();
        });
        choices.appendChild(btn);
      });
      block.appendChild(choices);
      els.quizBody.appendChild(block);
    });
    updateScore();
  }

  function updateScore() {
    var score = core.scoreQuiz(quizChoices);
    els.quizScore.textContent =
      "Score: " + score.correct + " / " + score.total +
      (score.answered === score.total ? " (" + score.percent + "%)" : "");
  }

  /* ---------- wiring ---------- */

  els.play.addEventListener("click", play);
  els.step.addEventListener("click", function () {
    stop();
    if (state.index >= state.steps.length - 1) {
      rebuildSteps();
      renderStep(0);
    } else {
      advance();
    }
  });
  els.reset.addEventListener("click", reset);
  els.modeEncap.addEventListener("click", function () { setMode("encap"); });
  els.modeDecap.addEventListener("click", function () { setMode("decap"); });
  els.payload.addEventListener("input", reset);
  els.speed.addEventListener("change", function () {
    if (state.timer) {
      stop();
      play();
    }
  });
  els.quizRestart.addEventListener("click", renderQuiz);

  buildLayers();
  reset();
  renderQuiz();
})();
