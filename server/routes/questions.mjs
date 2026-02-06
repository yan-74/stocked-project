import express  from 'express';

const router = express.Router();

router.post('/check-answer', async (req, res) => {
  const { answer } = req.body;
  const correct = '2024-01-07'

  if(!answer){
    return res.status(400).json(
      {error: "No answer given"}
    );
  }
  if(answer === correct){
    res.json({ message: 'correct!' });
  } else{
    res.json({ message: 'incorrect!' });
  }
});

export default router;