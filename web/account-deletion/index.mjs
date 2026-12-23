import { initializeApp } from "https://www.gstatic.com/firebasejs/11.7.3/firebase-app.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/11.7.3/firebase-app-check.js";
import {
  connectAuthEmulator, EmailAuthProvider, initializeAuth, inMemoryPersistence,
  reauthenticateWithCredential, signInWithEmailAndPassword, signOut,
} from "https://www.gstatic.com/firebasejs/11.7.3/firebase-auth.js";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.7.3/firebase-functions.js";

const get = (id) => document.getElementById(id);
const signIn = get("login-form");
const confirmEffects = get("confirm-effects");
const passwordReauth = get("password-reauth");
const statusForm = get("status-form");
const token = /^[a-f0-9]{64}$/;
const latestKey = "easy-expenses.deletion-receipt";
const receiptsKey = "easy-expenses.deletion-receipts";
const pendingKey = (uid) => `easy-expenses.deletion-pending.${uid}`;
const copy = {
  pending: "Solicitud recibida. La eliminación está en curso.",
  completed: "Eliminamos la cuenta y los datos asociados en nuestros sistemas activos.",
  review: "Necesitamos revisar los datos de esta solicitud antes de finalizar.",
};
let auth;
let call;
let statusCall;
let preview;
let busy = false;
let googleClientId;
let googleCall;
let googleScript;
let googleRevision = 0;

function show(id, visible) {
  get(id).hidden = !visible;
}

function showStatus(receipt, status) {
  statusForm.elements.receipt.value = receipt;
  get("status").textContent = copy[status] ?? "Estado no disponible.";
  show("save-receipt", true);
}

function storedReceipts() {
  let previous;
  try { previous = JSON.parse(localStorage.getItem(receiptsKey)); } catch { previous = []; }
  const saved = Array.isArray(previous) ? previous.filter((value) => typeof value === "string" && token.test(value)) : [];
  const latest = localStorage.getItem(latestKey);
  return [...new Set([...(latest && token.test(latest) ? [latest] : []), ...saved])];
}

function renderSavedReceipts() {
  const receipts = storedReceipts();
  const selector = get("saved-receipts");
  selector.replaceChildren();
  const prompt = document.createElement("option");
  prompt.value = "";
  prompt.textContent = "Selecciona un comprobante";
  selector.append(prompt);
  for (const receipt of receipts) {
    const option = document.createElement("option");
    option.value = receipt;
    option.textContent = `Comprobante que termina en ${receipt.slice(-8)}`;
    selector.append(option);
  }
  show("saved-receipts-label", receipts.length > 1);
}

function rememberReceipt(receipt) {
  localStorage.setItem(receiptsKey, JSON.stringify([...new Set([...storedReceipts(), receipt])]));
  if (!localStorage.getItem(latestKey)) localStorage.setItem(latestKey, receipt);
  renderSavedReceipts();
}

function effect(name, description, destructive = false) {
  const row = document.createElement("div");
  const title = document.createElement("h3");
  const text = document.createElement("p");
  row.className = "effect";
  title.textContent = name;
  if (destructive) title.className = "destructive-text";
  text.textContent = description;
  row.append(title, text);
  return row;
}

function toggleControls(operationInProgress) {
  for (const button of document.querySelectorAll("button")) button.disabled = operationInProgress;
}

async function action(work, fallback) {
  if (busy) return;
  busy = true;
  toggleControls(true);
  get("message").textContent = "";
  try {
    await work();
  } catch (error) {
    if (error.code !== "auth/popup-closed-by-user" && error.code !== "auth/cancelled-popup-request") {
      get("message").textContent = fallback;
    }
  } finally {
    busy = false;
    toggleControls(false);
  }
}

async function finish(uid, receipt, status) {
  localStorage.setItem(latestKey, receipt);
  renderSavedReceipts();
  if (uid) sessionStorage.removeItem(pendingKey(uid));
  showStatus(receipt, status);
  if (auth.currentUser) await signOut(auth);
  signedOut();
  statusForm.elements.receipt.focus();
}

function signedOut() {
  preview = undefined;
  signIn.reset();
  passwordReauth.reset();
  show("login", true);
  show("preview", false);
  show("reauth", false);
  show("session-actions", false);
  get("deletion-effects").replaceChildren();
  prepareGoogleLogin();
}

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const api = window.google?.accounts?.id;
      if (api) resolve(api);
      else reject(new Error("No se cargó la verificación con Google."));
    };
    script.onerror = () => reject(new Error("No se pudo cargar Google."));
    document.head.append(script);
  });
  return googleScript;
}

function googleButton(id, command, send, fallback) {
  const revision = ++googleRevision;
  const slot = get(id);
  slot.replaceChildren();
  show(id, false);
  if (!googleClientId) return;
  const isCurrent = () => revision === googleRevision && !slot.parentElement.hidden;
  void Promise.all([loadGoogle(), googleCall(command)]).then(([google, { nonce }]) => {
    if (!isCurrent()) return;
    google.initialize({
      client_id: googleClientId,
      nonce,
      auto_select: false,
      callback: ({ credential }) => {
        if (!isCurrent() || busy || !credential) return;
        void action(() => send(nonce, credential), fallback).then(() => {
          if (isCurrent()) googleButton(id, command, send, fallback);
        });
      },
    });
    show(id, true);
    google.renderButton(slot, { type: "standard", text: id === "google-login" ? "continue_with" : "signin_with" });
  }).catch(() => {
    if (!isCurrent()) return;
    get("message").textContent = id === "google-login"
      ? "Google no está disponible. Puedes usar tu contraseña o contactar a soporte."
      : "No pudimos preparar la verificación con Google. Vuelve al resumen e inténtalo de nuevo.";
  });
}

function prepareGoogleLogin() {
  googleButton("google-login", { action: "beginPreview" }, async (nonce, credential) => {
    const data = await googleCall({ action: "preview", nonce, credential });
    renderPreview(data);
  }, "No pudimos verificar una cuenta de Easy Expenses con Google. Elige la cuenta que usaste en la app.");
}

async function loadPreview() {
  const user = auth.currentUser;
  if (!user) return;
  show("login", false);
  show("preview", false);
  show("reauth", false);
  show("session-actions", true);
  show("refresh-preview", true);
  const pending = sessionStorage.getItem(pendingKey(user.uid));
  if (pending) {
    try {
      const { status } = await statusCall({ action: "status", receipt: pending });
      await finish(user.uid, pending, status);
      return;
    } catch (error) {
      if (error.code !== "functions/not-found") throw error;
    }
  }

  const data = await call({ action: "preview" });
  if (auth.currentUser?.uid !== user.uid) return;
  renderPreview({ ...data, uid: user.uid, receipt: pending ?? data.receipt });
}

function renderPreview(data) {
  ++googleRevision;
  preview = data;
  show("login", false);
  show("reauth", false);
  show("session-actions", true);
  const items = [effect("Se eliminarán",
    `Tu cuenta, tus espacios Personales (${data.personalCount}) y tus registros de la versión anterior (${data.legacyCount}).`)];
  for (const household of data.households) {
    const description = {
      leave: "Saldrás de este espacio. Los demás miembros conservarán el historial y los saldos.",
      transfer: `${household.successor?.name} recibirá la propiedad. El espacio conservará su historial y sus saldos.`,
      close: "Eres la única persona activa. Cerraremos este espacio y eliminaremos su historial.",
    }[household.action];
    items.push(effect(household.name, description, household.action === "close"));
  }
  if (data.households.some(({ action: change }) => change !== "close")) {
    items.push(effect("Notas compartidas", "Los textos que tú u otras personas escribieron pueden conservar referencias personales."));
  }
  get("deletion-effects").replaceChildren(...items);
  confirmEffects.reset();
  show("refresh-preview", false);
  show("preview", true);
  get("preview-title").focus();
}

async function submit(verify) {
  const user = auth.currentUser;
  const selection = preview;
  if (!user || user.uid !== selection?.uid || !confirmEffects.checkValidity()) return;
  await verify(user);
  if (auth.currentUser?.uid !== user.uid) throw new Error("La sesión cambió.");
  await user.getIdToken(true);
  await sendRequest(selection, (data) => call(data));
}

async function sendRequest(selection, send) {
  const { confirmation, receipt } = selection;
  rememberReceipt(receipt);
  if (selection.uid) sessionStorage.setItem(pendingKey(selection.uid), receipt);
  let status;
  try {
    ({ status } = await send({ action: "request", confirmation, receipt }));
  } catch (error) {
    try {
      ({ status } = await statusCall({ action: "status", receipt }));
    } catch {
      if (error.code !== "functions/failed-precondition") throw error;
      if (selection.googlePreviewId) signedOut();
      else await loadPreview();
      get("message").textContent = "Revisa la vista previa actualizada antes de confirmar de nuevo.";
      return;
    }
  }
  await finish(selection.uid, receipt, status);
}

async function initialize() {
  const response = await fetch("./config.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Falta la configuración del sitio.");
  const config = await response.json();
  const loopback = ["127.0.0.1", "localhost"].includes(location.hostname);
  if (config.emulators && (!loopback || !config.firebase.projectId.startsWith("demo-"))) {
    throw new Error("El modo de prueba requiere localhost y un proyecto demo.");
  }
  if (!config.privacyPolicyUrl?.trim()) throw new Error("Falta la política de privacidad.");
  const policy = new URL(config.privacyPolicyUrl, location.href);
  if (policy.protocol !== "https:" && !(loopback && policy.origin === location.origin)) {
    throw new Error("Falta una URL válida de la política de privacidad.");
  }
  if (!/^[^\s@?&#]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(config.supportEmail)) {
    throw new Error("Falta el contacto de privacidad.");
  }

  const firebase = initializeApp(config.firebase);
  const trackingApp = initializeApp(config.firebase, "public-deletion-status");
  const appCheckSiteKey = config.appCheckSiteKey?.trim();
  if (appCheckSiteKey && !config.emulators) {
    // Only the anonymous tracking app calls the web-only Google endpoint that may enforce App Check.
    initializeAppCheck(trackingApp, { provider: new ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  auth = initializeAuth(firebase, { persistence: inMemoryPersistence });
  const functions = getFunctions(firebase);
  const trackingFunctions = getFunctions(trackingApp);
  if (config.emulators) {
    connectAuthEmulator(auth, `http://127.0.0.1:${config.emulators.authPort}`, { disableWarnings: true });
    connectFunctionsEmulator(functions, "127.0.0.1", config.emulators.functionsPort);
    connectFunctionsEmulator(trackingFunctions, "127.0.0.1", config.emulators.functionsPort);
  }
  const api = httpsCallable(functions, "manageAccountDeletion");
  const trackingApi = httpsCallable(trackingFunctions, "manageAccountDeletion");
  const googleApi = httpsCallable(trackingFunctions, "manageGoogleAccountDeletion");
  call = async (data) => (await api(data)).data;
  statusCall = async (data) => (await trackingApi(data)).data;
  googleCall = async (data) => (await googleApi(data)).data;
  googleClientId = config.googleClientId?.trim();
  get("privacy").href = policy.href;
  get("support").href = `mailto:${config.supportEmail}`;
  show("privacy", true);
  show("support", true);
  statusForm.elements.receipt.value = localStorage.getItem(latestKey) ?? "";
  renderSavedReceipts();
  statusForm.querySelector("button").disabled = false;
  show("login", true);

  signIn.addEventListener("submit", (event) => {
    event.preventDefault();
    void action(async () => {
      const fields = new FormData(signIn);
      signIn.reset();
      await signInWithEmailAndPassword(auth, fields.get("email"), fields.get("password"));
      await loadPreview();
    }, "No pudimos iniciar la solicitud. Comprueba tus credenciales o vuelve a consultar tus datos.");
  });
  confirmEffects.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!preview || !confirmEffects.checkValidity()) return;
    const selection = preview;
    const providers = auth.currentUser?.providerData.map(({ providerId }) => providerId) ?? [];
    show("password-reauth", !selection.googlePreviewId && providers.includes("password"));
    show("google-reauth", false);
    get("proposed-receipt").value = selection.receipt;
    show("preview", false);
    show("reauth", true);
    get("reauth-title").focus();
    if (selection.googlePreviewId) {
      const { googlePreviewId } = selection;
      googleButton("google-reauth", { action: "beginConfirmation", googlePreviewId }, async (nonce, credential) => {
        if (preview !== selection || !confirmEffects.checkValidity()) return;
        await sendRequest(selection, (data) => googleCall({ ...data, googlePreviewId, nonce, credential }));
      }, "Usa la misma cuenta de Google con la que consultaste tus datos y vuelve a intentarlo.");
    }
  });
  passwordReauth.addEventListener("submit", (event) => {
    event.preventDefault();
    const password = new FormData(passwordReauth).get("password");
    passwordReauth.reset();
    void action(() => submit((user) => reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))),
      "No pudimos verificar tu identidad o confirmar la solicitud. Inténtalo de nuevo.");
  });
  get("review-again").addEventListener("click", () => {
    ++googleRevision;
    confirmEffects.reset();
    passwordReauth.reset();
    show("reauth", false);
    show("preview", true);
    get("preview-title").focus();
  });
  get("refresh-preview").addEventListener("click", () => void action(loadPreview, "No pudimos preparar la vista previa."));
  get("sign-out").addEventListener("click", () => void action(async () => {
    if (auth.currentUser) await signOut(auth);
    signedOut();
  }, "No pudimos cerrar tu sesión."));
  get("saved-receipts").addEventListener("change", (event) => {
    if (event.target.value) statusForm.elements.receipt.value = event.target.value;
  });
  statusForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const receipt = statusForm.elements.receipt.value.trim();
    get("status").textContent = "";
    show("save-receipt", false);
    if (!token.test(receipt)) {
      get("status").textContent = "Verifica el comprobante e inténtalo de nuevo.";
      return;
    }
    void action(async () => {
      try {
        showStatus(receipt, (await statusCall({ action: "status", receipt })).status);
      } catch (error) {
        if (error.code !== "functions/not-found") throw error;
        get("status").textContent = "No encontramos ese comprobante.";
      }
    }, "No pudimos consultar el estado. Inténtalo de nuevo.");
  });
  prepareGoogleLogin();
}

void initialize().catch(() => {
  get("message").textContent = "La página de eliminación no está disponible en este momento.";
});
