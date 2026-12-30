// Follows the device theme until the user toggles it, then remembers the choice.
(() => {
  const device = matchMedia("(prefers-color-scheme: dark)");
  let choice = null;
  try {
    choice = localStorage.getItem("theme");
  } catch {
    // Storage blocked: the toggle still works until reload.
  }

  const isDark = () => (choice ? choice === "dark" : device.matches);
  const apply = () => {
    document.documentElement.dataset.theme = isDark() ? "dark" : "light";
    document.getElementById("theme-toggle")?.setAttribute("aria-pressed", String(isDark()));
  };

  apply();
  device.addEventListener("change", apply);

  document.addEventListener("DOMContentLoaded", () => {
    apply();
    document.getElementById("theme-toggle").addEventListener("click", () => {
      choice = isDark() ? "light" : "dark";
      try {
        localStorage.setItem("theme", choice);
      } catch {
        // Ignore: see above.
      }
      apply();
    });
  });
})();
