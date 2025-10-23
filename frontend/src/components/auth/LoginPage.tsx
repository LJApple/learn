import React, { useState } from 'react';
import { 
  Form, 
  Input, 
  Button, 
  Card, 
  Typography, 
  Space, 
  Alert, 
  Tabs,
  Row,
  Col
} from 'antd';
import { UserOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { useAppStore } from '../../store/useAppStore';
import { authApi } from '../../services/api';

const { Title, Text } = Typography;

interface LoginPageProps {
  onLoginSuccess: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [activeTab, setActiveTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setUser } = useAppStore();
  const [loginForm] = Form.useForm();
  const [registerForm] = Form.useForm();

  const handleLogin = async (values: { email: string; password: string }) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authApi.login(values.email, values.password);

      if (response.success && response.data) {
        // Store token in localStorage
        localStorage.setItem('auth_token', response.data.token);
        
        // Update user state
        setUser(response.data.user);
        
        // Call success callback
        onLoginSuccess();
      } else {
        setError(response.error || '登录失败');
      }
    } catch (error: any) {
      console.error('Login error:', error);
      setError(error.response?.data?.error || '网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (values: { username: string; email: string; password: string }) => {
    setLoading(true);
    setError(null);

    try {
      const response = await authApi.register(values.username, values.email, values.password);

      if (response.success && response.data) {
        // Store token in localStorage
        localStorage.setItem('auth_token', response.data.token);
        
        // Update user state
        setUser(response.data.user);
        
        // Call success callback
        onLoginSuccess();
      } else {
        setError(response.error || '注册失败');
      }
    } catch (error: any) {
      console.error('Register error:', error);
      setError(error.response?.data?.error || '网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  const loginTab = (
    <Form
      form={loginForm}
      name="login"
      onFinish={handleLogin}
      layout="vertical"
      size="large"
    >
      <Form.Item
        name="email"
        label="邮箱地址"
        rules={[
          { required: true, message: '请输入邮箱地址!' },
          { type: 'email', message: '请输入有效的邮箱地址!' }
        ]}
      >
        <Input 
          prefix={<MailOutlined />} 
          placeholder="请输入邮箱地址" 
        />
      </Form.Item>

      <Form.Item
        name="password"
        label="密码"
        rules={[{ required: true, message: '请输入密码!' }]}
      >
        <Input.Password 
          prefix={<LockOutlined />} 
          placeholder="请输入密码" 
        />
      </Form.Item>

      <Form.Item>
        <Button 
          type="primary" 
          htmlType="submit" 
          loading={loading}
          block
        >
          登录
        </Button>
      </Form.Item>
    </Form>
  );

  const registerTab = (
    <Form
      form={registerForm}
      name="register"
      onFinish={handleRegister}
      layout="vertical"
      size="large"
    >
      <Form.Item
        name="username"
        label="用户名"
        rules={[
          { required: true, message: '请输入用户名!' },
          { min: 3, message: '用户名至少3个字符!' }
        ]}
      >
        <Input 
          prefix={<UserOutlined />} 
          placeholder="请输入用户名" 
        />
      </Form.Item>

      <Form.Item
        name="email"
        label="邮箱地址"
        rules={[
          { required: true, message: '请输入邮箱地址!' },
          { type: 'email', message: '请输入有效的邮箱地址!' }
        ]}
      >
        <Input 
          prefix={<MailOutlined />} 
          placeholder="请输入邮箱地址" 
        />
      </Form.Item>

      <Form.Item
        name="password"
        label="密码"
        rules={[
          { required: true, message: '请输入密码!' },
          { min: 6, message: '密码至少6个字符!' }
        ]}
      >
        <Input.Password 
          prefix={<LockOutlined />} 
          placeholder="请输入密码" 
        />
      </Form.Item>

      <Form.Item>
        <Button 
          type="primary" 
          htmlType="submit" 
          loading={loading}
          block
        >
          注册
        </Button>
      </Form.Item>
    </Form>
  );

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <Row justify="center" style={{ width: '100%' }}>
        <Col xs={22} sm={16} md={12} lg={8} xl={6}>
          <Card
            style={{
              borderRadius: '12px',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)'
            }}
          >
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <div style={{ textAlign: 'center' }}>
                <Title level={2} style={{ margin: 0, color: '#1677ff' }}>
                  DeepSeek Chat
                </Title>
                <Text type="secondary">
                  智能对话助手
                </Text>
              </div>

              {error && (
                <Alert
                  message={error}
                  type="error"
                  showIcon
                  closable
                  onClose={() => setError(null)}
                />
              )}

              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                centered
                items={[
                  {
                    key: 'login',
                    label: '登录',
                    children: loginTab,
                  },
                  {
                    key: 'register',
                    label: '注册',
                    children: registerTab,
                  },
                ]}
              />
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};