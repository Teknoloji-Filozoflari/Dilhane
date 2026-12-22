import { createContext, useContext, useEffect, useRef } from "react";
import type { MenuAction } from "../components/ActionMenu";

// From this width on there is room for the sidebar of the desktop layout.
export const DESKTOP_WIDTH = 900;

export type AddOption = {
  label: string;
  hint?: string;
  disabled?: boolean;
  onPress: () => void;
};
export type Slot<T> = { label: string; items: T[] };

// What a screen shares with the frame around it on a phone: the frame draws
// the search button, the add button and the reader's menu, which must not
// scroll away with the page.
export type PhoneUi = {
  phone: boolean;
  searching: boolean;
  setSearching: (open: boolean) => void;
  setSearchable: (possible: boolean) => void;
  setAdd: (slot: Slot<AddOption> | null) => void;
  setMenu: (slot: Slot<MenuAction> | null) => void;
};
const none = () => {};
export const PhoneContext = createContext<PhoneUi>({
  phone: false,
  searching: false,
  setSearching: none,
  setSearchable: none,
  setAdd: none,
  setMenu: none,
});
export const usePhone = () => useContext(PhoneContext);

// Lends a list of actions to the frame while the screen is open. The frame is
// told again only when something visible changes; a press always runs the
// newest version of the action.
function useSlot<T extends { onPress: () => void }>(
  set: (slot: Slot<T> | null) => void,
  label: string,
  items: T[],
) {
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });
  const shown = JSON.stringify(items);
  useEffect(() => {
    const list = JSON.parse(shown) as T[];
    set({
      label,
      items: list.map((item, index) => ({
        ...item,
        onPress: () => latest.current[index]?.onPress(),
      })),
    });
    return () => set(null);
  }, [set, label, shown]);
}

// The one add button at the bottom right. A single option runs directly.
export function AddButton({
  label,
  options,
}: {
  label: string;
  options: AddOption[];
}) {
  useSlot(usePhone().setAdd, label, options);
  return null;
}
// The menu at the top right of a page without the main menu.
export function TopMenu({
  label,
  actions,
}: {
  label: string;
  actions: MenuAction[];
}) {
  useSlot(usePhone().setMenu, label, actions);
  return null;
}

// Pages behind a row of a main page; the top row then shows the way back.
export type SubPage = "plan" | "progress" | "topic" | "practice" | null;
