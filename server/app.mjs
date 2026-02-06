import express from 'express';
import cors from 'cors';
import stockRouter from './routes/stock-info.mjs'
import questionRouter from './routes/questions.mjs'

const app = express();

app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

//test route
app.get('/api/test', (req, res) => {
  res.json({ message: "Hello from express!" });
});

app.use('/api/stock', stockRouter);
app.use('/api/question', questionRouter)

export default app;