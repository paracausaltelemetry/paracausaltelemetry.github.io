import { portfolio } from "./content.js?v=276fa973-launch";
import { initPlatform } from "./js/platform.js?v=276fa973-static";
import { initTheme } from "./js/theme.js?v=276fa973-signal4";
import { initLatest } from "./js/latest.js?v=276fa973-art";
import { initThreatActors } from "./js/threat-actors-home.js?v=276fa973-cls";
import { initCommandPalette } from "./js/command-palette.js?v=search11";
import { initHeroDither } from "./js/hero-dither.js?v=276fa973-idle";
import { initLauncher } from "./js/launcher.js?v=7";
import { initSiteHeader } from "./js/site-header.js?v=276fa973-header";

document.addEventListener("DOMContentLoaded", () => {
  initPlatform(portfolio);
  initCommandPalette();
  initSiteHeader();
  initTheme();
  initHeroDither();
  initLauncher();
  void initLatest();
  void initThreatActors();
});
