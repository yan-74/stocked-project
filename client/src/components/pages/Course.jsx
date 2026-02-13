import './Course.css'
import BTViz from '../Visualizers/BT-Visualizer.jsx'
import CommentSection from '../CommentSection.jsx'
import parse from 'html-react-parser';
//import { useEffect, useState } from 'react'

function Course({ title, sections, exercises, onSubmit, onChange, results }) {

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

          {exercise.data && <BTViz data={exercise.data}/>}
          <br></br>

          <form onSubmit={(e) => {
            e.preventDefault();
            onSubmit(exercise.id);
          }}>
            <fieldset>
              <legend>{parse(exercise.legend)}</legend>

              {/* MULTIPLE CHOICE QUESTION */}
              {exercise.type === 'multiple-choice' && (
                <ul>
                  {exercise.options.map((option, oIndex) => (
                    <li key={oIndex}>
                      <input
                        type="radio"
                        name={`exercise-${exercise.id}`}
                        value={option.value}
                        onChange={(e) => onChange(exercise.id, e.target.value)}
                      />
                      <label>{option.label}</label>
                    </li>
                  ))}
                </ul>
              )}
              <button type="submit">Answer</button>
            </fieldset>
          </form>

          {/* Display result message */}
          {results[exercise.id] && <p>{results[exercise.id]}</p>}
        </div>
      ))}
      <br/>
      <CommentSection />
    </>

  );
}

export default Course;
