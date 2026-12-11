import { describe, expect, it } from "vitest";
import { installGuide } from "./install.ts";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.156 Mobile/15E148 Safari/604.1",
  ipadSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  macSafari17:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15",
  macSafari16:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15",
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
  androidFirefox: "Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0",
  windowsFirefox:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0",
  linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
  macFirefox:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0",
  linuxChrome:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  chromeOS:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  androidEdge:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 EdgA/140.0.0.0",
  samsung:
    "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
};

describe("installGuide", () => {
  it("iPhone et iPad, quel que soit le navigateur: menu Partager", () => {
    expect(installGuide(UA.iphoneSafari, 5)).toBe("ios");
    expect(installGuide(UA.iphoneChrome, 5)).toBe("ios");
    // iPadOS se présente comme un Mac, mais tactile.
    expect(installGuide(UA.ipadSafari, 5)).toBe("ios");
  });

  it("Safari macOS: Ajouter au Dock à partir de Safari 17, non proposé avant", () => {
    expect(installGuide(UA.macSafari17, 0)).toBe("safari-mac");
    expect(installGuide(UA.ipadSafari, 0)).toBe("safari-mac");
    expect(installGuide(UA.macSafari16, 0)).toBe("unsupported");
  });

  it("Firefox: Android et Windows ont leur marche à suivre, macOS et Linux non", () => {
    expect(installGuide(UA.androidFirefox, 5)).toBe("firefox-android");
    expect(installGuide(UA.windowsFirefox, 0)).toBe("firefox-windows");
    expect(installGuide(UA.linuxFirefox, 0)).toBe("unsupported");
    expect(installGuide(UA.macFirefox, 0)).toBe("unsupported");
  });

  it("Samsung Internet: menu, Ajouter la page à", () => {
    expect(installGuide(UA.samsung, 5)).toBe("samsung");
  });

  it("Chrome et Edge: aide sans la boîte du navigateur, application déjà installée", () => {
    expect(installGuide(UA.macChrome, 0)).toBe("chrome");
    expect(installGuide(UA.linuxChrome, 0)).toBe("chrome");
    expect(installGuide(UA.chromeOS, 0)).toBe("chromeos");
    expect(installGuide(UA.windowsEdge, 0)).toBe("edge");
    expect(installGuide(UA.androidChrome, 5)).toBe("chromium-android");
    expect(installGuide(UA.androidEdge, 5)).toBe("chromium-android");
  });
});
