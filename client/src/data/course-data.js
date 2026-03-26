const courses = [
  {
    id: 0,
    title: "Stock Market Fundamentals",
    lessons: [
      {
        title: "Candlestick Basics",
        sections: [
          {
            heading: "What is a Candlestick?",
            type: "image",
            content: "/images/candlestick.png",
          },
          {
            heading: "What is a Candlestick?",
            type: "paragraph",
            content:
              "A candlestick shows <strong> price movement over a period of time </strong>(1 minute, 5 minutes, 1 hour, etc...).",
          },
          {
            heading: "What is a Candlestick?",
            type: "paragraph",
            content:
              "Green candle = Price went up <strong>(close &gt; open)</strong>, Red candle = Price went down <strong>(close &lt; open)</strong>",
          },
          {
            heading: "What is a Candlestick?",
            type: "paragraph",
            content: "A single candlestick has four prices:",
          },
          {
            heading: "What is a Candlestick?",
            type: "list",
            content: [
              "Open - where price started",
              "Close - where price ended",
              "High - highest price reached",
              "Low - lowest price reached",
            ],
          },
        ],
      },
      {
        title: "Market Structure",
        sections: [
          {
            heading: "Highs and Lows",
            type: "paragraph",
            content:
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
          },
          {
            heading: "Highs and Lows",
            type: "list",
            content: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
          },
        ],
      },
    ],
  },
  {
    id: 1,
    title: "Liquidity Foundations",
    lessons: [
      {
        title: "Break of Structure",
        sections: [
          {
            heading: "Confluence: Break of Structure",
            type: "paragraph",
            content:
              "A candlestick shows <strong> price movement over a period of time </strong>(1 minute, 5 minutes, 1 hour, etc...).",
          },
          {
            heading: "Confluence: Break of Structure",
            type: "paragraph",
            content:
              "Green candle = Price went up <strong>(close &gt; open)</strong>, Red candle = Price went down <strong>(close &lt; open)</strong>",
          },
          {
            heading: "Confluence: Break of Structure",
            type: "paragraph",
            content: "A single candlestick has four prices:",
          },
          {
            heading: "Confluence: Break of Structure",
            type: "list",
            content: [
              "Open - where price started",
              "Close - where price ended",
              "High - highest price reached",
              "Low - lowest price reached",
            ],
          },
          {
            heading: "Exercise: Identify the Trend",
            type: "exercise",
            content: {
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
              legend:
                "<strong>Given the following candlestick chart of a daily timeframe (one day's worth of movement per candle):</strong><br/>Identify the candle that <strong>breaks the structure</strong>.",
              options: [
                { value: "2024-01-05", label: "2024-01-05" },
                { value: "2024-01-06", label: "2024-01-06" },
                { value: "2024-01-07", label: "2024-01-07" },
              ],
              correctAnswer: "2024-01-07",
            },
          },
        ],
      },
      {
        title: "Liquidty",
        sections: [
          {
            heading: "Confluence: Liquidity",
            type: "paragraph",
            content:
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
          },
          {
            heading: "Confluence: Liquidity",
            type: "list",
            content: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
          },
          {
            heading: "Exercise: Identify the Trend",
            type: "exercise",
            content: {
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
              legend:
                "<strong>Given the following candlestick chart of a daily timeframe (one day's worth of movement per candle):</strong><br/>Identify the candle that <strong>breaks the structure</strong>.",
              options: [
                { value: "2024-01-05", label: "2024-01-05" },
                { value: "2024-01-06", label: "2024-01-06" },
                { value: "2024-01-07", label: "2024-01-07" },
              ],
              correctAnswer: "2024-01-07",
            },
          },
        ],
      },
      {
        title: "Equilibrium",
        sections: [
          {
            heading: "Confluence: Equilibrium",
            type: "paragraph",
            content:
              "Markets move by creating <strong>Highs</strong> and <strong>Lows</strong> that tell us the direction of the market",
          },
          {
            heading: "Confluence: Equilibrium",
            type: "list",
            content: [
              "<strong>Higher High</strong> = price makes a new high above the previous one",
              "<strong>Higher Low</strong> = price pulls back but stays higher than before",
              "<strong>Lower High</strong> = price fails to reach the previous high",
              "<strong>Lower Low</strong> = price makes a new low",
            ],
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Uptrend</strong> has <strong>Higher Highs</strong> and <strong>Higher Lows</strong>",
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Downtrend</strong> has <strong>Lower Lows</strong> and <strong>Lower Highs</strong>",
          },
          {
            heading: "Trends",
            type: "paragraph",
            content:
              "<strong>Range (Sideways)</strong> is where price moves between a high and a low with no clear direction",
          },
        ],
      },
    ],
  },
  {
    title: "What is investing?",
    lessons: [
      {
        id: 0,
        title: "What is an investor?",
        sections: [
          {
            heading: "What is an investor?",
            type: "paragraph",
            content:
              "You often hear about people saying they're investors... But what does that mean? Investors are simply people who loan money to other people/companies in the hopes of getting a positive return called profit. The most traded item is usually stocks but it shifts with the market, though, in terms of long-term investments, people tend to go for ETFs and index funds. When you invest you can invest in many things:",
          },
          {
            heading: "What is an investor?",
            type: "list",
            content: [
              "Stocks",
              "ETFs",
              "Mutual Funds",
              "Bonds",
              "GIs/CDs",
              "Index Funds",
              "Real estate investment trusts (REITs)",
              "Options",
              "Crypto",
              "Commodities",
              "Cash equivalents",
            ],
          },
          {
            heading: "What's the most popular investing medium?",
            type: "exercise",
            content: {
              title: "What's the most popular investing medium?",
            type: "multiple-choice",
              options: [
                { value: "Stocks", label: "Stocks" },
                { value: "Bonds", label: "Bonds" },
                { value: "Options", label: "Options" },
              ],
              correctAnswer: "Stocks",
            },
          },
        ]
      },
    ]
  }
];

export default courses;