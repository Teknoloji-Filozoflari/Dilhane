import { createContext, useContext } from "react";
import { LANGUAGES, type Language } from "../languages";

// The language of the open desk. Everything below LibraryRoot is mounted anew
// for another language, so the value never changes under a component.
export const LanguageContext = createContext<Language>(LANGUAGES.en);
export const useLanguage = () => useContext(LanguageContext);
