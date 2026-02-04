import express  from 'express';

const router = express.Router();

router.get('/check-answer', async (req, res) => {
  const input = req.body.answer;
  const correct = '2024-01-07'

  if(!input){
    return res.status(400).json(
      {error: "No answer given"}
    );
  }
  if(input === correct){
    res.json({ message: 'correct!' });
  } else{
    res.json({ message: 'incorrect!' });
  }
});

export default router;