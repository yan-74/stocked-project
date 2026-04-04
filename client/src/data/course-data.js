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
              "An investor allocates money into assets with the goal of earning a future return. Instead of spending all income today, investors use part of their money to build long-term wealth.",
          },
          {
            heading: "Common Things You Can Invest In",
            type: "list",
            content: [
              "Stocks",
              "ETFs",
              "Mutual funds",
              "Bonds",
              "GICs/CDs",
              "Index funds",
              "Real estate investment trusts (REITs)",
              "Commodities",
              "Cash equivalents",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Asset = Something you own that can have value",
              "Return = The gain or loss on an investment",
              "Risk = The chance your return is lower than expected",
              "Liquidity = How quickly you can convert an asset into cash",
              "Volatility = How much price moves up and down",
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
          {
            heading: "Exercise: Identify the Term",
            type: "exercise",
            content: {
              title: "Exercise: Identify the Term",
              type: "multiple-choice",
              options: [
                {
                  value: "liquidity",
                  label: "How quickly an investment can be turned into cash",
                },
                {
                  value: "risk",
                  label: "Guaranteed profit every year",
                },
                {
                  value: "asset",
                  label: "A one-time trading fee",
                },
              ],
              correctAnswer: "liquidity",
            },
          },
        ],
      },
      {
        title: "Risk, Return, and Diversification",
        sections: [
          {
            heading: "Core Relationship",
            type: "paragraph",
            content:
              "In general, higher potential return comes with higher risk. A beginner goal is not to remove all risk, but to manage it using diversification and position sizing.",
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Diversification = Spreading money across different assets",
              "Position size = How much of your portfolio is in one investment",
              "Drawdown = A drop from a previous portfolio peak",
              "Risk tolerance = How much volatility you can handle emotionally",
            ],
          },
          {
            heading: "Risk-Management Basics",
            type: "list",
            content: [
              "Avoid putting all money in one stock",
              "Use broad funds as a beginner base",
              "Review allocation at regular intervals",
              "Do not invest money needed in the short term",
            ],
          },
          {
            heading: "Exercise: Better Beginner Choice",
            type: "exercise",
            content: {
              title: "Exercise: Better Beginner Choice",
              type: "multiple-choice",
              options: [
                { value: "single", label: "100% in one tech stock" },
                { value: "spread", label: "A diversified ETF portfolio" },
                { value: "borrow", label: "Use debt to increase position size" },
              ],
              correctAnswer: "spread",
            },
          },
          {
            heading: "Exercise: Risk Tolerance",
            type: "exercise",
            content: {
              title: "Exercise: Risk Tolerance",
              type: "multiple-choice",
              options: [
                {
                  value: "high",
                  label: "Choose a plan you can stick with during market drops",
                },
                {
                  value: "low",
                  label: "Choose the highest return no matter stress",
                },
                {
                  value: "none",
                  label: "Ignore risk because investing is always up",
                },
              ],
              correctAnswer: "high",
            },
          },
        ],
      },
      {
        title: "Compounding and Time Horizon",
        sections: [
          {
            heading: "Why Time Matters",
            type: "paragraph",
            content:
              "Compounding means your returns can generate additional returns over time. Starting early and staying consistent often matters more than finding perfect entries.",
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Principal = Your starting investment amount",
              "Contribution = Money you add regularly",
              "Time horizon = How long before you need the money",
              "Annual return = Percentage change over one year",
            ],
          },
          {
            heading: "Exercise: Compounding Mindset",
            type: "exercise",
            content: {
              title: "Exercise: Compounding Mindset",
              type: "multiple-choice",
              options: [
                {
                  value: "early",
                  label: "Start earlier with smaller regular contributions",
                },
                {
                  value: "late",
                  label: "Wait many years then try to catch up quickly",
                },
                {
                  value: "trade",
                  label: "Trade daily and skip long-term investing",
                },
              ],
              correctAnswer: "early",
            },
          },
          {
            heading: "Exercise: Time Horizon Match",
            type: "exercise",
            content: {
              title: "Exercise: Time Horizon Match",
              type: "multiple-choice",
              options: [
                {
                  value: "long",
                  label: "Retirement in 30 years -> long-term diversified plan",
                },
                {
                  value: "short",
                  label: "Need money in 1 year -> mostly volatile growth assets",
                },
                {
                  value: "none",
                  label: "No timeline needed when choosing risk",
                },
              ],
              correctAnswer: "long",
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
              "Most beginner losses come from preventable decisions made before clicking buy. Build a checklist first, then invest.",
          },
          {
            heading: "Top 5 Mistakes Before Buying",
            type: "list",
            content: [
              "Investing money needed for rent, food, or bills",
              "Investing with borrowed money or credit cards",
              "Buying without understanding the investment",
              "Following hype from social media without research",
              "Putting all money into one stock",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "FOMO = Fear of missing out",
              "Due diligence = Research done before investing",
              "Position size = Amount invested in one asset",
              "Concentration risk = Too much exposure to one investment",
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
                  label: "Buying a broad ETF with long-term cash",
                },
                {
                  value: "auto",
                  label: "Setting automatic monthly contributions",
                },
              ],
              correctAnswer: "borrowed",
            },
          },
          {
            heading: "Exercise: Better Decision",
            type: "exercise",
            content: {
              title: "Exercise: Better Decision",
              type: "multiple-choice",
              options: [
                {
                  value: "checklist",
                  label: "Use a personal checklist before buying",
                },
                {
                  value: "tips",
                  label: "Buy any stock that trends on social media",
                },
                {
                  value: "allin",
                  label: "Put your full account in one idea",
                },
              ],
              correctAnswer: "checklist",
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
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Drawdown = Drop from a previous high",
              "Expense ratio = Annual fund fee percentage",
              "Tax drag = Return lost to taxes",
              "Rebalancing = Restoring target allocation",
            ],
          },
          {
            heading: "Exercise: Best Beginner Move",
            type: "exercise",
            content: {
              title: "Exercise: Best Beginner Move",
              type: "multiple-choice",
              options: [
                { value: "panic", label: "Sell everything after one bad week" },
                { value: "plan", label: "Follow your plan and review monthly" },
                { value: "allin", label: "Move all money to one trending stock" },
              ],
              correctAnswer: "plan",
            },
          },
          {
            heading: "Exercise: Understand Rebalancing",
            type: "exercise",
            content: {
              title: "Exercise: Understand Rebalancing",
              type: "multiple-choice",
              options: [
                {
                  value: "target",
                  label: "Return portfolio weights to target percentages",
                },
                {
                  value: "random",
                  label: "Buy random stocks every month",
                },
                {
                  value: "panic",
                  label: "Sell only after large losses",
                },
              ],
              correctAnswer: "target",
            },
          },
        ],
      },
      {
        title: "Mistake Recovery Plan",
        sections: [
          {
            heading: "How to Recover from Early Mistakes",
            type: "paragraph",
            content:
              "Every beginner makes mistakes. The key is to reduce repeated errors with process, journaling, and risk limits.",
          },
          {
            heading: "Recovery Checklist",
            type: "list",
            content: [
              "Write what happened and why",
              "Identify which rule was broken",
              "Reduce position size if needed",
              "Create one preventive rule for future trades/investments",
              "Return to a simple diversified base strategy",
            ],
          },
          {
            heading: "Exercise: First Recovery Step",
            type: "exercise",
            content: {
              title: "Exercise: First Recovery Step",
              type: "multiple-choice",
              options: [
                { value: "journal", label: "Document mistake and broken rule" },
                { value: "double", label: "Double down to recover losses quickly" },
                { value: "ignore", label: "Ignore it and continue as before" },
              ],
              correctAnswer: "journal",
            },
          },
          {
            heading: "Exercise: Prevent Repeat Errors",
            type: "exercise",
            content: {
              title: "Exercise: Prevent Repeat Errors",
              type: "multiple-choice",
              options: [
                {
                  value: "rule",
                  label: "Add one new checklist rule before every buy",
                },
                {
                  value: "emotion",
                  label: "Trade based on stress and urgency",
                },
                {
                  value: "none",
                  label: "No process needed for beginners",
                },
              ],
              correctAnswer: "rule",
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
            heading: "Main Asset Classes",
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
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "ETF = Exchange-traded fund, bought like a stock",
              "Index fund = Fund designed to follow an index",
              "Expense ratio = Yearly management fee",
              "Dividend yield = Annual dividends relative to price",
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
          {
            heading: "Exercise: Identify the Fee Term",
            type: "exercise",
            content: {
              title: "Exercise: Identify the Fee Term",
              type: "multiple-choice",
              options: [
                { value: "expense", label: "Expense ratio" },
                { value: "volume", label: "Trading volume" },
                { value: "spread", label: "Bid-ask spread" },
              ],
              correctAnswer: "expense",
            },
          },
        ],
      },
      {
        title: "Higher-Risk Investments",
        sections: [
          {
            heading: "Investments That Need Extra Caution",
            type: "paragraph",
            content:
              "Higher-risk instruments are not automatically bad, but they require stronger risk controls and more experience.",
          },
          {
            heading: "Higher-Risk Categories",
            type: "list",
            content: [
              "Options (complex and time-sensitive)",
              "Penny stocks (thin trading and high volatility)",
              "Leveraged products (magnify gains and losses)",
              "Crypto assets (large swings and regulation risk)",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Leverage = Using borrowed exposure to increase outcomes",
              "Margin = Borrowed capital from broker",
              "Derivative = Contract whose value comes from another asset",
              "Liquidation risk = Forced close when losses are too large",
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
          {
            heading: "Exercise: Identify Leverage",
            type: "exercise",
            content: {
              title: "Exercise: Identify Leverage",
              type: "multiple-choice",
              options: [
                {
                  value: "borrowed",
                  label: "Using borrowed funds to increase position size",
                },
                {
                  value: "cash",
                  label: "Buying an ETF with your own cash only",
                },
                {
                  value: "index",
                  label: "Holding an index fund for 20 years",
                },
              ],
              correctAnswer: "borrowed",
            },
          },
        ],
      },
      {
        title: "Choosing by Goal and Liquidity",
        sections: [
          {
            heading: "Match Asset Type to Time Horizon",
            type: "paragraph",
            content:
              "A strong beginner plan matches the asset to when the money is needed. Short timelines usually need more stable and liquid choices.",
          },
          {
            heading: "Simple Matching Examples",
            type: "list",
            content: [
              "Emergency cash: high liquidity, low volatility products",
              "3-5 year goal: balanced stock/bond approach",
              "20+ year goal: growth-focused diversified equities",
              "Income goal: include dividend or bond exposure",
            ],
          },
          {
            heading: "Exercise: Best Match",
            type: "exercise",
            content: {
              title: "Exercise: Best Match",
              type: "multiple-choice",
              options: [
                {
                  value: "emergency",
                  label: "Emergency fund -> liquid cash-like assets",
                },
                {
                  value: "emergency-stock",
                  label: "Emergency fund -> concentrated growth stocks",
                },
                {
                  value: "none",
                  label: "No need to match goal to asset type",
                },
              ],
              correctAnswer: "emergency",
            },
          },
          {
            heading: "Exercise: Understand Liquidity",
            type: "exercise",
            content: {
              title: "Exercise: Understand Liquidity",
              type: "multiple-choice",
              options: [
                {
                  value: "fast",
                  label: "Liquidity means how fast you can access cash",
                },
                {
                  value: "profit",
                  label: "Liquidity means guaranteed profit",
                },
                {
                  value: "fee",
                  label: "Liquidity means management fee size",
                },
              ],
              correctAnswer: "fast",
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
              "You can invest all at once (lump sum) or invest fixed amounts over time (dollar-cost averaging). Both approaches can be valid when matched to your psychology and cash flow.",
          },
          {
            heading: "Approach Comparison",
            type: "list",
            content: [
              "Lump sum: simple, immediate market exposure",
              "Dollar-cost averaging: spreads entries and emotions",
              "A monthly schedule helps beginners stay consistent",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "DCA = Investing fixed amounts on a schedule",
              "Market timing = Trying to predict exact tops/bottoms",
              "Cost basis = Average price paid for your holdings",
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
          {
            heading: "Exercise: Identify Market Timing",
            type: "exercise",
            content: {
              title: "Exercise: Identify Market Timing",
              type: "multiple-choice",
              options: [
                { value: "predict", label: "Waiting for the perfect bottom" },
                { value: "schedule", label: "Monthly automatic investing" },
                { value: "rebalance", label: "Annual rebalancing" },
              ],
              correctAnswer: "predict",
            },
          },
        ],
      },
      {
        title: "Life Situations That Can Be Good Times to Start",
        sections: [
          {
            heading: "When Many Beginners Start Investing",
            type: "paragraph",
            content:
              "There is no perfect date to invest. A better approach is to start when your financial base is stable and your plan is clear.",
          },
          {
            heading: "Strong Starting Conditions",
            type: "list",
            content: [
              "After building an emergency fund",
              "After paying down high-interest debt",
              "When employer retirement matching is available",
              "When you can commit to long-term consistency",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Emergency fund = Cash reserve for unexpected expenses",
              "High-interest debt = Debt whose interest can outpace investing gains",
              "Employer match = Free contribution from employer to retirement account",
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
          {
            heading: "Exercise: Employer Match Priority",
            type: "exercise",
            content: {
              title: "Exercise: Employer Match Priority",
              type: "multiple-choice",
              options: [
                {
                  value: "match",
                  label: "Capture employer match before extra speculative investing",
                },
                {
                  value: "ignore",
                  label: "Ignore match and use only high-volatility trades",
                },
                {
                  value: "delay",
                  label: "Wait years before taking free match money",
                },
              ],
              correctAnswer: "match",
            },
          },
        ],
      },
      {
        title: "Entry Checklist Before Your First Buy",
        sections: [
          {
            heading: "Pre-Investment Checklist",
            type: "list",
            content: [
              "Know your goal and timeline",
              "Confirm emergency fund coverage",
              "Choose allocation and position size limits",
              "Set your contribution schedule",
              "Write down rules for rebalancing",
              "Understand basic fees and taxes",
            ],
          },
          {
            heading: "Exercise: Missing Checklist Item",
            type: "exercise",
            content: {
              title: "Exercise: Missing Checklist Item",
              type: "multiple-choice",
              options: [
                { value: "rules", label: "Define your risk rules before buying" },
                { value: "hype", label: "Follow online hype for entries" },
                { value: "borrow", label: "Use debt for faster growth" },
              ],
              correctAnswer: "rules",
            },
          },
          {
            heading: "Exercise: Pick the Safer Start",
            type: "exercise",
            content: {
              title: "Exercise: Pick the Safer Start",
              type: "multiple-choice",
              options: [
                {
                  value: "small",
                  label: "Start with diversified positions and clear limits",
                },
                {
                  value: "large",
                  label: "All-in one stock with no written plan",
                },
                {
                  value: "none",
                  label: "No need to check fees or taxes",
                },
              ],
              correctAnswer: "small",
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
              "Your plan should match your timeline. Long-term goals usually allow more growth assets, while short-term goals usually need more stability.",
          },
          {
            heading: "Planning Steps",
            type: "list",
            content: [
              "Define your goal (retirement, home, travel, education)",
              "Pick a timeline (short, medium, long)",
              "Choose a risk level you can emotionally handle",
              "Select a simple asset mix you can maintain",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Asset allocation = Percentage split across asset classes",
              "Risk tolerance = How much volatility you can tolerate",
              "Time horizon = Years before the money is needed",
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
                  label: "20+ year goal with diversified equity ETFs",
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
          {
            heading: "Exercise: Pick a Better Allocation Habit",
            type: "exercise",
            content: {
              title: "Exercise: Pick a Better Allocation Habit",
              type: "multiple-choice",
              options: [
                {
                  value: "balanced",
                  label: "Choose allocation based on goal and timeline",
                },
                {
                  value: "random",
                  label: "Allocate based only on social media posts",
                },
                {
                  value: "allin",
                  label: "Keep 100% in one idea forever",
                },
              ],
              correctAnswer: "balanced",
            },
          },
        ],
      },
      {
        title: "Create a Monthly Investing Routine",
        sections: [
          {
            heading: "Consistency Beats Perfection",
            type: "paragraph",
            content:
              "A simple routine lowers stress and improves decision quality. Your routine should include automatic contributions, review dates, and rebalancing rules.",
          },
          {
            heading: "Monthly Routine Checklist",
            type: "list",
            content: [
              "Automate one contribution each month",
              "Review progress once per month",
              "Rebalance once or twice per year",
              "Keep learning and avoid emotional decisions",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Rebalancing = Restoring original allocation percentages",
              "Contribution rate = Amount invested per period",
              "Expense ratio = Ongoing annual fund fee",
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
          {
            heading: "Exercise: Rebalancing Trigger",
            type: "exercise",
            content: {
              title: "Exercise: Rebalancing Trigger",
              type: "multiple-choice",
              options: [
                {
                  value: "drift",
                  label: "Allocation drifts far from target percentages",
                },
                {
                  value: "headline",
                  label: "A single dramatic headline appears",
                },
                {
                  value: "social",
                  label: "A trend starts on social media",
                },
              ],
              correctAnswer: "drift",
            },
          },
        ],
      },
      {
        title: "Track Progress Without Stress",
        sections: [
          {
            heading: "Long-Term Progress Framework",
            type: "paragraph",
            content:
              "Track meaningful metrics at a calm frequency. Too much monitoring can increase stress and lead to poor decisions.",
          },
          {
            heading: "Useful Metrics",
            type: "list",
            content: [
              "Contribution consistency",
              "Portfolio allocation vs target",
              "Net worth trend over months",
              "Progress toward goal amount",
            ],
          },
          {
            heading: "Technical Terms to Know",
            type: "list",
            content: [
              "Benchmark = Reference used for performance comparison",
              "Net worth = Assets minus liabilities",
              "Drawdown = Portfolio decline from recent peak",
            ],
          },
          {
            heading: "Exercise: Better Metric",
            type: "exercise",
            content: {
              title: "Exercise: Better Metric",
              type: "multiple-choice",
              options: [
                {
                  value: "consistency",
                  label: "Consistency of contributions over time",
                },
                {
                  value: "hourly",
                  label: "Hourly portfolio price changes",
                },
                {
                  value: "noise",
                  label: "Daily online sentiment swings",
                },
              ],
              correctAnswer: "consistency",
            },
          },
          {
            heading: "Exercise: Lower-Stress Behavior",
            type: "exercise",
            content: {
              title: "Exercise: Lower-Stress Behavior",
              type: "multiple-choice",
              options: [
                {
                  value: "schedule",
                  label: "Review your plan on a fixed monthly schedule",
                },
                {
                  value: "refresh",
                  label: "Refresh portfolio app every 5 minutes",
                },
                {
                  value: "react",
                  label: "Change strategy based on every headline",
                },
              ],
              correctAnswer: "schedule",
            },
          },
        ],
      },
    ],
  }
];

export default courses;