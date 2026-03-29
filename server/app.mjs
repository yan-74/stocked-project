import express from 'express';
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import stockRouter from './routes/stock-info.mjs'
import stocksRouter from './routes/stocks.mjs'
import questionRouter from './routes/questions.mjs'
import commentRouter from './routes/comments.mjs'
import transactionRouter from './routes/transactions.mjs'
import userInfoRouter from './routes/user-info.mjs'
import progressRouter from './routes/progress.mjs'
import watchlistRouter from './routes/watchlist.mjs'
import coursesRouter from './routes/courses.mjs'
import createCourseRouter from './routes/create-course.mjs'
import courseAccessRouter from './routes/course-access.mjs'
import paymentsRouter from './routes/payments.mjs'
import "./config/env.mjs";
import authRouter from "./routes/auth.mjs";
import badgeAwardsRouter from './routes/badge-awards.mjs';
import aiChatRouter from './routes/ai-chat.mjs';
import partnersRouter from './routes/partners.mjs';


const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, "../client/dist");
const clientIndexPath = path.join(clientDistPath, "index.html");
const hasClientBuild = fs.existsSync(clientIndexPath);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

if (hasClientBuild) {
  app.use(express.static(clientDistPath));
}

//test route
app.get('/api/hello', (req, res) => {
  res.json({ message: "Hello World" });
});

// health check route for monitoring services
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.use('/api/stock', stockRouter);
app.use('/api/stocks', stocksRouter);
app.use('/api/question', questionRouter);
app.use('/api/comments', commentRouter);
app.use('/api/transactions', transactionRouter);
app.use('/api/user-info', userInfoRouter);
app.use("/api/auth", authRouter);
app.use('/api/progress', progressRouter);
app.use('/api/watchlist', watchlistRouter);
app.use('/api/courses', coursesRouter);
app.use('/api/badges', badgeAwardsRouter);
app.use('/api/create-course', createCourseRouter)
app.use('/api/course-access', courseAccessRouter)
app.use('/api/payments', paymentsRouter)
app.use('/api/ai', aiChatRouter);
app.use('/api/partners', partnersRouter);

if (hasClientBuild) {
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith("/api") || path.extname(req.path)) {
      return next();
    }
    return res.sendFile(clientIndexPath);
  });
}

export default app;
