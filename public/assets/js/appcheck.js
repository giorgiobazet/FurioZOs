// App Check: o Firebase passa a reconhecer os pedidos que vem do site publicado.
// A chave de site do reCAPTCHA Enterprise e publica por natureza.
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app-check.js";

const SITE_KEY = "6LfpDkAuAAAAAG9Jk61JJmLaMVAyqSMe-pi9jmNu";

// Chamar logo depois do initializeApp, antes de usar login ou banco
export function startAppCheck(app) {
    // A chave so vale nos dois dominios publicados (nao em localhost)
    if (!/^atletica-furiozos\.(web\.app|firebaseapp\.com)$/.test(location.hostname)) return;
    try {
        initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(SITE_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) {
        console.warn("App Check:", e);
    }
}
