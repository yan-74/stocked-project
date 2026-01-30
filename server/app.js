import express from 'express';

const app = express();
const port = 3000;

//test route
app.get('/api/test', (req, res) => {
  res.json({ message: "Hello from express!" });
});

app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});
