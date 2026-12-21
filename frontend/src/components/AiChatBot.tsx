import React, { FormEvent, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useLocation } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

interface ChatSource {
  section: string;
  act: string;
  title: string;
  description: string;
  score: number;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

export default function AiChatBot() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Ask me a legal question or describe an incident. I can help identify relevant Indian laws and next steps.',
    },
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, loading]);

  if (['/', '/auth', '/login', '/signup', '/admin-login'].includes(location.pathname)) {
    return null;
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const message = input.trim();
    if (!message || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: message }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/ai-chat`, {
        message,
        history: nextMessages.slice(-8),
      });
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: response.data.answer,
          sources: response.data.sources || [],
        },
      ]);
    } catch (error: any) {
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: error.response?.data?.error || 'I could not answer that right now. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`ai-chat-widget ${open ? 'open' : ''}`}>
      {open && (
        <section className="ai-chat-panel" aria-label="NyayaDesk AI assistant">
          <header className="ai-chat-header">
            <div>
              <span className="ai-chat-status"><i /> Online</span>
              <h2>NyayaDesk AI</h2>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close AI chat">×</button>
          </header>

          <div className="ai-chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`ai-chat-message ${message.role}`}>
                <div>{message.content}</div>
                {message.sources && message.sources.length > 0 && (
                  <div className="ai-chat-sources">
                    {message.sources.map((source) => (
                      <span key={`${source.section}-${source.title}`}>
                        Section {source.section} · {source.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="ai-chat-message assistant ai-chat-loading">
                <span /><span /><span />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="ai-chat-form" onSubmit={sendMessage}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about a law or incident..."
              aria-label="Your legal query"
              maxLength={2000}
            />
            <button type="submit" disabled={!input.trim() || loading} aria-label="Send query">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-chat-launcher"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
        aria-expanded={open}
      >
        {open ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <path d="M8 10h.01M12 10h.01M16 10h.01" />
          </svg>
        )}
      </button>
    </div>
  );
}
