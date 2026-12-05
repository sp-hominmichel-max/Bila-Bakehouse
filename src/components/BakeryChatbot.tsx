import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type {
  BakeScheduleEntry,
  BakeryItem,
  ChatMessage,
  ChatbotLogEntry,
  QuickFaqItem,
} from '../types/bakery';
import {
  QUICK_FAQ_ITEMS,
  buildChatContextPayload,
  buildLocalBakeryChatReply,
  buildQuickFaqReply,
} from '../utils/bakeryLogic';

interface BakeryChatbotProps {
  menuItems: BakeryItem[];
  bakeSchedule: BakeScheduleEntry[];
  hidden?: boolean;
  onRecordInteraction?: (entry: ChatbotLogEntry) => void;
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome-msg',
    role: 'assistant',
    text: "Hi! Ask me anything about today's loaves, cakes, tarts, custom sandwiches, 6% SST pricing, or counter pickup at UTM KL — or tap a quick question below.",
    timestampIso: new Date().toISOString(),
  };
}

export function BakeryChatbot({
  menuItems,
  bakeSchedule,
  hidden = false,
  onRecordInteraction,
}: BakeryChatbotProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);
  const [inputValue, setInputValue] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [showQuickDrawer, setShowQuickDrawer] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (messages.length > 1 || isSending) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (hidden) {
    return null;
  }

  const handleReset = () => {
    setMessages([createWelcomeMessage()]);
    setInputValue('');
    setShowQuickDrawer(false);
  };

  const handleQuickQuestion = (faq: QuickFaqItem) => {
    if (isSending) return;
    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `user-${now}`,
      role: 'user',
      text: faq.question,
      timestampIso: new Date(now).toISOString(),
    };
    const replyText = buildQuickFaqReply(faq.id, menuItems, bakeSchedule);
    const assistantMsg: ChatMessage = {
      id: `assistant-${now + 1}`,
      role: 'assistant',
      text: replyText,
      timestampIso: new Date(now + 1).toISOString(),
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    onRecordInteraction?.({
      id: `chat-${now}`,
      question: faq.question,
      reply: replyText,
      timestampIso: new Date(now).toISOString(),
      source: 'faq',
    });
    setShowQuickDrawer(false);
  };

  const handleSendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isSending) return;

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `user-${now}`,
      role: 'user',
      text: trimmed,
      timestampIso: new Date(now).toISOString(),
    };

    const conversationHistory = messages
      .filter((m) => m.id !== 'welcome-msg' && !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setShowQuickDrawer(false);

    if (window.location.protocol === 'file:') {
      const localReply = buildLocalBakeryChatReply(trimmed, menuItems, bakeSchedule);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: localReply,
          timestampIso: new Date().toISOString(),
        },
      ]);
      onRecordInteraction?.({
        id: `chat-${now}`,
        question: trimmed,
        reply: localReply,
        timestampIso: new Date(now).toISOString(),
        source: 'custom',
      });
      inputRef.current?.focus();
      return;
    }

    setIsSending(true);

    try {
      const { menuContext, scheduleContext } = buildChatContextPayload(
        menuItems,
        bakeSchedule,
      );

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: conversationHistory,
          menuContext,
          scheduleContext,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      const resolvedReply =
        response.ok && payload.reply
          ? payload.reply
          : buildLocalBakeryChatReply(trimmed, menuItems, bakeSchedule);

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: resolvedReply,
          timestampIso: new Date().toISOString(),
        },
      ]);
      onRecordInteraction?.({
        id: `chat-${now}`,
        question: trimmed,
        reply: resolvedReply,
        timestampIso: new Date(now).toISOString(),
        source: 'custom',
      });
    } catch {
      const localReply = buildLocalBakeryChatReply(trimmed, menuItems, bakeSchedule);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: localReply,
          timestampIso: new Date().toISOString(),
        },
      ]);
      onRecordInteraction?.({
        id: `chat-${now}`,
        question: trimmed,
        reply: localReply,
        timestampIso: new Date(now).toISOString(),
        source: 'custom',
      });
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  const hasStartedConversation = messages.length > 1;
  const showQuickQuestionsPanel = !hasStartedConversation || showQuickDrawer;

  return (
    <>
      {/* Floating Chat Launcher */}
      {!isOpen && (
        <button
          type="button"
          data-testid="bakery-chat-launcher"
          onClick={() => setIsOpen(true)}
          aria-label="Open Bila² Bakehouse counter assistant chat"
          className="fixed bottom-14 right-4 sm:bottom-16 sm:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 min-h-11 bg-[#18181B] hover:bg-[#2D4A3E] text-white text-sm font-medium rounded-full shadow-lg border border-white/15 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Ask Bakery</span>
        </button>
      )}

      {/* Chat Panel Dialog */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Bila² Bakehouse Counter Assistant"
          data-testid="bakery-chat-dialog"
          className="fixed bottom-14 inset-x-3 sm:inset-x-auto sm:bottom-16 sm:right-6 z-40 sm:w-[390px] h-[min(590px,calc(100dvh-5.5rem))] bg-white border border-black/[0.12] rounded-xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-white border-b border-black/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[#18181B] leading-tight truncate">
                Counter Assistant
              </h2>
              <p className="text-xs text-[#52525B] truncate mt-0.5">
                UTM KL · Instant Menu &amp; Pickup Help
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {hasStartedConversation && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset chat conversation"
                  title="Reset chat"
                  className="w-10 h-10 inline-flex items-center justify-center rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close bakery chat"
                className="w-10 h-10 inline-flex items-center justify-center rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Conversation Messages */}
          <div
            data-testid="bakery-chat-messages"
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F7F6F3]/70"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-[#18181B] text-white'
                        : msg.isError
                          ? 'bg-white text-[#B91C1C] border border-[#B91C1C]/30'
                          : 'bg-white text-[#18181B] border border-black/[0.08]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex justify-start" aria-live="polite">
                <div className="bg-white border border-black/[0.08] rounded-lg px-3.5 py-2.5 text-xs text-[#52525B]">
                  Checking counter menu &amp; replying...
                </div>
              </div>
            )}

            {/* Frequently Asked Quick Questions (inline on start or toggled) */}
            {showQuickQuestionsPanel && (
              <div
                data-testid="faq-quick-questions"
                aria-label="Frequently asked questions"
                className="pt-1 space-y-2"
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#52525B]">
                  Frequent Questions
                </p>
                <div className="flex flex-col gap-1.5">
                  {QUICK_FAQ_ITEMS.map((faq) => (
                    <button
                      key={faq.id}
                      type="button"
                      disabled={isSending}
                      onClick={() => handleQuickQuestion(faq)}
                      className="w-full text-left px-3 py-2 min-h-9 text-xs font-medium text-[#18181B] bg-white hover:bg-[#EFECE6] border border-black/[0.12] hover:border-[#2D4A3E] rounded-md transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {faq.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Toggle Quick Questions Strip once conversation has started */}
          {hasStartedConversation && (
            <div className="px-3 py-1.5 bg-white border-t border-black/[0.07] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowQuickDrawer((prev) => !prev)}
                aria-expanded={showQuickDrawer}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2D4A3E] hover:underline cursor-pointer"
              >
                {showQuickDrawer ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hide quick questions</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Show frequent questions</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Message Input Form */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-white border-t border-black/[0.08] flex items-center gap-2 shrink-0"
          >
            <label htmlFor="bakery-chat-input" className="sr-only">
              Ask a question about menu, hours, or pickup
            </label>
            <input
              ref={inputRef}
              id="bakery-chat-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              maxLength={600}
              placeholder="Ask about loaves, cakes, SST, pickup..."
              className="flex-1 min-w-0 px-3 py-2 min-h-10 text-sm bg-[#F7F6F3] border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/75 focus:outline-none focus:bg-white focus:border-[#2D4A3E]"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              aria-label="Send message"
              className="w-10 h-10 inline-flex items-center justify-center rounded-md bg-[#2D4A3E] hover:bg-[#233B31] disabled:bg-[#2D4A3E]/40 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
