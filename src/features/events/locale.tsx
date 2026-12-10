import { LocaleTextProvider } from "@cadence/screen-ui";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { formatMessage, type Locale, type MessageKey } from "../../i18n/messages";

interface LocaleContextValue {
  locale: Locale;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  t: (key, vars) => formatMessage("en", key, vars),
});

const zhScreenUi: Record<string, string> = {
  Close: "關閉",
  Cancel: "取消",
  Confirm: "確認",
  Loading: "載入中",
  Retry: "重試",
  Previous: "上一頁",
  Next: "下一頁",
};

export function EventsLocaleProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      t: (key, vars) => formatMessage(locale, key, vars),
    }),
    [locale],
  );
  const screenUiTranslate = useMemo<((english: string) => string) | null>(
    () => (locale === "zh-TW" ? (english) => zhScreenUi[english] ?? english : null),
    [locale],
  );
  return (
    <LocaleContext.Provider value={value}>
      <LocaleTextProvider value={screenUiTranslate}>{children}</LocaleTextProvider>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
