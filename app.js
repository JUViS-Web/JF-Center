import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.1/+esm";
const supabase = createClient("https://qtoggqoxggzcxvkocoap.supabase.co", "sb_publishable_fPiwo7_vH1pv1j6UJYuVdQ_Hqi-1IkG", { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const button = form?.querySelector('button[type="submit"]');
function showMessage(text, type = "info") { if (message) { message.textContent = text; message.dataset.type = type; } }
async function checkDeveloper(session) {
  const { data: dev, error } = await supabase.from("jfc_developers").select("id,status").eq("auth_user_id", session.user.id).maybeSingle();
  if (error) throw error;
  if (!dev || dev.status !== "active") { await supabase.auth.signOut(); showMessage("Für dieses Konto ist kein aktiver Entwicklerzugang eingerichtet.", "error"); return false; }
  window.location.replace("./dashboard.html"); return true;
}
async function checkSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (session) await checkDeveloper(session);
}
form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#email").value.trim();
  const password = document.querySelector("#password").value;
  button.disabled = true; button.textContent = "Anmeldung läuft …"; showMessage("Anmeldedaten werden geprüft …");
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await checkDeveloper(data.session);
  } catch (error) {
    console.error("JF Center login:", error);
    showMessage(error.message === "Invalid login credentials" ? "E-Mail-Adresse oder Passwort ist nicht korrekt." : "Anmeldung fehlgeschlagen. Bitte später erneut versuchen.", "error");
  } finally { button.disabled = false; button.textContent = "Anmelden"; }
});
checkSession().catch(error => { console.error("Session-Prüfung:", error); showMessage("Die Anmeldung konnte nicht überprüft werden.", "error"); });
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(error => console.error("Service Worker:", error)));
