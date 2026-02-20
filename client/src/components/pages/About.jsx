import "./About.css";

function About() {
  return (
    <div className="about-page">
      <div className="about-container">
        <div className="about-card">
          <h1 className="about-title">About Us</h1>
          
          <p className="about-description">
            <span className="about-highlight">Stocked</span> is a real-time practice trading platform built by Stocked Incorporated.
            We provide free courses backed by real historical stock data, allowing users to
            deepen their understanding of the stock market in a risk-free environment.
          </p>

          <div className="about-section">
            <h2 className="about-section-title">Our Team</h2>
            <ul className="about-team-list">
              <li className="about-team-member">Artem Brandt</li>
              <li className="about-team-member">Antoine Labbe</li>
              <li className="about-team-member">Riad Maaji</li>
              <li className="about-team-member">Yan Chi Ng</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default About;
