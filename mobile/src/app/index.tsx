import { DiaryScreen } from "../Screens";
import { useScreen } from "../ScreenContext";
export default function Screen() {
  return <DiaryScreen {...useScreen()} />;
}
