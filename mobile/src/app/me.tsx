import { MeScreen } from "../Screens";
import { useScreen } from "../ScreenContext";
export default function Screen() {
  return <MeScreen {...useScreen()} />;
}
