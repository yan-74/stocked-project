import express from 'express';
import cors from 'cors';
import process from 'node:process';
import stockRouter from './routes/stock-info.mjs'
import questionRouter from './routes/questions.mjs'
import commentRouter from './routes/comments.mjs'

try {
  process.loadEnvFile();
} catch {
  // .env file not present (e.g. in production); env vars are set via Azure App Settings
}

const app = express();
const port = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

//test route
app.get('/api/hello', (req, res) => {
  res.json({ message: "Hello World" });
});

app.use('/api/stock', stockRouter);
app.use('/api/question', questionRouter);
app.use('/api/comments', commentRouter);

export default app;
