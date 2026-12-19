// 아직 구현 안 된 화면 자리
import { AppBar, Body, Placeholder, Screen } from "../ds/index.ts";
import { SCREENS } from "../screens.ts";

export function ScreenStub({ id }: { id: string }) {
  const s = SCREENS.find((x) => x.id === id)!;
  return (
    <Screen>
      <AppBar title={s.name} back />
      <Body>
        <Placeholder label={`${s.id} 준비 중 (Figma ${s.figma})`} height={200} />
      </Body>
    </Screen>
  );
}
