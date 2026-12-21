import { useEffect, useRef, useState } from "react";
import { Send, User, MessageCircle, X, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import type { Socket } from "socket.io-client";
import { createVisitorSocket } from "../../utils/socket";
import {
  createVisitorSession,
  getVisitorMe,
  fetchVisitorAdmins,
  fetchVisitorConversations,
  startVisitorConversation,
  fetchVisitorMessages,
  markVisitorRead,
  type VisitorSession,
  type VisitorAdmin,
  type VisitorConversation,
  type ChatMessage,
} from "../../Features/contact/contact";
import "./LiveChat.css";

const STORAGE_KEY = "portfolio_visitor_chat";

const LiveChat = () => {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<VisitorSession | null>(null);
  const [username, setUsername] = useState("");
  const [starting, setStarting] = useState(false);

  const [admins, setAdmins] = useState<VisitorAdmin[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());

  const [conversations, setConversations] = useState<VisitorConversation[]>([]);
  const [activeConv, setActiveConv] = useState<VisitorConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showList, setShowList] = useState(true);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [typingPeer, setTypingPeer] = useState<number | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const activeConvRef = useRef<VisitorConversation | null>(null);

  useEffect(() => {
    activeConvRef.current = activeConv;
  }, [activeConv]);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;
    const restore = async () => {
      try {
        const parsed = JSON.parse(stored) as VisitorSession;
        const me = await getVisitorMe(parsed.visitorToken);
        setSession(me);
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    };
    restore();
  }, []);

  useEffect(() => {
    if (!session) return;
    const s = createVisitorSocket(session.visitorToken);
    socketRef.current = s;

    s.on("connect", () => {
      fetchVisitorAdmins(session.visitorToken).then(setAdmins).catch(() => {});
      fetchVisitorConversations(session.visitorToken)
        .then(setConversations)
        .catch(() => {});
    });

    s.on("presence:list", (payload: any) => {
      const set = new Set<string>();
      (payload?.users || []).forEach((u: any) => set.add(`${u.role}:${u.id}`));
      setOnlineIds(set);
    });

    s.on("presence:online", (payload: any) => {
      setOnlineIds((prev) => {
        const next = new Set(prev);
        next.add(`${payload.role}:${payload.userId}`);
        return next;
      });
    });

    s.on("presence:offline", (payload: any) => {
      setOnlineIds((prev) => {
        const next = new Set(prev);
        next.delete(`${payload.role}:${payload.userId}`);
        return next;
      });
    });

    s.on("chat:new", (payload: any) => {
      const msg: ChatMessage = payload.message;
      const convId = payload.conversationId;
      const currentConv = activeConvRef.current;

      setMessages((prev) => {
        if (currentConv && currentConv.id === convId) {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        }
        return prev;
      });

      setConversations((prev) => {
        const found = prev.find((c) => c.id === convId);
        if (found) {
          return prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  lastMessagePreview: msg.body.slice(0, 120),
                  lastMessageAt: msg.createdAt,
                  unreadCount:
                    currentConv && currentConv.id === convId
                      ? c.unreadCount
                      : c.unreadCount + 1,
                }
              : c
          );
        }
        fetchVisitorConversations(session.visitorToken)
          .then(setConversations)
          .catch(() => {});
        return prev;
      });
    });

    s.on("chat:delivered", (payload: any) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === payload.messageId ? { ...m, deliveredAt: payload.deliveredAt } : m
        )
      );
    });

    s.on("chat:read", (payload: any) => {
      const ids = new Set<number>(payload.messageIds || []);
      setMessages((prev) =>
        prev.map((m) => (ids.has(m.id) ? { ...m, readAt: payload.readAt } : m))
      );
    });

    s.on("chat:typing", (payload: any) => {
      const currentConv = activeConvRef.current;
      if (currentConv && payload.conversationId === currentConv.id) {
        setTypingPeer(payload.isTyping ? payload.fromUserId : null);
      }
    });

    return () => {
      s.disconnect();
      socketRef.current = null;
    };
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const peer = activeConv?.otherParticipant;
    if (!peer) return;
    socketRef.current?.emit("chat:typing", {
      toUserId: peer.id,
      toUserType: "admin",
      conversationId: activeConv?.id,
      isTyping: false,
    });
  }, [activeConv, session]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingPeer]);

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 2) {
      toast.error("Username must be at least 2 characters");
      return;
    }
    setStarting(true);
    try {
      const s = await createVisitorSession(username.trim());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      setSession(s);
      toast.success(`Welcome, ${s.username}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to start session");
    } finally {
      setStarting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    socketRef.current?.disconnect();
    setSession(null);
    setConversations([]);
    setMessages([]);
    setActiveConv(null);
    setAdmins([]);
    setOnlineIds(new Set());
    setUsername("");
  };

  const openConversation = async (conv: VisitorConversation) => {
    setActiveConv(conv);
    setShowList(false);
    try {
      const msgs = await fetchVisitorMessages(session!.visitorToken, conv.id);
      setMessages(msgs);
      if (msgs.length > 0) {
        const last = msgs[msgs.length - 1];
        socketRef.current?.emit("chat:read", {
          conversationId: conv.id,
          upToMessageId: last.id,
        });
        await markVisitorRead(session!.visitorToken, conv.id, last.id).catch(() => {});
      }
      setConversations((prev) =>
        prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load messages");
    }
  };

  const startWithAdmin = async (admin: VisitorAdmin) => {
    try {
      const conv = await startVisitorConversation(session!.visitorToken, admin.id);
      const convWithParticipant: VisitorConversation = {
        ...(conv as any),
        otherParticipant: {
          id: admin.id,
          firstName: admin.firstName,
          lastName: admin.lastName,
          role: admin.role,
          isActive: admin.isActive,
          lastSeenAt: admin.lastSeenAt,
        },
        unreadCount: (conv as any).unreadCount || 0,
        isSuperAdminInvolved: admin.id === 0,
        isVisitorInvolved: true,
      };

      setConversations((prev) => {
        if (prev.some((c) => c.id === conv.id)) return prev;
        return [convWithParticipant, ...prev];
      });
      await openConversation(convWithParticipant);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to start conversation");
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const peer = activeConv?.otherParticipant;
    if (!text.trim() || !activeConv || !peer) return;
    setSending(true);

    socketRef.current?.emit(
      "chat:send",
      {
        toUserId: peer.id,
        toUserType: "admin",
        body: text.trim(),
      },
      (res: any) => {
        setSending(false);
        if (res?.ok) {
          setText("");
        } else {
          toast.error(res?.error || "Failed to send message");
        }
      }
    );
  };

  const handleTyping = (value: string) => {
    setText(value);
    const peer = activeConv?.otherParticipant;
    if (!activeConv || !peer) return;

    socketRef.current?.emit("chat:typing", {
      toUserId: peer.id,
      toUserType: "admin",
      conversationId: activeConv.id,
      isTyping: true,
    });

    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      socketRef.current?.emit("chat:typing", {
        toUserId: peer.id,
        toUserType: "admin",
        conversationId: activeConv.id,
        isTyping: false,
      });
    }, 1500);
  };

  const adminName = (a: { firstName?: string; lastName?: string; role: string }) => {
    const full = `${a.firstName || ""} ${a.lastName || ""}`.trim();
    return full || (a.role === "super_admin" ? "Support" : "Admin");
  };

  const isOnline = (id: number, role: string) =>
    onlineIds.has(`${role}:${id}`) || (onlineIds.has("super_admin:0") && id === 0);

  const activePeer = activeConv?.otherParticipant ?? null;
  const peerOnline = activePeer ? isOnline(activePeer.id, activePeer.role) : false;

  const sortedAdmins = [...admins].sort((a, b) => {
    const aOnline = isOnline(a.id, a.role) ? 1 : 0;
    const bOnline = isOnline(b.id, b.role) ? 1 : 0;
    if (aOnline !== bOnline) return bOnline - aOnline;
    if (a.role === "super_admin" && b.role !== "super_admin") return -1;
    if (b.role === "super_admin" && a.role !== "super_admin") return 1;
    return 0;
  });

  const anyAdminOnline = sortedAdmins.some((a) => isOnline(a.id, a.role));

  return (
    <>
      <button
        type="button"
        className="lc-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="Live chat"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        {!open && <span className="lc-fab-dot" />}
      </button>

      {open && (
        <div className="lc-panel">
          <div className="lc-head">
            <div className="lc-head-left">
              <span className="lc-head-title">Live Chat</span>
              {session && <span className="lc-head-user">@{session.username}</span>}
            </div>
            {session && (
              <button className="lc-logout" onClick={handleLogout} title="Sign out">
                Sign out
              </button>
            )}
          </div>

          {!session ? (
            <form className="lc-start" onSubmit={handleStartSession}>
              <p className="lc-start-text">
                Enter a username to start chatting with our team in real time.
              </p>
              <div className="lc-start-row">
                <User size={16} />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Your username"
                  maxLength={255}
                  disabled={starting}
                />
              </div>
              <button type="submit" className="lc-start-btn" disabled={starting}>
                {starting ? "Starting..." : "Start Chat"}
              </button>
            </form>
          ) : activeConv && activePeer && !showList ? (
            <div className="lc-chat">
              <div className="lc-chat-head">
                <button className="lc-back" onClick={() => setShowList(true)}>
                  <ChevronLeft size={16} />
                </button>
                <div className="lc-chat-user">
                  <span className="lc-chat-name">{adminName(activePeer)}</span>
                  <span className={`lc-status ${peerOnline ? "lc-online" : "lc-offline"}`}>
                    {peerOnline
                      ? "Online"
                      : "Offline — messages delivered when they return"}
                  </span>
                </div>
              </div>

              <div className="lc-messages">
                {messages.map((m) => {
                  const mine = m.senderRole === "visitor";
                  return (
                    <div
                      key={m.id}
                      className={`lc-msg ${mine ? "lc-msg-mine" : "lc-msg-theirs"}`}
                    >
                      <div className="lc-msg-body">{m.body}</div>
                      <div className="lc-msg-meta">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {mine && m.readAt && " · Read"}
                        {mine && !m.readAt && m.deliveredAt && " · Delivered"}
                      </div>
                    </div>
                  );
                })}
                {typingPeer && <div className="lc-typing">Admin is typing...</div>}
                <div ref={messagesEndRef} />
              </div>

              <form className="lc-form" onSubmit={handleSend}>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => handleTyping(e.target.value)}
                  placeholder="Type a message..."
                  disabled={sending}
                />
                <button type="submit" disabled={sending || !text.trim()}>
                  <Send size={16} />
                </button>
              </form>
            </div>
          ) : (
            <div className="lc-list">
              {conversations.length > 0 && (
                <div className="lc-section">
                  <div className="lc-section-label">Your Conversations</div>
                  {conversations.map((c) => (
                    <button
                      key={c.id}
                      className="lc-conv"
                      onClick={() => openConversation(c)}
                    >
                      <div className="lc-conv-avatar">
                        <User size={15} />
                      </div>
                      <div className="lc-conv-info">
                        <span className="lc-conv-name">
                          {c.otherParticipant ? adminName(c.otherParticipant) : "Admin"}
                        </span>
                        <span className="lc-conv-preview">
                          {c.lastMessagePreview || "Start chatting..."}
                        </span>
                      </div>
                      {c.unreadCount > 0 && (
                        <span className="lc-badge">{c.unreadCount}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="lc-section">
                <div className="lc-section-label">
                  Talk to an Admin{" "}
                  <span className={anyAdminOnline ? "lc-online" : "lc-offline"}>
                    · {anyAdminOnline ? "Admins online" : "No admins online — leave a message"}
                  </span>
                </div>
                {sortedAdmins.map((a) => (
                  <button
                    key={`${a.role}:${a.id}`}
                    className="lc-admin"
                    onClick={() => startWithAdmin(a)}
                  >
                    <div className="lc-conv-avatar">
                      <User size={15} />
                    </div>
                    <div className="lc-conv-info">
                      <span className="lc-conv-name">{adminName(a)}</span>
                      <span
                        className={`lc-status ${
                          isOnline(a.id, a.role) ? "lc-online" : "lc-offline"
                        }`}
                      >
                        {isOnline(a.id, a.role)
                          ? "Online"
                          : "Offline — leave a message"}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default LiveChat;