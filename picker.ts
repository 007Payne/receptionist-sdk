// The only value sent back is an identifier or a local fingerprint, never page text.
const safeId = /^[a-zA-Z][\w-]{0,62}$/;
const candidates =
  'a[href],button,h1,h2,h3,h4,summary,[role="button"],[data-avatar-id],section[id],nav[id],article[id],div[id]';
const forbidden =
  'input,textarea,select,iframe,[contenteditable],form,[aria-hidden="true"],receptionist-host';
function key(el: HTMLElement) {
  if (el.closest(forbidden)) return "";
  const id = el.dataset.avatarId || el.id;
  if (safeId.test(id)) return id;
  const label = (el.getAttribute("aria-label") || el.textContent || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!label || label.length > 160) return "";
  const source = [location.pathname, el.tagName, label].join("|");
  let hash = 2166136261;
  for (const c of source) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return "rh__" + (hash >>> 0).toString(36);
}
export function findTarget(id: string) {
  const named =
    document.getElementById(id) ||
    Array.from(document.querySelectorAll<HTMLElement>("[data-avatar-id]")).find(
      (el) => el.dataset.avatarId === id,
    );
  if (named || !id.startsWith("rh__")) return named;
  const matches = Array.from(
    document.querySelectorAll<HTMLElement>(candidates),
  ).filter((el) => el.getClientRects().length && key(el) === id);
  return matches.length === 1 ? matches[0] : undefined;
}
export function pick(
  root: ShadowRoot,
  send: (code: string, target: string) => Promise<unknown>,
) {
  const code = location.hash.match(/^#rh-select=([a-f0-9]{64})$/)?.[1];
  if (!code) return false;
  history.replaceState(history.state, "", location.pathname + location.search);
  const box = document.createElement("div");
  box.className = "prompt picking";
  box.innerHTML = '<span></span><button type="button">Quitter</button>';
  const status = box.querySelector("span")!,
    close = box.querySelector("button")!;
  const hint =
    "Sélectionnez un lien, un titre ou un bouton. Échap pour quitter.";
  status.textContent = hint;
  const outline = document.createElement("div");
  outline.className = "halo picking";
  outline.hidden = true;
  root.append(box, outline);
  let busy = false;
  const candidate = (e: Event) =>
    e.target instanceof Element
      ? e.target.closest<HTMLElement>(candidates)
      : null;
  const move = (e: PointerEvent) => {
    const el = candidate(e);
    if (!el || !key(el)) {
      outline.hidden = true;
      return;
    }
    const r = el.getBoundingClientRect();
    Object.assign(outline.style, {
      top: r.y - 3 + "px",
      left: r.x - 3 + "px",
      width: r.width + 6 + "px",
      height: r.height + 6 + "px",
    });
    outline.hidden = false;
  };
  const cancel = (e: Event) => {
    if (!e.composedPath().includes(box)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  };
  const click = async (e: MouseEvent) => {
    if (e.composedPath().includes(box)) return;
    cancel(e);
    if (busy) return;
    const el = candidate(e),
      id = el && key(el);
    if (!id || findTarget(id) !== el) {
      status.textContent =
        "Cible ambiguë ou protégée. Choisissez un autre élément.";
      return;
    }
    busy = true;
    try {
      await send(code, id);
      status.textContent =
        "Cible sélectionnée. Revenez au Studio pour enregistrer.";
      close.textContent = "Fermer";
      outline.hidden = true;
    } catch {
      status.textContent =
        "Lien de sélection expiré. Relancez la sélection dans le Studio.";
    }
  };
  const keydown = (e: KeyboardEvent) => {
    if (e.key === "Escape") exit();
  };
  function exit() {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("click", click, true);
    window.removeEventListener("keydown", keydown, true);
    for (const event of ["pointerdown", "mousedown", "submit", "auxclick"])
      window.removeEventListener(event, cancel, true);
    outline.remove();
    box.remove();
    window.close();
  }
  close.onclick = exit;
  window.addEventListener("pointermove", move, true);
  window.addEventListener("click", click, true);
  window.addEventListener("keydown", keydown, true);
  for (const event of ["pointerdown", "mousedown", "submit", "auxclick"])
    window.addEventListener(event, cancel, true);
  return true;
}
