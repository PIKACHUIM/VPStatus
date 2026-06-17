import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import zhCN from "./zh-CN.json";
import zhTW from "./zh-TW.json";
import ja from "./ja.json";
import fr from "./fr.json";
import de from "./de.json";
import ru from "./ru.json";
import es from "./es.json";
import pt from "./pt.json";
import it from "./it.json";
import ar from "./ar.json";
import ko from "./ko.json";

i18n.use(initReactI18next).init({
  resources: { en, "zh-CN": zhCN, "zh-TW": zhTW, ja, fr, de, ru, es, pt, it, ar, ko },
  lng: localStorage.getItem("lang") ?? "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
export const LANGS = [
  { code: "en", label: "English" }, { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁體中文" }, { code: "ja", label: "日本語" },
  { code: "fr", label: "Français" }, { code: "de", label: "Deutsch" },
  { code: "ru", label: "Русский" }, { code: "es", label: "Español" },
  { code: "pt", label: "Português" }, { code: "it", label: "Italiano" },
  { code: "ar", label: "العربية" }, { code: "ko", label: "한국어" },
];
