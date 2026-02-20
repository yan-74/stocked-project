import express from 'express';
import process from 'node:process';
import stockRouter from './routes/stock-info.mjs'
import stocksRouter from './routes/stocks.mjs'
import questionRouter from './routes/questions.mjs'
import commentRouter from './routes/comments.mjs'
import transactionRouter from './routes/transactions.mjs'
import userInfoRouter from './routes/user-info.mjs'
import progressRouter from './routes/progress.mjs'
import dotenv from 'dotenv';
import "./config/env.mjs";
import authRouter from "./routes/auth.mjs";


const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

//test route
app.get('/api/hello', (req, res) => {
  res.json({ message: "Hello World" });
});

app.use('/api/stock', stockRouter);
app.use('/api/stocks', stocksRouter);
app.use('/api/question', questionRouter);
app.use('/api/comments', commentRouter);
app.use('/api/transactions', transactionRouter);
app.use('/api/user-info', userInfoRouter);
app.use("/api/auth", authRouter);
app.use('/api/progress', progressRouter);

export default app;
