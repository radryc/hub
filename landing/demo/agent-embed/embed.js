(() => {
  "use strict";

  const resolve = (pref) => {
    if (pref && pref !== "system") return pref;
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "daylight" : "midnight";
  };
  let pref = "system";
  try { pref = localStorage.getItem("strata.theme") || localStorage.getItem("strata-theme") || "system"; } catch {}
  document.documentElement.setAttribute("data-theme", resolve(pref));
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    if (!event.data || event.data.type !== "strata-demo-theme") return;
    document.documentElement.setAttribute("data-theme", resolve(event.data.theme));
  });

  const params = new URLSearchParams(location.search);
  const context = params.get("context") || "";
  const contextNode = document.getElementById("aeContext");
  if (contextNode && context) contextNode.textContent = "Context: " + context;

  const chat = document.getElementById("aeChat");
  const form = document.getElementById("aeForm");
  const input = document.getElementById("aeInput");

  const answers = {
    latency:
      "The p95 burn is a latency regression, not an error storm. Doctor shows 512 ms against a 480 ms threshold, while the error rate stays at 0.02%. Guardian reports revision <code>1842</code> applied 38 minutes ago; LB-Edge has a healthy upstream. The suggested next step is a guarded rollback to <code>1843</code> at 25%.",
    revision:
      "Guardian revision <code>1842</code> is applied to <code>checkout-api</code>. Four intents are healthy; one observability asset (<code>checkout-otel</code>) is reporting attention. This demo does not read a real Guardian store.",
    handoff:
      "A handoff would prepare a Guardian rollout draft, attach the Doctor evidence bundle, and wait for an approval. Nothing is written automatically. In this demo, approving only changes local state.",
    default:
      "This is a simulated assistant. In the real Agent, answers are grounded in Doctor traces, logs, metrics, Guardian state, and the current view. Here the response is canned and every action stays local.",
  };

  function answerFor(text) {
    const q = text.toLowerCase();
    if (q.includes("p95") || q.includes("latency") || q.includes("burn")) return answers.latency;
    if (q.includes("revision") || q.includes("deploy") || q.includes("guardian")) return answers.revision;
    if (q.includes("handoff") || q.includes("approve") || q.includes("change")) return answers.handoff;
    return answers.default;
  }

  function add(kind, title, body) {
    const node = document.createElement("div");
    node.className = "ae-msg " + kind;
    node.innerHTML =
      '<span class="ae-avatar">' + (kind === "ae-user" ? "R" : "N") + "</span>" +
      "<div><b>" + title + "</b><p>" + body + "</p></div>";
    chat.appendChild(node);
    chat.scrollTop = chat.scrollHeight;
  }

  function ask(text) {
    const value = String(text || "").trim();
    if (!value) return;
    add("ae-user", "You", value.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c])));
    window.setTimeout(() => {
      add("ae-agent", "Nightwatch", answerFor(value));
    }, 450);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    ask(input.value);
    input.value = "";
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => ask(button.dataset.prompt));
  });
})();
