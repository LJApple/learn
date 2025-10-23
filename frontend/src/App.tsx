import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { ChatInterface } from './components/chat/ChatInterface';
import { LoginPage } from './components/auth/LoginPage';
import { useAppStore } from './store/useAppStore';
import { Conversation } from './types';

function App() {
  const {
    theme,
    user,
    currentConversation,
    setCurrentConversation,
    createNewConversation,
  } = useAppStore();
  
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Check authentication status on app load
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('auth_token');
      if (token && user) {
        setIsAuthenticated(true);
      } else if (token) {
        // Token exists but no user data, validate token
        try {
          // You could add a token validation API call here
          setIsAuthenticated(true);
        } catch (error) {
          console.error('Token validation failed:', error);
          localStorage.removeItem('auth_token');
          setIsAuthenticated(false);
        }
      } else {
        setIsAuthenticated(false);
      }
      setIsLoading(false);
    };

    checkAuth();
  }, [user]);

  // Apply theme to document
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const handleNewChat = () => {
    createNewConversation();
  };

  const handleSelectConversation = (conversation: Conversation) => {
    setCurrentConversation(conversation);
  };

  const handleLoginSuccess = () => {
    // 清理可能存在的旧数据
    const storage = localStorage.getItem('deepseek-app-storage');
    if (storage) {
      try {
        const data = JSON.parse(storage);
        // 清理旧的UUID格式对话
        if (data.state && data.state.conversations) {
          data.state.conversations = data.state.conversations.filter((conv: any) => 
            conv.id && !conv.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
          );
          localStorage.setItem('deepseek-app-storage', JSON.stringify(data));
        }
      } catch (error) {
        console.warn('Failed to clean old conversation data:', error);
      }
    }
    
    setIsAuthenticated(true);
  };

  // Show loading spinner while checking authentication
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">加载中...</p>
        </div>
      </div>
    );
  }

  // Show login page if not authenticated
  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Sidebar */}
      <Sidebar
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                {currentConversation?.title || 'DeepSeek Chat'}
              </h1>
              {currentConversation && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  {currentConversation.messages.length} messages
                </p>
              )}
            </div>
            
            <div className="flex items-center gap-3">
              <div className="text-sm text-gray-500 dark:text-gray-400">
                Model: GPT-3.5 Turbo
              </div>
            </div>
          </div>
        </header>

        {/* Chat Interface */}
        <ChatInterface />
      </div>
    </div>
  );
}

export default App;
