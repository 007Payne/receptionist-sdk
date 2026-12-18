import css from "./widget.css";
import { pick, findTarget } from "./picker.ts";
import { portrait } from "./lea.ts";
type Command =
  | { label: string; completed?: string; run: () => void | Promise<void> }
  | { clarify: string };
type Reply = { answer: string; target?: string; action?: string; en?: boolean };
type Config = {
  video?: boolean;
  english?: string[];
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
const actions = new Map<
  string,
  (message: string, locale: string) => Command | null
>();
const win = window as Window & {
  SpeechRecognition?: new () => Mic;
  webkitSpeechRecognition?: new () => Mic;
  Receptionist?: unknown;
};
const visitorLang = (navigator.languages || [navigator.language])
  .find((l) => /^(fr|en)\b/i.test(l))
  ?.startsWith("fr")
  ? "fr-FR"
  : "en-US";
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
 <button class="appearance" type="button" aria-label="Portrait" aria-pressed="true"></button>
 <select aria-label="Langue / Language"><option value="fr">FR</option><option value="en">EN</option></select>
 <button class="sound" aria-label="Activer le son" title="Activer le son">${ICONS["volume-off"]}</button>
 <button class="close" aria-label="Réduire">${ICONS.minus}</button></div>
 <div class="foot">
 <div class="welcome"><div class="ring"><b></b><b></b><b></b><b></b><b></b></div><div><strong></strong><div></div></div></div>
 <div class="log" role="log" aria-live="polite"></div><div class="choices"></div>
 <form><input aria-label="Votre question" maxlength="500" placeholder="Écrivez votre message…" required autocomplete="off">
 <button class="mic" type="button" aria-label="Dicter un message" title="Dicter un message">${ICONS.microphone}</button>
 <button class="send" type="button" aria-label="Envoyer" hidden>${ICONS["arrow-up"]}</button></form></div></section>
 <div hidden class="halo"></div><div class="prompt" role="status" hidden><img alt=""><span></span><button class="ok" hidden></button><button class="exit" aria-label="Arrêter le guidage">${ICONS.x}</button></div>`;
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
  const face = portrait(),
    appearance = get<HTMLButtonElement>(".appearance");
  const animatedDefault =
    !inline && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let animated = animatedDefault;
  const thumb = get<HTMLImageElement>(".identity img");
  if (inline) panel.prepend(face);
  else thumb.before(face);
  const showAvatar = () => {
    face.hidden = !animated;
    thumb.hidden = animated;
    panel.classList.toggle("animated", animated);
    appearance.textContent = animated ? "Photo" : "Avatar";
    appearance.setAttribute("aria-pressed", String(animated));
    appearance.title = animated ? "Photo" : "Avatar";
  };
  appearance.onclick = () => {
    animated = !animated;
    showAvatar();
  };
  showAvatar();
  const solo = script.dataset.standalone === "true";
  if (solo) {
    panel.classList.add("solo");
    close.hidden = true;
  }
  const language = get<HTMLSelectElement>("select");
  const tr = (fr: string, en: string) => (language.value === "en" ? en : fr);
  const original = { welcome: config.welcome, questions: config.questions };
  function localize() {
    lang = tr("fr-FR", "en-US");
    const translated = language.value === "en" && config.english;
    config.welcome = translated ? translated[0] : original.welcome;
    config.questions = translated ? translated.slice(1) : original.questions;
    const [title, ...lines] = config.welcome.split("\n");
    get(".welcome strong").textContent = title;
    get(".welcome strong + div").textContent = lines.join(" ");
    input.placeholder = tr("Écrivez votre message…", "Type a message…");
    input.setAttribute("aria-label", tr("Votre question", "Your question"));
    mic.title = tr("Dicter un message", "Dictate a message");
    mic.setAttribute("aria-label", mic.title);
    close.setAttribute("aria-label", tr("Réduire", "Minimize"));
    send.setAttribute("aria-label", tr("Envoyer", "Send"));
    get(".exit").setAttribute(
      "aria-label",
      tr("Arrêter le guidage", "Stop guidance"),
    );
    audio(enabled);
    if (log.childElementCount === 1)
      log.firstElementChild!.textContent = config.welcome;
    suggestions();
  }
  language.value = visitorLang.substring(0, 2);
  language.onchange = () => {
    recognizer?.abort();
    silence();
    localize();
  };
  function silence() {
    if (config.video)
      window.dispatchEvent(
        new CustomEvent("receptionist:voice", { detail: "" }),
      );
    if (reading) synth?.cancel();
    reading = false;
    panel.classList.remove("speaking");
  }
  function speak(text: string) {
    silence();
    if (!enabled) return;
    if (
      config.video &&
      !window.dispatchEvent(
        new CustomEvent("receptionist:voice", {
          detail: text,
          cancelable: true,
        }),
      )
    )
      return;
    if (!synth) return;
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = lang;
    voice.onboundary = (event) => {
      if (event.name === "word")
        face.style.setProperty(
          "--tempo",
          event.charIndex % 2 ? "180ms" : "130ms",
        );
    };
    voice.onend = voice.onerror = () => {
      reading = false;
      panel.classList.remove("speaking");
    };
    reading = true;
    panel.classList.add("speaking");
    synth.speak(voice);
  }
  function audio(value: boolean) {
    enabled = value && config.voice && (!!synth || !!config.video);
    sound.innerHTML = ICONS[enabled ? "volume" : "volume-off"];
    sound.title = enabled
      ? tr("Couper le son", "Mute")
      : tr("Activer le son", "Enable sound");
    sound.setAttribute("aria-label", sound.title);
    if (!enabled) silence();
  }
  sound.hidden = !config.voice || (!synth && !config.video);
  sound.onclick = () => {
    audio(!enabled);
    speak(
      Array.from(log.querySelectorAll("p:not(.me)")).at(-1)?.textContent ||
        config.welcome,
    );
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
  let interacted = false;
  function open() {
    if (!interacted) {
      interacted = true;
      api("open", {}).catch(() => {});
    }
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
  function guide(target: string, text: string, next?: () => void) {
    if (!prompt.hidden) get<HTMLButtonElement>(".exit").click();
    if (
      id === "studio" &&
      !document.getElementById(target)?.getClientRects().length
    ) {
      if (document.getElementById("auth")?.getClientRects().length) {
        target = "auth";
        text = tr(
          "Connectez-vous ou créez votre espace pour commencer.",
          "Sign in or create an account to start.",
        );
      } else if (target === "install" || target === "preview") {
        target = "save-site";
        text = tr(
          "Enregistrez d’abord votre site et sa première réponse.",
          "Save your site and first answer to continue.",
        );
      }
    }
    const el = findTarget(target);
    if (!el || !el.getClientRects().length) {
      message(
        tr(
          "Cet élément est absent de la page.",
          "This element is not on this page.",
        ),
      );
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
    const advance = get<HTMLButtonElement>(".prompt .ok");
    advance.hidden = !next;
    advance.textContent = tr("Suivant", "Next");
    advance.onclick = () => {
      finish();
      next?.();
    };
    get(".exit").onclick = finish;
    if (!next) el.addEventListener("click", finish, { once: true });
    track();
    speak(text);
  }
  if (id === "studio")
    window.addEventListener("receptionist:tour", () => {
      const steps = [
        [
          "identity",
          "Indiquez le domaine exact de votre site et le prénom de votre réceptionniste.",
          "Enter your site origin and the name of your receptionist.",
        ],
        [
          "greet",
          "Écrivez un mot d’accueil court et précis.",
          "Write a short welcome message.",
        ],
        [
          "knowledge",
          "Ajoutez une question et sa réponse publique. Les trois premières seront suggérées.",
          "Add a question and a public answer. The first three will be suggested.",
        ],
        [
          "save-site",
          "Enregistrez votre site pour obtenir son script.",
          "Save your site to get your script.",
        ],
        [
          "install",
          "Intégrez ce script ou utilisez le plugin WordPress.",
          "Install this script or use the WordPress plugin.",
        ],
        [
          "first-pick",
          "Cliquez ici pour choisir la cible sur votre site équipé du widget.",
          "Click here to pick the target on your site after installing the widget.",
        ],
        [
          "preview",
          "Testez ici les réponses enregistrées.",
          "Try your saved answers here.",
        ],
      ].filter(
        ([key]) => document.getElementById(key)?.getClientRects().length,
      );
      function show(i: number) {
        const step = steps[i];
        if (step)
          guide(
            step[0],
            tr(step[1], step[2]),
            i + 1 < steps.length ? () => show(i + 1) : undefined,
          );
      }
      show(0);
    });
  async function ask(raw: string) {
    const q = raw.trim().slice(0, 500);
    if (!q || waiting) return;
    if (!prompt.hidden) get<HTMLButtonElement>(".exit").click();
    open();
    silence();
    choices.replaceChildren();
    waiting = true;
    message(q, true);
    input.value = "";
    update();
    const pending = message("…");
    try {
      const reply: Reply = await api("ask", {
        message: q,
        previous,
        locale: language.value,
      });
      previous = q;
      lang = reply.en ? "en-US" : "fr-FR";
      pending.textContent = reply.answer;
      const report = document.createElement("button");
      report.className = "report";
      report.textContent = tr("Signaler cette réponse", "Report this answer");
      report.onclick = () => {
        const box = document.createElement("div");
        box.className = "report-dialog";
        box.textContent = tr(
          "Transmettre cette question et sa réponse au gestionnaire du site et à la supervision pour 30 jours maximum ?",
          "Share this question and answer with the site manager and moderators for up to 30 days?",
        );
        const send = document.createElement("button"),
          cancel = document.createElement("button");
        send.textContent = tr("Transmettre", "Share");
        cancel.textContent = tr("Annuler", "Cancel");
        box.append(send, cancel);
        report.replaceWith(box);
        cancel.onclick = () => {
          box.replaceWith(report);
          report.focus();
        };
        cancel.focus();
        send.onclick = async () => {
          box.replaceWith(report);
          report.disabled = true;
          try {
            await api("report", { body: q + "\n\n" + pending.textContent });
            report.textContent = tr("Signalement envoyé", "Report sent");
          } catch {
            report.disabled = false;
            report.textContent = tr("Réessayer le signalement", "Retry report");
          }
        };
      };
      pending.after(report);
      while (log.childElementCount > 40) log.firstElementChild?.remove();
      if (!panel.classList.contains("chat")) {
        suggestions();
        return;
      }
      const cmd =
        reply.action && actions.get(reply.action)?.(q, language.value);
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
            if (cmd.completed) message(cmd.completed);
            else
              message(
                reply.en
                  ? "Ready. You can still edit the form."
                  : "C’est prêt. Vous pouvez encore modifier les champs.",
              );
            if (!solo) minimize();
            else log.scrollTop = log.scrollHeight;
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
      if (!reply.target) speak(cmd ? cmd.label : reply.answer);
    } catch (error) {
      pending.textContent = String(error).includes("429")
        ? tr(
            "Trop de demandes. Réessayez dans une minute.",
            "Too many requests. Please retry in one minute.",
          )
        : tr(
            "Connexion interrompue. Réessayez dans un instant.",
            "Connection lost. Please try again.",
          );
      choice(tr("Réessayer", "Retry"), () => ask(q));
    } finally {
      waiting = false;
      log.scrollTop = log.scrollHeight;
    }
  }
  // Sandboxed embeds can accept input without the allow-forms permission.
  get("form").onsubmit = (e) => e.preventDefault();
  send.onclick = () => ask(input.value);
  input.onkeydown = (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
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
      message(
        tr(
          "Dictée indisponible ici. Écrivez votre message ci-dessous.",
          "Dictation unavailable. Please type your message.",
        ),
      );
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
      input.placeholder = tr("Écrivez votre message…", "Type a message…");
      mic.setAttribute("aria-label", mic.title);
    };
    try {
      rec.start();
      panel.classList.add("listening");
      input.placeholder = tr("Je vous écoute…", "Listening…");
      mic.setAttribute("aria-label", tr("Arrêter la dictée", "Stop dictation"));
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
      if (!prompt.hidden) get<HTMLButtonElement>(".exit").click();
      else if (!solo) minimize();
      else silence();
    }
  });
  if (inline) {
    if (config.video) {
      const loader = document.createElement("script");
      loader.src = base + "/video.js";
      document.head.append(loader);
      window.addEventListener("receptionist:video", (event) => {
        const live = !!(event as CustomEvent).detail;
        animated = false;
        showAvatar();
        appearance.hidden = live;
        audio(live);
        if (live) speak(config.welcome);
      });
    }
    panel.classList.add("inline");
    new IntersectionObserver(([entry]) => {
      away = entry.boundingClientRect.bottom < 1;
      launcher.hidden = !away || !prompt.hidden;
    }).observe(inline);
  }
  (inline || document.body).append(host);
  localize();
  message(config.welcome);
  suggestions();
  minimize();
  if (pick(root, (code, target) => api("pick", { code, target }))) {
    panel.hidden = launcher.hidden = true;
    return;
  }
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
  registerAction: (
    key: string,
    prepare: (message: string, locale: string) => Command | null,
  ) => actions.set(key, prepare),
};
start().catch(() => {
  if (inline)
    inline.textContent =
      "Accueil indisponible. Rechargez la page pour réessayer.";
});
