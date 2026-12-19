// 화면 모음 — 개발·시연용. 모든 화면으로 바로 갈 수 있다.
import { Link } from "@tanstack/react-router";
import { AppBar, Badge, Screen } from "../ds/index.ts";
import { SCREENS, samplePath as sample } from "../screens.ts";

export default function Screens() {
  const groups = [...new Set(SCREENS.map((s) => s.group))];
  return (
    <Screen bg="alt">
      <AppBar title="화면 모음" bell={false} />
      <main className="ds-body">
        {groups.map((g) => (
          <section key={g} className="ds-stack" style={{ gap: 8 }}>
            <h2 className="t-heading-s c-strong">{g}</h2>
            {SCREENS.filter((s) => s.group === g).map((s) => (
              <Link key={s.id} to={sample(s.path)} className="ds-card" style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
                <Badge tone="outline">{s.id}</Badge>
                <span className="t-body-s c-strong" style={{ flex: 1 }}>
                  {s.name}
                </span>
                <span className="t-label-xs c-assist">{sample(s.path)}</span>
              </Link>
            ))}
          </section>
        ))}
      </main>
    </Screen>
  );
}
