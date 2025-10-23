import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';

// 导入中间件
import { errorHandler, notFound } from './middleware/errorHandler';

// 导入路由
import routes from './routes';

// 加载环境变量
dotenv.config();

// 创建Express应用
const app: Application = express();

// 信任代理（用于部署在反向代理后面）
app.set('trust proxy', 1);

// 安全中间件
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

// CORS配置
const corsOptions = {
  origin: function (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
    // 允许的源列表
    const allowedOrigins = [
      process.env.FRONTEND_URL || 'http://localhost:3000',
      'http://localhost:3000',
      'http://localhost:5173', // Vite开发服务器
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173'
    ];

    // 开发环境允许所有源
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }

    // 生产环境检查源
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS策略不允许此源'), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count']
};

app.use(cors(corsOptions));

// 请求日志中间件
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// 请求体解析中间件
app.use(express.json({ 
  limit: process.env.MAX_FILE_SIZE || '10mb',
  verify: (req: Request, res: Response, buf: Buffer) => {
    // 验证JSON格式
    try {
      JSON.parse(buf.toString());
    } catch (error) {
      throw new Error('无效的JSON格式');
    }
  }
}));

app.use(express.urlencoded({ 
  extended: true, 
  limit: process.env.MAX_FILE_SIZE || '10mb' 
}));

// 静态文件服务（如果需要）
const uploadsPath = process.env.UPLOAD_PATH || './uploads';
app.use('/uploads', express.static(path.resolve(uploadsPath)));

// 请求ID中间件（用于日志追踪）
app.use((req: Request, res: Response, next: NextFunction) => {
  req.id = Math.random().toString(36).substring(2, 15);
  res.setHeader('X-Request-ID', req.id);
  next();
});

// 请求时间中间件
app.use((req: Request, res: Response, next: NextFunction) => {
  req.startTime = Date.now();
  next();
});

// 响应时间中间件
app.use((req: Request, res: Response, next: NextFunction) => {
  const oldSend = res.send;
  
  res.send = function(data) {
    const responseTime = Date.now() - req.startTime!;
    res.setHeader('X-Response-Time', `${responseTime}ms`);
    
    // 记录慢请求
    if (responseTime > 1000) {
      console.warn(`🐌 慢请求警告: ${req.method} ${req.originalUrl} - ${responseTime}ms`);
    }
    
    return oldSend.call(this, data);
  };
  
  next();
});

// API路由
app.use('/', routes);

// 404处理中间件
app.use(notFound);

// 全局错误处理中间件
app.use(errorHandler);

// 优雅关闭处理
process.on('SIGTERM', () => {
  console.log('🛑 收到SIGTERM信号，开始优雅关闭...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 收到SIGINT信号，开始优雅关闭...');
  process.exit(0);
});

// 未捕获异常处理
process.on('uncaughtException', (error: Error) => {
  console.error('💥 未捕获的异常:', error);
  process.exit(1);
});

// 未处理的Promise拒绝
process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  console.error('💥 未处理的Promise拒绝:', reason);
  console.error('Promise:', promise);
  process.exit(1);
});

export default app;