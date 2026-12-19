// 목 모드의 "나" (서버 시드 worker = 김하린과 같은 값)
import type { User } from "../../backend/domain/member/member.schema.ts";

export const MOCK_ME: User = {
  id: "w5",
  loginId: "worker",
  name: "김하린",
  age: 24,
  birthDate: "2002-05-21",
  phone: "010-2222-0005",
  role: "worker",
  character: "reindeer",
  trust: 4.8,
  noShowCount: 0,
  createdAt: "2026-12-01T00:00:00.000Z",
};
