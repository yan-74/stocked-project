import express from 'express';
import process from 'node:process';
import stockRouter from './routes/stock-info.mjs'
import stocksRouter from './routes/stocks.mjs'
import questionRouter from './routes/questions.mjs'
import commentRouter from './routes/comments.mjs'
import transactionRouter from './routes/transactions.mjs'
import userInfoRouter from './routes/user-info.mjs'
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE || ".env" });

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

export default app;
