(() => {
  "use strict";

  const root = document.querySelector("[data-app-install]");
  if (!root) return;

  const trigger = root.querySelector(".app-install-trigger");
  const panel = root.querySelector(".app-install-panel");
  const browserButton = root.querySelector('[data-install-action="browser"]');
  const iosButton = root.querySelector('[data-install-action="ios"]');
  const help = root.querySelector(".app-install-help");
  let deferredPrompt = null;
  let installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  const language = (document.documentElement.lang || "en").toLowerCase().slice(0, 2);
  const copy = {
    en: {
      heading: "Install Dhillon LIC Insurance",
      browser: "Install browser app",
      browserHint: "Add this website as an app",
      apk: "Download Android APK",
      apkHint: "Tap to download · install on Android",
      ios: "iPhone / iPad",
      iosHint: "Add to Home Screen",
      already: "This app is already installed on this device.",
      browserHelp: "To install in this browser, open its menu and choose “Install app” or “Add to Home screen”.",
      iosHelp: "On iPhone or iPad: open this page in Safari, tap Share, choose “Add to Home Screen”, then tap Add.",
      apkHelp: "Download the APK, open the downloaded file, and approve installation when Android asks. Only install this APK if you trust this advisor website."
    },
    hi: {
      heading: "Dhillon LIC Insurance इंस्टॉल करें",
      browser: "ब्राउज़र ऐप इंस्टॉल करें",
      browserHint: "इस वेबसाइट को ऐप के रूप में जोड़ें",
      apk: "Android APK डाउनलोड करें",
      apkHint: "डाउनलोड करने के लिए टैप करें · Android पर इंस्टॉल करें",
      ios: "iPhone / iPad",
      iosHint: "होम स्क्रीन पर जोड़ें",
      already: "यह ऐप इस डिवाइस पर पहले से इंस्टॉल है।",
      browserHelp: "इस ब्राउज़र में इंस्टॉल करने के लिए उसका मेनू खोलें और “Install app” या “Add to Home screen” चुनें।",
      iosHelp: "iPhone या iPad पर Safari में यह पेज खोलें, Share दबाएँ, “Add to Home Screen” चुनें और फिर Add दबाएँ।",
      apkHelp: "APK डाउनलोड करें, डाउनलोड की गई फ़ाइल खोलें और Android के पूछने पर इंस्टॉलेशन की अनुमति दें। केवल तभी इंस्टॉल करें जब आप इस सलाहकार वेबसाइट पर भरोसा करते हों।"
    },
    pa: {
      heading: "Dhillon LIC Insurance ਇੰਸਟਾਲ ਕਰੋ",
      browser: "ਬ੍ਰਾਊਜ਼ਰ ਐਪ ਇੰਸਟਾਲ ਕਰੋ",
      browserHint: "ਇਸ ਵੈੱਬਸਾਈਟ ਨੂੰ ਐਪ ਵਜੋਂ ਜੋੜੋ",
      apk: "Android APK ਡਾਊਨਲੋਡ ਕਰੋ",
      apkHint: "ਡਾਊਨਲੋਡ ਲਈ ਟੈਪ ਕਰੋ · Android ’ਤੇ ਇੰਸਟਾਲ ਕਰੋ",
      ios: "iPhone / iPad",
      iosHint: "ਹੋਮ ਸਕ੍ਰੀਨ ’ਤੇ ਜੋੜੋ",
      already: "ਇਹ ਐਪ ਇਸ ਡਿਵਾਈਸ ’ਤੇ ਪਹਿਲਾਂ ਹੀ ਇੰਸਟਾਲ ਹੈ।",
      browserHelp: "ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਇੰਸਟਾਲ ਕਰਨ ਲਈ ਇਸਦਾ ਮੀਨੂ ਖੋਲ੍ਹੋ ਅਤੇ “Install app” ਜਾਂ “Add to Home screen” ਚੁਣੋ।",
      iosHelp: "iPhone ਜਾਂ iPad ’ਤੇ Safari ਵਿੱਚ ਇਹ ਪੇਜ ਖੋਲ੍ਹੋ, Share ਦਬਾਓ, “Add to Home Screen” ਚੁਣੋ ਅਤੇ ਫਿਰ Add ਦਬਾਓ।",
      apkHelp: "APK ਡਾਊਨਲੋਡ ਕਰੋ, ਡਾਊਨਲੋਡ ਕੀਤੀ ਫ਼ਾਈਲ ਖੋਲ੍ਹੋ ਅਤੇ Android ਦੇ ਪੁੱਛਣ ’ਤੇ ਇੰਸਟਾਲੇਸ਼ਨ ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ। ਇਸਨੂੰ ਸਿਰਫ਼ ਤਾਂ ਇੰਸਟਾਲ ਕਰੋ ਜੇ ਤੁਸੀਂ ਇਸ ਸਲਾਹਕਾਰ ਵੈੱਬਸਾਈਟ ’ਤੇ ਭਰੋਸਾ ਕਰਦੇ ਹੋ।"
    }
  };
  const text = copy[language] || copy.en;

  root.querySelectorAll("[data-app-text]").forEach(element => {
    const key = element.getAttribute("data-app-text");
    if (text[key]) element.textContent = text[key];
  });

  function positionPanel() {
    if (panel.hidden || !window.matchMedia("(max-width: 760px)").matches) return;

    panel.style.position = "fixed";
    panel.style.left = "8px";
    panel.style.right = "auto";
    panel.style.width = "min(340px, calc(100vw - 16px))";
    panel.style.maxHeight = "calc(100dvh - 16px)";
    panel.style.overflowY = "auto";
    panel.style.boxSizing = "border-box";

    const triggerRect = trigger.getBoundingClientRect();
    const panelHeight = panel.getBoundingClientRect().height;
    const maxTop = Math.max(8, window.innerHeight - panelHeight - 8);
    const top = Math.max(8, Math.min(triggerRect.bottom + 8, maxTop));
    panel.style.top = top + "px";
  }

  function openPanel() {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    positionPanel();
  }

  function closePanel() {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    ["position", "left", "right", "top", "width", "max-height", "overflow-y", "box-sizing"].forEach(property => {
      panel.style.removeProperty(property);
    });
  }

  function showHelp(message) {
    help.textContent = message;
    help.hidden = false;
  }

  trigger.addEventListener("click", () => {
    if (panel.hidden) openPanel();
    else closePanel();
  });

  browserButton.addEventListener("click", async () => {
    if (installed) {
      showHelp(text.already);
      return;
    }
    if (!deferredPrompt) {
      showHelp(text.browserHelp);
      return;
    }

    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === "accepted") {
        showHelp(text.already);
      }
    } catch (error) {
      showHelp(text.browserHelp);
    }
  });

  iosButton.addEventListener("click", () => showHelp(text.iosHelp));

  root.querySelector('[data-install-action="apk"]').addEventListener("click", () => {
    closePanel();
  });

  document.addEventListener("click", event => {
    if (!root.contains(event.target)) closePanel();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closePanel();
      trigger.focus();
    }
  });

  window.addEventListener("resize", positionPanel, { passive: true });
  window.addEventListener("scroll", positionPanel, { passive: true, capture: true });

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    });
  }
})();
