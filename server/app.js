import express from 'express';
import stockRouter from './routes/stock-info.mjs'
const app = express();
const port = 3000;

//test route
app.get('/api/test', (req, res) => {
  res.json({ message: "Hello from express!" });
});

app.use(express.urlencoded({ extended: true }));
app.use('/api/stock', stockRouter);

app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});