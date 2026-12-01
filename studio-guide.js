(() => {
  const main = document.querySelector("main");
  if (!main || document.getElementById("aj-site-guide")) return;

  const root = document.createElement("aside");
  root.className = "aj-site-guide";
  root.id = "aj-site-guide";
  root.innerHTML = `
    <section class="aj-guide-panel" id="aj-guide-panel" role="dialog" aria-label="AJ Studio Guide" hidden>
      <header class="aj-guide-header">
        <span class="aj-guide-mark" aria-hidden="true">AJ</span>
        <span class="aj-guide-title"><strong>AJ Studio Guide</strong><small>Your next step, made clearer</small></span>
        <button class="aj-guide-close" type="button" aria-label="Close guide">×</button>
      </header>
      <div class="aj-guide-thread" id="aj-guide-thread" role="log" aria-live="polite" aria-relevant="additions text"></div>
      <nav class="aj-guide-shortcuts" aria-label="Suggested questions">
        <button type="button" data-question="What services does AJ Creators offer?">Services</button>
        <button type="button" data-question="What are the starting prices?">Pricing</button>
        <button type="button" data-question="How does a project get started?">Project steps</button>
      </nav>
      <form class="aj-guide-composer" id="aj-guide-form">
        <textarea class="aj-guide-input" id="aj-guide-input" rows="1" maxlength="800" placeholder="Ask about this website…" aria-label="Ask AJ Studio Guide"></textarea>
        <button class="aj-guide-action" id="aj-guide-mic" type="button" aria-label="Dictate your question" title="Dictate your question">Talk</button>
        <button class="aj-guide-action primary" type="submit" aria-label="Send question">Send</button>
      </form>
      <div class="aj-guide-note">This guide reads only published page text. It cannot access AJ OS, visitor form entries, or private client records.</div>
    </section>
    <button class="aj-guide-launch" id="aj-guide-launch" type="button" aria-expanded="false" aria-controls="aj-guide-panel" aria-label="Open AJ Studio Guide">AJ</button>`;
  document.body.appendChild(root);

  const panel = root.querySelector("#aj-guide-panel");
  const launch = root.querySelector("#aj-guide-launch");
  const close = root.querySelector(".aj-guide-close");
  const thread = root.querySelector("#aj-guide-thread");
  const form = root.querySelector("#aj-guide-form");
  const input = root.querySelector("#aj-guide-input");
  const mic = root.querySelector("#aj-guide-mic");
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = Recognition ? new Recognition() : null;
  const synthesis = window.speechSynthesis;
  let listening = false;
  let voiceBusy = false;
  let voices = [];

  const stopVoice = () => {
    synthesis?.cancel?.();
    voiceBusy = false;
  };
  const addMessage = (text, role = "assistant") => {
    const bubble = document.createElement("div");
    bubble.className = `aj-guide-message ${role}`;
    if (role === "assistant") {
      const label = document.createElement("span");
      label.className = "aj-guide-source";
      label.textContent = "From AJ Creators website";
      bubble.appendChild(label);
    }
    const copy = document.createElement("span");
    copy.textContent = text;
    bubble.appendChild(copy);
    if (role === "assistant" && synthesis) {
      const listen = document.createElement("button");
      listen.type = "button";
      listen.className = "aj-guide-listen";
      listen.textContent = "Listen";
      listen.addEventListener("click", () => speak(text, listen));
      bubble.appendChild(document.createElement("br"));
      bubble.appendChild(listen);
    }
    thread.appendChild(bubble);
    thread.scrollTop = thread.scrollHeight;
  };

  function speak(text, button) {
    if (!synthesis || !window.SpeechSynthesisUtterance) return;
    if (voiceBusy) { stopVoice(); button.textContent = "Listen"; return; }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-US";
    utterance.rate = 0.94;
    const selectedVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.toLowerCase().split("-")[0]));
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.onstart = () => { voiceBusy = true; button.textContent = "Stop"; };
    const finish = () => { voiceBusy = false; button.textContent = "Listen"; };
    utterance.onend = finish;
    utterance.onerror = finish;
    synthesis.speak(utterance);
  }

  function visiblePageChunks() {
    const selectors = "h1,h2,h3,p,li,.service-tab,.service-display,.price-card,.step,.billing-step,.contact-method";
    const seen = new Set();
    return [...main.querySelectorAll(selectors)].flatMap((element) => {
      if (element.closest("form,[hidden],[aria-hidden='true'],script,style")) return [];
      const style = window.getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || !element.getClientRects().length) return [];
      const text = (element.innerText || element.textContent || "").replace(/\s+/g, " ").trim();
      if (text.length < 18 || text.length > 900 || seen.has(text)) return [];
      seen.add(text);
      const section = element.closest("section");
      const heading = section?.querySelector("h2,h3")?.innerText?.trim() || "AJ Creators website";
      return [{ heading: heading.slice(0, 100), text }];
    });
  }

  function answerFromWebsite(question) {
    const words = question.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s₹]/gu, " ").split(/\s+/).filter((word) => word.length > 2);
    const stop = new Set(["what", "does", "are", "the", "for", "how", "can", "you", "your", "with", "from", "this", "that", "about", "and", "does", "creators", "website"]);
    const terms = [...new Set(words.filter((word) => !stop.has(word)))];
    const lowerQuestion = question.toLowerCase();
    const boosts = [];
    if (/price|cost|budget|quote|pricing|rate/.test(lowerQuestion)) boosts.push("pricing", "price", "starting", "quote", "budget");
    if (/service|build|make|develop|offer|app|website|software|automation|ai/.test(lowerQuestion)) boosts.push("services", "app", "website", "software", "automation", "AI");
    if (/start|process|step|begin|timeline|milestone/.test(lowerQuestion)) boosts.push("process", "discover", "plan", "milestone", "launch");
    if (/portfolio|example|work|project/.test(lowerQuestion)) boosts.push("work", "project", "portfolio", "concept");
    const searchTerms = [...new Set([...terms, ...boosts.map((word) => word.toLowerCase())])];
    const chunks = visiblePageChunks().map((chunk) => {
      const haystack = `${chunk.heading} ${chunk.text}`.toLowerCase();
      const score = searchTerms.reduce((total, word) => total + (haystack.includes(word) ? (terms.includes(word) ? 3 : 1) : 0), 0);
      return { ...chunk, score };
    }).filter((chunk) => chunk.score > 0).sort((a, b) => b.score - a.score);
    const best = [];
    for (const chunk of chunks) {
      if (best.some((item) => item.text === chunk.text)) continue;
      best.push(chunk);
      if (best.length === 3) break;
    }
    if (!best.length) {
      return "I couldn't find that in the published page. Try asking about services, starting prices, project steps, or portfolio examples. This guide only reads the AJ Creators website; AJ OS records stay private.";
    }
    return `On the AJ Creators website:\n\n${best.map((item) => `${item.heading}\n${item.text}`).join("\n\n")}`;
  }

  function submitQuestion(question) {
    const clean = String(question || "").trim();
    if (!clean) return;
    stopVoice();
    addMessage(clean, "user");
    const answer = answerFromWebsite(clean);
    addMessage(answer);
  }

  launch.addEventListener("click", () => {
    panel.hidden = false;
    launch.setAttribute("aria-expanded", "true");
    if (!thread.childElementCount) {
      addMessage("I can help explain the services, project process, pricing guides, and public work shown on this website. I use only published page text.");
    }
    input.focus();
  });
  const closePanel = () => {
    stopVoice();
    if (recognition && listening) recognition.stop();
    panel.hidden = true;
    launch.setAttribute("aria-expanded", "false");
    launch.focus();
  };
  close.addEventListener("click", closePanel);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !panel.hidden) closePanel(); });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitQuestion(input.value);
    input.value = "";
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitQuestion(input.value);
      input.value = "";
    }
  });
  root.querySelectorAll("[data-question]").forEach((button) => {
    button.addEventListener("click", () => submitQuestion(button.dataset.question));
  });

  if (!recognition && mic) mic.hidden = true;
  if (recognition) {
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      input.value = [input.value.trim(), transcript].filter(Boolean).join(" ");
      input.focus();
    };
    const endListening = () => { listening = false; mic.setAttribute("aria-pressed", "false"); mic.textContent = "Talk"; };
    recognition.onerror = endListening;
    recognition.onend = endListening;
    mic.addEventListener("click", () => {
      if (listening) recognition.stop();
      else {
        try { listening = true; mic.setAttribute("aria-pressed", "true"); mic.textContent = "Listening"; recognition.start(); }
        catch (_) { endListening(); }
      }
    });
  }
  synthesis?.addEventListener?.("voiceschanged", () => { voices = synthesis.getVoices(); });
  voices = synthesis?.getVoices?.() || [];
})();
