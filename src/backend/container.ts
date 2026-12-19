// 조립 루트: db → 레포지토리 → 도메인 서비스 → 앱 서비스.
// 테스트는 openDb(":memory:") 와 가짜 시계로 같은 걸 만든다.
import type { Database } from "bun:sqlite";
import { systemClock, type Clock } from "./common/clock.ts";
import { createTx } from "./common/transaction.ts";
import * as auction from "./domain/auction/index.ts";
import * as chat from "./domain/chat/index.ts";
import * as market from "./domain/market/index.ts";
import * as member from "./domain/member/index.ts";
import * as notification from "./domain/notification/index.ts";
import { ApprovalAppService } from "./app/approval/approval.app-service.ts";
import { AuthAppService } from "./app/auth/auth.app-service.ts";
import { BidAppService } from "./app/bid/bid.app-service.ts";
import { ChatAppService } from "./app/chat/chat.app-service.ts";
import { DealAppService } from "./app/deal/deal.app-service.ts";
import { MarketAppService } from "./app/market/market.app-service.ts";
import { NotificationAppService } from "./app/notification/notification.app-service.ts";
import { OfferAppService } from "./app/offer/offer.app-service.ts";
import { RealtimeAppService } from "./app/realtime/realtime.app-service.ts";
import { Events } from "./app/shared/events.ts";
import { Sweeper } from "./app/shared/sweeper.ts";
import { ShiftAppService } from "./app/shift/shift.app-service.ts";
import { WorkerAppService } from "./app/worker/worker.app-service.ts";
import { BunRealtime } from "./realtime/realtime.ts";

export type ContainerOptions = { now?: Clock; realtime?: BunRealtime };

export function createContainer(db: Database, opts: ContainerOptions = {}) {
  const now = opts.now ?? systemClock;
  const tx = createTx(db);
  const realtime = opts.realtime ?? new BunRealtime();

  // 도메인 (자기 도메인 레포지토리만 쓴다)
  const domain = {
    users: new member.UserService(new member.UserRepository(db), new member.ResumeRepository(db), now),
    sessions: new member.SessionService(new member.SessionRepository(db), now),
    resumes: new member.ResumeService(new member.ResumeRepository(db), now),
    availability: new member.AvailabilityService(new member.AvailabilityRepository(db), now),
    shifts: new auction.ShiftService(new auction.ShiftRepository(db), now),
    bids: new auction.BidService(new auction.BidRepository(db), now),
    approvals: new auction.ApprovalService(new auction.ApprovalRepository(db), now),
    deals: new auction.DealService(new auction.DealRepository(db), now),
    offers: new auction.OfferService(new auction.OfferRepository(db), now),
    chat: new chat.ChatService(new chat.ChatRepository(db), now),
    market: new market.MarketService(new market.MarketRepository(db), now),
    notifications: new notification.NotificationService(new notification.NotificationRepository(db), now),
  };
  const d = domain;

  // 앱 (유스케이스: 여러 도메인 조합·트랜잭션·권한·이벤트 발행)
  const events = new Events(d.notifications, realtime);
  const sweeper = new Sweeper(d.shifts, events);
  const auth = new AuthAppService(d.users, d.sessions, tx);
  const approval = new ApprovalAppService(d.approvals, d.shifts, d.bids, d.users, events, sweeper, tx);
  const chatApp = new ChatAppService(d.chat, d.deals, d.users, events);
  const app = {
    auth,
    worker: new WorkerAppService(d.users, d.resumes, d.availability, d.deals, tx),
    shift: new ShiftAppService(d.shifts, d.bids, d.deals, d.approvals, d.users, events, sweeper, tx),
    bid: new BidAppService(d.shifts, d.bids, d.deals, d.users, events, sweeper, tx),
    approval,
    deal: new DealAppService(d.shifts, d.bids, d.deals, d.chat, d.users, events, sweeper, tx, d.offers),
    offer: new OfferAppService(d.offers, d.shifts, d.bids, d.deals, d.chat, d.users, d.availability, events, sweeper, tx),
    chat: chatApp,
    market: new MarketAppService(d.market, sweeper),
    notification: new NotificationAppService(d.notifications),
    realtime: new RealtimeAppService(auth, approval, chatApp, d.shifts),
  };

  return { db, now, realtime, sweeper, domain, app };
}

export type Container = ReturnType<typeof createContainer>;
