import { createContext, useContext } from "react";
import type { ScreenProps } from "./Screens";
export const ScreenContext = createContext<ScreenProps | null>(null);
export function useScreen() {
  const value = useContext(ScreenContext);
  if (!value) throw new Error("Diary context is missing");
  return value;
}
