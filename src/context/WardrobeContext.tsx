import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  DEMO_ITEMS,
  type WardrobeItem,
} from '../data/demoItems';

/**
 * 衣橱状态（第一版）：React context + 本地内存状态。
 * 持久化（SQLite）是下一步的事，这里不要引入任何存储层。
 */
interface WardrobeContextValue {
  items: WardrobeItem[];
  addItem: (item: WardrobeItem) => void;
  /** 一键清空演示数据（只删 isDemo 的条目，保留用户自己添加的） */
  clearDemoItems: () => void;
  hasDemoItems: boolean;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WardrobeItem[]>(DEMO_ITEMS);

  const addItem = useCallback((item: WardrobeItem) => {
    setItems((prev) => [item, ...prev]);
  }, []);

  const clearDemoItems = useCallback(() => {
    setItems((prev) => prev.filter((item) => !item.isDemo));
  }, []);

  const value = useMemo<WardrobeContextValue>(
    () => ({
      items,
      addItem,
      clearDemoItems,
      hasDemoItems: items.some((item) => item.isDemo),
    }),
    [items, addItem, clearDemoItems],
  );

  return (
    <WardrobeContext.Provider value={value}>{children}</WardrobeContext.Provider>
  );
}

export function useWardrobe(): WardrobeContextValue {
  const ctx = useContext(WardrobeContext);
  if (!ctx) {
    throw new Error('useWardrobe 必须在 WardrobeProvider 内使用');
  }
  return ctx;
}
