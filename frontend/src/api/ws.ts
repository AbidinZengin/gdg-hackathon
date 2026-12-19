import { Client, type StompSubscription } from '@stomp/stompjs';
import { mockStore } from './mockStore';
import type {
  AgentResultEvent,
  ConnectionMode,
  DrawingMessage,
  MemoryChangedEvent,
  MistakeDto,
  TraceDto,
} from './types';

export type WsStatus = 'disconnected' | 'connecting' | 'connected' | 'mock';

interface PageCallbacks {
  onDrawing: (msg: DrawingMessage) => void;
  onTrace: (trace: TraceDto) => void;
  onResult: (result: AgentResultEvent) => void;
}

interface UserCallbacks {
  onMemory: (event: MemoryChangedEvent) => void;
  onReview: (mistake: MistakeDto) => void;
}

class RealtimeManager {
  private client: Client | null = null;
  private mode: ConnectionMode | null = null;
  private status: WsStatus = 'disconnected';
  private statusListeners = new Set<(status: WsStatus) => void>();

  private activePageId: number | null = null;
  private pageCallbacks: PageCallbacks | null = null;
  private pageSubs: StompSubscription[] = [];

  private activeUserId: number | null = null;
  private userCallbacks: UserCallbacks | null = null;
  private userSubs: StompSubscription[] = [];

  getStatus(): WsStatus {
    return this.status;
  }

  onStatusChange(fn: (s: WsStatus) => void): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private setStatus(s: WsStatus) {
    if (this.status !== s) {
      this.status = s;
      this.statusListeners.forEach((fn) => fn(s));
    }
  }

  configure(mode: ConnectionMode) {
    if (this.mode === mode && (mode === 'mock' || this.client?.active)) return;
    this.disconnect();
    this.mode = mode;

    if (mode === 'mock') {
      mockStore.setEventHandlers({
        onDrawing: (pageId, msg) => {
          if (this.activePageId === pageId) this.pageCallbacks?.onDrawing(msg);
        },
        onTrace: (pageId, trace) => {
          if (this.activePageId === pageId) this.pageCallbacks?.onTrace(trace);
        },
        onResult: (pageId, result) => {
          if (this.activePageId === pageId) this.pageCallbacks?.onResult(result);
        },
        onMemory: (userId, event) => {
          if (this.activeUserId === userId) this.userCallbacks?.onMemory(event);
        },
        onReview: (userId, mistake) => {
          if (this.activeUserId === userId) this.userCallbacks?.onReview(mistake);
        },
      });
      this.setStatus('mock');
      return;
    }

    mockStore.setEventHandlers(null);
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const brokerURL = `${protocol}//${window.location.host}/ws`;

    this.setStatus('connecting');
    this.client = new Client({
      brokerURL,
      reconnectDelay: 4000,
      heartbeatIncoming: 15000,
      heartbeatOutgoing: 15000,
      onConnect: () => {
        this.setStatus('connected');
        this.resubscribeUser();
        this.resubscribePage();
      },
      onDisconnect: () => {
        this.setStatus('disconnected');
      },
      onWebSocketClose: () => {
        if (this.mode === 'live') this.setStatus('disconnected');
      },
      onStompError: () => {
        if (this.mode === 'live') this.setStatus('disconnected');
      },
    });
    this.client.activate();
  }

  disconnect() {
    this.clearPageSubs();
    this.clearUserSubs();
    mockStore.setEventHandlers(null);
    if (this.client) {
      void this.client.deactivate();
      this.client = null;
    }
    this.mode = null;
    this.setStatus('disconnected');
  }

  private clearPageSubs() {
    this.pageSubs.forEach((s) => s.unsubscribe());
    this.pageSubs = [];
  }

  private clearUserSubs() {
    this.userSubs.forEach((s) => s.unsubscribe());
    this.userSubs = [];
  }

  private resubscribeUser() {
    this.clearUserSubs();
    if (!this.client?.connected || this.activeUserId === null || !this.userCallbacks) return;
    const uid = this.activeUserId;
    const cb = this.userCallbacks;

    this.userSubs.push(
      this.client.subscribe(`/topic/user/${uid}/memory`, (frame) => {
        try {
          cb.onMemory(JSON.parse(frame.body) as MemoryChangedEvent);
        } catch {
          // ignore malformed event
        }
      }),
      this.client.subscribe(`/topic/user/${uid}/reviews`, (frame) => {
        try {
          cb.onReview(JSON.parse(frame.body) as MistakeDto);
        } catch {
          // ignore malformed event
        }
      })
    );
  }

  private resubscribePage() {
    this.clearPageSubs();
    if (!this.client?.connected || this.activePageId === null || !this.pageCallbacks) return;
    const pid = this.activePageId;
    const cb = this.pageCallbacks;

    this.pageSubs.push(
      this.client.subscribe(`/topic/page/${pid}/drawings`, (frame) => {
        try {
          cb.onDrawing(JSON.parse(frame.body) as DrawingMessage);
        } catch {
          // ignore malformed event
        }
      }),
      this.client.subscribe(`/topic/page/${pid}/trace`, (frame) => {
        try {
          cb.onTrace(JSON.parse(frame.body) as TraceDto);
        } catch {
          // ignore malformed event
        }
      }),
      this.client.subscribe(`/topic/page/${pid}/result`, (frame) => {
        try {
          cb.onResult(JSON.parse(frame.body) as AgentResultEvent);
        } catch {
          // ignore malformed event
        }
      })
    );
  }

  subscribeUser(userId: number | null, callbacks: UserCallbacks | null) {
    this.activeUserId = userId;
    this.userCallbacks = callbacks;
    if (this.mode === 'live') {
      this.resubscribeUser();
    }
  }

  subscribePage(pageId: number | null, callbacks: PageCallbacks | null) {
    this.activePageId = pageId;
    this.pageCallbacks = callbacks;
    if (this.mode === 'live') {
      this.resubscribePage();
    }
  }

  publishDrawing(pageId: number, msg: DrawingMessage) {
    if (this.mode === 'mock') {
      mockStore.applyDrawingMessage(pageId, msg);
      return;
    }
    if (this.client?.connected) {
      this.client.publish({
        destination: `/app/page/${pageId}/drawing`,
        body: JSON.stringify(msg),
      });
    }
  }
}

export const realtime = new RealtimeManager();
