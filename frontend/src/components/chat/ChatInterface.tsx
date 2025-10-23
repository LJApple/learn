import React, { useEffect, useRef, useState } from 'react';
import { MessageBubble } from './MessageBubble';
import { ChatInput } from './ChatInput';
import { useAppStore } from '../../store/useAppStore';
import { chatApi } from '../../services/api';
import { Message } from '../../types';
import { Bot, Sparkles } from 'lucide-react';

export const ChatInterface: React.FC = () => {
  const {
    currentConversation,
    addMessage,
    updateMessage,
    addConversation,
    setCurrentConversation,
    setLoading,
    setError,
    settings,
  } = useAppStore();

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentConversation?.messages]);

  const handleSendMessage = async (content: string) => {
    if (!content.trim()) return;

    let conversation = currentConversation;

    // 如果没有当前对话，先创建一个新对话
    if (!conversation) {
      try {
        console.log('No current conversation, creating new one...');
        const newConversation = await chatApi.createConversation('新对话');
        console.log('New conversation response:', newConversation);
        
        conversation = {
          id: newConversation._id,
          title: newConversation.title,
          messages: [],
          createdAt: new Date(newConversation.createdAt),
          updatedAt: new Date(newConversation.updatedAt),
        };
        
        console.log('Created conversation object:', conversation);
        
        // 更新store中的对话
        addConversation(conversation);
        setCurrentConversation(conversation);
      } catch (error) {
        console.error('Failed to create conversation:', error);
        setError('创建对话失败，请重试');
        return;
      }
    }

    // 验证conversationId是否有效
    if (!conversation || !conversation.id || conversation.id.trim() === '') {
      console.log('No valid conversation, will create new one');
      // 如果没有有效的对话ID，清空当前对话以触发新对话创建
      if (conversation && conversation.id === '') {
        setCurrentConversation(null);
        conversation = null;
      }
    }

    setLoading(true);

    try {
      let assistantContent = '';

      // 调用API发送消息并获取返回的消息对象
      const { userMessage, assistantMessage } = await chatApi.sendMessage(
        content,
        conversation.id,
        settings,
        (chunk: string) => {
          assistantContent += chunk;
          // 实时更新助手消息内容
          if (assistantMessage && assistantMessage.id) {
            updateMessage(conversation.id, assistantMessage.id, { content: assistantContent });
          }
        }
      );

      // 添加用户消息到store
      addMessage(conversation.id, userMessage);

      // 添加助手消息到store（初始为空内容）
      addMessage(conversation.id, {
        ...assistantMessage,
        content: '', // 初始为空，通过流式更新
      });

    } catch (error) {
      console.error('Failed to send message:', error);
      // 添加错误消息
      const errorMessage: Message = {
        id: '', // 让后端生成ID
        content: '抱歉，发送消息时出现错误，请重试。',
        role: 'assistant',
        timestamp: new Date(),
      };
      addMessage(conversation.id, errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    if (streamingMessageId && currentConversation) {
      updateMessage(currentConversation.id, streamingMessageId, {
        isStreaming: false,
      });
    }
    
    setIsStreaming(false);
    setStreamingMessageId(null);
    setLoading(false);
  };

  const handleCopyMessage = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
  };

  if (!currentConversation) {
    return (
      <div className="chat-container bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-slate-900 dark:to-indigo-950">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center max-w-lg mx-auto p-8">
            <div className="relative mb-8">
              <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/25">
                <Bot size={36} className="text-white" />
              </div>
              <div className="absolute -top-2 -right-2 w-6 h-6 bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full animate-pulse"></div>
            </div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent mb-4">
              Welcome to DeepSeek Chat
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-8 text-lg leading-relaxed">
              Experience the future of AI conversation. Ask questions, get coding help, 
              or explore ideas with our advanced AI assistant.
            </p>
            <div className="flex items-center justify-center gap-3 text-sm text-gray-500 dark:text-gray-400 bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm rounded-full px-4 py-2 border border-gray-200/50 dark:border-gray-700/50">
              <Sparkles size={18} className="text-yellow-500" />
              <span className="font-medium">Powered by advanced AI technology</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-container bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-slate-900 dark:to-indigo-950">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {currentConversation.messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center max-w-md mx-auto p-8">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/25">
                <Bot size={28} className="text-white" />
              </div>
              <h3 className="text-xl font-semibold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent mb-3">
                Start the conversation
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-base leading-relaxed">
                Type your message below to begin chatting with the AI assistant.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-0 px-4 py-6">
            {currentConversation.messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                onCopy={handleCopyMessage}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Chat Input */}
      <div className="border-t border-gray-200/50 dark:border-gray-700/50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
        <ChatInput
          onSendMessage={handleSendMessage}
          disabled={isStreaming}
          isStreaming={isStreaming}
          onStopStreaming={handleStopStreaming}
          placeholder="Type your message... (Enter to send, Shift+Enter for new line)"
        />
      </div>
    </div>
  );
};