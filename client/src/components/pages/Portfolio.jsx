import "./Portfolio.css";

function Portfolio() {
  return (
    <div className="portfolio-page">
      <div className="portfolio-blur-overlay" />
      <div className="portfolio-content">
        <div className="portfolio-icon">📊</div>
        <h1 className="portfolio-title">In Development</h1>
        <p className="portfolio-subtitle">
          We're building an amazing portfolio tracking experience for you. Stay tuned!
        </p>
        
        <div className="portfolio-features">
          <div className="portfolio-feature-item">
            <span className="portfolio-feature-icon">📈</span>
            <span>Real-time portfolio performance tracking</span>
          </div>
          <div className="portfolio-feature-item">
            <span className="portfolio-feature-icon">💰</span>
            <span>Profit & loss analytics</span>
          </div>
          <div className="portfolio-feature-item">
            <span className="portfolio-feature-icon">📉</span>
            <span>Historical trade history</span>
          </div>
          <div className="portfolio-feature-item">
            <span className="portfolio-feature-icon">🎯</span>
            <span>Diversification insights</span>
          </div>
        </div>

        <div className="portfolio-badge">Coming Soon</div>
      </div>
    </div>
  );
}

export default Portfolio;
