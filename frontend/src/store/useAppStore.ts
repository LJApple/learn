import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AppState, Conversation, Message, User, ChatSettings } from '../types';

interface AppStore extends AppState {
  // Actions
  setUser: (user: User | null) => void;
  setCurrentConversation: (conversation: Conversation | null) => void;
  addConversation: (conversation: Conversation) => void;
  updateConversation: (id: string, updates: Partial<Conversation>) => void;
  deleteConversation: (id: string) => void;
  addMessage: (conversationId: string, message: Message) => void;
  updateMessage: (conversationId: string, messageId: string, updates: Partial<Message>) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  updateSettings: (settings: Partial<ChatSettings>) => void;
  toggleTheme: () => void;
  createNewConversation: () => Conversation;
}

const defaultSettings: ChatSettings = {
  model: 'gpt-3.5-turbo',
  temperature: 0.7,
  maxTokens: 2048,
  systemPrompt: 'You are a helpful AI assistant.',
};

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      conversations: [],
      currentConversation: null,
      isLoading: false,
      error: null,
      settings: defaultSettings,
      theme: 'light',

      // Actions
      setUser: (user) => set({ user }),

      setCurrentConversation: (conversation) => set({ currentConversation: conversation }),

      addConversation: (conversation) =>
        set((state) => ({
          conversations: [conversation, ...state.conversations],
        })),

      updateConversation: (id, updates) =>
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === id ? { ...conv, ...updates, updatedAt: new Date() } : conv
          ),
          currentConversation:
            state.currentConversation?.id === id
              ? { ...state.currentConversation, ...updates, updatedAt: new Date() }
              : state.currentConversation,
        })),

      deleteConversation: (id) =>
        set((state) => ({
          conversations: state.conversations.filter((conv) => conv.id !== id),
          currentConversation:
            state.currentConversation?.id === id ? null : state.currentConversation,
        })),

      addMessage: (conversationId, message) =>
        set((state) => {
          const updatedConversations = state.conversations.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: [...conv.messages, message],
                  updatedAt: new Date(),
                }
              : conv
          );

          const updatedCurrentConversation =
            state.currentConversation?.id === conversationId
              ? {
                  ...state.currentConversation,
                  messages: [...state.currentConversation.messages, message],
                  updatedAt: new Date(),
                }
              : state.currentConversation;

          return {
            conversations: updatedConversations,
            currentConversation: updatedCurrentConversation,
          };
        }),

      updateMessage: (conversationId, messageId, updates) =>
        set((state) => {
          const updatedConversations = state.conversations.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((msg) =>
                    msg.id === messageId ? { ...msg, ...updates } : msg
                  ),
                  updatedAt: new Date(),
                }
              : conv
          );

          const updatedCurrentConversation =
            state.currentConversation?.id === conversationId
              ? {
                  ...state.currentConversation,
                  messages: state.currentConversation.messages.map((msg) =>
                    msg.id === messageId ? { ...msg, ...updates } : msg
                  ),
                  updatedAt: new Date(),
                }
              : state.currentConversation;

          return {
            conversations: updatedConversations,
            currentConversation: updatedCurrentConversation,
          };
        }),

      setLoading: (loading) => set({ isLoading: loading }),

      setError: (error) => set({ error }),

      updateSettings: (settings) =>
        set((state) => ({
          settings: { ...state.settings, ...settings },
        })),

      toggleTheme: () =>
        set((state) => ({
          theme: state.theme === 'light' ? 'dark' : 'light',
        })),

      createNewConversation: () => {
        // Clear current conversation to force creation of new one
        // Don't create conversation here, let ChatInterface handle it
        // when the first message is sent
        get().setCurrentConversation(null);
        
        return {
          id: '',
          title: 'New Conversation',
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
    }),
    {
      name: 'deepseek-app-storage',
      partialize: (state) => ({
        conversations: state.conversations,
        settings: state.settings,
        theme: state.theme,
        user: state.user,
      }),
    }
  )
);