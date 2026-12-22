/* Portfolio simulation only. No production authentication, requests, storage, or geolocation. */
(() => {
  "use strict";
  const get = (id) => document.getElementById(id);
  const demoEmail = "admin@demo.test";
  const demoPassword = "admin123";
  const signIn = get("sign-in");
  const dashboard = get("dashboard");
  const form = get("demo-form");
  const loginMessage = get("login-message");
  const clockMessage = get("clock-message");
  const clockIn = get("clock-in");
  const clockOut = get("clock-out");
  const radius = get("radius");
  const position = get("position");
  let working = false;

  function refresh(message = "", error = false) {
    get("present").textContent = working ? "3" : "2";
    get("demo-status").textContent = working ? "Në punë" : "Pa hyrje";
    clockIn.disabled = working;
    clockOut.disabled = !working;
    clockMessage.textContent = message;
    clockMessage.dataset.error = String(error);
  }

  function openDemo() {
    working = false;
    radius.value = "100";
    position.value = "45";
    refresh();
    form.reset();
    loginMessage.hidden = true;
    signIn.hidden = true;
    dashboard.hidden = false;
    get("dashboard-title").focus();
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (get("demo-email").value.trim().toLowerCase() === demoEmail &&
        get("demo-password").value === demoPassword) {
      openDemo();
    } else {
      loginMessage.hidden = false;
    }
  });
  get("quick-start").addEventListener("click", openDemo);
  get("sign-out").addEventListener("click", () => {
    dashboard.hidden = true;
    signIn.hidden = false;
    get("login-title").focus();
  });
  clockIn.addEventListener("click", () => {
    if (working) return;
    const allowed = radius.valueAsNumber;
    const distance = Number(position.value);
    if (!radius.validity.valid || !Number.isFinite(allowed)) {
      refresh("Vendos një rreze nga 25 deri në 500 m.", true);
      return;
    }
    if (distance > allowed) {
      refresh(`Hyrja nuk u regjistrua. Distanca ${distance} m e kalon rrezen ${allowed} m.`, true);
      return;
    }
    working = true;
    refresh(`Hyrja u regjistrua. Distanca ${distance} m është brenda rrezes ${allowed} m.`);
  });
  clockOut.addEventListener("click", () => {
    if (!working) return;
    working = false;
    refresh("Dalja u regjistrua.");
  });
  get("quick-start").disabled = false;
  get("manual-start").disabled = false;
  if (window.location.hash === "#start") {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    openDemo();
  }
})();
