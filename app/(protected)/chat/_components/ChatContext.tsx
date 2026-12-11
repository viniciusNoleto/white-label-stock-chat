'use client';

import { createContext, useContext } from 'react';
import type { IBlock } from '@/src/resources/block/models/Block';

export type ChatContextValue = {
  isAdmin: boolean;
  busy: boolean;
  updateBlock: (block: IBlock) => void;
  runAction: (tool: string, args: Record<string, any>, origin?: string | null) => void;
  sendText: (text: string) => void;
};

export const ChatContext = createContext<ChatContextValue | null>(null);

export const ViewOriginContext = createContext<string | null>(null);

export function useChat() {
  const context = useContext(ChatContext);

  if (!context) throw new Error('useChat precisa de <ChatContext.Provider>.');

  return context;
}
