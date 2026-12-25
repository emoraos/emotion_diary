import { CalendarScreen } from "../Screens";
import { useScreen } from "../ScreenContext";
export default function Screen() {
  return <CalendarScreen {...useScreen()} />;
}
