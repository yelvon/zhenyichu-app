/**
 * 主题换肤：四套配色（莓果粉/薰衣草紫/薄荷绿/可可奶茶），
 * 选择存本机 meta 表，重启保留；不联网、不进备份。
 * 页面用 useTheme() 取当前配色，样式用 makeStyles(colors) 动态生成。
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { getMetaValue, setMeta } from '../db/database';
import {
  DEFAULT_THEME_ID,
  THEMES,
  themeColors,
  type ThemeColors,
  type ThemeId,
} from '../theme';

const THEME_META_KEY = 'theme_id';

interface ThemeContextValue {
  themeId: ThemeId;
  colors: ThemeColors;
  setThemeId: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: DEFAULT_THEME_ID,
  colors: themeColors(DEFAULT_THEME_ID),
  setThemeId: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID);
  const userPickedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const saved = await getMetaValue(THEME_META_KEY);
        if (
          !cancelled &&
          !userPickedRef.current &&
          saved &&
          THEMES.some((theme) => theme.id === saved)
        ) {
          setThemeIdState(saved as ThemeId);
        }
      } catch {
        // 读不到就用默认莓果粉，不挡启动
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setThemeId = useCallback((id: ThemeId) => {
    userPickedRef.current = true;
    setThemeIdState(id);
    void setMeta(THEME_META_KEY, id).catch(() => {});
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ themeId, colors: themeColors(themeId), setThemeId }),
    [themeId, setThemeId],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/** 当前主题配色 */
export function useTheme(): ThemeColors {
  return useContext(ThemeContext).colors;
}

/** 当前主题 id 与切换（「我的」页换肤入口用） */
export function useThemeSelection(): {
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
} {
  const { themeId, setThemeId } = useContext(ThemeContext);
  return { themeId, setThemeId };
}
