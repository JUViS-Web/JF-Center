const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");

loginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  loginMessage.textContent = "Die zentrale Anmeldung ist noch nicht verbunden. Supabase wird im nächsten Schritt eingerichtet.";
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service Worker konnte nicht registriert werden:", error);
    });
  });
}