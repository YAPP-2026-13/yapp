// 데이터 오기 전·오류일 때 화면 틀 (앱바 + 불러오는 중/오류). 실제 모드에서만 보인다.
import { AppBar, Body, Empty, ErrorBox, Loading, Screen } from "../ds/index.ts";
import type { Query } from "../lib/query.ts";

export function Pending({ q, title, back = true, backTo, empty }: { q: Pick<Query<unknown>, "error" | "loading" | "reload">; title: string; back?: boolean; /** 결과 화면처럼 기록 대신 갈 곳 (AppBar backTo) */ backTo?: string; empty?: { title: string; description?: string } }) {
  return (
    <Screen>
      <AppBar title={title} back={back} backTo={backTo} />
      <Body>
        {q.error ? (
          <ErrorBox message={q.error.message} onRetry={q.reload} />
        ) : q.loading || !empty ? (
          <Loading />
        ) : (
          <Empty title={empty.title} description={empty.description} />
        )}
      </Body>
    </Screen>
  );
}
