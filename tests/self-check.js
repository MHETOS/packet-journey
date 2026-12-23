/**
 * Self-check for Packet Journey core logic.
 * Run:  node tests/self-check.js
 * Exits non-zero on the first failed assertion.
 */
"use strict";

const assert = require("node:assert/strict");
const core = require("../js/core.js");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log("  ok - " + name);
}

console.log("packet-journey self-check");

check("there are exactly 7 layers, numbered 7 down to 1", () => {
  assert.equal(core.LAYERS.length, 7);
  assert.deepEqual(
    core.LAYERS.map((l) => l.number),
    [7, 6, 5, 4, 3, 2, 1]
  );
});

check("every layer has a name, PDU, protocols and header fields", () => {
  for (const layer of core.LAYERS) {
    assert.ok(layer.name.length > 0, "layer " + layer.number + " name");
    assert.ok(layer.pdu.length > 0, "layer " + layer.number + " pdu");
    assert.ok(layer.protocols.length >= 2, "layer " + layer.number + " protocols");
    assert.ok(layer.headerFields.length >= 2, "layer " + layer.number + " fields");
    assert.ok(layer.role.length > 20, "layer " + layer.number + " role");
  }
});

check("layerByNumber finds layers and returns null for unknown ones", () => {
  assert.equal(core.layerByNumber(3).name, "Network");
  assert.equal(core.layerByNumber(7).name, "Application");
  assert.equal(core.layerByNumber(8), null);
  assert.equal(core.layerByNumber(0), null);
});

check("utf8ByteLength counts ASCII, accents, Arabic and emoji", () => {
  assert.equal(core.utf8ByteLength(""), 0);
  assert.equal(core.utf8ByteLength("GET"), 3);
  assert.equal(core.utf8ByteLength("café"), 5); // é = 2 bytes
  assert.equal(core.utf8ByteLength("سلام"), 8); // 4 Arabic letters × 2 bytes
  assert.equal(core.utf8ByteLength("📦"), 4);
});

check("encapsulation walks 7 -> 1 and accumulates wrappers outermost-first", () => {
  const steps = core.encapsulate("GET /index.html");
  assert.equal(steps.length, 7);
  assert.deepEqual(steps.map((s) => s.layer), [7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(steps[0].wrappers, ["HTTP"]);
  assert.deepEqual(steps[3].wrappers, ["TCP", "Session", "TLS / encoding", "HTTP"]);
  // Outermost wrapper at the frame step must be Ethernet, innermost HTTP.
  const frame = steps[5];
  assert.equal(frame.wrappers[0], "Ethernet");
  assert.equal(frame.wrappers[frame.wrappers.length - 1], "HTTP");
  assert.equal(frame.wrappers.length, 6);
});

check("encapsulation size adds TCP 20 + IPv4 20 + Ethernet 18 bytes", () => {
  const steps = core.encapsulate("hello"); // 5-byte payload
  assert.equal(steps[0].sizeBytes, 5);
  assert.equal(steps[6].sizeBytes, 5 + 20 + 20 + 18);
  assert.equal(steps[6].sizeBits, steps[6].sizeBytes * 8);
  for (let i = 1; i < steps.length; i += 1) {
    assert.ok(steps[i].sizeBytes >= steps[i - 1].sizeBytes, "size never shrinks going down");
  }
});

check("decapsulation walks 1 -> 7 and ends with the bare payload", () => {
  const steps = core.decapsulate("hello");
  assert.deepEqual(steps.map((s) => s.layer), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(steps[6].payload, "hello");
  assert.deepEqual(steps[6].wrappers, ["HTTP"]);
  assert.equal(steps[0].wrappers[0], "Ethernet");
});

check("empty / missing payload does not crash", () => {
  assert.equal(core.encapsulate("")[6].sizeBytes, 58);
  assert.equal(core.encapsulate(null)[0].payload, "");
  assert.equal(core.decapsulate(undefined).length, 7);
});

check("quiz has 10 well-formed questions", () => {
  assert.equal(core.QUIZ.length, 10);
  for (const q of core.QUIZ) {
    assert.equal(q.choices.length, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
    assert.ok(q.explanation.length > 10);
    assert.equal(new Set(q.choices).size, 4, "choices must be distinct: " + q.question);
  }
});

check("checkAnswer marks right/wrong and explains", () => {
  const q = core.QUIZ[0];
  assert.equal(core.checkAnswer(0, q.answerIndex).correct, true);
  const wrong = (q.answerIndex + 1) % 4;
  const result = core.checkAnswer(0, wrong);
  assert.equal(result.correct, false);
  assert.equal(result.answerIndex, q.answerIndex);
  assert.throws(() => core.checkAnswer(999, 0), RangeError);
});

check("scoreQuiz counts correct, answered and percent", () => {
  const allRight = core.QUIZ.map((q) => q.answerIndex);
  assert.deepEqual(core.scoreQuiz(allRight), { correct: 10, answered: 10, total: 10, percent: 100 });
  const none = core.QUIZ.map(() => null);
  assert.deepEqual(core.scoreQuiz(none), { correct: 0, answered: 0, total: 10, percent: 0 });
  const half = core.QUIZ.map((q, i) => (i < 5 ? q.answerIndex : null));
  assert.equal(core.scoreQuiz(half).percent, 50);
});

console.log("\nAll " + passed + " checks passed ✅");
