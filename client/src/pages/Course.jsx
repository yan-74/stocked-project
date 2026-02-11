import './Course.css'
import BTViz from '../components/Visualizers/BT-Visualizer.jsx'
import CommentSection from '../components/CommentSection.jsx'
<<<<<<< HEAD
import { useState } from 'react'
import candlestickImg from '../assets/Images/candlestick.png'
=======
//import { useEffect, useState } from 'react'
>>>>>>> 0b64b4f (Change Courses to display course list based on json data)

function Course({ title, sections, exercises }) {
  /*const data = [
    // Uptrend begins
    { time: '2024-01-01', open: 100, high: 105, low: 98, close: 104 }, // HH
    { time: '2024-01-02', open: 104, high: 108, low: 102, close: 106 }, // HH
    { time: '2024-01-03', open: 106, high: 110, low: 104, close: 108 }, // HH

    // Pullback → Higher Low
    { time: '2024-01-04', open: 108, high: 109, low: 105, close: 107 }, // HL
    { time: '2024-01-05', open: 107, high: 112, low: 106, close: 111 }, // New HH

    // Another Higher Low
    { time: '2024-01-06', open: 111, high: 113, low: 108, close: 110 }, // HL

    // 🚨 BREAK OF STRUCTURE
    { time: '2024-01-07', open: 110, high: 111, low: 102, close: 103 }, // BOS candle

    // After BOS (confirmation)
    { time: '2024-01-08', open: 103, high: 105, low: 100, close: 101 },
  ];

  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState('');

  const getResult = async(e) => {
    e.preventDefault();
<<<<<<< HEAD
    try {
      const res = await fetch('/api/question/check-answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ answer })
      });

      if (!res.ok) {
        setResult('Something went wrong. Please try again.');
        return;
      }

      const data = await res.json()
      setResult(data.message);
    } catch (error) {
      console.error('Error checking answer:', error);
      setResult('Could not reach the server. Please try again later.');
    }
  };
=======
    const res = await fetch('http://localhost:3000/api/question/check-answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ answer })
    });
    
    const data = await res.json()
    setResult(data.message);
  };*/
>>>>>>> 0b64b4f (Change Courses to display course list based on json data)

  return (
    <>
      <h1>{title}</h1>
      <h2>What is a Candlestick?</h2>
      <img src={candlestickImg} alt="Candlestick chart explanation" />
      <p>A candlestick shows <strong>price movement over a period of time</strong> (1 minute, 5 minutes, 1 hour, etc...)</p>
      <p>A single candlestick has four prices:</p>
      <ul>
        <li>Open - where price started</li>
        <li>Close - where price ended</li>
        <li>High - highest price reached</li>
        <li>Low - lowest price reached</li>
      </ul>
      <p>Green candle = Price went up <strong>(close &gt; open)</strong>, Red candle = Price went down <strong>(close &lt; open)</strong></p>
      
      <hr></hr>
      
      <h2>Highs and Lows</h2>
      <p>Markets move by creating <strong>Highs and Lows</strong> that tell us the direction of the market</p>
      <ul>
        <li>Higher High = price makes a new high above the previous one</li>
        <li>Higher Low = price pulls back but stays higher than before</li>
        <li>Lower High = price fails to reach the previous high</li>
        <li>Lower Low = price makes a new low</li>
      </ul>
      
      <hr></hr>
      
      <h2>Trends</h2>
      <p><strong>Uptrend</strong> has Higher Highs and Higher Lows</p>
      <p><strong>Downtrend</strong> has Lower Lows and Lower Highs</p>
      <p><strong>Range (Sideways) </strong> is where price moves between a high and a low with no clear direction</p>
      
      <hr></hr>

      <h2>Confluence: Break of Structure (BOS)</h2>
      <p>A Break of Structure happens when price breaks a key high or low that defined the current trend:<br/>
      In an <strong>uptrend</strong> - BOS happens when price breaks a <strong>previous Higher Low</strong><br/>
      In a <strong>downtrend</strong> - BOS happens when price breaks a <strong>previous Lower High</strong><br/>
      BOS matters because it signals that the trend is <strong>weakening or changing.</strong></p>

      <h3>Exercise: Identify the Trend</h3>
      <BTViz data={data}/>
      <br></br>
      <p><strong>Given the following candlestick chart of a daily timeframe (one day's worth of movement per candle):</strong></p>
      <form onSubmit={getResult}>
        <fieldset>
          <legend>Identify the candle that <strong>breaks the structure.</strong></legend>
          <ul>
            <li>
              <input type="radio" id="option1" name="question1" value="2024-01-05" onChange={(e) => setAnswer(e.target.value)}></input>
              <label htmlFor="option1">2024-01-05</label>
            </li>
            <li>
              <input type="radio" id="option2" name="question1" value="2024-01-06" onChange={(e) => setAnswer(e.target.value)}></input>
              <label htmlFor="option2">2024-01-06</label>
            </li>
            <li>
              <input type="radio" id="option3" name="question1" value="2024-01-07" onChange={(e) => setAnswer(e.target.value)}></input>
              <label htmlFor="option3">2024-01-07</label>
            </li>
          </ul>
          <div>
            <button type="submit">Check</button>
          </div>
          {result && <p>{result}</p>}
        </fieldset>
      </form>
      <br/>
      <CommentSection />
    </>

  );
}

export default Course;
