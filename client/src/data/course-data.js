const courses = [
  {
    title: "Stock Market Fundamentals",
    sections: [
      {
        heading: "What is a Candlestick?",
        image: "./src/assets/images/candlestick.png",
        paragraphs: [
          "A candlestick shows price movement over a period of time (1 minute, 5 minutes, 1 hour, etc...).",
          "A single candlestick has four prices:",
        ],
        list: [
          "Open - where price started",
          "Close - where price ended",
          "High - highest price reached",
          "Low - lowest price reached",
        ],
      },
      {
        heading: "Highs and Lows",
        paragraphs: [
          "Markets move by creating Highs and Lows that tell us the direction of the market",
        ],
        list: [
          "Higher High = price makes a new high above the previous one",
          "Higher Low = price pulls back but stays higher than before",
          "Lower High = price fails to reach the previous high",
          "Lower Low = price makes a new low",
        ],
      },
      {
        heading: "Trends",
        paragraphs: [
          "Uptrend has Higher Highs and Higher Lows",
          "Downtrend has Lower Lows and Lower Highs",
          "Range (Sideways) is where price moves between a high and a low with no clear direction",
        ],
      },
    ],
    exercises: [
      {
        title: "Exercise: Identify the Trend",
        visualizer: "BTViz",
        data: [
          { time: "2024-01-01", open: 100, high: 105, low: 98, close: 104 },
          { time: "2024-01-02", open: 104, high: 108, low: 102, close: 106 },
          { time: "2024-01-03", open: 106, high: 110, low: 104, close: 108 },
          { time: "2024-01-04", open: 108, high: 109, low: 105, close: 107 },
          { time: "2024-01-05", open: 107, high: 112, low: 106, close: 111 },
          { time: "2024-01-06", open: 111, high: 113, low: 108, close: 110 },
          { time: "2024-01-07", open: 110, high: 111, low: 102, close: 103 },
          { time: "2024-01-08", open: 103, high: 105, low: 100, close: 101 },
        ],
        onSubmit: "handleExerciseSubmit",
        onChange: "handleExerciseChange",
        legend: "Identify the candle that breaks the structure.",
        options: [
          { value: "2024-01-05", label: "2024-01-05" },
          { value: "2024-01-06", label: "2024-01-06" },
          { value: "2024-01-07", label: "2024-01-07" },
        ],
        submitLabel: "Check",
        result: null,
      },
    ]
  },
];

export default courses;