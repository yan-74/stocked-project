# Web Dev. Project Proposal

## Identification

**Student participant names:**
1. Artem Brandt
2. Yan Chi Ng
3. Antoine Labbe
4. Riad Maaji

**The name of your team's software company:** Stocked Incorporated

**Official project name (can be changed later):** Stocked

**Project's internal codename (cannot be changed later):** Project Index

---

## Project Summary

Stocked is a real-time practice trading platform that provides backtrading courses using old stock data and real-time data. The real uniqueness to this platform is the free courses provided by Stocked Incorporated backed by real historical information allowing users to deepen their understanding of the stock market and how it fluctuates.

**Required Datasets:**
- https://www.kaggle.com/datasets/borismarjanovic/price-volume-data-for-all-us-stocks-etfs
- https://www.kaggle.com/datasets/grap510/september-2024-nvda-minute-data-with-sentiment
- https://www.kaggle.com/datasets/gratefuldata/intraday-stock-data-1-min-sp-500-2008-21

---

## User Personas

### User Persona 1

**Persona description:** Finance Bro (16 – 35 years old) with no real-world knowledge

**Name:** Colton Smith, 23 years-old

**Importance of users corresponding to this persona:** 10-20%

**Broad goal:** To deepen his (little) understanding about stocks and understanding how to manage a short-term and potentially long-term portfolio.

**How the software satisfies the needs of this user profile:** We at Stocked Incorporated provide a student-friendly trade learning platform.

**User Story:** Colton Smith, a finance bro with no future wants to learn about trading. His friend Tyler Miller recommends to him the Stocked platform where he can learn how to day-trade and build a fortified long-term portfolio. The platform even provides FREE COURSES using old stock information. Stoked about this new opportunity, Colton Smith creates an account and starts learning with fake money. The big thing here is Colton **REALLY** wants to show that he's making money and putting work into his financial development. The **in-real-time chart** allows him to share pictures and videos of his trades online through the **share button**! He can even show his devotion by sharing his **streak**! I heard from a friend of a friend that Colton really likes the **fake money** as it allows him to flaunt it online.

---

### User Persona 2

**Persona description:** Regular person who's not in finance but is interested in discovering stock basics (age: 16 - 30 years old)

**Name:** Nina

**Importance of users corresponding to this persona:** 40-50%

**Broad goal:** To learn the basics about stocks and how to trade them

**How the software satisfies the needs of this user profile:** Stocked provides exercises and basic knowledge in a beginner-friendly way, allowing users with no prior experience to learn at their own pace.

**User story:** Nina is a college freshman in Pure and Applied science. Although not relevant to her program, she heard a lot about stocks and trading, which got her curious about trading. Luckily enough, she heard about Stocked! Nina is now an active Stocked user, she really benefits from the **course and lesson module** where she can learn about trading and see different strategies. The **in-real-time visualizer** and **fake-money** allows her to try different strategies on real-life scenarios without risking her own money! She can start building her long-term portfolio through the **portfolio-tracking feature** as well.

---

### User Persona 3

**Persona description:** Class of students in first year of finance learning the basics of day trading through Stocked (age: 18 - 30)

**Name:** Professor Brown PhD in economics

**Importance of users corresponding to this persona:** 20-30%

**Broad goal:** Introduce his students to day trading and building stock portfolios

**How the software satisfies the needs of this user profile:** Stocked provides structured, progressive exercises that educators can incorporate into their curriculum, offering a stress-free environment for students to practice trading concepts.

**User story:** Professor Brown is teaching a first-year introductory course in economics at the University of Toronto and wants to teach his students the basics of day trading in an understandable and progressive way. He plans to structure his curriculum around the exercises provided by Stocked. The **classroom module** provides a stress-free environment for his students to practice and get familiar with the concept of trading, as well as begin to build up their stock portfolios through the **portfolio-tracking** feature. The **badge/course progress system** allows Professor Brown to keep track of his class' progress.

---

## Mockups

### Main UI:

**List of features presented:**
- In-real-time visualizer
    - Stock price chart displaying day-by-day historical data
    - Time period filters (1D, 1W, 1M, 3M, 1Y)
- Stock List Sidebar
    - Search functionality for stocks/ETFs
    - Filter tabs (All, Watchlist, ETFs)
    - Bookmarking Tabs (building your own custom hub)
- Stock Info Display
    - Current price and daily change percentage
    - Open, High, Low, Volume stats
- Sandbox Environment for "fake" trading
    - Practice Trade button linking to sandbox mode
- Classroom Module
    - Keep track of students' progress on assigned lesson
    - Badge system
    - Courses to follow/subscribe to that allow users to learn about trading
- Social Media Glorification
    - Streak Feature
    - Share Button
- Portfolio-Tracking
    - Compares previous to current portfolio valuation

#### Figure 1: Landing Page - Logged In
![Landing Page - Logged In](./screenshots/landing-loggedin.png)

#### Figure 2: Landing Page - Logged Out
![Landing Page - Logged Out](./screenshots/landing-loggedout.png)

---

### Exercises UI:

**List of features presented:**
- Educational side
    - Continue Learning card (current lesson progress)
    - Course grid with difficulty levels (Beginner, Intermediate, Advanced)
    - Different interactive classes using backtrading
- Class Progress (keeping track of user progress throughout courses)
    - Progress bars on each course
    - Overall completion percentage
    - Achievements system
- Practice Stats
    - Total trades, win rate, time spent learning
- Sandbox Environment for "fake" trading
    - Quick access button to sandbox mode

#### Figure 3: Learn Page - Logged In
![Learn Page - Logged In](./screenshots/learn-loggedin.png)

#### Figure 4: Learn Page - Logged Out
![Learn Page - Logged Out](./screenshots/learn-loggedout.png)