import './Course.css'
import BTViz from '../components/Visualizers/BT-Visualizer.jsx'

function Course() {
  const data = [
    { time: '2018-12-22', open: 75.16, high: 82.84, low: 36.16, close: 45.72 },
    { time: '2018-12-23', open: 45.12, high: 53.90, low: 45.12, close: 48.09 },
    { time: '2018-12-24', open: 60.71, high: 60.71, low: 53.39, close: 59.29 },
    { time: '2018-12-25', open: 68.26, high: 68.26, low: 59.04, close: 60.50 },
    { time: '2018-12-26', open: 67.71, high: 105.85, low: 66.67, close: 91.04 },
    { time: '2018-12-27', open: 91.04, high: 121.40, low: 82.70, close: 111.40 },
    { time: '2018-12-28', open: 111.51, high: 142.83, low: 103.34, close: 131.25 },
    { time: '2018-12-29', open: 131.33, high: 151.17, low: 77.68, close: 96.43 },
    { time: '2018-12-30', open: 106.33, high: 110.20, low: 90.39, close: 98.10 },
    { time: '2018-12-31', open: 109.87, high: 114.69, low: 85.66, close: 111.26 },
  ];

  //IN THE FUTURE, IMPORT CONTENTS AS JSON FILE AND MAKE COMPONENTS FOR EACH COURSE
  return (
    <>
      <h1>Course 1: Stock Market Fundamentals</h1>
      <h2>What is a Candlestick?</h2>
      <img src="./src/assets/images/candlestick.png"></img>
      <p>A candlestick shows <strong>price movement over a period of time</strong> (1 minute, 5 minutes, 1 hour, etc...)</p>
      <p>A single candlestick has four prices:</p>
      <ul>
        <li>Open - where price started</li>
        <li>Close - where price ended</li>
        <li>High - highest price reached</li>
        <li>Open - lowest price reached</li>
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
    </>

  );
}

export default Course;
