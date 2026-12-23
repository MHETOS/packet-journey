/**
 * Packet Journey — core logic (no DOM).
 *
 * This file is deliberately free of browser APIs so the exact same code
 * that drives the page can be exercised by `node tests/self-check.js`.
 * In the browser it exposes `window.PacketJourneyCore`; under Node it
 * uses CommonJS exports.
 */
(function (global) {
  "use strict";

  /**
   * The seven OSI layers, top (7) to bottom (1).
   * headerBytes are the classic illustrative sizes used in teaching:
   * TCP 20, IPv4 20, Ethernet header 14 + 4-byte FCS trailer.
   * Presentation/Session/Application headers vary by protocol, so they
   * are shown as wrappers without a fixed byte cost (0 = "varies").
   */
  var LAYERS = [
    {
      number: 7,
      name: "Application",
      pdu: "Data",
      headerLabel: "HTTP",
      headerBytes: 0,
      protocols: ["HTTP", "DNS", "SMTP", "FTP"],
      role: "Where the user-facing protocol lives. Your browser's request, a DNS lookup or an email all start here.",
      headerFields: ["Method / status", "Host", "Headers", "Body"],
      device: "— (software)",
    },
    {
      number: 6,
      name: "Presentation",
      pdu: "Data",
      headerLabel: "TLS / encoding",
      headerBytes: 0,
      protocols: ["TLS", "JPEG", "UTF-8", "MIME"],
      role: "Translates data into a format both sides understand: character encoding, compression and encryption (TLS).",
      headerFields: ["Encoding", "Encryption", "Compression"],
      device: "— (software)",
    },
    {
      number: 5,
      name: "Session",
      pdu: "Data",
      headerLabel: "Session",
      headerBytes: 0,
      protocols: ["RPC", "NetBIOS", "SIP"],
      role: "Opens, keeps alive and closes the dialogue between the two applications, with checkpoints to resume from.",
      headerFields: ["Session ID", "Checkpoint", "Synchronisation"],
      device: "— (software)",
    },
    {
      number: 4,
      name: "Transport",
      pdu: "Segment (TCP) / Datagram (UDP)",
      headerLabel: "TCP",
      headerBytes: 20,
      protocols: ["TCP", "UDP"],
      role: "End-to-end delivery between processes. Ports say which app gets the data; TCP adds reliability, ordering and flow control.",
      headerFields: ["Source port", "Destination port", "Sequence number", "Flags (SYN/ACK/FIN)"],
      device: "Firewall (L4)",
    },
    {
      number: 3,
      name: "Network",
      pdu: "Packet",
      headerLabel: "IPv4",
      headerBytes: 20,
      protocols: ["IPv4", "IPv6", "ICMP", "OSPF"],
      role: "Logical addressing and routing. IP addresses let routers forward the packet hop by hop across different networks.",
      headerFields: ["Source IP", "Destination IP", "TTL", "Protocol"],
      device: "Router",
    },
    {
      number: 2,
      name: "Data Link",
      pdu: "Frame",
      headerLabel: "Ethernet",
      headerBytes: 18,
      protocols: ["Ethernet", "Wi-Fi (802.11)", "ARP", "PPP"],
      role: "Delivery on one local link. MAC addresses identify the next hop on this segment; the FCS trailer detects corruption.",
      headerFields: ["Destination MAC", "Source MAC", "EtherType", "FCS trailer"],
      device: "Switch",
    },
    {
      number: 1,
      name: "Physical",
      pdu: "Bits",
      headerLabel: "Bits on the wire",
      headerBytes: 0,
      protocols: ["Ethernet PHY", "DSL", "Fibre (GPON)", "Radio"],
      role: "The actual signals: voltages, light pulses or radio waves carrying 0s and 1s over cable, fibre or air.",
      headerFields: ["Signal encoding", "Connector / medium", "Bit rate"],
      device: "Hub, cable, NIC",
    },
  ];

  var QUIZ = [
    {
      question: "At which OSI layer does a router mainly make its forwarding decision?",
      choices: ["Layer 2 — Data Link", "Layer 3 — Network", "Layer 4 — Transport", "Layer 7 — Application"],
      answerIndex: 1,
      explanation: "Routers forward based on IP addresses, which live at Layer 3 (Network).",
    },
    {
      question: "What is the PDU (protocol data unit) called at the Transport layer when TCP is used?",
      choices: ["Frame", "Packet", "Segment", "Bit"],
      answerIndex: 2,
      explanation: "TCP units are segments; UDP units are datagrams. Packets are Layer 3, frames Layer 2.",
    },
    {
      question: "Which header is added first during encapsulation of an HTTP request?",
      choices: ["Ethernet header", "IP header", "TCP header", "The application data itself is created first, headers wrap it afterwards"],
      answerIndex: 3,
      explanation: "Encapsulation goes top-down: data exists first, then each lower layer wraps it in its own header.",
    },
    {
      question: "A switch forwards frames using which address?",
      choices: ["IP address", "MAC address", "TCP port", "URL"],
      answerIndex: 1,
      explanation: "Switches learn and use MAC addresses (Layer 2) to deliver frames on the local network.",
    },
    {
      question: "Which layer is responsible for encryption with TLS?",
      choices: ["Layer 6 — Presentation", "Layer 3 — Network", "Layer 1 — Physical", "Layer 2 — Data Link"],
      answerIndex: 0,
      explanation: "TLS is classically mapped to the Presentation layer (6), which handles encoding and encryption.",
    },
    {
      question: "What does the TCP destination port identify?",
      choices: ["The destination computer", "The destination application/process", "The next router", "The cable type"],
      answerIndex: 1,
      explanation: "IP addresses reach the host; ports (Layer 4) deliver the data to the right application on that host.",
    },
    {
      question: "During decapsulation on the receiving host, which header is removed first?",
      choices: ["HTTP header", "TCP header", "IP header", "Ethernet header"],
      answerIndex: 3,
      explanation: "Decapsulation is bottom-up: the Ethernet frame is stripped first, then IP, then TCP, up to the application.",
    },
    {
      question: "Which protocol belongs to the Network layer?",
      choices: ["HTTP", "TCP", "ICMP", "Ethernet"],
      answerIndex: 2,
      explanation: "ICMP (used by ping) works with IP at Layer 3. HTTP is L7, TCP is L4, Ethernet is L2.",
    },
    {
      question: "Why does the Ethernet frame carry an FCS trailer?",
      choices: ["To encrypt the payload", "To detect corrupted bits on the link", "To route between networks", "To compress the data"],
      answerIndex: 1,
      explanation: "The Frame Check Sequence lets the receiver verify the frame was not corrupted in transit.",
    },
    {
      question: "A web server answers on TCP port 443. Which application protocol is that normally?",
      choices: ["DNS", "SMTP", "HTTPS", "FTP"],
      answerIndex: 2,
      explanation: "443 is the well-known port for HTTPS (HTTP over TLS). DNS is 53, SMTP 25, FTP 21.",
    },
  ];

  function layerByNumber(number) {
    for (var i = 0; i < LAYERS.length; i += 1) {
      if (LAYERS[i].number === number) return LAYERS[i];
    }
    return null;
  }

  /** UTF-8 byte length without depending on TextEncoder (works everywhere). */
  function utf8ByteLength(text) {
    var bytes = 0;
    for (var i = 0; i < text.length; i += 1) {
      var code = text.charCodeAt(i);
      if (code < 0x80) bytes += 1;
      else if (code < 0x800) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff) {
        bytes += 4; // surrogate pair => one astral code point
        i += 1;
      } else bytes += 3;
    }
    return bytes;
  }

  /**
   * Build the encapsulation journey for a payload.
   * Returns one step per layer, in transmission order (7 -> 1).
   * Each step lists the wrappers present *after* that layer has acted,
   * outermost first, plus the running size in bytes (illustrative).
   */
  function encapsulate(payload) {
    var text = String(payload == null ? "" : payload);
    var payloadBytes = utf8ByteLength(text);
    var wrappers = [];
    var size = payloadBytes;
    return LAYERS.map(function (layer) {
      if (layer.number > 1) {
        wrappers = [layer.headerLabel].concat(wrappers);
        size += layer.headerBytes;
      }
      return {
        layer: layer.number,
        layerName: layer.name,
        pdu: layer.pdu,
        wrappers: wrappers.slice(),
        payload: text,
        sizeBytes: size,
        sizeBits: size * 8,
        note:
          layer.number === 1
            ? "The frame becomes " + size * 8 + " bits of signal on the medium."
            : "Layer " + layer.number + " wraps the data: " + wrappers.join(" | ") + " | payload",
      };
    });
  }

  /**
   * Decapsulation is encapsulation in reverse: steps run 1 -> 7 and each
   * step removes that layer's wrapper (Layer 1 turns bits back to a frame).
   */
  function decapsulate(payload) {
    var steps = encapsulate(payload);
    var reversed = steps.slice().reverse();
    return reversed.map(function (step, index) {
      var next = reversed[index + 1];
      return {
        layer: step.layer,
        layerName: step.layerName,
        pdu: step.pdu,
        wrappers: step.wrappers.slice(),
        payload: step.payload,
        sizeBytes: step.sizeBytes,
        sizeBits: step.sizeBits,
        note:
          step.layer === 7
            ? "The application finally reads the original payload."
            : "Layer " + step.layer + " checks and strips its header, handing up to Layer " + (next ? next.layer : 7) + ".",
      };
    });
  }

  function checkAnswer(questionIndex, choiceIndex) {
    var q = QUIZ[questionIndex];
    if (!q) throw new RangeError("Unknown question index: " + questionIndex);
    return {
      correct: choiceIndex === q.answerIndex,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
    };
  }

  /** Score a list of chosen indexes (null/undefined = unanswered). */
  function scoreQuiz(choices) {
    var correct = 0;
    var answered = 0;
    QUIZ.forEach(function (q, i) {
      if (choices && choices[i] != null) {
        answered += 1;
        if (choices[i] === q.answerIndex) correct += 1;
      }
    });
    return {
      correct: correct,
      answered: answered,
      total: QUIZ.length,
      percent: QUIZ.length ? Math.round((correct / QUIZ.length) * 100) : 0,
    };
  }

  var api = {
    LAYERS: LAYERS,
    QUIZ: QUIZ,
    layerByNumber: layerByNumber,
    utf8ByteLength: utf8ByteLength,
    encapsulate: encapsulate,
    decapsulate: decapsulate,
    checkAnswer: checkAnswer,
    scoreQuiz: scoreQuiz,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.PacketJourneyCore = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
