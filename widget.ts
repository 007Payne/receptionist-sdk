import css from "./widget.css";
type Command =
  { label: string; run: () => void | Promise<void> } | { clarify: string };
type Reply = { answer: string; target?: string; action?: string; en?: boolean };
type Config = {
  name: string;
  welcome: string;
  questions: string[];
  voice: boolean;
};
type Mic = {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: () => void;
  onend: () => void;
};
const script = document.currentScript as HTMLScriptElement;
const base = new URL(script.src).origin;
const id = script.dataset.siteId;
const inline = document.getElementById(script.dataset.inline || "");
const actions = new Map<string, (message: string) => Command | null>();
const win = window as Window & {
  SpeechRecognition?: new () => Mic;
  webkitSpeechRecognition?: new () => Mic;
  Receptionist?: unknown;
};
const visitorLang = navigator.language.startsWith("en") ? "en-US" : "fr-FR";
const avatar = base + "/avatar.webp";

async function api(path: string, data: object) {
  const resp = await fetch(base + "/api/widget/" + path, {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, ...data }),
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) throw Error(String(resp.status));
  return resp.json();
}

async function start() {
  if (!id) return;
  const host = document.createElement("receptionist-host");
  const root = host.attachShadow({ mode: "open" });
  const config: Config = await api("config", {});
  const get = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!;
  root.innerHTML = `<style>${css}</style>
 <button class="launcher" hidden><img alt=""><i></i><span></span></button>
 <section class="shell" aria-label="Assistant virtuel">
 <div class="top"><div class="identity"><img alt=""><i></i><span></span></div>
 <button class="sound" aria-label="Activer le son" title="Activer le son">${ICONS["volume-off"]}</button>
 <button class="close" aria-label="Réduire">${ICONS.minus}</button></div>
 <div class="foot">
 <div class="welcome"><div class="ring"><b></b><b></b><b></b><b></b><b></b></div><div><strong></strong><div></div></div></div>
 <div class="log" role="log" aria-live="polite"></div><div class="choices"></div>
 <form><input aria-label="Votre question" maxlength="500" placeholder="Écrivez votre message…" required autocomplete="off">
 <button class="mic" type="button" aria-label="Dicter un message" title="Dicter un message">${ICONS.microphone}</button>
 <button class="send" aria-label="Envoyer" hidden>${ICONS["arrow-up"]}</button></form></div></section>
 <div hidden class="halo"></div><div class="prompt" role="status" hidden><img alt=""><span></span><button aria-label="Arrêter le guidage">${ICONS.x}</button></div>`;
  root.querySelectorAll("img").forEach((img) => (img.src = avatar));
  const panel = get(".shell"),
    launcher = get("button.launcher"),
    log = get(".log"),
    choices = get(".choices");
  const input = get<HTMLInputElement>("input"),
    sound = get("button.sound"),
    mic = get("button.mic"),
    send = get("button.send");
  const halo = get(".halo"),
    prompt = get(".prompt"),
    close = get("button.close");
  get(".identity span").textContent = config.name;
  get(".launcher span").textContent = config.name;
  get(".welcome strong").textContent = config.welcome.split("\n")[0];
  get(".welcome strong + div").textContent = config.welcome
    .split("\n")
    .slice(1)
    .join(" ");
  let enabled = false,
    reading = false,
    waiting = false,
    step = 0,
    recognizer: Mic | null = null,
    previous = "";
  let lang = visitorLang,
    away = false;
  const synth = window.speechSynthesis;
  function silence() {
    if (reading) synth?.cancel();
    reading = false;
    panel.classList.remove("speaking");
  }
  function speak(text: string) {
    silence();
    if (!enabled || !synth) return;
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = lang;
    voice.onend = voice.onerror = () => {
      reading = false;
      panel.classList.remove("speaking");
    };
    reading = true;
    panel.classList.add("speaking");
    synth.speak(voice);
  }
  function audio(value: boolean) {
    enabled = value && config.voice && !!synth;
    sound.innerHTML = ICONS[enabled ? "volume" : "volume-off"];
    sound.title = enabled ? "Couper le son" : "Activer le son";
    sound.setAttribute("aria-label", sound.title);
    if (!enabled) silence();
  }
  sound.hidden = !config.voice || !synth;
  sound.onclick = () => {
    audio(!enabled);
    speak(log.lastElementChild?.textContent || config.welcome);
  };
  function update() {
    send.hidden = config.voice && !input.value.trim();
    mic.hidden = !send.hidden;
  }
  input.oninput = update;
  update();
  function message(text: string, me = false) {
    const el = document.createElement("p");
    el.textContent = text;
    if (me) el.className = "me";
    log.append(el);
    if (log.childElementCount > 40) log.firstChild?.remove();
    log.scrollTop = log.scrollHeight;
    return el;
  }
  function choice(label: string, fn: () => void) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = fn;
    choices.append(b);
  }
  function suggestions() {
    choices.replaceChildren();
    for (const q of config.questions) choice(q, () => ask(q));
  }
  function open() {
    launcher.hidden = true;
    panel.hidden = false;
    panel.classList.add("chat");
    if (inline && innerWidth > 760) inline.scrollIntoView({ block: "center" });
    log.scrollTop = log.scrollHeight;
    input.focus({ preventScroll: true });
  }
  function minimize() {
    recognizer?.abort();
    silence();
    panel.classList.remove("chat");
    panel.hidden = !inline;
    launcher.hidden = !!inline && !away;
  }
  function stop() {
    cancelAnimationFrame(step);
    halo.hidden = prompt.hidden = true;
    silence();
  }
  function guide(target: string, text: string) {
    const el =
      document.getElementById(target) ||
      Array.from(
        document.querySelectorAll<HTMLElement>("[data-avatar-id]"),
      ).find((e) => e.dataset.avatarId === target);
    if (!el || !el.getClientRects().length) {
      message("Cet élément est absent de la page.");
      return;
    }
    minimize();
    stop();
    launcher.hidden = true;
    el.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    get(".prompt span").textContent = text;
    halo.hidden = prompt.hidden = false;
    const track = () => {
      if (!el.isConnected || !el.getClientRects().length) {
        finish();
        return;
      }
      const r = el.getBoundingClientRect();
      Object.assign(halo.style, {
        top: r.top - 6 + "px",
        left: r.left - 6 + "px",
        width: r.width + 12 + "px",
        height: r.height + 12 + "px",
      });
      prompt.style.top = r.top > innerHeight - r.bottom ? "14px" : "auto";
      prompt.style.bottom = r.top > innerHeight - r.bottom ? "auto" : "14px";
      step = requestAnimationFrame(track);
    };
    const finish = () => {
      stop();
      launcher.hidden = !!inline && !away;
      el.removeEventListener("click", finish);
    };
    get(".prompt button").onclick = finish;
    el.addEventListener("click", finish, { once: true });
    track();
  }
  async function ask(raw: string) {
    const q = raw.trim().slice(0, 500);
    if (!q || waiting) return;
    if (!prompt.hidden) get<HTMLButtonElement>(".prompt button").click();
    open();
    silence();
    choices.replaceChildren();
    waiting = true;
    message(q, true);
    input.value = "";
    update();
    const pending = message("…");
    try {
      const reply: Reply = await api("ask", { message: q, previous });
      previous = q;
      lang = reply.en ? "en-US" : "fr-FR";
      pending.textContent = reply.answer;
      if (!panel.classList.contains("chat")) {
        suggestions();
        return;
      }
      const cmd = reply.action && actions.get(reply.action)?.(q);
      if (cmd && "clarify" in cmd) {
        pending.textContent = cmd.clarify;
        speak(cmd.clarify);
        return;
      }
      if (reply.action && !cmd) {
        pending.textContent = reply.en
          ? "This action is unavailable. Please use the form."
          : "Cette action est indisponible. Utilisez le formulaire.";
        suggestions();
        speak(pending.textContent);
        return;
      }
      if (cmd) {
        message(cmd.label);
        choice(reply.en ? "Confirm" : "Confirmer", async () => {
          choices.replaceChildren();
          try {
            await cmd.run();
            message(
              reply.en
                ? "Ready. You can still edit the form."
                : "C’est prêt. Vous pouvez encore modifier les champs.",
            );
            minimize();
          } catch {
            message("Action indisponible.");
          }
          suggestions();
        });
        choice(reply.en ? "Cancel" : "Annuler", () => {
          message(reply.en ? "Cancelled." : "Action annulée.");
          suggestions();
        });
      } else if (reply.target) guide(reply.target, reply.answer);
      else suggestions();
      speak(cmd ? cmd.label : reply.answer);
    } catch (error) {
      pending.textContent = String(error).includes("429")
        ? "Trop de demandes. Réessayez dans une minute."
        : "Connexion interrompue. Réessayez dans un instant.";
      choice("Réessayer", () => ask(q));
    } finally {
      waiting = false;
      log.scrollTop = log.scrollHeight;
    }
  }
  get("form").onsubmit = (e) => {
    e.preventDefault();
    ask(input.value);
  };
  function listen() {
    if (recognizer) {
      recognizer.abort();
      return;
    }
    const Speech = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Speech) {
      message("Dictée indisponible ici. Écrivez votre message ci-dessous.");
      return;
    }
    silence();
    const rec = (recognizer = new Speech());
    rec.lang = lang;
    rec.onresult = (e) => {
      if (recognizer === rec) {
        audio(true);
        ask(e.results[0][0].transcript);
      }
    };
    rec.onerror = () =>
      message(
        "Je n’ai pas entendu de message. Vérifiez le micro ou écrivez-moi.",
      );
    rec.onend = () => {
      recognizer = null;
      panel.classList.remove("listening");
      input.placeholder = "Écrivez votre message…";
      mic.setAttribute("aria-label", "Dicter un message");
    };
    try {
      rec.start();
      panel.classList.add("listening");
      input.placeholder = "Je vous écoute…";
      mic.setAttribute("aria-label", "Arrêter la dictée");
    } catch {
      rec.onend();
      message("Micro indisponible.");
    }
  }
  mic.onclick = () => {
    open();
    listen();
  };
  launcher.onclick = open;
  close.onclick = minimize;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!prompt.hidden) get<HTMLButtonElement>(".prompt button").click();
      else minimize();
    }
  });
  if (inline) {
    panel.classList.add("inline");
    new IntersectionObserver(([entry]) => {
      away = entry.boundingClientRect.bottom < 1;
      launcher.hidden = !away || !prompt.hidden;
    }).observe(inline);
  }
  (inline || document.body).append(host);
  message(config.welcome);
  suggestions();
  minimize();
  if (script.dataset.open === "true") open();
  window.addEventListener("receptionist:open", (e) => {
    const text = (e as CustomEvent).detail;
    if (typeof text === "string" && text) ask(text);
    else {
      open();
      if (config.voice) {
        audio(true);
        speak(config.welcome);
      }
    }
  });
}
win.Receptionist = {
  registerAction: (key: string, prepare: (message: string) => Command | null) =>
    actions.set(key, prepare),
};
start().catch(() => {
  if (inline)
    inline.textContent =
      "Accueil indisponible. Rechargez la page pour réessayer.";
});
