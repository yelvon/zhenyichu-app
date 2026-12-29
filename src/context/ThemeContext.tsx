/**
 * 风格包：三套风格（法式优雅默认/浪漫柔粉/马卡龙），旧四色 id 自动迁移，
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
  LEGACY_THEME_MAP,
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
        const migrated = saved
          ? THEMES.some((theme) => theme.id === saved)
            ? (saved as ThemeId)
            : LEGACY_THEME_MAP[saved]
          : undefined;
        if (!cancelled && !userPickedRef.current && migrated) {
          setThemeIdState(migrated);
        }
      } catch {
        // 读不到就用默认法式优雅，不挡启动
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
