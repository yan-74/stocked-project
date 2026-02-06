import express from 'express';
import cors from 'cors';
import stockRouter from './routes/stock-info.mjs'
import questionRouter from './routes/questions.mjs'

const app = express();
const port = 3000;

app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

//test route
app.get('/api/test', (req, res) => {
  res.json({ message: "Hello from express!" });
});

app.use('/api/stock', stockRouter);
app.use('/api/question', questionRouter)

app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});