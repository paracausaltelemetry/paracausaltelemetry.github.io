"use strict";
/* Operation Heatmap task panel, on every /activity page (mock platforms
   included) so students can answer while they search.

   Questions for all three parts live here. Only salted PBKDF2 hashes are
   stored for per-question feedback; each part's flag is AES-GCM ciphertext
   keyed off that part's correct answers, so neither answers nor flags appear
   in source. Progress is kept per part in localStorage (pt_heatmap_q,
   pt_heatmap_q2, pt_heatmap_q3), the same keys the per-page scripts used.
   Part 4 has no flag of its own: its one step ticks itself once the
   attribution matrix (pt_heatmap_matrix) is scored. Below it sits the
   optional expert challenge, with its own questions and flag.
   Other open tabs follow along through the storage event.

   It also drives the exercise chrome around the panel: progress on the
   navbar part docks and the brief's part headers, the prev/next strip at
   the foot of every page, and the navbar's scroll position and edge fades.

   Layout: docked on the right on wide screens (the page makes room), an
   overlay below 1180px. The "Tasks" button in the exercise navbar opens it;
   T toggles it outside text fields. */
(function () {
  const PARTS = [
    { n: 1, key: "pt_heatmap_q", title: "Find him", flag: { stamp: "First flag", h: "Flag unlocked", p: "You have built the full picture. Move on to Part 2." }, data: {"iters":120000,"questions":[{"id":"name","prompt":"What is the subject’s full name?","salt":"f8efcf3893caa88fff5a2399fdb17bf8","hash":"27f3bcebf981ee3ce1d97592765994054e6da1662923d2957a9cb1dfc54befec"},{"id":"user","prompt":"What username does he reuse across platforms?","salt":"17274e3330b947bb9f88396575aae1ef","hash":"b5526ef32579b2866c261ad5e7eeec45d167cdeb82c69a2cf5d5676f5a81cfc9"},{"id":"town","prompt":"Which town is his home area?","salt":"8b4f1c1c28682343df63b203d207b8e3","hash":"ed62e8e051fbf3008148717e934bc7eb08cf11e5ff886c68cd1a5244fa187020"},{"id":"base","prompt":"Where is he based during the week?","salt":"2fa8d6da26398175f512bed4d1b6fed4","hash":"25041bc0c5a1a7e6f966cbdbcd26575cdd74f8f47aa9ff16bb0d7bf5e27af0f2"},{"id":"club","prompt":"Which running club is he a member of?","salt":"56730f1f899e9604e06344a021826a37","hash":"09b8994df54d70cd2866ade29a0658eac10c85d9418340e4545e2bab79bc02f2"},{"id":"country","prompt":"Which country is he deployed to?","salt":"b3c2b6177716cbcbe7de61efd975b0ff","hash":"f5aba6f51aa99c9427a10273844e9bf2771b3e6394de487b9ea893b88cc5cfc5"},{"id":"camp","prompt":"Which camp is he deployed to?","salt":"4e73c96b6d77acac702babafcb017ea2","hash":"553adf8f25b3591b147aad3e7c269e18aee14059ad606fa38e249bc9bba464ae"},{"id":"home","prompt":"Which month is he due home?","salt":"aa9073acdbb47580b8c89f3549637a40","hash":"4d16c4e7bb4c6e813e3d1d70052f1d58c5ec9a2496d2f9724d465afdfa3fe478"},{"id":"box","prompt":"What is the name of his main machine / attack box?","salt":"168d514e807261660703b02b89049dc3","hash":"a316ac5bc4159e55d239abf88a4c5ff02261e5cd3e3acb58ac2d237812908df8"},{"id":"domain","prompt":"What is his home-lab domain?","salt":"d87c444885633c8db63bede137f0d87a","hash":"9088b5678da1cec6bdeb823167131831a1393404587aeb9c92ff665279420a22"},{"id":"email","prompt":"What is his personal email address?","salt":"1cc732f5167adcb4076e8364eed14acb","hash":"0c09ba48b7e3971ba55975e948a6837c69dd83dee5a720a98b9efbbd28e8fe56"},{"id":"rest","prompt":"Which day of the week is his usual rest day?","salt":"7adfec5d145934903c933550b96ac073","hash":"915b7c04b67c195191549665a0fd5c82a997a52f668bb574fd066a35a5a965da"},{"id":"recruit","prompt":"Who is the recruiter that approached him?","salt":"167974ac7dc0ad269708df611f11ee18","hash":"fa4599047fec014efa7d4c746ba1c09b42998de4998c2032742aa4f14df8d191"},{"id":"firm","prompt":"What company does the recruiter claim to be from?","salt":"06daf45e590b3cf1f062a32fa7831712","hash":"3f6211a9bb81d06830c542d882921fd4575229f92a1b401cd0a1101f686f5400"}],"flag":{"salt":"a58569643bbef1787f26caebacaa0b05","iv":"7ada86850af2b7f04f55dc03","ct":"2706ec3b4fac62cfaf11b00eed9841ee008f417bd329e52dea018d37094d06ec9836b8cf01e5c1deba139e535cbc9375dd95821488e2ef8c1894fb398d9adbd994","iters":150000}} },
    { n: 2, key: "pt_heatmap_q2", title: "Unmask the operation", flag: { stamp: "Second flag", h: "Operation unmasked", p: "You followed the infrastructure to the crew behind the front. Move on to Part 3, or to Part 4 if time is short." }, data: {"iters":120000,"questions":[{"id":"reg_email","prompt":"Before the registrant hid behind privacy, what email address registered the Apex domain?","salt":"133b8a3eb0fd8dd6d1efc46d995b483b","hash":"10d09f83255b3c1c032db8b4489c3c3b87d8d11870a394890981f1bba6f8db90"},{"id":"reg_name","prompt":"Who first registered it?","salt":"269eb5c02597a06499d85742c3c90baf","hash":"ef85c81c91edb3369d3d8c26ad83509f0865f4546a86e89e951887296672cae3"},{"id":"privacy_days","prompt":"How many days did the domain go unprotected before the registrant switched on privacy?","salt":"59bcaf2767a126b4dbb3700d01bc23d2","hash":"2f38e386042b192b13014941599ad62d1bba5de306ab7c40bbcdac621094b446"},{"id":"kit","prompt":"What kit was the careers portal built with?","salt":"23b3dc6c21854cf7d75c298f52682cb0","hash":"f0fd0b13c8f0292a4f065b58c76ad01e305095d0e2849214424eb92df56cba18"},{"id":"analytics_id","prompt":"What tracking ID ties the operator's sites together?","salt":"f4edd34d3eb7193dc91dc066311777ac","hash":"4ecf67c1bb30ad39dac2cc4e91935d1602e82b648bc6278a320476d3d23e25c2"},{"id":"domains_count","prompt":"How many lookalike recruiter domains share the campaign's host?","salt":"e79827421b68598721fe5873fba4041c","hash":"53ae2aaef014c23f1d0034879077bfc9e191304f8e56a9a17d12cd384195f9f5"},{"id":"last_brand","prompt":"Which lookalike brand went live most recently before Apex? Give the domain.","salt":"b165996b0734c71ef267a2fa84a441e7","hash":"08f97215d83a4dd6545aad62283a5b2c2163e7d1e23b4abcd5967d47dab219e9"},{"id":"doc_author","prompt":"Whose username is left inside the role pack?","salt":"838d8fa576c8f209f76477754b406734","hash":"fa692301b9c23c3b5ed1ce1ef7dcbace2f4b7f2171eafb3c844bff94a485746f"},{"id":"modify_utc","prompt":"At what time UTC was the role pack last edited? Answer as HH:MM.","salt":"f97cce46454deb17345504d7b301b99f","hash":"61089d2dc339800e6584b12f0161b774763faf9c639ebbef18efed3dbcdfeb6a"},{"id":"operator","prompt":"What username does the operator trade under?","salt":"5aff4c7d41b2eb44bcdad9e4af982fa8","hash":"048467a056a1bef64926666d11a83d37f10a8595b9e5f03291e83412e7baffaa"},{"id":"crew","prompt":"What does the crew call itself?","salt":"fcc3d746eba6f07803c740c09a6cc773","hash":"17978cd870cb8f2609cec1518f543083ce56b5985208067e7d619c7b2d16d35b"}],"flag":{"salt":"fcc3353660104b721789cd8e371910e2","iv":"3c31215d0a59d82bbff32aff","ct":"36d54a549a87696b6319ef4f059fc3efd1b24fdc2f9581f9cf288e1ffa8a02c46e27bb02b9388f321971209bc9bcbe3ac355d74b","iters":150000}} },
    { n: 3, key: "pt_heatmap_q3", title: "Burn the operator", flag: { stamp: "Third flag", h: "Operator burned", p: "Infrastructure reuse, a recycled key and a shared wallet took you from a crew name to one person and one region. This is where real reporting stops: behaviour and infrastructure, held at the confidence the evidence supports." }, data: {"iters":120000,"questions":[{"id":"panel","prompt":"Which host is the crew's hidden admin panel?","salt":"d8df24c35701db3e6607a613550f59a1","hash":"78398ddafef77f79d57ee0dde91c042dc0ade4c726588d3f2777ea0e54cff9bc"},{"id":"panel_lead","prompt":"How many days before the Apex domain was registered was the panel given its certificate?","salt":"440fe1b23260621658c86ec228728138","hash":"89ec53be8c82310156a59c3e3463b450da5777dba08f608ef95bbaa52e8eae2a"},{"id":"cert_link","prompt":"Which certificate ID first ties the crew's own domain to its analytics host?","salt":"a22409c0ed28800e9f48cd7a363d53f8","hash":"35974669f1053b21b628c38edab7b63043e4bb96a483a8de622b553b8569dd48"},{"id":"endpoint","prompt":"Where does stolen candidate data end up? Give the host.","salt":"59946e1d26d649e585d84e87c43e3011","hash":"71cca309b42c4e57e0f615b43e5d5d20b8f2eeb0e098a0e83c383b3752c022b1"},{"id":"campaign","prompt":"What internal tag did the crew file this campaign under?","salt":"51081a19d1eb04ccdc9f8baf99226b57","hash":"9b32083c4da4123f649a5696fbaa4138297d235c941ee39cdae01c5ad4e604f7"},{"id":"alias","prompt":"What earlier handle did the operator use?","salt":"00ae4863939a71e2f602056f047e8f85","hash":"8d77ab113c319b63d7ee18b78e38994f643e4a0f0e8da01a779e5b55f1312917"},{"id":"wallet","prompt":"What is the operator's full escrow address?","salt":"cb075d730a8f015d97fbcb5f7c74ef60","hash":"8dfc12a868e7778fcef1891d1828e3fc24403c2d4d2f5a928e81c155f13e9416"},{"id":"campaigns","prompt":"How many recruiter brands can you prove paid out to the crew?","salt":"482f670571c27b00b9261d4315bf8086","hash":"845dc125d3aaf62eafccdafa048ff8f1333ef8d2df836a94943291855218b0a8"},{"id":"excluded","prompt":"Which brand on the crew's host can you not tie to the crew's money? Give the domain.","salt":"247bcc3bfd572e0f8c64e9277fb35cd1","hash":"7573e1d61ec0d49984ef25c8fab955752c8983afaebe6a01937e3b22a6577dcb"},{"id":"region","prompt":"From which country does the operator work?","salt":"0774da0e1be2882526ca7181e76b4544","hash":"8ad4acfed68e688ec443c01016015e9f20b433eee1b8173cb961e9d7b6b23172"}],"flag":{"salt":"f5f984ea78c54603fab3b7d2ce72141b","iv":"3a5b9ec21359b3e8a2584f21","ct":"59d2846a963af12c4bb959462a5a0e82f67e03f9d91545ad3e09c42d656fbe0beb3d408411bfa213078b179d10f1","iters":150000}},
      /* Lead 07, the stash: optional, checked by its own hash, not part of the flag key */
      bonus: { id: "bonus", prompt: "What flag is sealed in the stash?", note: "Optional, very hard. From Part 3, Lead 07.", salt: "cbf013a31aa9023bfe2f5708193673d8", hash: "3b6ee1919e013b23be0bbdf5aa95fcc4ff8d9f59d5a36f43f16a54629d4335c3" } }
  ];
  /* Part 4 expert challenge, "False flag": optional, sits under the Part 4
     checklist. Same scheme as the parts above, its own flag and key; it is
     left out of the navbar and brief totals, like the stash bonus. */
  const EXPERT = { n: "x", key: "pt_heatmap_q4x", title: "False flag", reset: "Clear expert answers", flag: { stamp: "Expert flag", h: "False flag burned", p: "Not one of the brief\u2019s indicators survived your evidence." }, data: {"iters":120000,"questions":[{"id":"apex_real","prompt":"How many distinct real candidates did campaign KC-2026-11 capture?","salt":"00c735ea75df40f040d3ae571485b86d","hash":"fd1e353f012dcdfc65e8fa050a3fdbf9ed493dad7279844618848cc86ebefe95"},{"id":"maritime_code","prompt":"What campaign code does the Maritime Security Hire form report?","salt":"cd827db84bbf0058e3492db3fa7a19ed","hash":"f2a6ecd53802b48d19db97ea8d2b8b25f156d19705bfc5a3b80f8d71c85f715e"},{"id":"maritime_twin","prompt":"Which other form host reports that same code? Give the host.","salt":"a529432a13f7ea37e953961e2026f7b1","hash":"bfb8b9e3d2882021950bf5134011ac745e96574a90e5e2c206c0942b3f454800"},{"id":"login_ip","prompt":"The brief gives its login source as a bare integer. What is it as a dotted IPv4 address?","salt":"e43c23d96dfa7a3075ff386ad7306a7c","hash":"9735fd5edb9a82170f28294a3fb28283987233dc67338a2c05687d45984b8d77"},{"id":"login_org","prompt":"Who operates that address? Give the org-name as registered.","salt":"6e15021928fff1b5755be15a9c1c5737","hash":"57bce3d1e4f150c4a66aa484f30da85726b7488478d3cfb60d9878ba388c9cfc"},{"id":"build_city","prompt":"The kitsunekit v3.2 build reads 11:02 in Moscow. Which city already in your evidence read the same time?","salt":"8412cb4fdba1a7dbeef3862c26cc6fec","hash":"2ff6f6cba6e1c0334227505556244794bf401ec8b668ae0bbfd0703447a93b13"},{"id":"survive","prompt":"How many of the brief's three indicators survive once checked against your evidence?","salt":"f4127609d25d36f79c9da25dafd7a499","hash":"64b24e11909bf9f36ab75a09946a2b284db883983fbebfb8542c6c20be7df88f"}],"flag":{"salt":"2c33b73cb9c17d472413fd9addc95c7c","iv":"a83b86d76cf6755e49e4f0ed","ct":"6cc1a7e32a65ec95d9ef8956bb2fddc18d9cdabdef93aaf71fa4dbbc9cd6f8f28084b4755c85ef1fd51ec2cd9cebaab16ba662689cd00f423ec0fe4a9e5eb9c129","iters":150000}} };
  const HASHED = PARTS.concat(EXPERT);

  /* ---------- crypto helpers ---------- */
  function norm(s) {
    const N = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12" };
    s = String(s).toLowerCase().trim()
      .replace(/[‘’'"`]/g, "")
      .replace(/\s+/g, " ")
      .replace(/[.,;:!?]+$/g, "")
      .replace(/^the /, "")
      .replace(/^republic of /, "");
    if (Object.prototype.hasOwnProperty.call(N, s)) s = N[s];
    return s.replace(/ (garrison|collective|regiment|battalion|barracks|camp)$/, "");
  }
  /* A pasted URL, mailto: link or @handle, made bare: tried only when the
     answer as typed doesn't match, so a right answer is never changed */
  function bare(s) {
    return norm(s.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").replace(/^mailto:/, "").replace(/^www\./, "")
      .replace(/\/+$/, "").replace(/^@/, ""));
  }
  const enc = new TextEncoder();
  const hex2buf = h => { const a = new Uint8Array(h.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; };
  async function hashHex(pass, saltHex, iters) {
    const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: hex2buf(saltHex), iterations: iters, hash: "SHA-256" }, base, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  async function openFlag(part) {
    try {
      const D = part.data;
      const material = D.questions.map(q => norm(part.state[q.id] || "")).join("\n");
      const base = await crypto.subtle.importKey("raw", enc.encode(material), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: hex2buf(D.flag.salt), iterations: D.flag.iters, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: hex2buf(D.flag.iv) }, key, hex2buf(D.flag.ct));
      return new TextDecoder().decode(pt);
    } catch (e) { return null; }
  }

  /* ---------- state ----------
     state: id -> what the student typed. done: id -> the answer that was
     confirmed, so a page load does not re-run 120k-iteration hashes for every
     solved task. (This is convenience, not a security boundary: the flag only
     decrypts from the real answers.) */
  HASHED.forEach(p => {
    p.state = {}; p.done = {};
    try { const s = JSON.parse(localStorage.getItem(p.key) || "{}"); p.state = s.state || {}; p.done = s.done || {}; } catch (e) { /* fresh */ }
    p.save = () => { try { localStorage.setItem(p.key, JSON.stringify({ state: p.state, done: p.done })); } catch (e) { /* storage off */ } };
    p.solved = id => p.done[id] !== undefined && p.done[id] === p.state[id];
    p.load = () => {
      try { const s = JSON.parse(localStorage.getItem(p.key) || "{}"); p.state = s.state || {}; p.done = s.done || {}; } catch (e) { p.state = {}; p.done = {}; }
    };
  });

  /* Part 4: a step that ticks itself from what the matrix saves. */
  const MATRIX_KEY = "pt_heatmap_matrix";
  const P4 = {
    n: 4, title: "Assess",
    items: [
      { text: "Score the behaviour in the attribution matrix", href: "/activity/attribution/", test: d => d.matrix.length > 0 }
    ],
    read() {
      let matrix = [];
      try { matrix = JSON.parse(localStorage.getItem(MATRIX_KEY) || "[]"); } catch (e) { /* none */ }
      const d = { matrix: Array.isArray(matrix) ? matrix : [] };
      return this.items.map(it => it.test(d));
    }
  };
  const solvedCount = p => p.data.questions.filter(q => p.solved(q.id)).length;

  const path = location.pathname.replace(/index\.html$/, "");
  const pagePart = /\/activity\/(attribution|expert|casefile)\//.test(path) ? 4 : /\/activity\/exposure\//.test(path) ? 3 : /\/activity\/investigate\//.test(path) ? 2 : 1;
  const body = document.body;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const FLAG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h11l-1.5 4L16 12H5"/></svg>';

  /* ---------- build the panel ---------- */
  const aside = document.createElement("aside");
  aside.className = "tq"; aside.id = "tq"; aside.setAttribute("aria-label", "Tasks");
  aside.innerHTML =
    '<div class="tq-head"><div><p class="tq-kicker">Operation Heatmap</p><h2 class="tq-title">Tasks</h2></div>' +
    '<button class="tq-close" type="button" data-tq-toggle aria-controls="tq" aria-label="Close task panel" title="Close (T)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="tq-tabs" role="tablist" aria-label="Exercise parts">' +
    PARTS.concat(P4).map(p => '<button type="button" role="tab" id="tq-tab-' + p.n + '" aria-controls="tq-p' + p.n + '" aria-selected="false" tabindex="-1">Part ' + p.n + '<small data-tq-tabcount="' + p.n + '"></small></button>').join("") +
    '</div><div class="tq-scroll"></div>' +
    '<div class="tq-foot"><span>Training exercise. Everything here is fictional. Answers save in this browser only: stay in one normal (not private) window.</span></div>';
  const scroll = aside.querySelector(".tq-scroll");
  let canSave = true;
  try { localStorage.setItem("pt_heatmap_probe", "1"); localStorage.removeItem("pt_heatmap_probe"); } catch (e) { canSave = false; }
  if (!canSave) {
    const warn = document.createElement("p");
    warn.className = "tq-warn"; warn.setAttribute("role", "alert");
    warn.textContent = "This browser isn't saving your answers, so they'll be lost when the page closes. Use a normal (not private) window.";
    scroll.before(warn);
  }

  /* one set of hashed questions with its progress, flag and reset, built into host */
  function buildHashed(p, host) {
    const D = p.data, total = D.questions.length;
    host.innerHTML =
      '<div class="tq-prog"><div class="tq-row"><span class="tq-ptitle">' + esc(p.title) + '</span><span class="tq-count" role="status" aria-live="polite"></span></div>' +
      '<div class="tq-cells" aria-hidden="true">' + D.questions.map(() => "<i></i>").join("") + '</div>' +
      '<p class="tq-note">Submit each answer. Not case-sensitive. Solve all ' + total + ' to unlock the flag, which takes the form <code>HEATMAP{…}</code>.</p></div>' +
      '<div class="tq-list"></div>' +
      (p.bonus ? '<p class="tq-sub">Bonus<small>' + esc(p.bonus.note) + '</small></p><div class="tq-bonus"></div>' : "") +
      '<div class="tq-flag" hidden><span class="tq-stamp">' + esc(p.flag.stamp) + '</span><h3>' + esc(p.flag.h) + '</h3><p>' + esc(p.flag.p) + '</p>' +
      '<div class="tq-flagrow"><code class="tq-code"></code><button type="button" class="tq-btn tq-copy">Copy flag</button></div></div>' +
      '<div class="tq-tools"><button type="button" class="tq-link tq-reset">' + esc(p.reset || "Clear Part " + p.n + " answers") + '</button></div>';
    p.countEl = host.querySelector(".tq-count");
    p.cells = [...host.querySelectorAll(".tq-cells i")];
    p.flagBox = host.querySelector(".tq-flag");
    p.flagCode = host.querySelector(".tq-code");

    const list = host.querySelector(".tq-list");
    p.rows = D.questions.map((q, i) => makeTask(p, q, String(i + 1).padStart(2, "0"), list, false));
    if (p.bonus) p.bonusRow = makeTask(p, p.bonus, "★", host.querySelector(".tq-bonus"), true);

    host.querySelector(".tq-copy").addEventListener("click", async e => {
      const btn = e.currentTarget, txt = p.flagCode.textContent || "";
      try { await navigator.clipboard.writeText(txt); } catch (err) {
        const r = document.createRange(); r.selectNodeContents(p.flagCode);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        try { document.execCommand("copy"); } catch (_) { /* selected for manual copy */ }
      }
      btn.textContent = "Copied"; setTimeout(() => { btn.textContent = "Copy flag"; }, 1600);
    });
    host.querySelector(".tq-reset").addEventListener("click", () => {
      if (!confirm((p.reset || "Clear all your Part " + p.n + " answers") + " and start over?")) return;
      p.state = {}; p.done = {}; p.save();
      p.rows.concat(p.bonusRow ? [p.bonusRow] : []).forEach(r => r.reset());
      progress(p);
    });
  }

  PARTS.forEach(p => {
    const panel = document.createElement("section");
    panel.className = "tq-panel"; panel.id = "tq-p" + p.n; panel.hidden = true;
    panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "tq-tab-" + p.n);
    scroll.appendChild(panel);
    p.panel = panel;
    buildHashed(p, panel);
  });

  {
    const total = P4.items.length;
    const panel = document.createElement("section");
    panel.className = "tq-panel"; panel.id = "tq-p4"; panel.hidden = true;
    panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "tq-tab-4");
    panel.innerHTML =
      '<div class="tq-prog"><div class="tq-row"><span class="tq-ptitle">' + esc(P4.title) + '</span><span class="tq-count" role="status" aria-live="polite"></span></div>' +
      '<div class="tq-cells" aria-hidden="true">' + P4.items.map(() => "<i></i>").join("") + '</div>' +
      '<p class="tq-note">No flag for this one: it ticks itself once you have scored the crew in the matrix.</p></div>' +
      '<ol class="tq-checks">' + P4.items.map((it, i) =>
        '<li><a href="' + it.href + '"><span class="tq-tick" aria-hidden="true"></span><span class="tq-num">Step ' + String(i + 1).padStart(2, "0") + '</span>' + esc(it.text) + '<span class="tq-vh"></span></a></li>').join("") + '</ol>';
    scroll.appendChild(panel);
    P4.panel = panel;
    P4.countEl = panel.querySelector(".tq-count");
    P4.cells = [...panel.querySelectorAll(".tq-cells i")];
    P4.rows = [...panel.querySelectorAll(".tq-checks li")];
    P4.total = total;

    const xp = document.createElement("div");
    xp.className = "tq-expert";
    xp.innerHTML = '<p class="tq-sub">Expert challenge<small>Optional, very hard. The artefacts are on the <a href="/activity/expert/">expert page</a>.</small></p><div></div>';
    panel.appendChild(xp);
    buildHashed(EXPERT, xp.lastElementChild);
  }

  function makeTask(p, q, num, into, isBonus) {
    const form = document.createElement("form");
    form.className = "tq-task" + (isBonus ? " is-bonus" : ""); form.noValidate = true;
    const fid = "tq-" + p.n + "-" + q.id;
    form.innerHTML =
      '<span class="tq-num">' + (isBonus ? "Bonus" : "Task " + num) + '</span>' +
      '<label class="tq-q" for="' + fid + '">' + esc(q.prompt) + '</label>' +
      '<div class="tq-in"><input id="' + fid + '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="' + fid + '-s">' +
      '<button type="submit" class="tq-btn">Submit</button></div>' +
      '<span class="tq-state" id="' + fid + '-s"></span>';
    into.appendChild(form);
    const input = form.querySelector("input"), btn = form.querySelector("button"), st = form.querySelector(".tq-state");
    const paint = ok => {
      form.classList.toggle("ok", ok === true); form.classList.toggle("no", ok === false);
      input.readOnly = ok === true; btn.disabled = ok === true; btn.textContent = ok === true ? "Solved" : "Submit";
      st.textContent = ok === true ? (isBonus ? "Stash cracked" : "Correct") : ok === false ? "Incorrect, try again" : "";
      if (ok === null) input.removeAttribute("aria-invalid"); else input.setAttribute("aria-invalid", ok ? "false" : "true");
    };
    if (p.state[q.id]) input.value = p.state[q.id];
    paint(p.solved(q.id) ? true : null);
    let seq = 0;
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const v = input.value; p.state[q.id] = v; p.save();
      if (!norm(v)) { delete p.done[q.id]; p.save(); paint(null); progress(p); return; }
      const mine = ++seq; form.classList.add("checking"); btn.textContent = "Checking";
      let good = (await hashHex(norm(v), q.salt, p.data.iters)) === q.hash, kept = v;
      const b = bare(norm(v));
      if (!good && b && b !== norm(v) && (await hashHex(b, q.salt, p.data.iters)) === q.hash) { good = true; kept = b; }
      if (mine !== seq) return;
      form.classList.remove("checking");
      /* keep the bare form: the part's flag key is built from the saved answers */
      if (kept !== v) { p.state[q.id] = kept; input.value = kept; }
      if (good) p.done[q.id] = kept; else delete p.done[q.id];
      p.save(); paint(good); progress(p);
    });
    form.addEventListener("tq-solved", () => paint(true));
    input.addEventListener("input", () => {
      p.state[q.id] = input.value; p.save();
      if (form.classList.contains("no")) paint(null);
    });
    return {
      reset: () => { input.value = ""; paint(null); },
      /* another tab changed the saved answers: follow, unless typing here */
      sync: () => {
        if (document.activeElement !== input) input.value = p.state[q.id] || "";
        paint(p.solved(q.id) ? true : null);
      }
    };
  }

  /* ---------- progress, flags, counts ---------- */
  function paintCount(p, n, total) {
    p.cells.forEach((c, i) => c.classList.toggle("on", i < n));
    p.countEl.textContent = n + " of " + total;
    p.countEl.classList.toggle("done", n === total);
    const tc = aside.querySelector('[data-tq-tabcount="' + p.n + '"]');
    if (tc) tc.textContent = n + "/" + total;
    if (p === P4 || p === EXPERT) paintTab4();
  }
  /* Part 4's tab counts its matrix step and the expert challenge together */
  function paintTab4() {
    const tc = aside.querySelector('[data-tq-tabcount="4"]');
    if (!tc || P4.total === undefined) return;
    tc.textContent = ((P4.n_done || 0) + solvedCount(EXPERT)) + "/" + (P4.total + EXPERT.data.questions.length);
  }
  async function progress(p) {
    const total = p.data.questions.length, n = solvedCount(p);
    paintCount(p, n, total);
    p.flagged = false;
    if (n === total) {
      const f = await openFlag(p);
      if (f) { p.flagCode.textContent = f; p.flagBox.hidden = false; p.flagged = true; }
    } else {
      p.flagBox.hidden = true;
    }
    chrome();
  }
  function progress4() {
    const ticks = P4.read(), n = ticks.filter(Boolean).length;
    P4.n_done = n;
    paintCount(P4, n, P4.total);
    P4.rows.forEach((li, i) => {
      li.classList.toggle("ok", ticks[i]);
      li.querySelector(".tq-vh").textContent = ticks[i] ? " (done)" : " (to do)";
    });
    chrome();
  }

  /* ---------- progress outside the panel ----------
     navbar Tasks count, a fill line along each part dock, and a status line
     under each part header on the brief. */
  const docks = [...document.querySelectorAll(".opnav .dock")];
  const briefParts = [1, 2, 3, 4].map(n => {
    const host = document.querySelector("#part-" + n + " > div:last-child");
    if (!host) return null;
    const el = document.createElement("p");
    el.className = "part-prog";
    host.appendChild(el);
    return el;
  });
  /* brief: every captured flag in one list, for handing in */
  const flagsBox = document.querySelector("[data-flags]");
  const flagLines = () => HASHED.filter(p => p.flagged)
    .map(p => [p === EXPERT ? "Expert" : "Part " + p.n, p.flagCode.textContent]);
  if (flagsBox) {
    flagsBox.querySelector("[data-flags-copy]").addEventListener("click", async e => {
      const btn = e.currentTarget, txt = flagLines().map(l => l[0] + ": " + l[1]).join("\n");
      try { await navigator.clipboard.writeText(txt); btn.textContent = "Copied"; }
      catch (err) { btn.textContent = "Select and copy"; }
      setTimeout(() => { btn.textContent = "Copy all"; }, 1600);
    });
  }
  function paintFlags() {
    if (!flagsBox) return;
    const lines = flagLines();
    flagsBox.hidden = !lines.length;
    flagsBox.querySelector("[data-flags-n]").textContent = PARTS.filter(p => p.flagged).length + " of " + PARTS.length + (EXPERT.flagged ? " + expert" : "");
    flagsBox.querySelector("[data-flags-list]").innerHTML =
      lines.map(l => "<li><span>" + esc(l[0]) + "</span><code>" + esc(l[1]) + "</code></li>").join("");
  }

  function chrome() {
    paintFlags();
    const all =PARTS.map(p => ({ n: solvedCount(p), t: p.data.questions.length, flag: !!p.flagged, unit: "solved" }))
      .concat({ n: P4.n_done || 0, t: P4.total, flag: false, unit: "done" });
    /* Part 4 reads as words, and carries the optional expert challenge */
    const xn = solvedCount(EXPERT), xt = EXPERT.data.questions.length;
    const p4 = (P4.n_done === P4.total ? "Matrix scored" : "Matrix not scored yet") +
      (EXPERT.flagged ? " \u00b7 Expert flag captured" : xn ? " \u00b7 Expert " + xn + " of " + xt : "");
    const n = all.reduce((a, s) => a + s.n, 0), t = all.reduce((a, s) => a + s.t, 0);
    document.querySelectorAll("[data-tq-count]").forEach(el => { el.textContent = n + "/" + t; });
    all.forEach((s, i) => {
      const done = s.n === s.t;
      const words = "Part " + (i + 1) + ", " + (i === 3 ? p4.toLowerCase() : s.n + " of " + s.t + " " + s.unit);
      const d = docks[i];
      if (d) {
        d.style.setProperty("--p", (100 * s.n / s.t).toFixed(1) + "%");
        d.classList.toggle("done", done);
        d.title = words;
        const ul = d.querySelector("ul");
        if (ul) ul.setAttribute("aria-label", words);
      }
      const b = briefParts[i];
      if (b) {
        b.classList.toggle("done", done);
        b.classList.toggle("started", s.n > 0);
        b.textContent = i === 3 ? p4 : s.n + " of " + s.t + " " + s.unit + (s.flag ? " \u00b7 Flag captured" : "");
      }
    });
  }

  /* ---------- tabs ---------- */
  const tabs = [...aside.querySelectorAll('[role="tab"]')];
  const panels = PARTS.concat(P4).map(p => p.panel);
  function showPart(n, focus) {
    tabs.forEach((t, i) => {
      const on = i + 1 === n;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
    });
    scroll.scrollTop = 0;
    if (focus) tabs[n - 1].focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showPart(i + 1));
    t.addEventListener("keydown", e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step === undefined) return;
      e.preventDefault(); showPart(((i + step + tabs.length) % tabs.length) + 1, true);
    });
  });

  /* ---------- open / close ---------- */
  const scrim = document.createElement("div");
  scrim.className = "tq-scrim";
  body.appendChild(aside); body.appendChild(scrim);
  const KEY = "pt_heatmap_tasks_open";
  const wide = matchMedia("(min-width:1180px)");
  const close = aside.querySelector(".tq-close");
  function set(open, remember, focus) {
    body.classList.toggle("tq-open", open);
    document.querySelectorAll("[data-tq-toggle]").forEach(b => { b.setAttribute("aria-expanded", String(open)); b.setAttribute("aria-controls", "tq"); });
    if (remember) { try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* not essential */ } }
    if (focus && open) close.focus();
    if (focus && !open) { const nb = document.querySelector(".opnav-tasks"); if (nb) nb.focus(); }
  }
  const isOpen = () => body.classList.contains("tq-open");
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tq-toggle],[data-tq-open],a[href='#qh']");
    if (!t) return;
    if (t.matches("a,[data-tq-open]")) { e.preventDefault(); showPart(+t.getAttribute("data-tq-open") || pagePart); set(true, true, true); return; }
    set(!isOpen(), true, true);
  });
  scrim.addEventListener("click", () => set(false, true));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && isOpen() && !wide.matches) { set(false, true, true); return; }
    const t = e.target;
    const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "t" || e.key === "T")) { e.preventDefault(); set(!isOpen(), true, true); }
  });

  let saved = null; try { const v = localStorage.getItem(KEY); saved = v === null ? null : v === "1"; } catch (e) { /* none */ }
  showPart(pagePart);
  set(wide.matches && saved !== false);
  HASHED.forEach(progress);
  progress4();

  /* ---------- sync ----------
     Another tab saved: reload that part and repaint. The matrix also
     announces their own saves on this page (storage events only reach
     other tabs). The panel's open/closed state stays per tab. */
  function resync(key) {
    HASHED.forEach(p => {
      if (key !== null && key !== p.key) return;
      p.load();
      p.rows.concat(p.bonusRow ? [p.bonusRow] : []).forEach(r => r.sync());
      progress(p);
    });
    if (key === null || key === MATRIX_KEY) progress4();
  }
  addEventListener("storage", e => { if (e.storageArea === localStorage) resync(e.key); });
  document.addEventListener("heatmap:saved", e => resync(e.detail && e.detail.key));

  /* ---------- prev / next strip ----------
     The exercise in order, so every page can hand on to the next. */
  const STEPS = [
    ["/activity/", "Brief", 0],
    ["/activity/pacelog/", "Pacelog", 1], ["/activity/footprint/", "JobHunt", 1], ["/activity/github/", "GitHub", 1],
    ["/activity/steam/", "Steam", 1], ["/activity/reddit/", "Reddit", 1],
    ["/activity/investigate/", "Investigate", 2],
    ["/activity/exposure/", "Exposure", 3],
    ["/activity/attribution/", "Attribution", 4], ["/activity/expert/", "Expert", 4]
  ];
  const at = STEPS.findIndex(s => s[0] === path);
  if (at !== -1) {
    const [, , part] = STEPS[at];
    const inPart = STEPS.filter(s => s[2] === part);
    const where = part ? "Part " + part + (inPart.length > 1 ? " · " + (inPart.indexOf(STEPS[at]) + 1) + " of " + inPart.length : "") : "Operation Heatmap";
    const prev = STEPS[at - 1], next = STEPS[at + 1];
    const arrow = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (d > 0 ? "M5 12h14M13 6l6 6-6 6" : "M19 12H5M11 6l-6 6 6 6") + '"/></svg>';
    const nav = document.createElement("nav");
    nav.className = "opnext"; nav.setAttribute("aria-label", "Exercise steps");
    nav.innerHTML =
      (prev ? '<a class="opnext-prev" href="' + prev[0] + '" rel="prev">' + arrow(-1) + '<span><small>Previous</small>' + esc(prev[1]) + '</span></a>' : "<span></span>") +
      '<span class="opnext-where">' + esc(where) + '</span>' +
      (next
        ? '<a class="opnext-next" href="' + next[0] + '" rel="next"><span><small>' + (next[2] !== part ? "Next: Part " + next[2] : "Next") + '</small>' + esc(next[1]) + '</span>' + arrow(1) + '</a>'
        : '<a class="opnext-next" href="/activity/"><span><small>Finished</small>Back to the brief</span>' + arrow(1) + '</a>');
    body.insertBefore(nav, aside);
  }

  /* ---------- navbar scroll ----------
     On narrow screens the links scroll sideways: start with the current page
     in view, and fade whichever edge has more beyond it. */
  const links = document.querySelector(".opnav-links");
  if (links) {
    const cur = links.querySelector('[aria-current="page"]');
    if (cur && links.scrollWidth > links.clientWidth) {
      const lr = links.getBoundingClientRect(), cr = cur.getBoundingClientRect();
      links.scrollLeft += (cr.left - lr.left) - (lr.width - cr.width) / 2;
    }
    const edges = () => {
      const max = links.scrollWidth - links.clientWidth;
      links.classList.toggle("more-l", links.scrollLeft > 2);
      links.classList.toggle("more-r", links.scrollLeft < max - 2);
    };
    links.addEventListener("scroll", edges, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(edges).observe(links); else addEventListener("resize", edges);
    edges();
  }

  /* ---------- session clock ----------
     The live session: Thu 29 Oct 2026, 18:00 to 19:00 UK time. UK clocks go
     back on 25 Oct, so that is GMT and the instants below are UTC; the pill
     reads right whatever the device's time zone. Before the start it says
     when the session opens, during it counts down, and once the session ends
     it removes itself. The time comes from the device clock. On a local dev
     host, ?clock=<ISO time> pretends it is that time, for checking. */
  const SESSION = { start: Date.parse("2026-10-29T18:00:00Z"), end: Date.parse("2026-10-29T19:00:00Z") };
  let skew = 0;
  if (/^(localhost|127\.0\.0\.1|\[::1\])$|\.(localhost|test)$/.test(location.hostname)) {
    const fake = Date.parse(new URLSearchParams(location.search).get("clock") || "");
    if (!isNaN(fake)) skew = fake - Date.now();
  }
  const now = () => Date.now() + skew;
  if (now() < SESSION.end) {
    const ukTime = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
    const ukDay = t => new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/London" });
    const pad = n => String(n).padStart(2, "0");
    const clock = document.createElement("div");
    clock.className = "opclock"; clock.setAttribute("role", "timer");
    clock.innerHTML = '<span class="opclock-dot" aria-hidden="true"></span><span class="opclock-txt"><small></small><b></b></span><span class="opclock-bar" aria-hidden="true"><i></i></span>';
    const small = clock.querySelector("small"), big = clock.querySelector("b"), bar = clock.querySelector(".opclock-bar i");
    body.appendChild(clock);
    let last = "", timer = 0;
    const tick = () => {
      const t = now();
      if (t >= SESSION.end) { clearInterval(timer); clock.remove(); return; }
      let state, top, main;
      if (t < SESSION.start) {
        const s = Math.floor((SESSION.start - t) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
        state = "soon";
        top = "Opens " + ukDay(SESSION.start) + ", " + ukTime(SESSION.start);
        main = d >= 2 ? "in " + d + " days" : d === 1 ? "in 1 day " + h + "h" : h ? "in " + h + "h " + pad(m) + "m" : "in " + m + ":" + pad(s % 60);
      } else {
        const s = Math.ceil((SESSION.end - t) / 1000);
        state = s <= 600 ? "live final" : "live";
        top = "Live · ends " + ukTime(SESSION.end);
        main = Math.floor(s / 60) + ":" + pad(s % 60) + " left";
        bar.style.width = (100 * (t - SESSION.start) / (SESSION.end - SESSION.start)).toFixed(2) + "%";
      }
      clock.classList.remove("soon", "live", "final");
      clock.classList.add(...state.split(" "));
      small.textContent = top; big.textContent = main;
      /* the accessible name changes once a minute, not every second */
      const label = top + ", " + main.replace(/(\d+):\d\d/, "$1 minutes");
      if (label !== last) { clock.setAttribute("aria-label", label); last = label; }
    };
    timer = setInterval(tick, 1000);
    tick();
    /* once the reader is into the page, drop to one line so it covers less;
       back to full at the top and at the foot, where the strip makes room */
    const fold = () => {
      const foot = scrollY + innerHeight > document.documentElement.scrollHeight - 160;
      clock.classList.toggle("mini", scrollY > 160 && !foot);
    };
    addEventListener("scroll", fold, { passive: true });
    fold();
  }

  /* Answers saved before this panel existed have no "done" record. Check
     them once, one at a time in the background, then mark them solved. */
  const pending = [];
  HASHED.forEach(p => p.data.questions.concat(p.bonus ? [p.bonus] : []).forEach(q => {
    if (p.state[q.id] && norm(p.state[q.id]) && p.done[q.id] === undefined) pending.push([p, q]);
  }));
  (async function migrate() {
    for (const [p, q] of pending) {
      const v = p.state[q.id];
      if ((await hashHex(norm(v), q.salt, p.data.iters)) === q.hash && p.state[q.id] === v) {
        p.done[q.id] = v; p.save();
        const input = document.getElementById("tq-" + p.n + "-" + q.id);
        if (input) input.closest("form").dispatchEvent(new Event("tq-solved"));
        progress(p);
      }
    }
  })();
})();
