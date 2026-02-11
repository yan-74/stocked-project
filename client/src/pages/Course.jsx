import './Course.css'
import BTViz from '../components/Visualizers/BT-Visualizer.jsx'
import CommentSection from '../components/CommentSection.jsx'
import parse from 'html-react-parser';
//import { useEffect, useState } from 'react'
>>>>>>> 0b64b4f (Change Courses to display course list based on json data)

function Course({ title, sections, exercises, onSubmit, onChange }) {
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
      {sections.map((section, index) => (
        <div key={index}>
          <h2>{section.heading}</h2>
          {/*Only display image if section has one*/}
          {section.image && <img src={section.image} alt={section.heading}></img>}
          {section.paragraphs.map((paragraph, pIndex) => (
            <p key={pIndex}>{parse(paragraph)}</p>
          ))}
          {section.list && (
            <ul>
              {section.list.map((item, lIndex) => (
                <li key={lIndex}>{parse(item)}</li>
              ))}
            </ul>
          )}
          <hr></hr>
        </div>
      ))}

      {exercises && exercises.map((exercise, eIndex) => (
        <div key={eIndex}>
          <h3>{exercise.title}</h3>
          <BTViz data={exercise.data}/>
          <br></br>
          <form onSubmit={onSubmit}>
            <fieldset>
              <legend>{parse(exercise.legend)}</legend>
            </fieldset>
          </form>
        </div>
      ))}

      {/*<form onSubmit={getResult}>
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
      </form>/*/}
      <br/>
      <CommentSection />
    </>

  );
}

export default Course;
