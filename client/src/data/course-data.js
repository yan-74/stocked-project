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
        ],
      },
    ],
  },
  {
    title: "Top 10 Beginner Investing Mistakes",
    lessons: [
      {
        title: "Mistakes Before You Invest",
        sections: [
          {
            heading: "Top 5 Mistakes Before Buying",
            type: "paragraph",
            content:
              "Most beginner losses come from avoidable decisions. Learn these mistakes early so you can protect your money and confidence.",
          },
          {
            heading: "Top 5 Mistakes Before Buying",
            type: "list",
            content: [
              "Investing money you need for rent, food, or bills",
              "Investing with borrowed money or credit cards",
              "Buying without understanding what the investment does",
              "Following hype from social media without research",
              "Putting all your money into one stock",
            ],
          },
          {
            heading: "Exercise: Spot the Red Flag",
            type: "exercise",
            content: {
              title: "Exercise: Spot the Red Flag",
              type: "multiple-choice",
              options: [
                {
                  value: "borrowed",
                  label: "Using borrowed money to buy a hot stock",
                },
                {
                  value: "etf",
                  label: "Buying a broad ETF with money you can leave invested",
                },
                {
                  value: "auto",
                  label: "Setting automatic monthly contributions",
                },
              ],
              correctAnswer: "borrowed",
            },
          },
        ],
      },
      {
        title: "Mistakes After You Invest",
        sections: [
          {
            heading: "Top 5 Mistakes After Buying",
            type: "list",
            content: [
              "Checking your portfolio every hour",
              "Panic selling after normal market drops",
              "Trying to trade every headline",
              "Ignoring fees and taxes",
              "Never rebalancing your portfolio",
            ],
          },
          {
            heading: "Exercise: Best Beginner Move",
            type: "exercise",
            content: {
              title: "Exercise: Best Beginner Move",
              type: "multiple-choice",
              options: [
                {
                  value: "panic",
                  label: "Sell everything after one bad week",
                },
                {
                  value: "plan",
                  label: "Keep your plan and review monthly",
                },
                {
                  value: "allin",
                  label: "Move all money to one trending stock",
                },
              ],
              correctAnswer: "plan",
            },
          },
        ],
      },
    ],
  },
  {
    title: "What Can You Invest In?",
    lessons: [
      {
        title: "Main Investment Types",
        sections: [
          {
            heading: "Beginner-Friendly Investment Options",
            type: "paragraph",
            content:
              "You can invest in many asset classes. Each one has different risk, expected return, and learning curve.",
          },
          {
            heading: "Beginner-Friendly Investment Options",
            type: "list",
            content: [
              "Stocks (shares of a company)",
              "ETFs (a bundle of many investments)",
              "Index funds (track a market index)",
              "Bonds (lending money to governments or companies)",
              "GICs/CDs (fixed return savings products)",
              "REITs (real estate exposure without buying property)",
            ],
          },
          {
            heading: "Exercise: One-Purchase Diversification",
            type: "exercise",
            content: {
              title: "Exercise: One-Purchase Diversification",
              type: "multiple-choice",
              options: [
                { value: "single-stock", label: "One single company stock" },
                { value: "broad-etf", label: "A broad market ETF" },
                { value: "crypto-coin", label: "One cryptocurrency coin" },
              ],
              correctAnswer: "broad-etf",
            },
          },
        ],
      },
      {
        title: "Higher-Risk Investments",
        sections: [
          {
            heading: "Investments That Need Extra Caution",
            type: "list",
            content: [
              "Options (complex and time-sensitive)",
              "Penny stocks (thin trading and high volatility)",
              "Leveraged products (magnify gains and losses)",
              "Crypto assets (large swings and regulation risk)",
            ],
          },
          {
            heading: "Exercise: Lower-Risk Choice",
            type: "exercise",
            content: {
              title: "Exercise: Lower-Risk Choice",
              type: "multiple-choice",
              options: [
                { value: "bond-etf", label: "A government bond ETF" },
                { value: "options", label: "Weekly call options" },
                { value: "penny", label: "Penny stocks" },
              ],
              correctAnswer: "bond-etf",
            },
          },
        ],
      },
    ],
  },
  {
    title: "When to Invest: Beginner Timing Options",
    lessons: [
      {
        title: "Lump Sum vs Dollar-Cost Averaging",
        sections: [
          {
            heading: "Two Common Timing Approaches",
            type: "paragraph",
            content:
              "You can invest all at once (lump sum) or invest fixed amounts over time (dollar-cost averaging). Both can work depending on your comfort level.",
          },
          {
            heading: "Two Common Timing Approaches",
            type: "list",
            content: [
              "Lump sum: simple and fast if you already have cash",
              "Dollar-cost averaging: reduces emotional pressure by spreading entries",
              "A monthly schedule helps beginners stay consistent",
            ],
          },
          {
            heading: "Exercise: Pick the Best Fit",
            type: "exercise",
            content: {
              title: "Exercise: Pick the Best Fit",
              type: "multiple-choice",
              options: [
                {
                  value: "dca",
                  label: "Investing the same amount from each paycheck",
                },
                {
                  value: "all-in-weekly",
                  label: "Trying to buy at the exact weekly bottom",
                },
                {
                  value: "news-trade",
                  label: "Buying and selling based on daily headlines",
                },
              ],
              correctAnswer: "dca",
            },
          },
        ],
      },
      {
        title: "Life Situations That Can Be Good Times to Start",
        sections: [
          {
            heading: "When Many Beginners Start Investing",
            type: "list",
            content: [
              "After building an emergency fund",
              "After paying down high-interest debt",
              "When employer retirement matching is available",
              "When you can commit to a long-term goal",
            ],
          },
          {
            heading: "Exercise: First Step Check",
            type: "exercise",
            content: {
              title: "Exercise: First Step Check",
              type: "multiple-choice",
              options: [
                { value: "emergency", label: "Build an emergency fund first" },
                { value: "borrow", label: "Use a credit card to invest quickly" },
                { value: "allin", label: "Put all savings into one stock" },
              ],
              correctAnswer: "emergency",
            },
          },
        ],
      },
    ],
  },
  {
    title: "Build Your First Simple Investment Plan",
    lessons: [
      {
        title: "Set Goals and Risk Level",
        sections: [
          {
            heading: "Start with Clear Goals",
            type: "paragraph",
            content:
              "Your plan should match your timeline. Long-term goals usually allow more growth assets, while short-term goals need more stability.",
          },
          {
            heading: "Start with Clear Goals",
            type: "list",
            content: [
              "Define your goal (retirement, home, travel, education)",
              "Pick a timeline (short, medium, long)",
              "Choose a risk level you can emotionally handle",
              "Select a simple asset mix you can maintain",
            ],
          },
          {
            heading: "Exercise: Match Timeline to Allocation",
            type: "exercise",
            content: {
              title: "Exercise: Match Timeline to Allocation",
              type: "multiple-choice",
              options: [
                {
                  value: "long",
                  label: "20+ year goal with mostly diversified stock ETFs",
                },
                {
                  value: "short",
                  label: "2-year goal with mostly high-volatility assets",
                },
                {
                  value: "single",
                  label: "Any goal with one single stock only",
                },
              ],
              correctAnswer: "long",
            },
          },
        ],
      },
      {
        title: "Create a Monthly Investing Routine",
        sections: [
          {
            heading: "Consistency Beats Perfection",
            type: "list",
            content: [
              "Automate one contribution each month",
              "Review progress once per month",
              "Rebalance once or twice per year",
              "Keep learning and avoid emotional decisions",
            ],
          },
          {
            heading: "Exercise: Best Review Habit",
            type: "exercise",
            content: {
              title: "Exercise: Best Review Habit",
              type: "multiple-choice",
              options: [
                { value: "monthly", label: "Check progress once each month" },
                { value: "hourly", label: "Check prices every hour" },
                { value: "panic", label: "Sell whenever social media panics" },
              ],
              correctAnswer: "monthly",
            },
          },
        ],
      },
    ],
  }
];

export default courses;