const courses = [
  {
    id: 0,
    title: "Stock Market Fundamentals",
    lessons: [
      {
        id: "0-1",
        title: "Candlestick Basics",
        sections: [
          {
            heading: "What is a Candlestick?",
            image: "/images/candlestick.png",
            paragraphs: [
              "A candlestick shows <strong> price movement over a period of time </strong>(1 minute, 5 minutes, 1 hour, etc...).",
              "Green candle = Price went up <strong>(close &gt; open)</strong>, Red candle = Price went down <strong>(close &lt; open)</strong>",
              "A single candlestick has four prices:",
            ],
            list: [
              "Open - where price started",
              "Close - where price ended",
              "High - highest price reached",
              "Low - lowest price reached",
            ],
          },
        ]
      },
      {
        id: "0-2",
        title: "Market Structure",
        sections: [
          {
            heading: "Highs and Lows",
            paragraphs: [
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
            ],
            list: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            paragraphs: [
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
            ],
          },
        ]
      }
    ]
  },
  {
    id: 1,
    title: "Liquidity Foundations",
    lessons: [
      {
        id: "1-1",
        title: "Break of Structure",
        sections: [
          {
            heading: "Confluence: Break of Structure",
            image: "../src/assets/images/candlestick.png",
            paragraphs: [
              "A candlestick shows <strong> price movement over a period of time </strong>(1 minute, 5 minutes, 1 hour, etc...).",
              "Green candle = Price went up <strong>(close &gt; open)</strong>, Red candle = Price went down <strong>(close &lt; open)</strong>",
              "A single candlestick has four prices:",
            ],
            list: [
              "Open - where price started",
              "Close - where price ended",
              "High - highest price reached",
              "Low - lowest price reached",
            ],
          },
        ],
        exercises: [
          {
            id: "bos-1",
            title: "Exercise: Identify the Trend",
            type: "multiple-choice",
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
            legend: "<strong>Given the following candlestick chart of a daily timeframe (one day's worth of movement per candle):</strong><br/>Identify the candle that <strong>breaks the structure</strong>.",
            options: [
              { value: "2024-01-05", label: "2024-01-05" },
              { value: "2024-01-06", label: "2024-01-06" },
              { value: "2024-01-07", label: "2024-01-07" },
            ],
            correctAnswer: "2024-01-07",
          },
        ]
      },
      {
        id: "1-2",
        title: "Liquidty",
        sections: [
          {
            heading: "Confluence: Liquidity",
            paragraphs: [
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
            ],
            list: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            paragraphs: [
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
            ],
          },
        ]
      },
      {
        id: "1-3",
        title: "Equilibrium",
        sections: [
          {
            heading: "Confluence: Equilibrium",
            paragraphs: [
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
            ],
            list: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            paragraphs: [
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
            ],
          },
        ]
      }
    ]
  },
  {
    id: 1,
    title: "Liquidity Foundations",
    lessons: [
      {
        id: "1-1",
        title: "Break of Structure",
        sections: [
          {
            heading: "Confluence: Break of Structure",
            image: "../src/assets/images/candlestick.png",
            paragraphs: [
              "A candlestick shows <strong> price movement over a period of time </strong>(1 minute, 5 minutes, 1 hour, etc...).",
              "Green candle = Price went up <strong>(close &gt; open)</strong>, Red candle = Price went down <strong>(close &lt; open)</strong>",
              "A single candlestick has four prices:",
            ],
            list: [
              "Open - where price started",
              "Close - where price ended",
              "High - highest price reached",
              "Low - lowest price reached",
            ],
          },
        ],
        exercises: [
          {
            id: "bos-1",
            title: "Exercise: Identify the Trend",
            type: "multiple-choice",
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
            legend: "<strong>Given the following candlestick chart of a daily timeframe (one day's worth of movement per candle):</strong><br/>Identify the candle that <strong>breaks the structure</strong>.",
            options: [
              { value: "2024-01-05", label: "2024-01-05" },
              { value: "2024-01-06", label: "2024-01-06" },
              { value: "2024-01-07", label: "2024-01-07" },
            ],
            correctAnswer: "2024-01-07",
          },
        ]
      },
      {
        id: "1-2",
        title: "Liquidty",
        sections: [
          {
            heading: "Confluence: Liquidity",
            paragraphs: [
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
            ],
            list: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            paragraphs: [
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
            ],
          },
        ]
      },
      {
        id: "1-3",
        title: "Equilibrium",
        sections: [
          {
            heading: "Confluence: Equilibrium",
            paragraphs: [
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
            ],
            list: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            paragraphs: [
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
            ],
          },
        ]
      }
    ]
  },
];

export default courses;